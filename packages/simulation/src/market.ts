/**
 * Market stepping — pure functions plus the repository port.
 *
 * WHY THIS EXISTS
 * ---------------
 * The market is *global*: every player trades the same prices. Before this
 * module, `apps/worker` looped over users and stepped the shared
 * `Asset.currentPrice` inside that loop, so with N players the market took N
 * steps per simulated day. `/api/sim/tick` stepped it again, and only for
 * `category: 'stock'`, so the two paths disagreed about what a day even was.
 *
 * Prices now advance in one place, once per simulated day, seeded on
 * `(marketSeed, simTime)` and never on per-user state — which is what keeps the
 * sequence deterministic and replayable regardless of how many players exist.
 *
 * Nothing here imports Prisma. The runner takes a `MarketRepo` port so the same
 * orchestration serves both the worker (which owns the clock) and the admin tick
 * endpoint, and so it can be tested against an in-memory fake.
 */

import { createRNG } from './rng';
import { gbmStep } from './gbm';

/** Asset categories whose prices follow a stochastic process. */
export const TRADEABLE_CATEGORIES = ['stock', 'commodity', 'crypto', 'bond', 'mutual_fund'] as const;

/**
 * Sub-steps simulated per trading day.
 *
 * A single step per day can only ever produce one price, which is why
 * `CandleData` was dead schema and `CandlestickChart` always rendered nothing —
 * there was no open/high/low to record. Four sub-steps give a genuine OHLC from
 * real simulated prices rather than a fabricated wick around a single close.
 * Week 7 raises this to 5-minute granularity; the shape does not change.
 */
export const SUB_STEPS_PER_DAY = 4;

/** Trading days per year, matching gbmStep's default dt. */
const TRADING_DAYS_PER_YEAR = 252;

export interface MarketAsset {
    id: string;
    symbol: string;
    currentPrice: number;
    drift: number;
    volatility: number;
}

export interface PriceUpdate {
    assetId: string;
    symbol: string;
    oldPrice: number;
    newPrice: number;
    changePercent: number;
    /** OHLC for the simulated day, built from the sub-steps. */
    candle: { open: number; high: number; low: number; close: number };
}

/**
 * Advance one asset by a single simulated day.
 *
 * Exported for tests: given a fixed RNG the output must be byte-identical, which
 * is the determinism invariant the whole replay story rests on.
 */
export function stepAssetDay(asset: MarketAsset, nextZ: () => number): PriceUpdate {
    const dt = 1 / TRADING_DAYS_PER_YEAR / SUB_STEPS_PER_DAY;
    const open = asset.currentPrice;

    let price = open;
    let high = open;
    let low = open;

    for (let i = 0; i < SUB_STEPS_PER_DAY; i++) {
        price = gbmStep(price, asset.drift, asset.volatility, nextZ(), dt);
        if (price > high) high = price;
        if (price < low) low = price;
    }

    return {
        assetId: asset.id,
        symbol: asset.symbol,
        oldPrice: open,
        newPrice: price,
        changePercent: open === 0 ? 0 : ((price - open) / open) * 100,
        candle: { open, high, low, close: price },
    };
}

/**
 * Advance every asset by one simulated day.
 *
 * Assets are sorted by symbol first so the RNG is consumed in a stable order.
 * Without that, a change in database return order would silently produce a
 * different market from the same seed — the kind of non-determinism that is
 * impossible to debug later.
 */
export function stepMarketDay(
    assets: readonly MarketAsset[],
    marketSeed: string,
    simTime: Date,
): PriceUpdate[] {
    const rng = createRNG(marketSeed, simTime.toISOString());
    const ordered = [...assets].sort((a, b) => a.symbol.localeCompare(b.symbol));
    return ordered.map((asset) => stepAssetDay(asset, () => rng.randomNormal(0, 1)));
}

// ===========================================
// REPOSITORY PORT
// ===========================================

export interface MarketStateSnapshot {
    simTime: Date;
    tickCount: number;
}

/**
 * What the runner needs from persistence. Implemented over Prisma in
 * `@fincraft/database` (`prismaMarketRepo`) and over a plain object in tests.
 */
export interface MarketRepo {
    /** Current global clock, or null on a database that has never ticked. */
    getState(): Promise<MarketStateSnapshot | null>;
    /** Create the clock. Called once, on the first ever tick. */
    initState(simTime: Date): Promise<MarketStateSnapshot>;
    /** Persist the advanced clock. */
    saveState(state: MarketStateSnapshot): Promise<void>;
    /** Every asset whose price follows a stochastic process. */
    listTradeableAssets(): Promise<MarketAsset[]>;
    /** Write prices, price history and candles for one simulated day. */
    applyUpdates(updates: readonly PriceUpdate[], simTime: Date): Promise<void>;
}

export interface AdvanceMarketOptions {
    /** Simulated days to advance. */
    days?: number;
    /** Global market seed. MUST NOT be derived from any user's seed. */
    marketSeed: string;
}

export interface AdvanceMarketResult {
    daysProcessed: number;
    simTime: Date;
    tickCount: number;
    /** Updates from the final day only, for reporting. */
    priceChanges: PriceUpdate[];
    assetsPriced: number;
}

/**
 * Advance the shared market by N simulated days.
 *
 * Idempotency note: this is *not* idempotent by design — each call moves the
 * clock forward. The single caller in production is the worker's tick loop. The
 * admin endpoint shares it so the two can never disagree about what a day means
 * again, which was the original bug.
 */
export async function advanceMarket(
    repo: MarketRepo,
    options: AdvanceMarketOptions,
): Promise<AdvanceMarketResult> {
    const days = Math.max(1, Math.floor(options.days ?? 1));

    const existing = await repo.getState();
    let state = existing ?? await repo.initState(new Date());

    const assets = await repo.listTradeableAssets();

    if (assets.length === 0) {
        // A database that has not been seeded yet. Advancing the clock over an
        // empty market would silently burn simulated days, so hold position and
        // let the caller notice.
        return {
            daysProcessed: 0,
            simTime: state.simTime,
            tickCount: state.tickCount,
            priceChanges: [],
            assetsPriced: 0,
        };
    }

    // Working copy — prices carry forward between days within this call without
    // a round-trip per day.
    let working: MarketAsset[] = assets.map((a) => ({ ...a }));
    let lastUpdates: PriceUpdate[] = [];
    let simTime = new Date(state.simTime);

    for (let day = 0; day < days; day++) {
        simTime = new Date(simTime);
        simTime.setUTCDate(simTime.getUTCDate() + 1);

        const updates = stepMarketDay(working, options.marketSeed, simTime);
        await repo.applyUpdates(updates, simTime);

        const priceBySymbol = new Map(updates.map((u) => [u.assetId, u.newPrice]));
        working = working.map((a) => ({ ...a, currentPrice: priceBySymbol.get(a.id) ?? a.currentPrice }));
        lastUpdates = updates;
    }

    state = { simTime, tickCount: state.tickCount + days };
    await repo.saveState(state);

    return {
        daysProcessed: days,
        simTime,
        tickCount: state.tickCount,
        priceChanges: lastUpdates,
        assetsPriced: working.length,
    };
}
