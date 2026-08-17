/**
 * Simulation routes — admin / development.
 *
 * TWO CHANGES FROM THE ORIGINAL
 * -----------------------------
 * 1. `/tick` no longer steps prices itself. It used to run its own GBM loop over
 *    `category: 'stock'` only, while the worker looped all five tradeable
 *    categories — so the endpoint and the worker disagreed about what a
 *    simulated day was. Both now call `advanceMarket`, so there is one answer.
 *
 * 2. `/seed` inserts every asset class. `GOLD_ASSETS`, `CRYPTO_ASSETS`,
 *    `BOND_ASSETS` and `MUTUAL_FUND_ASSETS` were defined in constants and never
 *    written, and `unlockLevel` was never set — so every asset defaulted to
 *    level 1 and the entire gating system was silently off.
 */

import { Router } from 'express';
import { z } from 'zod';
import {
    prisma,
    prismaMarketRepo,
    recordTransaction,
    tryRecordTransaction,
    updateNetWorth,
    reconcile,
} from '@fincraft/database';
import {
    STOCKS,
    GOLD_ASSETS,
    CRYPTO_ASSETS,
    BOND_ASSETS,
    MUTUAL_FUND_ASSETS,
    FD_OPTIONS,
    EVENTS,
    SHOP_ITEMS,
    GAME_CONFIG,
    unlockStageFor,
} from '@fincraft/shared';
import { createRNG, calculateMonthlyInterest, generateEvents, advanceMarket } from '@fincraft/simulation';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate } from '../middleware/auth';

const router = Router();

/** Must match the worker's seed, or the two would generate different markets. */
const MARKET_SEED = process.env.MARKET_SEED || 'fincraft-market-v1';

const tickSchema = z.object({
    days: z.number().int().min(1).max(365).default(1),
});

/**
 * POST /api/sim/tick
 * Advance the shared market and the calling user's personal calendar by N days.
 * Development convenience — in production the worker owns the clock.
 */
router.post('/tick', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { days } = tickSchema.parse(req.body);

    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { gameState: true },
    });

    if (!user?.gameState) {
        throw createError('User or game state not found', 404, 'NOT_FOUND');
    }

    // 1. The market moves once for everyone, through the same code path the
    //    worker uses.
    const market = await advanceMarket(prismaMarketRepo(), { days, marketSeed: MARKET_SEED });

    // 2. Then this user's own calendar.
    const results = {
        daysProcessed: days,
        eventsGenerated: [] as { name: string; impact: number; applied: boolean }[],
        interestAccrued: 0,
        incomeReceived: 0,
        marketSimTime: market.simTime.toISOString(),
        assetsPriced: market.assetsPriced,
        priceChanges: market.priceChanges.map((p) => ({
            symbol: p.symbol,
            oldPrice: p.oldPrice,
            newPrice: p.newPrice,
            changePercent: p.changePercent,
        })),
    };

    let simTime = new Date(user.gameState.simTime);

    for (let day = 0; day < days; day++) {
        simTime = new Date(simTime);
        simTime.setUTCDate(simTime.getUTCDate() + 1);

        const rng = createRNG(user.seed, simTime.toISOString());

        if (simTime.getUTCDate() === 1) {
            const state = await prisma.gameState.findUnique({ where: { userId } });
            if (state && state.monthlyIncome > 0) {
                await recordTransaction({
                    userId,
                    type: 'income',
                    amount: state.monthlyIncome,
                    description: 'Monthly income',
                });
                results.incomeReceived += state.monthlyIncome;
            }

            const deposits = await prisma.investment.findMany({
                where: { userId, asset: { category: 'fd' }, principal: { gt: 0 }, isMatured: false },
                include: { asset: true },
            });

            for (const fd of deposits) {
                if (!fd.principal || !fd.asset.apy) continue;

                const interest = calculateMonthlyInterest(fd.principal, fd.asset.apy);
                if (interest > 0) {
                    await recordTransaction({
                        userId,
                        type: 'interest',
                        amount: interest,
                        description: `Interest from ${fd.asset.name}`,
                        assetId: fd.asset.id,
                        investmentId: fd.id,
                    });
                    results.interestAccrued += interest;
                }

                if (fd.maturityDate && simTime >= fd.maturityDate) {
                    await prisma.investment.update({ where: { id: fd.id }, data: { isMatured: true } });
                }
            }
        }

        const state = await prisma.gameState.findUnique({ where: { userId } });
        const events = generateEvents(rng, { probabilityMultiplier: 1 / 30 }, {
            emergencyFundMonths: (state?.cash ?? 0) / Math.max(1, state?.monthlyIncome ?? 1),
            recentCatastrophicCount: 0,
            riskyAssetValue: 0,
        });

        for (const event of events) {
            const definition = await prisma.eventDefinition.findFirst({ where: { name: event.name } });
            if (!definition) continue;

            const applied = await tryRecordTransaction({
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
                    impact: applied ? event.impact : 0,
                    occurredAt: simTime,
                    wasHandled: applied !== null,
                },
            });

            results.eventsGenerated.push({
                name: event.name,
                impact: event.impact,
                applied: applied !== null,
            });
        }
    }

    await prisma.gameState.update({ where: { userId }, data: { simTime } });
    await updateNetWorth(userId);

    res.json({ success: true, data: results });
}));

/**
 * GET /api/sim/reconcile
 * Assert the ledger invariant for the calling user: does stored cash equal the
 * sum of their transactions, plus the cash they were created with?
 *
 * This is the check that would have caught the original bugs immediately — the
 * Job Center showing a reward it never paid, the Style Studio taking no money.
 */
router.get('/reconcile', authenticate, asyncHandler(async (req, res) => {
    const result = await reconcile(req.user!.id, GAME_CONFIG.STARTING_CASH);
    res.json({ success: true, data: result });
}));

/**
 * POST /api/sim/seed
 * Idempotent content seed: assets, FDs, event definitions, shop items.
 * Uses findFirst + create/update rather than upsert so it works without the
 * transaction support upsert-by-compound-key would need.
 */
router.post('/seed', asyncHandler(async (req, res) => {
    // ---- Tradeable assets, all five categories ----
    const tradeables = [
        ...STOCKS,
        ...GOLD_ASSETS,
        ...CRYPTO_ASSETS,
        ...BOND_ASSETS,
        ...MUTUAL_FUND_ASSETS,
    ];

    for (const asset of tradeables) {
        const managementFee = 'managementFee' in asset ? asset.managementFee : undefined;

        const data = {
            name: asset.name,
            category: asset.category,
            currentPrice: asset.initialPrice,
            drift: asset.drift,
            volatility: asset.volatility,
            riskLevel: asset.riskLevel,
            description: asset.description,
            // Both gates are written (dual-write). Reads still use unlockLevel
            // until GameState gains a `stage` column — see the note on
            // Asset.unlockStage in schema.prisma.
            unlockLevel: asset.unlockLevel,
            unlockStage: unlockStageFor(asset.symbol, asset.category),
            managementFee,
        };

        const existing = await prisma.asset.findFirst({ where: { symbol: asset.symbol } });
        if (existing) {
            // currentPrice is deliberately NOT reset on re-seed: doing so would
            // rewind a live market and invalidate every player's cost basis.
            const { currentPrice, ...rest } = data;
            await prisma.asset.update({ where: { id: existing.id }, data: rest });
        } else {
            await prisma.asset.create({ data: { symbol: asset.symbol, ...data } });
        }
    }

    // ---- Fixed deposits ----
    for (const fd of FD_OPTIONS) {
        const data = {
            name: fd.name,
            apy: fd.apy,
            minTerm: fd.termMonths,
            riskLevel: fd.riskLevel,
            unlockLevel: 1,
            unlockStage: unlockStageFor(fd.symbol, 'fd'),
        };

        const existing = await prisma.asset.findFirst({ where: { symbol: fd.symbol } });
        if (existing) {
            await prisma.asset.update({ where: { id: existing.id }, data });
        } else {
            await prisma.asset.create({
                data: { symbol: fd.symbol, category: 'fd', currentPrice: 0, ...data },
            });
        }
    }

    // ---- Event definitions ----
    for (const event of EVENTS) {
        const e = event as typeof event & {
            impactMin?: number; impactMax?: number;
            impactMean?: number; impactStdDev?: number; impactPercentage?: number;
        };

        const data = {
            description: event.description,
            monthlyProbability: event.monthlyProbability,
            severity: event.severity,
            impactType: event.impactType,
            impactMin: e.impactMin,
            impactMax: e.impactMax,
            impactMean: e.impactMean,
            impactStdDev: e.impactStdDev,
            impactPercentage: e.impactPercentage,
            isNegative: event.isNegative,
            tags: [...event.tags],
        };

        const existing = await prisma.eventDefinition.findFirst({ where: { name: event.name } });
        if (existing) {
            await prisma.eventDefinition.update({ where: { id: existing.id }, data });
        } else {
            await prisma.eventDefinition.create({ data: { name: event.name, ...data } });
        }
    }

    // ---- Shop items (properties / badges / boosts). Avatar cosmetics are NOT
    //      here: they drive procedural 3D geometry, so they live in code
    //      (packages/shared/src/cosmetics.ts) and are served by /api/cosmetics. ----
    for (const item of SHOP_ITEMS) {
        const passiveIncome = 'passiveIncome' in item ? item.passiveIncome : undefined;

        const data = {
            description: `${item.category} item - ${item.name}`,
            price: item.price,
            category: item.category as never,
            xpReward: item.xpReward,
            minLevel: item.minLevel,
            passiveIncome,
        };

        const existing = await prisma.shopItem.findFirst({ where: { name: item.name } });
        if (existing) {
            await prisma.shopItem.update({ where: { id: existing.id }, data });
        } else {
            await prisma.shopItem.create({ data: { name: item.name, ...data } });
        }
    }

    res.json({
        success: true,
        data: {
            tradeableAssets: tradeables.length,
            fixedDeposits: FD_OPTIONS.length,
            eventDefinitions: EVENTS.length,
            shopItems: SHOP_ITEMS.length,
        },
    });
}));

export default router;
