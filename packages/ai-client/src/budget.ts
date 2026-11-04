/**
 * Rate buckets and daily counters, checked before a provider is called.
 *
 * The point is to never learn a limit from a 429. On Gemini's free tier that
 * costs one of twenty daily requests to discover something already knowable.
 *
 * The store is injected so the rollover logic can be tested with a fake clock
 * and no database.
 */

import { prisma } from '@fincraft/database';
import type { Clock, Provider } from './types';
import { systemClock } from './types';

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_COOLDOWN_MS = MINUTE_MS;

export interface BudgetRow {
    provider: string;
    windowRpm: number;
    windowTpm: number;
    dayCount: number;
    minuteResetAt: number;
    dayResetAt: number;
    cooldownUntil: number | null;
}

export interface BudgetStore {
    read(provider: string): Promise<BudgetRow | null>;
    write(row: BudgetRow): Promise<void>;
}

export class MemoryBudgetStore implements BudgetStore {
    private rows = new Map<string, BudgetRow>();

    async read(provider: string): Promise<BudgetRow | null> {
        return this.rows.get(provider) ?? null;
    }

    async write(row: BudgetRow): Promise<void> {
        this.rows.set(row.provider, { ...row });
    }
}

export class PrismaBudgetStore implements BudgetStore {
    async read(provider: string): Promise<BudgetRow | null> {
        const row = await prisma.llmBudget.findUnique({ where: { provider } });
        if (!row) return null;
        return {
            provider: row.provider,
            windowRpm: row.windowRpm,
            windowTpm: row.windowTpm,
            dayCount: row.dayCount,
            minuteResetAt: row.minuteResetAt.getTime(),
            dayResetAt: row.dayResetAt.getTime(),
            cooldownUntil: row.cooldownUntil ? row.cooldownUntil.getTime() : null,
        };
    }

    async write(row: BudgetRow): Promise<void> {
        const data = {
            windowRpm: row.windowRpm,
            windowTpm: row.windowTpm,
            dayCount: row.dayCount,
            minuteResetAt: new Date(row.minuteResetAt),
            dayResetAt: new Date(row.dayResetAt),
            cooldownUntil: row.cooldownUntil ? new Date(row.cooldownUntil) : null,
        };

        await prisma.llmBudget.upsert({
            where: { provider: row.provider },
            create: { provider: row.provider, ...data },
            update: data,
        });
    }
}

export class Budget {
    constructor(
        private readonly store: BudgetStore,
        private readonly clock: Clock = systemClock
    ) {}

    /**
     * True when the provider can take this request now. Never performs a
     * network call -- a false here is what saves the quota.
     */
    async canSpend(provider: Provider, estTokens: number): Promise<boolean> {
        const row = await this.current(provider);
        const now = this.clock.now();

        if (row.cooldownUntil !== null && now < row.cooldownUntil) return false;
        if (provider.limits.rpd !== undefined && row.dayCount >= provider.limits.rpd) return false;
        if (row.windowRpm >= provider.limits.rpm) return false;
        if (row.windowTpm + estTokens > provider.limits.tpm) return false;

        return true;
    }

    /**
     * Record what an attempt actually cost. Called with the estimate before the
     * call is not enough -- the reported usage is what keeps the next
     * pre-check honest.
     */
    async recordSpend(provider: Provider, tokens: number): Promise<void> {
        const row = await this.current(provider);
        await this.store.write({
            ...row,
            windowRpm: row.windowRpm + 1,
            windowTpm: row.windowTpm + tokens,
            dayCount: row.dayCount + 1,
        });
    }

    /**
     * A 429 puts the provider aside; it never schedules a retry.
     *
     * For a provider with a daily limit, a 429 most often means the day is
     * gone rather than the minute, so the daily counter is burned outright.
     * Waiting a minute and trying again would spend another of the twenty to
     * confirm what the first 429 already said.
     */
    async recordRateLimit(provider: Provider, retryAfterMs?: number): Promise<void> {
        const row = await this.current(provider);
        const now = this.clock.now();
        const cooldownUntil = now + (retryAfterMs ?? DEFAULT_COOLDOWN_MS);

        await this.store.write({
            ...row,
            windowRpm: provider.limits.rpm,
            dayCount: provider.limits.rpd !== undefined ? provider.limits.rpd : row.dayCount,
            // The minute window is saturated so nothing slips through while the
            // cooldown stands, and its reset is pulled forward to the moment the
            // cooldown lifts. Otherwise a provider that asked for a 30s
            // retry-after would stay blocked for the remainder of the minute
            // window by a counter that only exists to enforce the cooldown.
            minuteResetAt: cooldownUntil,
            cooldownUntil,
        });
    }

    /** Read the row, rolling the minute and day windows forward first. */
    private async current(provider: Provider): Promise<BudgetRow> {
        const now = this.clock.now();
        const existing = await this.store.read(provider.name);

        if (!existing) {
            return {
                provider: provider.name,
                windowRpm: 0,
                windowTpm: 0,
                dayCount: 0,
                minuteResetAt: now + MINUTE_MS,
                dayResetAt: now + DAY_MS,
                cooldownUntil: null,
            };
        }

        const row = { ...existing };

        if (now >= row.minuteResetAt) {
            row.windowRpm = 0;
            row.windowTpm = 0;
            // Snap forward to the next boundary rather than now + a minute, so
            // a quiet hour does not leave the window permanently offset.
            const elapsed = now - row.minuteResetAt;
            row.minuteResetAt = now + MINUTE_MS - (elapsed % MINUTE_MS);
        }

        if (now >= row.dayResetAt) {
            row.dayCount = 0;
            const elapsed = now - row.dayResetAt;
            row.dayResetAt = now + DAY_MS - (elapsed % DAY_MS);
        }

        if (row.cooldownUntil !== null && now >= row.cooldownUntil) {
            row.cooldownUntil = null;
        }

        return row;
    }
}
