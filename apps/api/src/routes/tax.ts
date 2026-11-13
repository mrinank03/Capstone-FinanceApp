/**
 * Tax.
 *
 * Two taxes, on a financial year of 1 April - 31 March (in-game dates):
 *  - income tax on the slabs (INCOME_TAX_SLABS): salary is taxed as it is paid
 *    (TDS on the payslip); savings and FD interest, gig pay and rent are
 *    credited in full and taxed in the yearly return;
 *  - capital gains tax, flat: short-term 20%, long-term 10%, each above a
 *    2,000 allowance, also settled in the return.
 *
 * The worker files the return when the year turns (fileTaxReturnIfDue). These
 * routes serve the Tax Office panel, the phone's Tax app (year so far, filed
 * returns, calculator) and the ITR screen.
 */

import { Router } from 'express';
import { prisma } from '@fincraft/database';
import {
    INCOME_TAX_SLABS,
    STCG_RATE,
    LTCG_RATE,
    CAPITAL_GAINS_ALLOWANCE,
    LONG_TERM_HOLDING_DAYS,
    hasFeature,
    taxYearOf,
    taxYearLabel,
} from '@fincraft/shared';
import { computeIncomeTax, computeTaxReturn, monthlyTaxDeduction } from '@fincraft/simulation';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate } from '../middleware/auth';

const router = Router();

const rules = {
    slabs: INCOME_TAX_SLABS,
    stcgRate: STCG_RATE,
    ltcgRate: LTCG_RATE,
    allowance: CAPITAL_GAINS_ALLOWANCE,
    longTermAfterDays: LONG_TERM_HOLDING_DAYS,
};

/**
 * GET /api/tax/summary
 * The salary-and-rent projection the Tax Office panel teaches with: a full
 * year at today's salary and rent, sliced into the slabs. Before Level 4 the
 * band breakdown is withheld.
 */
router.get('/summary', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const [gameState, properties] = await Promise.all([
        prisma.gameState.findUnique({ where: { userId } }),
        prisma.property.findMany({ where: { userId, isRented: true } }),
    ]);
    if (!gameState) throw createError('Game state not found', 404, 'NOT_FOUND');

    const annualSalary = gameState.monthlyIncome * 12;
    const annualRent = properties.reduce((sum, p) => sum + p.monthlyRent, 0) * 12;
    const salaryOnly = computeIncomeTax(annualSalary);
    const withRent = computeIncomeTax(annualSalary + annualRent);
    const explained = hasFeature(gameState.financeLevel, 'taxes');

    res.json({
        success: true,
        data: {
            explained,
            annualSalary,
            annualRent,
            taxableRent: annualRent,
            rentalTaxableShare: 1,
            grossTaxableIncome: annualSalary + annualRent,
            totalTax: withRent.totalTax,
            // Taken off each payslip (salary only; rent is settled in the return).
            monthlyTax: monthlyTaxDeduction(annualSalary),
            netAnnualIncome: withRent.netAnnualIncome,
            paidThisYear: gameState.fyTds,
            effectiveRate: explained ? withRent.effectiveRate : null,
            marginalRate: explained ? withRent.marginalRate : null,
            bands: explained ? withRent.bands : null,
            slabs: explained ? INCOME_TAX_SLABS : null,
            taxOnRent: explained ? withRent.totalTax - salaryOnly.totalTax : null,
            capitalGains: explained
                ? {
                      realisedThisYear: gameState.fyStcg + gameState.fyLtcg,
                      shortTermRate: STCG_RATE,
                      longTermRate: LTCG_RATE,
                      longTermAfterDays: LONG_TERM_HOLDING_DAYS,
                  }
                : null,
        },
    });
}));

/**
 * GET /api/tax/whatif?income=
 * What a different yearly income would be taxed at, against today's salary.
 */
router.get('/whatif', authenticate, asyncHandler(async (req, res) => {
    const income = Math.max(0, parseInt((req.query.income as string) || '0', 10) || 0);
    const current = await prisma.gameState.findUnique({ where: { userId: req.user!.id } });
    const proposed = computeIncomeTax(income);
    const now = computeIncomeTax((current?.monthlyIncome ?? 0) * 12);
    res.json({
        success: true,
        data: {
            current: now,
            proposed,
            extraGross: proposed.grossAnnualIncome - now.grossAnnualIncome,
            extraTax: proposed.totalTax - now.totalTax,
            extraNet: proposed.netAnnualIncome - now.netAnnualIncome,
        },
    });
}));

/**
 * GET /api/tax/year
 * This financial year so far: every income line, the gains, the TDS already
 * paid, and what the return would come to if it were filed today.
 */
router.get('/year', authenticate, asyncHandler(async (req, res) => {
    const gs = await prisma.gameState.findUnique({ where: { userId: req.user!.id } });
    if (!gs) throw createError('Game state not found', 404, 'NOT_FOUND');
    const year = gs.taxYear >= 0 ? gs.taxYear : taxYearOf(gs.simTime);
    const estimate = computeTaxReturn({
        salary: gs.fySalary,
        savingsInterest: gs.fySavingsInterest,
        fdInterest: gs.fyFdInterest,
        gigIncome: gs.fyGigIncome,
        rentIncome: gs.fyRentIncome,
        stcg: gs.fyStcg,
        ltcg: gs.fyLtcg,
        tdsPaid: gs.fyTds,
    });
    res.json({
        success: true,
        data: {
            label: taxYearLabel(year),
            filingDate: new Date(Date.UTC(year + 1, 2, 31)).toISOString(),
            simTime: gs.simTime,
            estimate,
            gains: Array.isArray(gs.fyGains) ? gs.fyGains : [],
            taxDue: gs.taxDue,
            rules,
        },
    });
}));

/**
 * GET /api/tax/calculate?income=&stcg=&ltcg=
 * The calculator: tax on any yearly income and gains, all amounts in coins.
 */
router.get('/calculate', authenticate, asyncHandler(async (req, res) => {
    const num = (k: string) => Math.max(0, Math.min(1e12, parseInt((req.query[k] as string) || '0', 10) || 0));
    const result = computeTaxReturn({
        salary: num('income'),
        savingsInterest: 0,
        fdInterest: 0,
        gigIncome: 0,
        rentIncome: 0,
        stcg: num('stcg'),
        ltcg: num('ltcg'),
        tdsPaid: 0,
    });
    res.json({ success: true, data: { ...result, monthlyIncomeTax: monthlyTaxDeduction(num('income')), rules } });
}));

/**
 * GET /api/tax/returns
 * Every return filed, newest first, plus the one waiting to be opened.
 */
router.get('/returns', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const [returns, gs] = await Promise.all([
        prisma.taxReturn.findMany({
            where: { userId },
            orderBy: { taxYear: 'desc' },
            select: { id: true, taxYear: true, label: true, ackNo: true, filedAt: true, totalIncome: true, totalTax: true, tdsPaid: true, balance: true, status: true, outstanding: true },
        }),
        prisma.gameState.findUnique({ where: { userId }, select: { taxNoticeId: true, taxDue: true } }),
    ]);
    res.json({ success: true, data: { returns, unseenId: gs?.taxNoticeId ?? null, taxDue: gs?.taxDue ?? 0 } });
}));

/**
 * GET /api/tax/returns/:id
 * One filed return in full, with the filer's name for the ITR header.
 */
router.get('/returns/:id', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const taxReturn = await prisma.taxReturn.findFirst({ where: { id: req.params.id, userId } });
    if (!taxReturn) throw createError('Return not found', 404, 'NOT_FOUND');
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { displayName: true } });
    res.json({ success: true, data: { ...taxReturn, filer: user?.displayName || 'Player', rules } });
}));

/**
 * POST /api/tax/returns/:id/seen
 * Clears the phone notification for a newly filed return.
 */
router.post('/returns/:id/seen', authenticate, asyncHandler(async (req, res) => {
    await prisma.gameState.updateMany({
        where: { userId: req.user!.id, taxNoticeId: req.params.id },
        data: { taxNoticeId: null },
    });
    res.json({ success: true });
}));

export default router;
