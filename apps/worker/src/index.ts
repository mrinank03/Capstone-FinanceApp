/**
 * FinCraft Background Worker
 * 
 * Runs simulation ticks, processes events, and handles scheduled tasks.
 */

import dotenv from 'dotenv';
import path from 'path';

// Load .env from project root
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
import { prisma } from '@fincraft/database';
import { GAME_CONFIG } from '@fincraft/shared';
import { createRNG, gbmStep, calculateMonthlyInterest, generateEvents } from '@fincraft/simulation';

// Configuration. The default matches REAL_MINUTES_PER_DAY in @fincraft/shared,
// which is what the HUD clock counts down against — change one and change both or
// the displayed payday will drift from the real one.
const SIM_MINUTES_PER_DAY = parseInt(process.env.SIM_MINUTES_PER_DAY || '5');
const TICK_INTERVAL_MS = SIM_MINUTES_PER_DAY * 60 * 1000; // Convert to milliseconds

console.log('🚀 FinCraft Worker starting...');
console.log(`⏱️  Tick interval: ${SIM_MINUTES_PER_DAY} minutes per in-game day`);

/**
 * Process a single tick for a user
 */
async function processUserTick(userId: string): Promise<void> {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { gameState: true },
    });

    if (!user || !user.gameState) {
        return;
    }

    const currentSimTime = new Date(user.gameState.simTime);
    currentSimTime.setDate(currentSimTime.getDate() + 1);

    const rng = createRNG(user.seed, currentSimTime.toISOString());

    // Update prices for all GBM-based asset categories
    const tradeableAssets = await prisma.asset.findMany({
        where: {
            category: { in: ['stock', 'commodity', 'crypto', 'bond', 'mutual_fund'] },
            isActive: true,
        },
    });

    for (const stock of tradeableAssets) {
        const z = rng.randomNormal(0, 1);
        const newPrice = gbmStep(stock.currentPrice, stock.drift, stock.volatility, z);

        await prisma.asset.update({
            where: { id: stock.id },
            data: { currentPrice: newPrice },
        });

        await prisma.priceHistory.create({
            data: {
                assetId: stock.id,
                price: newPrice,
                timestamp: currentSimTime,
            },
        });
    }

    // Daily wage. monthlyIncome stays the headline figure the shop and property
    // rents are expressed in; this pays a thirtieth of it each in-game day so a
    // payday arrives every 48 real minutes instead of every 24 real hours.
    const dailyIncome = Math.round(user.gameState.monthlyIncome / 30);
    // Tracks the balance as this tick credits things, so each transaction row
    // records a balanceAfter that matches what actually happened.
    let runningCash = user.gameState.cash;

    if (dailyIncome > 0) {
        runningCash += dailyIncome;

        await prisma.transaction.create({
            data: {
                userId,
                type: 'income',
                amount: dailyIncome,
                balanceAfter: runningCash,
                description: 'Daily income',
            },
        });

        await prisma.gameState.update({
            where: { userId },
            data: { cash: runningCash },
        });
    }

    // Monthly processing (day 1 of month) — interest and anything else that only
    // makes sense on a monthly cadence.
    if (currentSimTime.getDate() === 1) {
        // Process FD interest
        const fds = await prisma.investment.findMany({
            where: {
                userId,
                asset: { category: 'fd' },
                principal: { gt: 0 },
                isMatured: false,
            },
            include: { asset: true },
        });

        let totalInterest = 0;
        for (const fd of fds) {
            if (fd.principal && fd.asset.apy) {
                const interest = calculateMonthlyInterest(fd.principal, fd.asset.apy);
                totalInterest += interest;

                await prisma.transaction.create({
                    data: {
                        userId,
                        type: 'interest',
                        amount: interest,
                        balanceAfter: runningCash + totalInterest,
                        description: `Interest from ${fd.asset.name}`,
                        assetId: fd.asset.id,
                        investmentId: fd.id,
                    },
                });

                // Check maturity
                if (fd.maturityDate && currentSimTime >= fd.maturityDate) {
                    await prisma.investment.update({
                        where: { id: fd.id },
                        data: { isMatured: true },
                    });
                }
            }
        }

        if (totalInterest > 0) {
            runningCash += totalInterest;
            await prisma.gameState.update({
                where: { userId },
                data: { cash: { increment: totalInterest } },
            });
        }

    }

    // Generate random events every tick (daily probability = monthly / 30)
    const playerState = {
        emergencyFundMonths: user.gameState.cash / Math.max(1, user.gameState.monthlyIncome),
        recentCatastrophicCount: 0,
        riskyAssetValue: 0,
    };

    const events = generateEvents(rng, { probabilityMultiplier: 1 / 30 }, playerState);

    for (const event of events) {
        const definition = await prisma.eventDefinition.findFirst({
            where: { name: event.name },
        });

        if (definition) {
            // Reload latest cash balance in case previous event already mutated it
            const freshState = await prisma.gameState.findUnique({
                where: { userId },
                select: { cash: true },
            });
            const currentCash = freshState?.cash ?? user.gameState.cash;
            const newBalance = currentCash + event.impact;

            await prisma.occurredEvent.create({
                data: {
                    userId,
                    definitionId: definition.id,
                    impact: event.impact,
                    occurredAt: currentSimTime,
                },
            });

            await prisma.transaction.create({
                data: {
                    userId,
                    type: event.isNegative ? 'event_cost' : 'event_reward',
                    amount: event.impact,
                    balanceAfter: Math.max(0, newBalance),
                    description: event.description,
                    eventId: definition.id,
                },
            });

            await prisma.gameState.update({
                where: { userId },
                data: { cash: Math.max(0, newBalance) },
            });
        } else {
            // Event definition missing — log without crashing
            console.warn(`[worker] No EventDefinition for event name: "${event.name}". Skipping.`);
        }
    }

    // Reset hearts at midnight (user timezone would require more complex logic)
    const now = new Date();
    const lastReset = user.gameState.lastHeartsReset;
    if (now.toDateString() !== lastReset.toDateString()) {
        await prisma.gameState.update({
            where: { userId },
            data: {
                hearts: GAME_CONFIG.HEARTS_PER_DAY,
                lastHeartsReset: now,
            },
        });
    }

    // Recalculate level based on XP (using progressive thresholds)
    const currentXP = user.gameState.xp;
    let calculatedLevel = 1;
    let cumulativeXP = 0;

    // Progressive XP thresholds: L2=100, L3=300, L4=600, L5=1000, etc.
    for (let level = 2; level <= GAME_CONFIG.MAX_LEVEL; level++) {
        const xpNeededForLevel = (level - 1) * 100;
        cumulativeXP += xpNeededForLevel;

        if (currentXP >= cumulativeXP) {
            calculatedLevel = level;
        } else {
            break;
        }
    }

    // Update level if it changed
    if (calculatedLevel !== user.gameState.level) {
        await prisma.gameState.update({
            where: { userId },
            data: { level: calculatedLevel },
        });
    }

    // Update simulation time
    await prisma.gameState.update({
        where: { userId },
        data: { simTime: currentSimTime },
    });
}

/**
 * Main tick loop - processes all users
 */
async function runTick(): Promise<void> {
    console.log(`⏰ Running tick at ${new Date().toISOString()}`);

    try {
        // Get all users with game states
        const users = await prisma.user.findMany({
            where: {
                role: 'child',
                consentGiven: true,
                gameState: { isNot: null },
            },
            select: { id: true },
        });

        console.log(`📊 Processing ${users.length} users`);

        for (const user of users) {
            try {
                await processUserTick(user.id);
            } catch (error) {
                console.error(`Error processing user ${user.id}:`, error);
            }
        }

        console.log('✅ Tick complete');
    } catch (error) {
        console.error('Failed to run tick:', error);
    }
}

/**
 * Start the worker
 */
async function main(): Promise<void> {
    console.log('🔄 Worker initialized');

    // Run initial tick
    await runTick();

    // Align ticks to wall-clock day boundaries rather than to worker start time.
    // The HUD counts down to those same boundaries (msUntilNextDay in
    // @fincraft/shared), so anchoring here is what makes the displayed payday the
    // real one — a plain setInterval from startup would drift by however long the
    // worker happened to boot after them.
    const msToBoundary = TICK_INTERVAL_MS - (Date.now() % TICK_INTERVAL_MS);
    setTimeout(() => {
        runTick().catch(console.error);
        setInterval(runTick, TICK_INTERVAL_MS);
    }, msToBoundary);

    console.log(`📅 Ticking every ${SIM_MINUTES_PER_DAY} minutes, aligned to wall clock`);
    console.log(`⏭️  First aligned tick in ${Math.round(msToBoundary / 1000)}s`);
}

// Handle shutdown
process.on('SIGTERM', async () => {
    console.log('Shutting down worker...');
    await prisma.$disconnect();
    process.exit(0);
});

main().catch(console.error);
