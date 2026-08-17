/**
 * Daily reward.
 *
 * Replaces HouseOverlay's "Claim +100 🪙" button, which wrote a date string to
 * localStorage and credited nothing — and could be re-armed by clearing site
 * data. The claim is now server-side, timezone-aware, and idempotent per day.
 */

import { Router } from 'express';
import { prisma } from '@fincraft/database';
import { DAILY_REWARD, dailyRewardFor, xpForAction } from '@fincraft/shared';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';
import { recordTransaction } from '../services/ledger';
import { updateUserLevel } from '../services/level';

const router = Router();

/**
 * Calendar day in the player's own timezone, as YYYY-MM-DD.
 *
 * Comparing dates rather than "24 hours since last claim" is deliberate: a player
 * who logs in at 9pm then 8am the next day has obviously reached a new day, and a
 * rolling window would tell them otherwise. Uses the user's stored timezone so
 * "today" means their today.
 */
function localDayKey(date: Date, timeZone: string): string {
    try {
        return new Intl.DateTimeFormat('en-CA', {
            timeZone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        }).format(date);
    } catch {
        // An invalid stored timezone must not break the claim.
        return date.toISOString().slice(0, 10);
    }
}

/** Days between two day-keys. 1 means consecutive. */
function daysBetweenKeys(from: string, to: string): number {
    const a = Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10));
    const b = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10));
    return Math.round((b - a) / 86_400_000);
}

/**
 * GET /api/rewards/daily
 * Whether today's reward is available, and what it is worth.
 */
router.get('/daily', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const [user, gameState] = await Promise.all([
        prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
        prisma.gameState.findUnique({
            where: { userId },
            select: { lastDailyRewardAt: true, dailyRewardStreak: true },
        }),
    ]);

    if (!gameState) {
        throw createError('Game state not found', 404, 'STATE_NOT_FOUND');
    }

    const timezone = user?.timezone || 'UTC';
    const today = localDayKey(new Date(), timezone);
    const lastKey = gameState.lastDailyRewardAt
        ? localDayKey(gameState.lastDailyRewardAt, timezone)
        : null;

    const claimedToday = lastKey === today;
    const streak = nextStreak(lastKey, today, gameState.dailyRewardStreak);

    res.json({
        success: true,
        data: {
            claimedToday,
            currentStreak: gameState.dailyRewardStreak,
            // What claiming right now would pay — the number the button shows.
            availableReward: claimedToday ? 0 : dailyRewardFor(streak - 1),
            streakCap: DAILY_REWARD.STREAK_CAP,
        },
    });
}));

/**
 * POST /api/rewards/daily/claim
 */
router.post('/daily/claim', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const [user, gameState] = await Promise.all([
        prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
        prisma.gameState.findUnique({
            where: { userId },
            select: { lastDailyRewardAt: true, dailyRewardStreak: true, activeDays: true },
        }),
    ]);

    if (!gameState) {
        throw createError('Game state not found', 404, 'STATE_NOT_FOUND');
    }

    const timezone = user?.timezone || 'UTC';
    const now = new Date();
    const today = localDayKey(now, timezone);
    const lastKey = gameState.lastDailyRewardAt
        ? localDayKey(gameState.lastDailyRewardAt, timezone)
        : null;

    if (lastKey === today) {
        throw createError('Already claimed today. Come back tomorrow!', 409, 'ALREADY_CLAIMED');
    }

    const streak = nextStreak(lastKey, today, gameState.dailyRewardStreak);
    const reward = dailyRewardFor(streak - 1);

    const transaction = await recordTransaction({
        userId,
        type: 'income',
        amount: reward,
        description: streak > 1 ? `Daily reward (day ${streak} streak)` : 'Daily reward',
    });

    const xpEarned = xpForAction('daily_login');
    await prisma.gameState.update({
        where: { userId },
        data: {
            lastDailyRewardAt: now,
            dailyRewardStreak: streak,
            // A claim is the clearest signal of an active day, and `activeDays`
            // feeds the engagement term of the level score.
            activeDays: { increment: 1 },
            lastActiveDate: now,
            xp: { increment: xpEarned },
        },
    });
    const level = await updateUserLevel(userId);

    res.json({
        success: true,
        data: {
            reward,
            streak,
            xpEarned,
            level,
            balanceAfter: transaction.balanceAfter,
        },
    });
}));

/**
 * Streak after a claim today: continues if yesterday, otherwise restarts at 1.
 * A missed day resets — that is the point of a streak.
 */
function nextStreak(lastKey: string | null, today: string, currentStreak: number): number {
    if (!lastKey) return 1;
    return daysBetweenKeys(lastKey, today) === 1 ? currentStreak + 1 : 1;
}

export default router;
