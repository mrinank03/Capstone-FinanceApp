/**
 * GBM and the deterministic RNG.
 */

import { describe, it, expect } from 'vitest';
import { gbmStep, gbmSimulate, calculatePriceChange7d, isPanicSellCondition } from '../gbm';
import { createRNG } from '../rng';

describe('gbmStep', () => {
    it('is deterministic for a given z', () => {
        expect(gbmStep(25000, 0.12, 0.3, 0.5)).toBe(gbmStep(25000, 0.12, 0.3, 0.5));
    });

    it('moves up on a positive shock and down on a negative one', () => {
        const up = gbmStep(25000, 0.12, 0.3, 2);
        const down = gbmStep(25000, 0.12, 0.3, -2);
        expect(up).toBeGreaterThan(25000);
        expect(down).toBeLessThan(25000);
    });

    it('returns whole paise', () => {
        expect(Number.isInteger(gbmStep(25000, 0.12, 0.3, 0.37))).toBe(true);
    });

    it('never returns zero or negative, however brutal the shock', () => {
        // Prices are divisors elsewhere (percentage change, average cost), so a
        // zero here would propagate as Infinity or NaN through the portfolio.
        expect(gbmStep(1, -5, 5, -10)).toBeGreaterThan(0);
    });

    it('rejects impossible inputs rather than producing garbage', () => {
        expect(() => gbmStep(0, 0.1, 0.2, 0)).toThrow();
        expect(() => gbmStep(-100, 0.1, 0.2, 0)).toThrow();
        expect(() => gbmStep(1000, 0.1, -0.2, 0)).toThrow();
    });

    it('a zero-volatility asset follows drift exactly', () => {
        const price = gbmStep(100000, 0.252, 0, 0, 1 / 252);
        // exp(0.252/252) ≈ 1.001 -> 100100
        expect(price).toBe(100100);
    });
});

describe('gbmSimulate', () => {
    it('returns days + 1 prices including the start', () => {
        const rng = createRNG('sim', 'seed');
        const prices = gbmSimulate(25000, 0.1, 0.25, 10, () => rng.randomNormal(0, 1));
        expect(prices).toHaveLength(11);
        expect(prices[0]).toBe(25000);
    });
});

describe('createRNG determinism', () => {
    it('replays identically from the same seed pair', () => {
        const draw = (seed: string, time: string) => {
            const rng = createRNG(seed, time);
            return [rng.random(), rng.randomNormal(0, 1), rng.randomInt(1, 100)];
        };
        expect(draw('user-a', '2026-03-01')).toEqual(draw('user-a', '2026-03-01'));
    });

    it('diverges on a different seed or a different time', () => {
        const first = createRNG('user-a', '2026-03-01').random();
        expect(createRNG('user-b', '2026-03-01').random()).not.toBe(first);
        expect(createRNG('user-a', '2026-03-02').random()).not.toBe(first);
    });

    it('respects randomInt bounds inclusively', () => {
        const rng = createRNG('bounds', 'x');
        for (let i = 0; i < 500; i++) {
            const value = rng.randomInt(1, 6);
            expect(value).toBeGreaterThanOrEqual(1);
            expect(value).toBeLessThanOrEqual(6);
            expect(Number.isInteger(value)).toBe(true);
        }
    });

    it('produces a roughly standard normal', () => {
        const rng = createRNG('normal', 'x');
        const samples = Array.from({ length: 5000 }, () => rng.randomNormal(0, 1));
        const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
        const variance = samples.reduce((a, b) => a + (b - mean) ** 2, 0) / samples.length;
        expect(Math.abs(mean)).toBeLessThan(0.06);
        expect(Math.abs(Math.sqrt(variance) - 1)).toBeLessThan(0.06);
    });
});

describe('panic sell detection', () => {
    it('needs a full week of history before it will judge', () => {
        expect(calculatePriceChange7d(8000, [10000, 9000])).toBe(0);
    });

    it('measures against the price seven entries back', () => {
        const history = [10000, 9800, 9600, 9400, 9200, 9000, 8800];
        expect(calculatePriceChange7d(8000, history)).toBeCloseTo(-0.2);
    });

    it('triggers at or beyond the threshold only', () => {
        expect(isPanicSellCondition(-0.2)).toBe(true);
        expect(isPanicSellCondition(-0.25)).toBe(true);
        expect(isPanicSellCondition(-0.19)).toBe(false);
        expect(isPanicSellCondition(0.3)).toBe(false);
    });
});
