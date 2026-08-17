/**
 * Work routes — gigs.
 *
 * Replaces the client-side tap game that displayed "+₹50" and credited nothing.
 * A gig now has two server calls:
 *
 *   POST /api/work/gigs/:gigId/start  -> creates a GigRun, stamping the time
 *   POST /api/work/gigs/:gigId/claim  -> validates the run, then pays
 *
 * The start row is what makes the payout verifiable. On claim the server checks
 * elapsed time against the gig's own limits, so a run that finished faster than a
 * human can tap, or later than the timer allowed, is refused. The reward comes
 * from the shared catalog — the client never says what a gig is worth.
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@fincraft/database';
import {
    GIGS,
    getGig,
    GIG_LIMITS,
    minimumRunMs,
    maximumRunMs,
    xpForAction,
} from '@fincraft/shared';
import type { GigDef } from '@fincraft/shared';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';
import { recordTransaction } from '../services/ledger';
import { updateUserLevel } from '../services/level';

const router = Router();

const claimSchema = z.object({
    runId: z.string(),
    taps: z.number().int().min(0).max(10_000),
});

/** Seconds of cooldown left on a gig, 0 if ready. */
function cooldownRemaining(lastClaimedAt: Date | null, cooldownSec: number): number {
    if (!lastClaimedAt) return 0;
    const elapsedSec = (Date.now() - lastClaimedAt.getTime()) / 1000;
    return Math.max(0, Math.ceil(cooldownSec - elapsedSec));
}

/**
 * GET /api/work/gigs
 * The catalog with each gig's live cooldown state.
 */
router.get('/gigs', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    // Most recent successful run per gig, for cooldowns.
    const recentRuns = await prisma.gigRun.findMany({
        where: { userId, status: 'claimed' },
        orderBy: { claimedAt: 'desc' },
        select: { gigId: true, claimedAt: true },
    });

    const lastClaim = new Map<string, Date>();
    for (const run of recentRuns) {
        if (run.claimedAt && !lastClaim.has(run.gigId)) {
            lastClaim.set(run.gigId, run.claimedAt);
        }
    }

    res.json({
        success: true,
        data: GIGS.map((gig) => ({
            id: gig.id,
            title: gig.title,
            emoji: gig.emoji,
            description: gig.description,
            reward: gig.reward,
            xp: gig.xp,
            tapsRequired: gig.tapsRequired,
            timeLimitSec: gig.timeLimitSec,
            cooldownSec: gig.cooldownSec,
            teaches: gig.teaches,
            cooldownRemainingSec: cooldownRemaining(lastClaim.get(gig.id) ?? null, gig.cooldownSec),
        })),
    });
}));

/**
 * POST /api/work/gigs/:gigId/start
 * Opens a run. Enforces the cooldown here rather than trusting the client's timer.
 */
router.post('/gigs/:gigId/start', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const gig = getGig(req.params.gigId);

    if (!gig) {
        throw createError('Unknown gig', 404, 'GIG_NOT_FOUND');
    }

    const lastRun = await prisma.gigRun.findFirst({
        where: { userId, gigId: gig.id, status: 'claimed' },
        orderBy: { claimedAt: 'desc' },
        select: { claimedAt: true },
    });

    const remaining = cooldownRemaining(lastRun?.claimedAt ?? null, gig.cooldownSec);
    if (remaining > 0) {
        throw createError(`${gig.title} is on cooldown for ${remaining}s`, 429, 'GIG_COOLDOWN');
    }

    // Abandon any run the player walked away from, so one gig cannot accumulate
    // open runs to claim in a batch later.
    await prisma.gigRun.updateMany({
        where: { userId, status: 'active' },
        data: { status: 'expired', rejectedFor: 'superseded by a new run' },
    });

    const run = await prisma.gigRun.create({
        data: { userId, gigId: gig.id, status: 'active' },
    });

    res.json({
        success: true,
        data: {
            runId: run.id,
            gigId: gig.id,
            startedAt: run.startedAt.toISOString(),
            tapsRequired: gig.tapsRequired,
            timeLimitSec: gig.timeLimitSec,
        },
    });
}));

/**
 * POST /api/work/gigs/:gigId/claim
 * Validates the run and pays out through the ledger.
 */
router.post('/gigs/:gigId/claim', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const gig = getGig(req.params.gigId);
    const body = claimSchema.parse(req.body);

    if (!gig) {
        throw createError('Unknown gig', 404, 'GIG_NOT_FOUND');
    }

    const run = await prisma.gigRun.findFirst({
        where: { id: body.runId, userId, gigId: gig.id },
    });

    if (!run) {
        throw createError('Run not found', 404, 'RUN_NOT_FOUND');
    }

    // The unique thing a claim must not be is repeatable.
    if (run.status !== 'active') {
        throw createError(`This run is already ${run.status}`, 409, 'RUN_NOT_ACTIVE');
    }

    const elapsedMs = Date.now() - run.startedAt.getTime();

    const rejection = validateRun(elapsedMs, body.taps, gig);
    if (rejection) {
        await prisma.gigRun.update({
            where: { id: run.id },
            data: { status: 'failed', taps: body.taps, rejectedFor: rejection.reason },
        });
        throw createError(rejection.message, 400, rejection.code);
    }

    // Pay first, then mark claimed — if the ledger throws, the run stays active
    // and the player can retry rather than losing the work.
    const transaction = await recordTransaction({
        userId,
        type: 'income',
        amount: gig.reward,
        description: `${gig.title} (gig)`,
    });

    const xpEarned = gig.xp + xpForAction('gig_complete');
    await prisma.gameState.update({
        where: { userId },
        data: { xp: { increment: xpEarned } },
    });
    const level = await updateUserLevel(userId);

    await prisma.gigRun.update({
        where: { id: run.id },
        data: {
            status: 'claimed',
            claimedAt: new Date(),
            taps: body.taps,
            rewardPaid: gig.reward,
            xpAwarded: xpEarned,
        },
    });

    res.json({
        success: true,
        data: {
            reward: gig.reward,
            xpEarned,
            level,
            balanceAfter: transaction.balanceAfter,
            teaches: gig.teaches,
            cooldownSec: gig.cooldownSec,
        },
    });
}));

interface Rejection { code: string; message: string; reason: string }

/**
 * The anti-cheat rules, all server-side.
 *
 * Deliberately lenient about latency (there is a grace window) and strict about
 * physically impossible speed — the aim is to make a scripted claim fail, not to
 * punish a slow connection.
 */
function validateRun(elapsedMs: number, taps: number, gig: GigDef): Rejection | null {
    if (taps < gig.tapsRequired) {
        return {
            code: 'GIG_INCOMPLETE',
            message: `${gig.title} needs ${gig.tapsRequired} taps, got ${taps}`,
            reason: `taps ${taps} < required ${gig.tapsRequired}`,
        };
    }

    const floor = minimumRunMs(gig);
    if (elapsedMs < floor) {
        return {
            code: 'GIG_TOO_FAST',
            message: 'That was faster than humanly possible.',
            reason: `elapsed ${elapsedMs}ms < floor ${floor}ms (${GIG_LIMITS.MAX_TAPS_PER_SEC} taps/s max)`,
        };
    }

    const ceiling = maximumRunMs(gig);
    if (elapsedMs > ceiling) {
        return {
            code: 'GIG_TIMED_OUT',
            message: 'Time ran out on that one.',
            reason: `elapsed ${elapsedMs}ms > limit ${ceiling}ms`,
        };
    }

    return null;
}

export default router;
