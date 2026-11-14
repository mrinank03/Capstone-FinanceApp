/**
 * Career: the player's main job and the monthly salary.
 *
 * Separate from gigs (routes/jobs.ts), which are side income on the phone.
 *
 *   GET  /api/career         the current job, this month's payslip and status,
 *                            and every job in the listings (open or not yet)
 *   POST /api/career/switch  take another open job, starting next month
 *   (salary itself is credited by the worker on the 1st of each month)
 *
 * Salary is paid automatically: the worker credits the whole month's salary
 * on the 1st, with income tax taken off at source (TDS), and the HUD shows a
 * small "salary credited" toast. There is nothing to collect.
 *
 * "Month" here is the calendar month of simTime (see calendarMonthKey), the same
 * month the HUD date shows. salaryPaidMonth and pendingCareerMonth hold those keys.
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@fincraft/database';
import { CAREER_BY_ID, CAREER_JOBS, careerFor, calendarMonthKey, calendarMonthName, daysLeftInCalendarMonth } from '@fincraft/shared';
import { monthlyTaxDeduction } from '@fincraft/simulation';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';
import { recordTransaction } from '../services/ledger';

const router = Router();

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
async function applyPendingJob<T extends { userId: string; simTime: Date; careerJobId: string | null; pendingCareerJobId: string | null; pendingCareerMonth: number | null; monthlyIncome: number }>(state: T): Promise<T> {
    const job = state.pendingCareerJobId ? CAREER_BY_ID[state.pendingCareerJobId] : undefined;
    if (!job || state.pendingCareerMonth === null || calendarMonthKey(state.simTime) < state.pendingCareerMonth) return state;
    await prisma.gameState.updateMany({
        where: { userId: state.userId, pendingCareerJobId: job.id },
        data: { careerJobId: job.id, monthlyIncome: job.salary, pendingCareerJobId: null, pendingCareerMonth: null },
    });
    return { ...state, careerJobId: job.id, monthlyIncome: job.salary, pendingCareerJobId: null, pendingCareerMonth: null };
}

router.get('/', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const state = await loadState(userId);
    const monthKey = calendarMonthKey(state.simTime);
    const current = careerFor(state.careerJobId);

    res.json({
        success: true,
        data: {
            currentJobId: current.id,
            // The job you switched to, which starts next month.
            nextJobId: state.pendingCareerJobId,
            month: calendarMonthName(monthKey),
            nextMonth: calendarMonthName(monthKey + 1),
            paid: state.salaryPaidMonth === monthKey,
            // Counting today, so on the last day of the month it is 1.
            daysLeft: daysLeftInCalendarMonth(state.simTime),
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
    const startsMonth = calendarMonthKey(state.simTime) + 1;
    await prisma.gameState.update({
        where: { userId },
        data: cancel
            ? { pendingCareerJobId: null, pendingCareerMonth: null }
            : { pendingCareerJobId: job.id, pendingCareerMonth: startsMonth },
    });
    res.json({
        success: true,
        data: { currentJobId: current.id, nextJobId: cancel ? null : job.id, startsMonth: cancel ? null : calendarMonthName(startsMonth) },
    });
}));

export default router;
