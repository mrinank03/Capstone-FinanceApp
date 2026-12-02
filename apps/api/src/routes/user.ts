/**
 * User Routes
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@fincraft/database';
import { ACHIEVEMENTS, getLevel, TUTORIAL_REWARD, TUTORIAL_MAX_STEP, calendarMonthKey, MONTHLY_QUIZ_MIN_LEVEL } from '@fincraft/shared';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireParent } from '../middleware/auth';
import { markDialogueSeen } from '../services/progression';
import { salaryPayslip } from './career';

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
                // This calendar month's salary is waiting at the Job Centre (see routes/career.ts).
                // The latest month's salary credited (by the worker on the 1st), for
                // the "salary credited" toast: it shows when this month key changes.
                salaryPaidMonth: user.gameState.salaryPaidMonth,
                lastPayslip: salaryPayslip(user.gameState.monthlyIncome),
                tutorialStep: user.gameState.tutorialStep,
                tutorialDone: user.gameState.tutorialDoneAt != null,
                // Cars bought at the dealership; the client keeps only which is equipped.
                ownedVehicles: user.gameState.ownedVehicles,
                // A newly filed tax return the player has not opened (phone notification).
                taxNoticeId: user.gameState.taxNoticeId,
                taxDue: user.gameState.taxDue,
            } : null,
        },
    });
}));

/**
 * GET /api/user/profile
 *
 * Everything the player-card panel shows, in one request. Net worth is worked
 * out here from live balances rather than read from GameState.netWorth, which
 * nothing keeps current as prices move and interest lands.
 */
router.get('/profile', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const [user, investments, properties, loans, achievements, quests, jobs] = await Promise.all([
        prisma.user.findUnique({ where: { id: userId }, include: { gameState: true } }),
        prisma.investment.findMany({ where: { userId }, include: { asset: true } }),
        prisma.property.findMany({ where: { userId }, select: { currentValue: true } }),
        prisma.loan.findMany({ where: { userId, isClosed: false }, select: { outstanding: true } }),
        prisma.unlockedAchievement.count({ where: { userId } }),
        prisma.completedQuest.count({ where: { userId } }),
        prisma.jobRun.count({ where: { userId } }),
    ]);

    if (!user?.gameState) throw createError('User not found', 404, 'USER_NOT_FOUND');
    const gs = user.gameState;

    // Same valuation rule as /api/portfolio: deposits at principal, anything
    // traded at quantity x current price.
    const investmentValue = investments.reduce(
        (sum, inv) =>
            sum + (inv.asset.category === 'fd'
                ? inv.principal ?? 0
                : Math.round(inv.quantity * inv.asset.currentPrice)),
        0
    );
    const propertyValue = properties.reduce((sum, p) => sum + p.currentValue, 0);
    const debt = loans.reduce((sum, l) => sum + l.outstanding, 0) + gs.creditCardBalance;

    const level = getLevel(gs.financeLevel);

    res.json({
        success: true,
        data: {
            id: user.id,
            displayName: user.displayName,
            email: user.email,
            avatar: user.avatar,
            role: user.role,
            ageBracket: user.ageBracket,
            memberSince: user.createdAt,
            progress: {
                financeLevel: gs.financeLevel,
                levelName: level.name,
                levelsPassed: gs.passedQuizLevels?.length ?? 0,
                xp: gs.xp,
                xpLevel: gs.level,
                achievements,
                achievementsTotal: ACHIEVEMENTS.length,
                questsCompleted: quests,
                jobsWorked: jobs,
                quizStreak: gs.quizStreak,
            },
            money: {
                cash: gs.cash,
                savings: gs.savings,
                gems: gs.gems,
                investments: investmentValue,
                property: propertyValue,
                debt,
                netWorth: gs.cash + gs.savings + investmentValue + propertyValue - debt,
                monthlyIncome: gs.monthlyIncome,
                interestEarned: gs.interestEarned,
            },
            activity: {
                // Quiz Hall, once a calendar month from MONTHLY_QUIZ_MIN_LEVEL.
                monthlyQuiz:
                    gs.financeLevel < MONTHLY_QUIZ_MIN_LEVEL
                        ? 'locked'
                        : gs.lastQuizAt && gs.lastQuizAt <= gs.simTime &&
                          calendarMonthKey(gs.lastQuizAt) === calendarMonthKey(gs.simTime)
                        ? 'done'
                        : 'ready',
                activeDays: gs.activeDays,
                simDay: gs.simDay,
                simTime: gs.simTime,
            },
        },
    });
}));

const profileSchema = z.object({ displayName: z.string().trim().min(2).max(50) });

/**
 * PATCH /api/user/profile
 * Rename. Same bounds as registration.
 */
router.patch('/profile', authenticate, asyncHandler(async (req, res) => {
    const { displayName } = profileSchema.parse(req.body);
    await prisma.user.update({ where: { id: req.user!.id }, data: { displayName } });
    res.json({ success: true, data: { displayName } });
}));

// A 160px JPEG is ~10 KB, ~14 KB as base64. 100 KB leaves room for a busy
// photo without letting the field become file storage. The client resizes
// before sending, so only a hand-rolled request comes near this.
const AVATAR_MAX_CHARS = 100_000;
const avatarSchema = z.object({
    avatar: z
        .string()
        .max(AVATAR_MAX_CHARS)
        .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/, 'Must be a JPEG, PNG or WebP image')
        .nullable(),
});

/**
 * PUT /api/user/avatar
 * Set the profile photo, or clear it with { avatar: null }. Mounted with its own
 * body parser in server.ts, since the global one caps bodies at 10 KB.
 */
router.put('/avatar', authenticate, asyncHandler(async (req, res) => {
    const { avatar } = avatarSchema.parse(req.body);
    await prisma.user.update({ where: { id: req.user!.id }, data: { avatar } });
    res.json({ success: true, data: { avatar } });
}));

// On MongoDB a never-written optional field is missing, not null, and Prisma's
// `null` filter only matches an explicit null. New accounts are the missing case.
const TUTORIAL_UNFINISHED = {
    OR: [{ tutorialDoneAt: null }, { tutorialDoneAt: { isSet: false } }],
};

const tutorialStepSchema = z.object({ step: z.number().int().min(0).max(TUTORIAL_MAX_STEP) });

/**
 * PUT /api/user/tutorial
 * Save the step to resume at. Ignored once the tutorial is finished, so a
 * replay (which never calls this anyway) cannot reopen it.
 */
router.put('/tutorial', authenticate, asyncHandler(async (req, res) => {
    const { step } = tutorialStepSchema.parse(req.body);
    await prisma.gameState.updateMany({
        where: { userId: req.user!.id, ...TUTORIAL_UNFINISHED },
        data: { tutorialStep: step },
    });
    res.json({ success: true, data: { step } });
}));

/**
 * POST /api/user/tutorial/complete
 * Finish the tutorial: starts the game clock (the worker skips unfinished
 * players) and pays TUTORIAL_REWARD exactly once. The conditional update is
 * what makes it once — two racing calls cannot both match tutorialDoneAt null.
 */
router.post('/tutorial/complete', authenticate, asyncHandler(async (req, res) => {
    const result = await prisma.gameState.updateMany({
        where: { userId: req.user!.id, ...TUTORIAL_UNFINISHED },
        data: {
            tutorialDoneAt: new Date(),
            gems: { increment: TUTORIAL_REWARD.gems },
            xp: { increment: TUTORIAL_REWARD.xp },
        },
    });
    res.json({
        success: true,
        data: { rewarded: result.count > 0, reward: result.count > 0 ? TUTORIAL_REWARD : null },
    });
}));

/**
 * POST /api/user/guide/:level
 * Record that the player has been through (or skipped) the walkthrough for a
 * level, so it never starts again. Stored alongside read narrator scripts as
 * `guide_l<level>` — the progression snapshot already returns that list.
 */
router.post('/guide/:level', authenticate, asyncHandler(async (req, res) => {
    const level = Number(req.params.level);
    if (!Number.isInteger(level) || level < 1 || level > 7) throw createError('Unknown guide', 400, 'BAD_GUIDE');
    await markDialogueSeen(req.user!.id, `guide_l${level}`);
    res.json({ success: true, data: { level } });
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
