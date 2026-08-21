import { describe, it, expect, beforeEach } from 'vitest';
import { Budget, MemoryBudgetStore } from '../budget';
import type { Clock, Provider } from '../types';

const gemini = { name: 'gemini', limits: { rpm: 5, rpd: 20, tpm: 250_000 } } as Provider;
const groq = { name: 'groq', limits: { rpm: 30, tpm: 8000 } } as Provider;

let time = 1_700_000_000_000;
const clock: Clock = { now: () => time };

describe('Budget', () => {
    let budget: Budget;

    beforeEach(() => {
        time = 1_700_000_000_000;
        budget = new Budget(new MemoryBudgetStore(), clock);
    });

    it('allows the first request', async () => {
        expect(await budget.canSpend(gemini, 1000)).toBe(true);
    });

    it('blocks once the per-minute request count is reached', async () => {
        for (let i = 0; i < 5; i++) {
            expect(await budget.canSpend(gemini, 100)).toBe(true);
            await budget.recordSpend(gemini, 100);
        }
        expect(await budget.canSpend(gemini, 100)).toBe(false);
    });

    it('allows again after the minute rolls over', async () => {
        for (let i = 0; i < 5; i++) await budget.recordSpend(gemini, 100);
        expect(await budget.canSpend(gemini, 100)).toBe(false);
        time += 60_001;
        expect(await budget.canSpend(gemini, 100)).toBe(true);
    });

    it('blocks at the daily request limit and the minute rollover does not clear it', async () => {
        for (let i = 0; i < 20; i++) {
            await budget.recordSpend(gemini, 100);
            time += 60_001;
        }
        expect(await budget.canSpend(gemini, 100)).toBe(false);
    });

    it('allows again after the day rolls over', async () => {
        for (let i = 0; i < 20; i++) {
            await budget.recordSpend(gemini, 100);
            time += 60_001;
        }
        expect(await budget.canSpend(gemini, 100)).toBe(false);
        time += 24 * 60 * 60 * 1000;
        expect(await budget.canSpend(gemini, 100)).toBe(true);
    });

    it('refuses a request whose estimate would exceed the remaining token window', async () => {
        await budget.recordSpend(groq, 7500);
        expect(await budget.canSpend(groq, 1000)).toBe(false);
        expect(await budget.canSpend(groq, 400)).toBe(true);
    });

    it('refuses a single request larger than the whole token window', async () => {
        expect(await budget.canSpend(groq, 9000)).toBe(false);
    });

    it('has no daily limit for a provider that declares none', async () => {
        for (let i = 0; i < 100; i++) {
            await budget.recordSpend(groq, 10);
            time += 60_001;
        }
        expect(await budget.canSpend(groq, 100)).toBe(true);
    });

    it('blocks while in cooldown after a 429', async () => {
        await budget.recordRateLimit(groq, 30_000);
        expect(await budget.canSpend(groq, 100)).toBe(false);
        time += 30_001;
        expect(await budget.canSpend(groq, 100)).toBe(true);
    });

    it('uses a default cooldown when the provider sends no retry-after', async () => {
        await budget.recordRateLimit(groq);
        expect(await budget.canSpend(groq, 100)).toBe(false);
        time += 60_001;
        expect(await budget.canSpend(groq, 100)).toBe(true);
    });

    it('burns the whole daily allowance when Gemini reports a rate limit', async () => {
        // A 429 from Gemini most often means the day is gone, not the minute.
        await budget.recordRateLimit(gemini);
        time += 10 * 60_000;
        expect(await budget.canSpend(gemini, 100)).toBe(false);
    });

    it('reconciles an underestimate upward from reported usage', async () => {
        await budget.recordSpend(groq, 7900);
        expect(await budget.canSpend(groq, 200)).toBe(false);
    });

    it('keeps providers independent', async () => {
        for (let i = 0; i < 5; i++) await budget.recordSpend(gemini, 100);
        expect(await budget.canSpend(gemini, 100)).toBe(false);
        expect(await budget.canSpend(groq, 100)).toBe(true);
    });
});
