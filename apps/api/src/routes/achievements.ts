/**
 * Achievements — evaluate the catalogue against the player's real history and
 * award gems for anything newly earned.
 *
 * The rules live in @fincraft/shared so the client can render the same catalogue
 * (names, hints, tiers) without duplicating them, but the evaluation runs here:
 * the client must never be able to claim its own rewards.
 */

import { Router } from 'express';
import { prisma } from '@fincraft/database';
import {
    ACHIEVEMENTS, evaluateAchievements, getAchievement, type AchievementContext,
} from '@fincraft/shared';
import { authenticate } from '../middleware/auth';
import { asyncHandler, createError } from '../middleware/error-handler';

const router = Router();

/** Gather the facts the catalogue rules run against. */
async function buildContext(userId: string): Promise<AchievementContext> {
    const [gameState, investments, buys, panicSells, events] = await Promise.all([
        prisma.gameState.findUnique({ where: { userId } }),
        prisma.investment.findMany({
            where: { userId },
            include: { asset: { select: { category: true } } },
        }),
        prisma.transaction.count({ where: { userId, type: 'invest_buy' } }),
        // A panic sell is recorded with the fee type alongside the sale, so the
        // fee rows are the reliable signal that the player bailed out early.
        prisma.transaction.count({ where: { userId, type: 'fee' } }),
        prisma.occurredEvent.count({ where: { userId } }),
    ]);

    if (!gameState) throw createError('Game state not found', 404, 'STATE_NOT_FOUND');

    const stocks = investments.filter((i) => i.asset?.category === 'stock' && i.quantity > 0);
    const maturedFDs = investments.filter((i) => i.isMatured).length;

    return {
        level: gameState.level,
        quizStreak: gameState.quizStreak,
        cash: gameState.cash,
        netWorth: gameState.netWorth,
        distinctStocks: stocks.length,
        maturedFDs,
        panicSells,
        stockBuys: buys,
        eventsWeathered: events,
    };
}

/**
 * GET /api/achievements
 * The full catalogue, each entry marked earned or not. Newly satisfied ones are
 * unlocked and their gems credited as a side effect of asking, so the player
 * never has to remember to claim.
 */
router.get('/', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const ctx = await buildContext(userId);
    const satisfied = evaluateAchievements(ctx);

    const already = await prisma.unlockedAchievement.findMany({ where: { userId } });
    const alreadyIds = new Set(already.map((a) => a.achievementId));

    const newlyEarned = satisfied.filter((id) => !alreadyIds.has(id));

    let gemsAwarded = 0;
    for (const id of newlyEarned) {
        const meta = getAchievement(id);
        if (!meta) continue;
        // The unique index on (userId, achievementId) is what actually prevents a
        // double award if two requests race; skip anything that loses that race.
        try {
            await prisma.unlockedAchievement.create({
                data: { userId, achievementId: id, gemsAwarded: meta.gems },
            });
            gemsAwarded += meta.gems;
        } catch {
            continue;
        }
    }

    if (gemsAwarded > 0) {
        await prisma.gameState.update({
            where: { userId },
            data: { gems: { increment: gemsAwarded } },
        });
    }

    const unlockedIds = new Set(already.map((a) => a.achievementId).concat(newlyEarned));
    const unlockedAt = new Map(already.map((a) => [a.achievementId, a.unlockedAt]));

    res.json({
        success: true,
        data: {
            achievements: ACHIEVEMENTS.map(({ rule: _rule, ...meta }) => ({
                ...meta,
                earned: unlockedIds.has(meta.id),
                unlockedAt: unlockedAt.get(meta.id) ?? null,
                justEarned: newlyEarned.includes(meta.id),
            })),
            earnedCount: unlockedIds.size,
            total: ACHIEVEMENTS.length,
            gemsAwarded,
        },
    });
}));

export default router;
