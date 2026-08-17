/**
 * FinCraft Background Worker — the clocks.
 *
 * Two clocks run here, and keeping them separate is the whole point of this file:
 *
 *   1. THE MARKET CLOCK is global. Every player trades the same prices, so it
 *      advances exactly once per tick, before any user is touched. Previously
 *      this happened *inside* the per-user loop, mutating the shared
 *      `Asset.currentPrice`, so N players meant N price steps per simulated day.
 *      With one test user nobody noticed.
 *
 *   2. THE PERSONAL CALENDAR is per user — salary, FD interest, life events,
 *      hearts. Seeded from the user's own seed so their events stay reproducible
 *      and independent of everyone else's.
 *
 * Money only ever moves through `recordTransaction` from @fincraft/database, so
 * the ledger invariant (cash == sum of transactions) holds here exactly as it
 * does in the API. This file used to write cash inline and miscompute
 * `balanceAfter` for FD interest.
 */

import dotenv from 'dotenv';
import path from 'path';

// Load .env from project root
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

import {
    prisma,
    prismaMarketRepo,
    recordTransaction,
    tryRecordTransaction,
    updateNetWorth,
    LedgerError,
} from '@fincraft/database';
import { GAME_CONFIG, levelFromXp } from '@fincraft/shared';
import { createRNG, calculateMonthlyInterest, generateEvents, advanceMarket } from '@fincraft/simulation';

// ===========================================
// CONFIGURATION
// ===========================================

/**
 * Demo Mode compresses the clock so a whole act can be walked through in
 * minutes — for a viva, a screen recording, or manual testing. It only changes
 * how fast simulated time passes; every rule stays identical, so nothing
 * demonstrated under it is a special case.
 */
const DEMO_MODE = process.env.DEMO_MODE === 'true';
const DEMO_MINUTES_PER_DAY = 0.25; // 15 real seconds per simulated day

const SIM_MINUTES_PER_DAY = DEMO_MODE
    ? DEMO_MINUTES_PER_DAY
    : parseFloat(process.env.SIM_MINUTES_PER_DAY || '1440');

const TICK_INTERVAL_MS = Math.max(1000, Math.round(SIM_MINUTES_PER_DAY * 60 * 1000));

/**
 * The market's seed. Global and constant — deliberately NOT derived from any
 * user's seed, or the "shared market" would fork per player and replay would be
 * meaningless. Change it only to generate a different market history from
 * scratch.
 */
const MARKET_SEED = process.env.MARKET_SEED || 'fincraft-market-v1';

const marketRepo = prismaMarketRepo();

console.log('🚀 FinCraft Worker starting...');
console.log(`⏱️  ${SIM_MINUTES_PER_DAY} real minutes per simulated day${DEMO_MODE ? '  (DEMO MODE)' : ''}`);
console.log(`🎲 Market seed: ${MARKET_SEED}`);

// ===========================================
// PERSONAL CALENDAR
// ===========================================

/**
 * Advance one user's personal calendar by a day. Does not touch asset prices —
 * that is the market clock's job and it has already run by the time this is
 * called.
 */
async function processUserDay(userId: string): Promise<void> {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { gameState: true },
    });

    if (!user?.gameState) return;

    const simTime = new Date(user.gameState.simTime);
    simTime.setUTCDate(simTime.getUTCDate() + 1);

    // Personal RNG: the user's seed, never the market's. Two players on the same
    // simulated day get different life events; the same player replays identically.
    const rng = createRNG(user.seed, simTime.toISOString());

    // ---- Monthly: salary and FD interest ----
    if (simTime.getUTCDate() === 1) {
        await creditMonthlyIncome(userId, user.gameState.monthlyIncome);
        await creditFdInterest(userId, simTime);
    }

    // ---- Daily: life events ----
    await applyLifeEvents(userId, rng, user.gameState.cash, user.gameState.monthlyIncome, simTime);

    // ---- Hearts reset on a new real-world day ----
    if (new Date().toDateString() !== user.gameState.lastHeartsReset.toDateString()) {
        await prisma.gameState.update({
            where: { userId },
            data: { hearts: GAME_CONFIG.HEARTS_PER_DAY, lastHeartsReset: new Date() },
        });
    }

    // ---- Level from XP (single shared implementation) ----
    const level = levelFromXp(user.gameState.xp);
    if (level !== user.gameState.level) {
        await prisma.gameState.update({ where: { userId }, data: { level } });
    }

    await prisma.gameState.update({ where: { userId }, data: { simTime } });

    // Net worth last, so it reflects everything above plus today's prices.
    await updateNetWorth(userId);
}

async function creditMonthlyIncome(userId: string, monthlyIncome: number): Promise<void> {
    if (monthlyIncome <= 0) return;
    await recordTransaction({
        userId,
        type: 'income',
        amount: monthlyIncome,
        description: 'Monthly income',
    });
}

async function creditFdInterest(userId: string, simTime: Date): Promise<void> {
    const deposits = await prisma.investment.findMany({
        where: {
            userId,
            asset: { category: 'fd' },
            principal: { gt: 0 },
            isMatured: false,
        },
        include: { asset: true },
    });

    for (const fd of deposits) {
        if (!fd.principal || !fd.asset.apy) continue;

        const interest = calculateMonthlyInterest(fd.principal, fd.asset.apy);
        if (interest > 0) {
            // One transaction per deposit. The previous code wrote a single
            // running `balanceAfter` across all deposits, recording balances that
            // never existed.
            await recordTransaction({
                userId,
                type: 'interest',
                amount: interest,
                description: `Interest from ${fd.asset.name}`,
                assetId: fd.asset.id,
                investmentId: fd.id,
            });
        }

        if (fd.maturityDate && simTime >= fd.maturityDate) {
            await prisma.investment.update({ where: { id: fd.id }, data: { isMatured: true } });
        }
    }
}

async function applyLifeEvents(
    userId: string,
    rng: ReturnType<typeof createRNG>,
    cash: number,
    monthlyIncome: number,
    simTime: Date,
): Promise<void> {
    const playerState = {
        emergencyFundMonths: cash / Math.max(1, monthlyIncome),
        recentCatastrophicCount: 0,
        riskyAssetValue: 0,
    };

    // Definitions carry a monthly probability; this runs daily.
    const events = generateEvents(rng, { probabilityMultiplier: 1 / 30 }, playerState);

    for (const event of events) {
        const definition = await prisma.eventDefinition.findFirst({ where: { name: event.name } });

        if (!definition) {
            console.warn(`[worker] No EventDefinition for "${event.name}". Run the seed endpoint.`);
            continue;
        }

        // A cost the player cannot cover is a normal outcome, not an error — the
        // ledger refuses to push cash negative and we record the near miss.
        const result = await tryRecordTransaction({
            userId,
            type: event.isNegative ? 'event_cost' : 'event_reward',
            amount: event.impact,
            description: event.description,
            eventId: definition.id,
        });

        await prisma.occurredEvent.create({
            data: {
                userId,
                definitionId: definition.id,
                impact: result ? event.impact : 0,
                occurredAt: simTime,
                // An event that could not be paid for is recorded as unhandled —
                // which is exactly the hook the story's emergency-fund lesson and
                // the anti-lockout loan will read in a later phase.
                wasHandled: result !== null,
            },
        });
    }
}

// ===========================================
// TICK LOOP
// ===========================================

async function runTick(): Promise<void> {
    const startedAt = Date.now();
    console.log(`⏰ Tick at ${new Date().toISOString()}`);

    try {
        // 1. The market moves once, for everyone.
        const market = await advanceMarket(marketRepo, { days: 1, marketSeed: MARKET_SEED });

        if (market.assetsPriced === 0) {
            console.warn('⚠️  No tradeable assets found — has the database been seeded? (POST /api/sim/seed)');
        } else {
            console.log(
                `📈 Market day ${market.tickCount} · ${market.assetsPriced} assets · ${market.simTime.toISOString().slice(0, 10)}`,
            );
        }

        // 2. Then each player's own calendar.
        const users = await prisma.user.findMany({
            where: { role: 'child', consentGiven: true, gameState: { isNot: null } },
            select: { id: true },
        });

        let failures = 0;
        for (const user of users) {
            try {
                await processUserDay(user.id);
            } catch (error) {
                failures++;
                if (error instanceof LedgerError) {
                    console.error(`[worker] Ledger error for user ${user.id}: ${error.code}`);
                } else {
                    console.error(`[worker] Failed to process user ${user.id}:`, error);
                }
            }
        }

        console.log(
            `✅ Tick complete in ${Date.now() - startedAt}ms · ${users.length - failures}/${users.length} players`,
        );
    } catch (error) {
        console.error('❌ Tick failed:', error);
    }
}

async function main(): Promise<void> {
    await runTick();
    setInterval(runTick, TICK_INTERVAL_MS);
    console.log(`📅 Ticking every ${(TICK_INTERVAL_MS / 1000).toFixed(0)}s`);
}

process.on('SIGTERM', async () => {
    console.log('Shutting down worker...');
    await prisma.$disconnect();
    process.exit(0);
});

main().catch((error) => {
    console.error('Worker failed to start:', error);
    process.exit(1);
});
