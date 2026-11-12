/**
 * Side jobs — the Gigs phone app.
 *
 * A shift is started here, which spends one of the month's shifts and stores the
 * seed its round is generated from. The client gets only the public half of the
 * round. On submit the round is regenerated from that seed and the player's
 * picks are scored against answers that never left the server, so a shift
 * cannot be "won" by posting a perfect score.
 *
 * L2+ jobs are step-based: POST /runs/:id/step applies one commitment (sign a
 * contract, buy crates, run a month of repairs) and reveals only what follows
 * from it. Progress is kept on JobRun.progress, written only here. A shift can
 * also be quit (POST /runs/:id/abandon), which settles it as it stands —
 * including any penalty for breaking a commitment.
 *
 * Salary works through the same engine. Once per in-game month the player goes
 * to the Job Centre (GET /payday), picks any unlocked job and plays it as a
 * salary shift (POST /:id/start with { purpose: 'salary' }). Finishing it pays
 * that month's salary, with income tax taken on the payslip, instead of the
 * gig's own pay. Salary shifts do not use up gig shifts. A month that is not
 * collected before it ends is lost.
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma, Prisma } from '@fincraft/database';
import {
    JOB_BY_ID,
    JOB_RUN_EXPIRY_SEC,
    JOB_SHIFTS_PER_MONTH,
    DAYS_PER_MONTH,
    JobStepError,
    computeJobPay,
    generateJobRound,
    generateSeed,
    jobMinSeconds,
    jobsAt,
    nextJobUnlockLevel,
    publicJob,
    scoreJobRound,
    stepJobRound,
    type JobDef,
    type JobMath,
    type JobProgress,
    type ScoreResult,
} from '@fincraft/shared';
import { calculateEMI, computeIncomeTax, computeCapitalGains, monthlyTaxDeduction } from '@fincraft/simulation';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';
import { recordTransaction } from '../services/ledger';

const router = Router();

const XP_BY_TIER: Record<string, number> = { gold: 15, silver: 10, bronze: 5, none: 0 };

/** The real finance maths, passed into the job engine (shared cannot import simulation). */
const math: JobMath = {
    calculateEMI,
    computeIncomeTax: (income) => computeIncomeTax(income),
    computeCapitalGains,
};

const simMonthOf = (simDay: number) => Math.floor(simDay / DAYS_PER_MONTH);

/** One month's salary as a payslip: gross, the income tax on it, and take-home. */
function salaryPayslip(monthlyIncome: number) {
    const gross = monthlyIncome;
    const tax = monthlyTaxDeduction(monthlyIncome * 12);
    return { gross, tax, net: gross - tax };
}

/** Gig shifts used this month. Salary shifts never count against the allowance. */
const gigShiftsUsed = (userId: string, simMonth: number) =>
    prisma.jobRun.count({ where: { userId, simMonth, purpose: { not: 'salary' } } });
const isExpired = (startedAt: Date) => Date.now() - startedAt.getTime() > JOB_RUN_EXPIRY_SEC * 1000;
const progressOf = (raw: unknown): JobProgress =>
    raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as JobProgress) : {};

/** A refused step or submission is the player's mistake, not a server error. */
function asClientError<T>(fn: () => T): T {
    try {
        return fn();
    } catch (e) {
        if (e instanceof JobStepError) throw createError(e.message, 400, 'STEP_REFUSED');
        throw e;
    }
}

async function loadState(userId: string) {
    const gameState = await prisma.gameState.findUnique({ where: { userId } });
    if (!gameState) throw createError('Game state not found', 404, 'NOT_FOUND');
    return gameState;
}

async function loadOpenRun(userId: string, runId: string) {
    const run = await prisma.jobRun.findUnique({ where: { id: runId } });
    if (!run || run.userId !== userId) throw createError('Shift not found', 404, 'RUN_NOT_FOUND');
    if (run.submittedAt) throw createError('This shift is already finished.', 409, 'RUN_DONE');
    if (isExpired(run.startedAt)) throw createError('This shift has expired.', 410, 'RUN_EXPIRED');
    const job = JOB_BY_ID[run.jobId];
    if (!job) throw createError('Unknown job', 404, 'JOB_NOT_FOUND');
    return { run, job };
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
        prisma.jobRun.findMany({
            where: { userId, submittedAt: { not: null }, purpose: { not: 'salary' } },
            select: { jobId: true, tier: true, net: true },
        }),
        gigShiftsUsed(userId, simMonth),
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
 * GET /api/jobs/payday
 * This month's salary: whether it is collected, the payslip it would pay, the
 * days left to collect it, and the unlocked jobs that can be worked for it.
 */
router.get('/payday', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const gameState = await loadState(userId);
    const simMonth = simMonthOf(gameState.simDay);
    res.json({
        success: true,
        data: {
            simMonth,
            paid: gameState.salaryPaidMonth === simMonth,
            daysLeft: DAYS_PER_MONTH - (gameState.simDay % DAYS_PER_MONTH),
            payslip: salaryPayslip(gameState.monthlyIncome),
            jobs: jobsAt(gameState.financeLevel).map(publicJob),
        },
    });
}));

const startSchema = z.object({
    purpose: z.enum(['gig', 'salary']).optional(),
}).optional();

/**
 * POST /api/jobs/:id/start
 * Begin a shift. Body { purpose: 'salary' } makes it this month's salary shift.
 * Re-opening an untimed phone job with an unfinished shift
 * resumes it instead of spending a second shift.
 */
router.post('/:id/start', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const job = JOB_BY_ID[req.params.id];
    if (!job) throw createError('Unknown job', 404, 'JOB_NOT_FOUND');

    const salary = startSchema.parse(req.body)?.purpose === 'salary';
    const gameState = await loadState(userId);
    if (job.minLevel > gameState.financeLevel) {
        throw createError(`This job opens at Level ${job.minLevel}.`, 403, 'JOB_LOCKED');
    }
    const simMonth = simMonthOf(gameState.simDay);
    if (salary && gameState.salaryPaidMonth === simMonth) {
        throw createError("This month's salary is already collected. Come back next month.", 409, 'SALARY_PAID');
    }

    // Salary shifts always start fresh and never resume a gig.
    const open = salary ? null : await prisma.jobRun.findFirst({
        where: { userId, jobId: job.id, submittedAt: null, purpose: { not: 'salary' } },
        orderBy: { startedAt: 'desc' },
    });

    // Only untimed one-screen jobs resume. Anything with a clock, anything in
    // the city, and every step-based job (whose saved progress the client
    // would not have) gets a fresh run.
    let run = open && !isExpired(open.startedAt) && !job.timeLimit && !job.inWorld && !job.stepped ? open : null;

    if (!run) {
        if (!salary && (await gigShiftsUsed(userId, simMonth)) >= JOB_SHIFTS_PER_MONTH) {
            throw createError('No shifts left this month. More open up next month.', 429, 'NO_SHIFTS');
        }
        run = await prisma.jobRun.create({
            // submittedAt is written as an explicit null: on MongoDB an unset field
            // does not match a `submittedAt: null` filter, and the submit claim relies on it.
            data: {
                userId, jobId: job.id, seed: generateSeed(), simMonth, submittedAt: null, progress: {}, steps: 0,
                purpose: salary ? 'salary' : 'gig',
            },
        });
    }

    const { round } = generateJobRound(job, run.seed, { math });
    res.json({
        success: true,
        data: { runId: run.id, job: publicJob(job), round, startedAt: run.startedAt },
    });
}));

const stepSchema = z.object({
    action: z.record(z.unknown()),
});

/**
 * POST /api/jobs/runs/:runId/step
 * Apply one commitment and reveal only what follows from it.
 */
router.post('/runs/:runId/step', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { action } = stepSchema.parse(req.body);
    const { run, job } = await loadOpenRun(userId, req.params.runId);
    if (!job.stepped) throw createError('This job has no steps.', 400, 'NOT_STEPPED');

    const before = progressOf(run.progress);
    const out = asClientError(() => stepJobRound(job, run.seed, action, { math, progress: before, now: Date.now() }));

    // Only write if nobody else stepped in between (a double-click, two tabs).
    const steps = run.steps ?? 0;
    const saved = await prisma.jobRun.updateMany({
        where: { id: run.id, submittedAt: null, steps },
        data: { progress: out.progress as Prisma.InputJsonValue, steps: steps + 1 },
    });
    if (saved.count === 0) throw createError('That step was already taken.', 409, 'STEP_CONFLICT');

    res.json({ success: true, data: { reveal: out.reveal, done: out.done } });
}));

/**
 * Score a run and pay it: gross in, tax out, any penalty out — all through the
 * ledger. Shared by submit (finished) and abandon (quit).
 */
async function settle(userId: string, run: { id: string; seed: string; startedAt: Date; progress: unknown; purpose?: string | null }, job: JobDef, answers: Record<string, unknown>, abandoned: boolean) {
    if (run.purpose === 'salary') return settleSalary(userId, run, job, answers, abandoned);

    const progress = progressOf(run.progress);
    // Jobs with a contract start their clock at signing, not at the Depot door.
    const clockStart = typeof progress.clockAt === 'number' ? progress.clockAt : run.startedAt.getTime();
    const elapsedSec = (Date.now() - clockStart) / 1000;
    const { round } = generateJobRound(job, run.seed, { math });

    if (!abandoned && elapsedSec < jobMinSeconds(job, round, answers)) {
        throw createError(
            job.kind === 'dog_walker'
                ? 'That walk was faster than any dog can go.'
                : job.kind === 'delivery'
                    ? 'Those parcels arrived faster than any courier could drive.'
                    : 'That was faster than the job can be done.',
            400,
            'TOO_FAST',
        );
    }

    const result: ScoreResult = asClientError(() =>
        scoreJobRound(job, run.seed, answers, { math, progress, abandoned, elapsedSec }),
    );
    const pay = computeJobPay(job, result.fraction, elapsedSec, round, result.earned !== undefined ? result : undefined);
    const grossTotal = pay.gross + pay.speedBonus;

    // Claim the run first so a double-submit cannot pay twice.
    const claimed = await prisma.jobRun.updateMany({
        where: { id: run.id, submittedAt: null },
        data: {
            submittedAt: new Date(),
            abandoned,
            fraction: result.fraction,
            scoreLabel: result.scoreLabel,
            tier: pay.tier,
            gross: grossTotal,
            tax: pay.tax,
            net: pay.net,
        },
    });
    if (claimed.count === 0) throw createError('This shift is already finished.', 409, 'RUN_DONE');

    if (grossTotal > 0) {
        await recordTransaction({ userId, type: 'income', amount: grossTotal, description: `${job.employer} — ${job.title} shift` });
        if (pay.tax > 0) {
            await recordTransaction({ userId, type: 'tax', amount: -pay.tax, description: `Tax on ${job.employer} shift` });
        }
    }

    // A penalty never pushes the player's cash below zero.
    let penaltyCharged = 0;
    if (pay.penalty > 0) {
        const state = await prisma.gameState.findUnique({ where: { userId }, select: { cash: true } });
        penaltyCharged = Math.min(pay.penalty, Math.max(0, state?.cash ?? 0));
        if (penaltyCharged > 0) {
            await recordTransaction({
                userId,
                type: 'fee',
                amount: -penaltyCharged,
                description: `${job.employer} — ${abandoned ? 'penalty for quitting' : 'penalty'}`,
            });
        }
    }

    await prisma.gameState.update({
        where: { userId },
        data: {
            xp: { increment: abandoned ? 0 : XP_BY_TIER[pay.tier] ?? 0 },
            ...(pay.tax > 0 ? { taxPaidThisYear: { increment: pay.tax } } : {}),
        },
    });

    return {
        ...result,
        ...pay,
        penalty: penaltyCharged,
        net: grossTotal - pay.tax - penaltyCharged,
        abandoned,
        xp: abandoned ? 0 : XP_BY_TIER[pay.tier] ?? 0,
        elapsedSec: Math.round(elapsedSec),
        lesson: job.lesson,
    };
}

/**
 * Settle a salary shift. The job is scored as usual (for the record and the
 * XP), but what it pays is the month's salary, with income tax on the payslip.
 * Quitting pays nothing and costs nothing; another job can be tried before the
 * month ends. The month is claimed atomically, so two finished shifts cannot
 * both be paid.
 */
async function settleSalary(userId: string, run: { id: string; seed: string; startedAt: Date; progress: unknown }, job: JobDef, answers: Record<string, unknown>, abandoned: boolean) {
    const progress = progressOf(run.progress);
    const clockStart = typeof progress.clockAt === 'number' ? progress.clockAt : run.startedAt.getTime();
    const elapsedSec = (Date.now() - clockStart) / 1000;
    const { round } = generateJobRound(job, run.seed, { math });

    if (!abandoned && elapsedSec < jobMinSeconds(job, round, answers)) {
        throw createError('That was faster than the job can be done.', 400, 'TOO_FAST');
    }
    const result: ScoreResult = asClientError(() =>
        scoreJobRound(job, run.seed, answers, { math, progress, abandoned, elapsedSec }),
    );
    const pay = computeJobPay(job, result.fraction, elapsedSec, round, result.earned !== undefined ? result : undefined);

    const state = await loadState(userId);
    const simMonth = simMonthOf(state.simDay);
    const slip = salaryPayslip(state.monthlyIncome);

    // Claim the month: only one salary per month, ever.
    const paid = !abandoned && (await prisma.gameState.updateMany({
        where: { userId, salaryPaidMonth: { not: simMonth } },
        data: { salaryPaidMonth: simMonth },
    })).count > 0;

    const claimed = await prisma.jobRun.updateMany({
        where: { id: run.id, submittedAt: null },
        data: {
            submittedAt: new Date(),
            abandoned,
            fraction: result.fraction,
            scoreLabel: result.scoreLabel,
            tier: pay.tier,
            gross: paid ? slip.gross : 0,
            tax: paid ? slip.tax : 0,
            net: paid ? slip.net : 0,
        },
    });
    if (claimed.count === 0) throw createError('This shift is already finished.', 409, 'RUN_DONE');

    const xp = abandoned ? 0 : XP_BY_TIER[pay.tier] ?? 0;
    if (paid) {
        await recordTransaction({ userId, type: 'income', amount: slip.gross, description: `Salary — month ${simMonth + 1}` });
        if (slip.tax > 0) {
            await recordTransaction({ userId, type: 'tax', amount: -slip.tax, description: `Income tax on salary — month ${simMonth + 1}` });
        }
    }
    await prisma.gameState.update({
        where: { userId },
        data: {
            xp: { increment: xp },
            ...(paid && slip.tax > 0 ? { taxPaidThisYear: { increment: slip.tax } } : {}),
        },
    });

    return {
        ...result,
        tier: pay.tier,
        gross: 0,
        speedBonus: 0,
        tax: 0,
        penalty: 0,
        net: 0,
        late: false,
        abandoned,
        xp,
        elapsedSec: Math.round(elapsedSec),
        lesson: job.lesson,
        salary: {
            paid,
            alreadyPaid: !abandoned && !paid,
            month: simMonth + 1,
            gross: slip.gross,
            tax: slip.tax,
            net: slip.net,
        },
    };
}

const submitSchema = z.object({
    answers: z.record(z.unknown()),
});

/**
 * POST /api/jobs/runs/:runId/submit
 * Finish the shift: score it and pay it.
 */
router.post('/runs/:runId/submit', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { answers } = submitSchema.parse(req.body);
    const { run, job } = await loadOpenRun(userId, req.params.runId);
    res.json({ success: true, data: await settle(userId, run, job, answers, false) });
}));

/**
 * POST /api/jobs/runs/:runId/abandon
 * Quit the shift. It is settled as it stands: work done is paid, and breaking a
 * signed commitment (Express contract, week contract, an unpaid loan) costs.
 */
router.post('/runs/:runId/abandon', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { run, job } = await loadOpenRun(userId, req.params.runId);
    res.json({ success: true, data: await settle(userId, run, job, {}, true) });
}));

export default router;
