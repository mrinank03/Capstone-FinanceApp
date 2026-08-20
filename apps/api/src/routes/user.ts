/**
 * User Routes
 */

import { Router } from 'express';
import { prisma } from '@fincraft/database';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireParent } from '../middleware/auth';

const router = Router();

/**
 * GET /api/user/me
 * Get current user profile with game state
 */
router.get('/me', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
            gameState: true,
        },
    });

    if (!user) {
        throw createError('User not found', 404, 'USER_NOT_FOUND');
    }

    // Daily active tracking
    if (user.gameState) {
        const now = new Date();
        const lastActive = user.gameState.lastActiveDate;
        
        let shouldUpdate = false;
        let newActiveDays = user.gameState.activeDays;
        
        if (!lastActive) {
            shouldUpdate = true;
            newActiveDays = 1;
        } else {
            // Check if lastActive was a different day (UTC)
            const lastActiveStr = lastActive.toISOString().split('T')[0];
            const nowStr = now.toISOString().split('T')[0];
            
            if (lastActiveStr !== nowStr) {
                shouldUpdate = true;
                newActiveDays += 1;
                // Note: Quiz streak logic would typically go here too
            }
        }
        
        if (shouldUpdate) {
            await prisma.gameState.update({
                where: { id: user.gameState.id },
                data: {
                    activeDays: newActiveDays,
                    lastActiveDate: now
                }
            });
            user.gameState.activeDays = newActiveDays;
            user.gameState.lastActiveDate = now;
        }
    }

    res.json({
        success: true,
        data: {
            id: user.id,
            email: user.email,
            displayName: user.displayName,
            role: user.role,
            ageBracket: user.ageBracket,
            consentGiven: user.consentGiven,
            timezone: user.timezone,
            createdAt: user.createdAt,
            gameState: user.gameState ? {
                simTime: user.gameState.simTime,
                cash: user.gameState.cash,
                gems: user.gameState.gems,
                netWorth: user.gameState.netWorth,
                monthlyIncome: user.gameState.monthlyIncome,
                xp: user.gameState.xp,
                level: user.gameState.level,
                hearts: user.gameState.hearts,
                quizStreak: user.gameState.quizStreak,
                activeDays: user.gameState.activeDays,
                financeLevel: user.gameState.financeLevel,
                savings: user.gameState.savings,
                interestEarned: user.gameState.interestEarned,
                creditCardBalance: user.gameState.creditCardBalance,
                monthlyExpenses: user.gameState.monthlyExpenses,
                simDay: user.gameState.simDay,
            } : null,
        },
    });
}));

/**
 * POST /api/user/heartbeat
 *
 * Marks the player as present. The worker uses lastSeenAt to decide whether a
 * player is online — online time runs at one in-game day per real minute, away
 * time at a tenth of that — so without this the simulation would treat an
 * active session as an absence.
 */
router.post('/heartbeat', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const state = await prisma.gameState.findUnique({ where: { userId } });
    if (!state) throw createError('Game state not found', 404, 'STATE_NOT_FOUND');

    await prisma.gameState.update({
        where: { userId },
        data: { lastSeenAt: new Date() },
    });

    res.json({ success: true, data: { simTime: state.simTime, simDay: state.simDay } });
}));

/**
 * GET /api/user/away
 *
 * What happened while the player was gone. Assembled from the ledger rather than
 * from a stored summary, so it cannot disagree with the transactions the player
 * can go and read.
 */
router.get('/away', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const state = await prisma.gameState.findUnique({ where: { userId } });
    if (!state) throw createError('Game state not found', 404, 'STATE_NOT_FOUND');

    const since = state.lastSeenAt;
    const awayMs = Date.now() - since.getTime();

    // Under a couple of minutes is a page reload, not an absence.
    if (awayMs < 2 * 60 * 1000) {
        return res.json({ success: true, data: { wasAway: false } });
    }

    const transactions = await prisma.transaction.findMany({
        where: { userId, timestamp: { gt: since } },
        orderBy: { timestamp: 'asc' },
    });

    const byType = new Map<string, { total: number; count: number }>();
    for (const tx of transactions) {
        const entry = byType.get(tx.type) ?? { total: 0, count: 0 };
        entry.total += tx.amount;
        entry.count += 1;
        byType.set(tx.type, entry);
    }

    res.json({
        success: true,
        data: {
            wasAway: true,
            awayMinutes: Math.round(awayMs / 60000),
            since,
            netChange: transactions.reduce((sum, tx) => sum + tx.amount, 0),
            lines: [...byType.entries()]
                .map(([type, v]) => ({ type, total: v.total, count: v.count }))
                .sort((a, b) => Math.abs(b.total) - Math.abs(a.total)),
        },
    });
}));

/**
 * GET /api/user/:id/state
 * Get user game state (for replay/debugging)
 */
router.get('/:id/state', authenticate, asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { replay } = req.query;

    // Only allow users to see their own state, or parents to see their children
    const currentUserId = req.user!.id;

    if (id !== currentUserId) {
        // Check if parent viewing child
        if (req.user!.role === 'parent') {
            const child = await prisma.user.findFirst({
                where: { id, parentId: currentUserId },
            });
            if (!child) {
                throw createError('Not authorized to view this user', 403, 'FORBIDDEN');
            }
        } else {
            throw createError('Not authorized to view this user', 403, 'FORBIDDEN');
        }
    }

    const gameState = await prisma.gameState.findUnique({
        where: { userId: id },
    });

    if (!gameState) {
        throw createError('Game state not found', 404, 'STATE_NOT_FOUND');
    }

    // If replay mode, include seed and ledger
    let replayData: { seed: string | undefined; ledger: any[] } | null = null;
    if (replay === 'true') {
        const user = await prisma.user.findUnique({
            where: { id },
            select: { seed: true },
        });

        const transactions = await prisma.transaction.findMany({
            where: { userId: id },
            orderBy: { timestamp: 'asc' },
        });

        replayData = {
            seed: user?.seed,
            ledger: transactions,
        };
    }

    res.json({
        success: true,
        data: {
            gameState,
            replay: replayData,
        },
    });
}));

/**
 * GET /api/user/children
 * Parent: get list of linked children
 */
router.get('/children', authenticate, requireParent, asyncHandler(async (req, res) => {
    const parentId = req.user!.id;

    const children = await prisma.user.findMany({
        where: { parentId },
        include: {
            gameState: {
                select: {
                    level: true,
                    netWorth: true,
                    cash: true,
                },
            },
        },
    });

    res.json({
        success: true,
        data: children.map(child => ({
            id: child.id,
            displayName: child.displayName,
            email: child.email,
            ageBracket: child.ageBracket,
            consentGiven: child.consentGiven,
            level: child.gameState?.level || 1,
            netWorth: child.gameState?.netWorth || 0,
        })),
    });
}));

/**
 * DELETE /api/user/:id
 * Delete user (right to be forgotten)
 */
router.delete('/:id', authenticate, asyncHandler(async (req, res) => {
    const { id } = req.params;
    const currentUserId = req.user!.id;

    // Only allow self-deletion or parent deleting child
    if (id !== currentUserId) {
        if (req.user!.role === 'parent') {
            const child = await prisma.user.findFirst({
                where: { id, parentId: currentUserId },
            });
            if (!child) {
                throw createError('Not authorized to delete this user', 403, 'FORBIDDEN');
            }
        } else {
            throw createError('Not authorized to delete this user', 403, 'FORBIDDEN');
        }
    }

    // Delete user and all related data (cascades)
    await prisma.user.delete({
        where: { id },
    });

    res.json({
        success: true,
        message: 'User and all data deleted',
    });
}));

export default router;
