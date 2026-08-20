/**
 * Simulation Routes (Admin/Worker)
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@fincraft/database';
import {
    STOCKS,
    FD_OPTIONS,
    EVENTS,
    SHOP_ITEMS,
    INDEX_FUND_ASSETS,
    GOLD_ASSETS,
    CRYPTO_ASSETS,
    BOND_ASSETS,
    MUTUAL_FUND_ASSETS,
    ASSET_CATEGORY_MIN_LEVEL,
} from '@fincraft/shared';
import { createRNG, gbmStep, calculateMonthlyInterest, generateEvents } from '@fincraft/simulation';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate } from '../middleware/auth';
import { recordTransaction, updateNetWorth } from '../services/ledger';

const router = Router();

const tickSchema = z.object({
    days: z.number().int().min(1).max(365).default(1),
});

/**
 * POST /api/sim/tick
 * Advance simulation by N days (admin/worker endpoint)
 */
router.post('/tick', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { days } = tickSchema.parse(req.body);

    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { gameState: true },
    });

    if (!user || !user.gameState) {
        throw createError('User or game state not found', 404, 'NOT_FOUND');
    }

    const results: any = {
        daysProcessed: days,
        eventsGenerated: [],
        interestAccrued: 0,
        dividendsReceived: 0,
        priceChanges: [],
        incomeReceived: 0,
    };

    let currentSimTime = new Date(user.gameState.simTime);

    for (let day = 0; day < days; day++) {
        // Advance sim time by 1 day
        currentSimTime.setDate(currentSimTime.getDate() + 1);

        // Create RNG for this day
        const rng = createRNG(user.seed, currentSimTime.toISOString());

        // Update stock prices (daily)
        const assets = await prisma.asset.findMany({
            where: { category: 'stock', isActive: true },
        });

        for (const asset of assets) {
            const z = rng.randomNormal(0, 1);
            const newPrice = gbmStep(asset.currentPrice, asset.drift, asset.volatility, z);

            await prisma.asset.update({
                where: { id: asset.id },
                data: { currentPrice: newPrice },
            });

            await prisma.priceHistory.create({
                data: {
                    assetId: asset.id,
                    price: newPrice,
                    timestamp: currentSimTime,
                },
            });

            if (day === days - 1) {
                results.priceChanges.push({
                    symbol: asset.symbol,
                    oldPrice: asset.currentPrice,
                    newPrice,
                    changePercent: ((newPrice - asset.currentPrice) / asset.currentPrice) * 100,
                });
            }
        }

        // Check for monthly events (on day 1 of each month)
        if (currentSimTime.getDate() === 1) {
            // Monthly income
            const gameState = await prisma.gameState.findUnique({ where: { userId } });
            if (gameState) {
                await recordTransaction({
                    userId,
                    type: 'income',
                    amount: gameState.monthlyIncome,
                    description: 'Monthly income',
                });
                results.incomeReceived += gameState.monthlyIncome;
            }

            // FD interest
            const fdInvestments = await prisma.investment.findMany({
                where: { userId, asset: { category: 'fd' } },
                include: { asset: true },
            });

            for (const fd of fdInvestments) {
                if (fd.principal && fd.asset.apy) {
                    const interest = calculateMonthlyInterest(fd.principal, fd.asset.apy);

                    await recordTransaction({
                        userId,
                        type: 'interest',
                        amount: interest,
                        description: `Interest from ${fd.asset.name}`,
                        assetId: fd.asset.id,
                        investmentId: fd.id,
                    });

                    results.interestAccrued += interest;

                    // Check for maturity
                    if (fd.maturityDate && currentSimTime >= fd.maturityDate && !fd.isMatured) {
                        await prisma.investment.update({
                            where: { id: fd.id },
                            data: { isMatured: true },
                        });
                    }
                }
            }

            // Generate random events
            const playerState = {
                emergencyFundMonths: (gameState?.cash || 0) / (gameState?.monthlyIncome || 1),
                recentCatastrophicCount: 0,
                riskyAssetValue: 0, // Calculate from high-risk investments
            };

            const events = generateEvents(rng, {}, playerState);

            for (const event of events) {
                // Find or create event definition
                let definition = await prisma.eventDefinition.findFirst({
                    where: { name: event.name },
                });

                if (!definition) continue;

                // Record event
                await prisma.occurredEvent.create({
                    data: {
                        userId,
                        definitionId: definition.id,
                        impact: event.impact,
                        occurredAt: currentSimTime,
                    },
                });

                // Apply event impact
                await recordTransaction({
                    userId,
                    type: event.isNegative ? 'event_cost' : 'event_reward',
                    amount: event.impact,
                    description: event.description,
                    eventId: definition.id,
                });

                results.eventsGenerated.push({
                    name: event.name,
                    impact: event.impact,
                });
            }
        }
    }

    // Update net worth
    await updateNetWorth(userId);

    // Update sim time
    await prisma.gameState.update({
        where: { userId },
        data: { simTime: currentSimTime },
    });

    res.json({
        success: true,
        data: results,
    });
}));

/**
 * POST /api/sim/seed
 * Seed the database with initial data (stocks, FDs, events, shop items)
 * Uses findFirst + create/update pattern to avoid transaction requirements
 */
router.post('/seed', asyncHandler(async (req, res) => {
    // Seed stocks
    for (const stock of STOCKS) {
        const existing = await prisma.asset.findFirst({
            where: { symbol: stock.symbol },
        });
        if (existing) {
            await prisma.asset.update({
                where: { id: existing.id },
                data: {
                    name: stock.name,
                    currentPrice: stock.initialPrice,
                    drift: stock.drift,
                    volatility: stock.volatility,
                    riskLevel: stock.riskLevel,
                    description: stock.description,
                    unlockLevel: ASSET_CATEGORY_MIN_LEVEL.stock,
                },
            });
        } else {
            await prisma.asset.create({
                data: {
                    symbol: stock.symbol,
                    name: stock.name,
                    category: 'stock',
                    currentPrice: stock.initialPrice,
                    drift: stock.drift,
                    volatility: stock.volatility,
                    riskLevel: stock.riskLevel,
                    description: stock.description,
                    unlockLevel: ASSET_CATEGORY_MIN_LEVEL.stock,
                },
            });
        }
    }

    // Seed everything that is not a stock or a deposit.
    //
    // These groups existed in the constants but were never written to the
    // database, so levels 5 to 7 had nothing to trade: the market showed only
    // equities, and the "buy an index fund" and "buy a commodity" objectives
    // could not be completed at all.
    const tradeableGroups: { category: string; assets: readonly any[] }[] = [
        { category: 'index_fund', assets: INDEX_FUND_ASSETS },
        { category: 'commodity', assets: GOLD_ASSETS },
        { category: 'crypto', assets: CRYPTO_ASSETS },
        { category: 'bond', assets: BOND_ASSETS },
        { category: 'mutual_fund', assets: MUTUAL_FUND_ASSETS },
    ];

    for (const group of tradeableGroups) {
        for (const asset of group.assets) {
            const payload = {
                name: asset.name,
                category: group.category,
                currentPrice: asset.initialPrice,
                drift: asset.drift,
                volatility: asset.volatility,
                riskLevel: asset.riskLevel,
                description: asset.description,
                managementFee: asset.managementFee ?? null,
                // Kept in step with the curriculum so the market list and the
                // trade endpoint agree about what is locked.
                unlockLevel: ASSET_CATEGORY_MIN_LEVEL[group.category] ?? 1,
            };

            const existing = await prisma.asset.findFirst({ where: { symbol: asset.symbol } });
            if (existing) {
                await prisma.asset.update({ where: { id: existing.id }, data: payload });
            } else {
                await prisma.asset.create({ data: { symbol: asset.symbol, ...payload } });
            }
        }
    }

    // Seed FDs
    for (const fd of FD_OPTIONS) {
        const existing = await prisma.asset.findFirst({
            where: { symbol: fd.symbol },
        });
        if (existing) {
            await prisma.asset.update({
                where: { id: existing.id },
                data: {
                    name: fd.name,
                    apy: fd.apy,
                    minTerm: fd.termMonths,
                    riskLevel: fd.riskLevel,
                    unlockLevel: ASSET_CATEGORY_MIN_LEVEL.fd,
                },
            });
        } else {
            await prisma.asset.create({
                data: {
                    symbol: fd.symbol,
                    name: fd.name,
                    category: 'fd',
                    currentPrice: 0,
                    apy: fd.apy,
                    minTerm: fd.termMonths,
                    riskLevel: fd.riskLevel,
                    unlockLevel: ASSET_CATEGORY_MIN_LEVEL.fd,
                },
            });
        }
    }

    // Seed event definitions
    for (const event of EVENTS) {
        const eventData = event as any;
        const existing = await prisma.eventDefinition.findFirst({
            where: { name: event.name },
        });
        if (existing) {
            await prisma.eventDefinition.update({
                where: { id: existing.id },
                data: {
                    description: event.description,
                    monthlyProbability: event.monthlyProbability,
                    severity: event.severity,
                    impactType: event.impactType,
                    impactMin: eventData.impactMin,
                    impactMax: eventData.impactMax,
                    impactMean: eventData.impactMean,
                    impactStdDev: eventData.impactStdDev,
                    impactPercentage: eventData.impactPercentage,
                    isNegative: event.isNegative,
                    tags: [...event.tags],
                },
            });
        } else {
            await prisma.eventDefinition.create({
                data: {
                    name: event.name,
                    description: event.description,
                    monthlyProbability: event.monthlyProbability,
                    severity: event.severity,
                    impactType: event.impactType,
                    impactMin: eventData.impactMin,
                    impactMax: eventData.impactMax,
                    impactMean: eventData.impactMean,
                    impactStdDev: eventData.impactStdDev,
                    impactPercentage: eventData.impactPercentage,
                    isNegative: event.isNegative,
                    tags: [...event.tags],
                },
            });
        }
    }

    // Seed shop items
    for (const item of SHOP_ITEMS) {
        const existing = await prisma.shopItem.findFirst({
            where: { name: item.name },
        });
        if (existing) {
            await prisma.shopItem.update({
                where: { id: existing.id },
                data: {
                    price: item.price,
                    currency: ((item as any).currency ?? 'coins') as any,
                    category: item.category as any,
                    xpReward: item.xpReward,
                    minLevel: item.minLevel,
                    passiveIncome: (item as any).passiveIncome,
                    description: (item as any).description
                        ?? `${item.category} item - ${item.name}`,
                },
            });
        } else {
            await prisma.shopItem.create({
                data: {
                    name: item.name,
                    description: (item as any).description
                        ?? `${item.category} item - ${item.name}`,
                    price: item.price,
                    currency: ((item as any).currency ?? 'coins') as any,
                    category: item.category as any,
                    xpReward: item.xpReward,
                    minLevel: item.minLevel,
                    passiveIncome: (item as any).passiveIncome,
                },
            });
        }
    }

    res.json({
        success: true,
        data: {
            stocks: STOCKS.length,
            fds: FD_OPTIONS.length,
            events: EVENTS.length,
            shopItems: SHOP_ITEMS.length,
        },
    });
}));

export default router;
