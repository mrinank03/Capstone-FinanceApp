/**
 * Side jobs — the Gigs phone app.
 *
 * A shift is started here, which spends one of the month's shifts and stores the
 * seed its round is generated from. The client gets only the public half of the
 * round. On submit the round is regenerated from that seed and the player's
 * picks are scored against answers that never left the server, so a shift
 * cannot be "won" by posting a perfect score.
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@fincraft/database';
import {
    JOB_BY_ID,
    JOB_RUN_EXPIRY_SEC,
    JOB_SHIFTS_PER_MONTH,
    DAYS_PER_MONTH,
    computeJobPay,
    dogWalkMinSeconds,
    deliveryMinSeconds,
    generateJobRound,
    generateSeed,
    jobsAt,
    nextJobUnlockLevel,
    publicJob,
    scoreJobRound,
} from '@fincraft/shared';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';
import { recordTransaction } from '../services/ledger';

const router = Router();

const XP_BY_TIER: Record<string, number> = { gold: 15, silver: 10, bronze: 5, none: 0 };

const simMonthOf = (simDay: number) => Math.floor(simDay / DAYS_PER_MONTH);
const isExpired = (startedAt: Date) => Date.now() - startedAt.getTime() > JOB_RUN_EXPIRY_SEC * 1000;

async function loadState(userId: string) {
    const gameState = await prisma.gameState.findUnique({ where: { userId } });
    if (!gameState) throw createError('Game state not found', 404, 'NOT_FOUND');
    return gameState;
}

/**
 * GET /api/jobs
 * Unlocked employers only, the shifts left this month and the player's record.
 */
router.get('/', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const gameState = await loadState(userId);
    const simMonth = simMonthOf(gameState.simDay);

    const [runs, usedThisMonth] = await Promise.all([
        prisma.jobRun.findMany({ where: { userId, submittedAt: { not: null } }, select: { jobId: true, tier: true, net: true } }),
        prisma.jobRun.count({ where: { userId, simMonth } }),
    ]);

    const tierRank: Record<string, number> = { none: 0, bronze: 1, silver: 2, gold: 3 };
    const stats = new Map<string, { shifts: number; bestTier: string; earned: number }>();
    for (const r of runs) {
        const s = stats.get(r.jobId) ?? { shifts: 0, bestTier: 'none', earned: 0 };
        s.shifts++;
        s.earned += r.net ?? 0;
        if ((tierRank[r.tier ?? 'none'] ?? 0) > tierRank[s.bestTier]) s.bestTier = r.tier!;
        stats.set(r.jobId, s);
    }

    res.json({
        success: true,
        data: {
            shiftsPerMonth: JOB_SHIFTS_PER_MONTH,
            shiftsLeft: Math.max(0, JOB_SHIFTS_PER_MONTH - usedThisMonth),
            daysUntilReset: DAYS_PER_MONTH - (gameState.simDay % DAYS_PER_MONTH),
            nextUnlockLevel: nextJobUnlockLevel(gameState.financeLevel),
            jobs: jobsAt(gameState.financeLevel).map((j) => ({
                ...publicJob(j),
                stats: stats.get(j.id) ?? { shifts: 0, bestTier: 'none', earned: 0 },
            })),
        },
    });
}));

/**
 * POST /api/jobs/:id/start
 * Begin a shift. Re-opening a job with an unfinished, unexpired shift resumes it
 * instead of spending a second shift.
 */
router.post('/:id/start', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const job = JOB_BY_ID[req.params.id];
    if (!job) throw createError('Unknown job', 404, 'JOB_NOT_FOUND');

    const gameState = await loadState(userId);
    if (job.minLevel > gameState.financeLevel) {
        throw createError(`This job opens at Level ${job.minLevel}.`, 403, 'JOB_LOCKED');
    }

    const open = await prisma.jobRun.findFirst({
        where: { userId, jobId: job.id, submittedAt: null },
        orderBy: { startedAt: 'desc' },
    });

    // Only untimed screen jobs resume; anything with a clock (timed games,
    // the walks and deliveries in the city) gets a fresh start time.
    let run = open && !isExpired(open.startedAt) && !job.timeLimit && !job.inWorld ? open : null;

    if (!run) {
        const simMonth = simMonthOf(gameState.simDay);
        const used = await prisma.jobRun.count({ where: { userId, simMonth } });
        if (used >= JOB_SHIFTS_PER_MONTH) {
            throw createError('No shifts left this month. More open up next month.', 429, 'NO_SHIFTS');
        }
        run = await prisma.jobRun.create({
            // submittedAt is written as an explicit null: on MongoDB an unset field
            // does not match a `submittedAt: null` filter, and the submit claim relies on it.
            data: { userId, jobId: job.id, seed: generateSeed(), simMonth, submittedAt: null },
        });
    }

    const { round } = generateJobRound(job, run.seed);
    res.json({
        success: true,
        data: { runId: run.id, job: publicJob(job), round, startedAt: run.startedAt },
    });
}));

const submitSchema = z.object({
    answers: z.record(z.unknown()),
});

/**
 * POST /api/jobs/runs/:runId/submit
 * Score the shift and pay it: gross in, tax out, both in the ledger.
 */
router.post('/runs/:runId/submit', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { answers } = submitSchema.parse(req.body);

    const run = await prisma.jobRun.findUnique({ where: { id: req.params.runId } });
    if (!run || run.userId !== userId) throw createError('Shift not found', 404, 'RUN_NOT_FOUND');
    if (run.submittedAt) throw createError('This shift is already finished.', 409, 'RUN_DONE');
    if (isExpired(run.startedAt)) throw createError('This shift has expired.', 410, 'RUN_EXPIRED');

    const job = JOB_BY_ID[run.jobId];
    if (!job) throw createError('Unknown job', 404, 'JOB_NOT_FOUND');

    const elapsedSec = (Date.now() - run.startedAt.getTime()) / 1000;
    const { round } = generateJobRound(job, run.seed);
    // The dog walk is reported by the client, so sanity-check it against the
    // fastest a dog on a lead could have covered the distance.
    if (job.kind === 'dog_walker' && elapsedSec < dogWalkMinSeconds(round)) {
        throw createError('That walk was faster than any dog can go.', 400, 'TOO_FAST');
    }
    if (job.kind === 'delivery') {
        const order = Array.isArray(answers.order) ? (answers.order as unknown[]).map(Number) : [];
        if (elapsedSec < deliveryMinSeconds(round, order)) {
            throw createError('Those parcels arrived faster than any courier could drive.', 400, 'TOO_FAST');
        }
    }
    const result = scoreJobRound(job, run.seed, answers);
    const pay = computeJobPay(job, result.fraction, elapsedSec, round);

    // Claim the run first so a double-submit cannot pay twice.
    const claimed = await prisma.jobRun.updateMany({
        where: { id: run.id, submittedAt: null },
        data: {
            submittedAt: new Date(),
            fraction: result.fraction,
            scoreLabel: result.scoreLabel,
            tier: pay.tier,
            gross: pay.gross + pay.speedBonus,
            tax: pay.tax,
            net: pay.net,
        },
    });
    if (claimed.count === 0) throw createError('This shift is already finished.', 409, 'RUN_DONE');

    const grossTotal = pay.gross + pay.speedBonus;
    if (grossTotal > 0) {
        await recordTransaction({
            userId,
            type: 'income',
            amount: grossTotal,
            description: `${job.employer} — ${job.title} shift`,
        });
        if (pay.tax > 0) {
            await recordTransaction({
                userId,
                type: 'tax',
                amount: -pay.tax,
                description: `Tax on ${job.employer} shift`,
            });
        }
    }
    await prisma.gameState.update({
        where: { userId },
        data: {
            xp: { increment: XP_BY_TIER[pay.tier] ?? 0 },
            ...(pay.tax > 0 ? { taxPaidThisYear: { increment: pay.tax } } : {}),
        },
    });

    res.json({
        success: true,
        data: {
            ...result,
            ...pay,
            xp: XP_BY_TIER[pay.tier] ?? 0,
            elapsedSec: Math.round(elapsedSec),
            lesson: job.lesson,
        },
    });
}));

export default router;
