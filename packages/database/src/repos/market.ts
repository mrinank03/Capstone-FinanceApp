/**
 * Prisma adapter for the market repository port.
 *
 * The port lives in `@fincraft/simulation` (which stays free of any database
 * import); the adapter lives here, next to the Prisma client that it wraps. Both
 * the worker and the API construct this and hand it to `advanceMarket`, so the
 * two can never drift apart on what advancing a day means.
 */

import type {
    MarketRepo,
    MarketAsset,
    MarketStateSnapshot,
    PriceUpdate,
} from '@fincraft/simulation';
import { TRADEABLE_CATEGORIES } from '@fincraft/simulation';
import { prisma } from '../index';

const GLOBAL_KEY = 'global';

/** Candle timeframe written by the daily runner. Matches CandleData's default. */
export const DAILY_TIMEFRAME = '1d';

export function prismaMarketRepo(): MarketRepo {
    return {
        async getState(): Promise<MarketStateSnapshot | null> {
            const state = await prisma.marketState.findUnique({ where: { key: GLOBAL_KEY } });
            return state ? { simTime: state.simTime, tickCount: state.tickCount } : null;
        },

        async initState(simTime: Date): Promise<MarketStateSnapshot> {
            const state = await prisma.marketState.create({
                data: { key: GLOBAL_KEY, simTime, lastTickAt: new Date(), tickCount: 0 },
            });
            return { simTime: state.simTime, tickCount: state.tickCount };
        },

        async saveState(state: MarketStateSnapshot): Promise<void> {
            await prisma.marketState.update({
                where: { key: GLOBAL_KEY },
                data: { simTime: state.simTime, tickCount: state.tickCount, lastTickAt: new Date() },
            });
        },

        async listTradeableAssets(): Promise<MarketAsset[]> {
            const assets = await prisma.asset.findMany({
                where: {
                    category: { in: [...TRADEABLE_CATEGORIES] },
                    isActive: true,
                },
                select: { id: true, symbol: true, currentPrice: true, drift: true, volatility: true },
            });
            return assets;
        },

        async applyUpdates(updates: readonly PriceUpdate[], simTime: Date): Promise<void> {
            // Sequential rather than one interactive transaction. A day touches
            // 3 writes per asset across ~25 assets, which is a lot to hold open
            // against Mongo's transaction lifetime, and a partially applied day
            // is harmless: the next tick continues from whatever prices landed,
            // and the candle upsert below makes a repeat idempotent.
            for (const update of updates) {
                await prisma.asset.update({
                    where: { id: update.assetId },
                    data: { currentPrice: update.newPrice },
                });

                await prisma.priceHistory.create({
                    data: {
                        assetId: update.assetId,
                        price: update.newPrice,
                        timestamp: simTime,
                    },
                });

                // upsert, not create: re-running a day (Demo Mode, a restarted
                // worker) must not leave two candles on one date, and the model
                // has a unique index on (assetId, timeframe, timestamp).
                await prisma.candleData.upsert({
                    where: {
                        assetId_timeframe_timestamp: {
                            assetId: update.assetId,
                            timeframe: DAILY_TIMEFRAME,
                            timestamp: simTime,
                        },
                    },
                    update: {
                        open: update.candle.open,
                        high: update.candle.high,
                        low: update.candle.low,
                        close: update.candle.close,
                    },
                    create: {
                        assetId: update.assetId,
                        timeframe: DAILY_TIMEFRAME,
                        timestamp: simTime,
                        open: update.candle.open,
                        high: update.candle.high,
                        low: update.candle.low,
                        close: update.candle.close,
                        volume: 0,
                    },
                });
            }
        },
    };
}
