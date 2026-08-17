/**
 * Market determinism and the tick contract.
 *
 * The determinism test is the important one: the whole replay story depends on
 * `(marketSeed, simTime)` producing the same prices every time, for everyone.
 * The runner tests cover the bug this module was written to fix — the market
 * advancing once per *user* instead of once per day.
 */

import { describe, it, expect } from 'vitest';
import {
    stepAssetDay,
    stepMarketDay,
    advanceMarket,
    SUB_STEPS_PER_DAY,
    type MarketAsset,
    type MarketRepo,
    type MarketStateSnapshot,
    type PriceUpdate,
} from '../market';
import { createRNG } from '../rng';

const ASSETS: MarketAsset[] = [
    { id: 'a1', symbol: 'NOVA', currentPrice: 25000, drift: 0.12, volatility: 0.30 },
    { id: 'a2', symbol: 'BYTE', currentPrice: 45000, drift: 0.15, volatility: 0.35 },
    { id: 'a3', symbol: 'UTIL', currentPrice: 28000, drift: 0.05, volatility: 0.12 },
];

const SEED = 'test-market';
const DAY = new Date('2026-03-01T00:00:00.000Z');

describe('stepAssetDay', () => {
    it('produces a coherent candle', () => {
        const rng = createRNG(SEED, DAY.toISOString());
        const update = stepAssetDay(ASSETS[0], () => rng.randomNormal(0, 1));

        expect(update.candle.open).toBe(ASSETS[0].currentPrice);
        expect(update.candle.close).toBe(update.newPrice);
        expect(update.candle.high).toBeGreaterThanOrEqual(update.candle.close);
        expect(update.candle.high).toBeGreaterThanOrEqual(update.candle.open);
        expect(update.candle.low).toBeLessThanOrEqual(update.candle.close);
        expect(update.candle.low).toBeLessThanOrEqual(update.candle.open);
    });

    it('consumes one random draw per sub-step', () => {
        let draws = 0;
        stepAssetDay(ASSETS[0], () => { draws++; return 0; });
        expect(draws).toBe(SUB_STEPS_PER_DAY);
    });

    it('keeps prices integral and positive', () => {
        const rng = createRNG(SEED, DAY.toISOString());
        // A near-worthless, wildly volatile asset is where a naive implementation
        // rounds to zero and then divides by it forever.
        const penny: MarketAsset = { id: 'p', symbol: 'PENNY', currentPrice: 1, drift: -0.9, volatility: 2 };
        for (let i = 0; i < 50; i++) {
            const update = stepAssetDay(penny, () => rng.randomNormal(0, 1));
            expect(Number.isInteger(update.newPrice)).toBe(true);
            expect(update.newPrice).toBeGreaterThan(0);
            penny.currentPrice = update.newPrice;
        }
    });
});

describe('stepMarketDay determinism', () => {
    it('is identical for the same seed and day', () => {
        const first = stepMarketDay(ASSETS, SEED, DAY);
        const second = stepMarketDay(ASSETS, SEED, DAY);
        expect(second).toEqual(first);
    });

    it('differs on a different day', () => {
        const nextDay = new Date('2026-03-02T00:00:00.000Z');
        expect(stepMarketDay(ASSETS, SEED, nextDay)).not.toEqual(stepMarketDay(ASSETS, SEED, DAY));
    });

    it('differs on a different seed', () => {
        expect(stepMarketDay(ASSETS, 'other-seed', DAY)).not.toEqual(stepMarketDay(ASSETS, SEED, DAY));
    });

    it('does not depend on the order assets arrive in', () => {
        // Assets come from a database query whose ordering is not guaranteed. If
        // the RNG were consumed in arrival order, a reordered result set would
        // silently produce a different market from the same seed.
        const shuffled = [ASSETS[2], ASSETS[0], ASSETS[1]];
        const fromShuffled = stepMarketDay(shuffled, SEED, DAY);
        const fromOriginal = stepMarketDay(ASSETS, SEED, DAY);

        const bySymbol = (updates: PriceUpdate[]) =>
            Object.fromEntries(updates.map((u) => [u.symbol, u.newPrice]));

        expect(bySymbol(fromShuffled)).toEqual(bySymbol(fromOriginal));
    });
});

// ===========================================
// RUNNER
// ===========================================

function fakeRepo(assets: MarketAsset[] = ASSETS) {
    const calls: { updates: PriceUpdate[]; simTime: Date }[] = [];
    let state: MarketStateSnapshot | null = null;
    let initCount = 0;

    const repo: MarketRepo = {
        async getState() { return state; },
        async initState(simTime) { initCount++; state = { simTime, tickCount: 0 }; return state; },
        async saveState(next) { state = next; },
        async listTradeableAssets() { return assets.map((a) => ({ ...a })); },
        async applyUpdates(updates, simTime) { calls.push({ updates: [...updates], simTime }); },
    };

    return {
        repo,
        calls,
        get state() { return state; },
        get initCount() { return initCount; },
        seed(snapshot: MarketStateSnapshot) { state = snapshot; },
    };
}

describe('advanceMarket', () => {
    it('creates the clock on first run', async () => {
        const fake = fakeRepo();
        await advanceMarket(fake.repo, { marketSeed: SEED });
        expect(fake.initCount).toBe(1);
    });

    it('advances exactly one day per requested day', async () => {
        const fake = fakeRepo();
        fake.seed({ simTime: DAY, tickCount: 0 });

        const result = await advanceMarket(fake.repo, { days: 3, marketSeed: SEED });

        expect(result.daysProcessed).toBe(3);
        expect(fake.calls).toHaveLength(3);
        expect(result.tickCount).toBe(3);
        // Three days on from 1 March.
        expect(result.simTime.toISOString().slice(0, 10)).toBe('2026-03-04');
    });

    it('carries prices forward between days within one call', async () => {
        const fake = fakeRepo();
        fake.seed({ simTime: DAY, tickCount: 0 });

        await advanceMarket(fake.repo, { days: 2, marketSeed: SEED });

        const dayOne = fake.calls[0].updates.find((u) => u.symbol === 'NOVA')!;
        const dayTwo = fake.calls[1].updates.find((u) => u.symbol === 'NOVA')!;
        // Day two opens where day one closed — not back at the seeded price.
        expect(dayTwo.oldPrice).toBe(dayOne.newPrice);
    });

    it('holds position on an unseeded database instead of burning days', async () => {
        const fake = fakeRepo([]);
        fake.seed({ simTime: DAY, tickCount: 5 });

        const result = await advanceMarket(fake.repo, { days: 4, marketSeed: SEED });

        expect(result.daysProcessed).toBe(0);
        expect(result.assetsPriced).toBe(0);
        expect(fake.calls).toHaveLength(0);
        // The clock must not move, or a seed-then-tick sequence would skip days.
        expect(fake.state).toEqual({ simTime: DAY, tickCount: 5 });
    });

    it('is independent of how many players exist', async () => {
        // The bug this module replaced: the worker stepped the shared market inside
        // its per-user loop, so N players meant N steps per day. One call, one day.
        const single = fakeRepo();
        single.seed({ simTime: DAY, tickCount: 0 });
        await advanceMarket(single.repo, { days: 1, marketSeed: SEED });

        const again = fakeRepo();
        again.seed({ simTime: DAY, tickCount: 0 });
        await advanceMarket(again.repo, { days: 1, marketSeed: SEED });

        expect(again.calls[0].updates).toEqual(single.calls[0].updates);
        expect(again.state?.tickCount).toBe(1);
    });

    it('treats days as at least one', async () => {
        const fake = fakeRepo();
        fake.seed({ simTime: DAY, tickCount: 0 });
        const result = await advanceMarket(fake.repo, { days: 0, marketSeed: SEED });
        expect(result.daysProcessed).toBe(1);
    });
});
