/**
 * Career: the player's main job and the monthly salary.
 *
 * Separate from gigs (routes/jobs.ts), which are side income on the phone.
 *
 *   GET  /api/career         the current job, this month's payslip and status,
 *                            and every job in the listings (open or not yet)
 *   POST /api/career/switch  take another open job, starting next month
 *   POST /api/career/work    collect this month's salary (once per sim month)
 *
 * Salary is never paid automatically. The worker stopped paying it daily; the
 * player clicks Work at the Job Centre once per in-game month. A month not
 * collected before it ends is lost. Income tax comes off the payslip.
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@fincraft/database';
import { CAREER_BY_ID, CAREER_JOBS, DAYS_PER_MONTH, careerFor } from '@fincraft/shared';
import { monthlyTaxDeduction } from '@fincraft/simulation';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';
import { recordTransaction } from '../services/ledger';

const router = Router();

const simMonthOf = (simDay: number) => Math.floor(simDay / DAYS_PER_MONTH);

/** One month's salary as a payslip: gross, the income tax on it, take-home. */
export function salaryPayslip(monthlySalary: number) {
    const tax = monthlyTaxDeduction(monthlySalary * 12);
    return { gross: monthlySalary, tax, net: monthlySalary - tax };
}

async function loadState(userId: string) {
    const gameState = await prisma.gameState.findUnique({ where: { userId } });
    if (!gameState) throw createError('Game state not found', 404, 'NOT_FOUND');
    return applyPendingJob(gameState);
}

/**
 * A switched job starts the month after the switch. Once that month has come,
 * make it the current job. The worker does the same at the turn of the day;
 * doing it here too means the panel is right even before the worker ticks.
 */
async function applyPendingJob<T extends { userId: string; simDay: number; careerJobId: string | null; pendingCareerJobId: string | null; pendingCareerMonth: number | null; monthlyIncome: number }>(state: T): Promise<T> {
    const job = state.pendingCareerJobId ? CAREER_BY_ID[state.pendingCareerJobId] : undefined;
    if (!job || state.pendingCareerMonth === null || simMonthOf(state.simDay) < state.pendingCareerMonth) return state;
    await prisma.gameState.updateMany({
        where: { userId: state.userId, pendingCareerJobId: job.id },
        data: { careerJobId: job.id, monthlyIncome: job.salary, pendingCareerJobId: null, pendingCareerMonth: null },
    });
    return { ...state, careerJobId: job.id, monthlyIncome: job.salary, pendingCareerJobId: null, pendingCareerMonth: null };
}

router.get('/', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const state = await loadState(userId);
    const simMonth = simMonthOf(state.simDay);
    const current = careerFor(state.careerJobId);

    res.json({
        success: true,
        data: {
            currentJobId: current.id,
            // The job you switched to, which starts next month.
            nextJobId: state.pendingCareerJobId,
            simMonth,
            month: simMonth + 1,
            paid: state.salaryPaidMonth === simMonth,
            daysLeft: DAYS_PER_MONTH - (state.simDay % DAYS_PER_MONTH),
            payslip: salaryPayslip(current.salary),
            financeLevel: state.financeLevel,
            jobs: CAREER_JOBS.map((j) => ({
                ...j,
                open: j.level <= state.financeLevel,
                payslip: salaryPayslip(j.salary),
            })),
        },
    });
}));

const switchSchema = z.object({ jobId: z.string() });

router.post('/switch', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { jobId } = switchSchema.parse(req.body);
    const job = CAREER_BY_ID[jobId];
    if (!job) throw createError('Unknown job', 404, 'JOB_NOT_FOUND');
    const state = await loadState(userId);
    if (job.level > state.financeLevel) {
        throw createError(`This job opens at Level ${job.level}.`, 403, 'JOB_LOCKED');
    }
    // The new job starts next month; this month is still paid by the current
    // one. Picking your current job again cancels a pending switch.
    const current = careerFor(state.careerJobId);
    const cancel = job.id === current.id;
    const startsMonth = simMonthOf(state.simDay) + 1;
    await prisma.gameState.update({
        where: { userId },
        data: cancel
            ? { pendingCareerJobId: null, pendingCareerMonth: null }
            : { pendingCareerJobId: job.id, pendingCareerMonth: startsMonth },
    });
    res.json({
        success: true,
        data: { currentJobId: current.id, nextJobId: cancel ? null : job.id, startsMonth: cancel ? null : startsMonth + 1 },
    });
}));

router.post('/work', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const state = await loadState(userId);
    const simMonth = simMonthOf(state.simDay);
    const job = careerFor(state.careerJobId);
    const slip = salaryPayslip(job.salary);

    // Claim the month atomically: two clicks or two tabs cannot both be paid.
    const claimed = await prisma.gameState.updateMany({
        where: { userId, salaryPaidMonth: { not: simMonth } },
        data: { salaryPaidMonth: simMonth, monthlyIncome: job.salary },
    });
    if (claimed.count === 0) {
        throw createError("You've already worked this month. Come back next month.", 409, 'ALREADY_WORKED');
    }

    await recordTransaction({ userId, type: 'income', amount: slip.gross, description: `Salary — ${job.title}, month ${simMonth + 1}` });
    if (slip.tax > 0) {
        await recordTransaction({ userId, type: 'tax', amount: -slip.tax, description: `Income tax on salary — month ${simMonth + 1}` });
        await prisma.gameState.update({ where: { userId }, data: { taxPaidThisYear: { increment: slip.tax } } });
    }

    res.json({ success: true, data: { job: { id: job.id, title: job.title, employer: job.employer, icon: job.icon }, month: simMonth + 1, ...slip } });
}));

export default router;
