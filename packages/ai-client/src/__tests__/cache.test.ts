import { describe, it, expect, beforeEach } from 'vitest';
import { ResponseCache, MemoryCacheStore, cacheKey, TTL } from '../cache';
import type { Clock } from '../types';

let time = 1_700_000_000_000;
const clock: Clock = { now: () => time };

describe('cacheKey', () => {
    it('is stable for the same inputs', () => {
        expect(cacheKey('quiz', { age: '12-14', count: 3 }))
            .toBe(cacheKey('quiz', { age: '12-14', count: 3 }));
    });

    it('ignores key order in the inputs object', () => {
        expect(cacheKey('quiz', { age: '12-14', count: 3 }))
            .toBe(cacheKey('quiz', { count: 3, age: '12-14' }));
    });

    it('differs when an input differs', () => {
        expect(cacheKey('quiz', { age: '12-14', count: 3 }))
            .not.toBe(cacheKey('quiz', { age: '15-17', count: 3 }));
    });

    it('differs across capabilities with identical inputs', () => {
        expect(cacheKey('quiz', { a: 1 })).not.toBe(cacheKey('learn', { a: 1 }));
    });

    it('is short enough to index', () => {
        expect(cacheKey('quiz', { age: '12-14' }).length).toBeLessThanOrEqual(80);
    });
});

describe('ResponseCache', () => {
    let cache: ResponseCache;

    beforeEach(() => {
        time = 1_700_000_000_000;
        cache = new ResponseCache(new MemoryCacheStore(), clock);
    });

    it('misses on an unknown key', async () => {
        expect(await cache.get('nope')).toBeNull();
    });

    it('returns what was stored, with the provider that produced it', async () => {
        await cache.set('k', 'quiz', { questions: [1] }, 'groq', TTL.quiz);
        const hit = await cache.get<{ questions: number[] }>('k');
        expect(hit).toEqual({ payload: { questions: [1] }, provider: 'groq' });
    });

    it('misses once the entry has expired', async () => {
        await cache.set('k', 'learn', { topics: [] }, 'gemini', TTL.learn);
        time += TTL.learn + 1;
        expect(await cache.get('k')).toBeNull();
    });

    it('still hits one millisecond before expiry', async () => {
        await cache.set('k', 'learn', { topics: [] }, 'gemini', TTL.learn);
        time += TTL.learn - 1;
        expect(await cache.get('k')).not.toBeNull();
    });

    it('overwrites an existing key rather than duplicating it', async () => {
        await cache.set('k', 'quiz', { v: 1 }, 'gemini', TTL.quiz);
        await cache.set('k', 'quiz', { v: 2 }, 'groq', TTL.quiz);
        expect(await cache.get('k')).toEqual({ payload: { v: 2 }, provider: 'groq' });
    });

    it('keeps the TTLs the routes used before', () => {
        expect(TTL.feedback).toBe(3_600_000);
        expect(TTL.quiz).toBe(3_600_000);
        expect(TTL.learn).toBe(1_800_000);
    });
});
