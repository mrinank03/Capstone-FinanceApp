/**
 * Persistent response cache.
 *
 * Replaces three in-process Maps, one per route, all of which died on every
 * restart. In development tsx reloads constantly; against a quota of twenty
 * requests a day, a cache that forgets is a quota that is gone by lunchtime.
 */

import { createHash } from 'crypto';
import { prisma } from '@fincraft/database';
import type { Capability, Clock } from './types';
import { systemClock } from './types';

/** Unchanged from what the route handlers used. */
export const TTL: Record<Capability, number> = {
    feedback: 60 * 60 * 1000,
    quiz: 60 * 60 * 1000,
    learn: 30 * 60 * 1000,
};

export interface CacheEntry {
    key: string;
    capability: string;
    payload: unknown;
    provider: string;
    expiresAt: number;
}

export interface CacheStore {
    get(key: string): Promise<CacheEntry | null>;
    set(entry: CacheEntry): Promise<void>;
}

export class MemoryCacheStore implements CacheStore {
    private entries = new Map<string, CacheEntry>();

    async get(key: string): Promise<CacheEntry | null> {
        return this.entries.get(key) ?? null;
    }

    async set(entry: CacheEntry): Promise<void> {
        this.entries.set(entry.key, { ...entry });
    }
}

export class PrismaCacheStore implements CacheStore {
    async get(key: string): Promise<CacheEntry | null> {
        const row = await prisma.llmCache.findUnique({ where: { key } });
        if (!row) return null;
        return {
            key: row.key,
            capability: row.capability,
            payload: row.payload,
            provider: row.provider,
            expiresAt: row.expiresAt.getTime(),
        };
    }

    async set(entry: CacheEntry): Promise<void> {
        const data = {
            capability: entry.capability,
            payload: entry.payload as never,
            provider: entry.provider,
            expiresAt: new Date(entry.expiresAt),
        };

        await prisma.llmCache.upsert({
            where: { key: entry.key },
            create: { key: entry.key, ...data },
            update: data,
        });
    }
}

/**
 * Hash of the capability plus the normalised inputs.
 *
 * Object keys are sorted before hashing so two callers that build the same
 * inputs in a different order share one entry -- which, at twenty requests a
 * day, is the difference between one generation and two.
 */
export function cacheKey(capability: string, inputs: unknown): string {
    const hash = createHash('sha256').update(stableStringify(inputs)).digest('hex').slice(0, 32);
    return `${capability}:${hash}`;
}

function stableStringify(value: unknown): string {
    if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
    if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;

    const entries = Object.entries(value as Record<string, unknown>)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`);

    return `{${entries.join(',')}}`;
}

export class ResponseCache {
    constructor(
        private readonly store: CacheStore,
        private readonly clock: Clock = systemClock
    ) {}

    async get<T>(key: string): Promise<{ payload: T; provider: string } | null> {
        const entry = await this.store.get(key);
        if (!entry) return null;
        if (this.clock.now() >= entry.expiresAt) return null;
        return { payload: entry.payload as T, provider: entry.provider };
    }

    async set(
        key: string,
        capability: Capability,
        payload: unknown,
        provider: string,
        ttlMs: number
    ): Promise<void> {
        await this.store.set({
            key,
            capability,
            payload,
            provider,
            expiresAt: this.clock.now() + ttlMs,
        });
    }
}
