/**
 * Loans and EMIs.
 *
 * The affordability check is the mechanic, not a formality: an EMI the player
 * cannot service out of their income is refused, which forces the Level 3
 * decision to be about the purchase rather than about stretching the tenure.
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@fincraft/database';
import {
    LOAN_PRODUCTS,
    CAR_FINANCE,
    MAX_EMI_TO_INCOME_RATIO,
    hasFeature,
} from '@fincraft/shared';
import { calculateEMI, summariseLoan, amortisationSchedule, isAffordable } from '@fincraft/simulation';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';
import { recordTransaction } from '../services/ledger';
import { syncObjectives } from '../services/progression';

const router = Router();

async function assertLoansUnlocked(userId: string) {
    const gameState = await prisma.gameState.findUnique({ where: { userId } });
    if (!gameState) throw createError('Game state not found', 404, 'NOT_FOUND');
    if (!hasFeature(gameState.financeLevel, 'loans')) {
        throw createError('Loans unlock at Level 3.', 403, 'FEATURE_LOCKED');
    }
    return gameState;
}

/**
 * GET /api/loans/products
 * The loan menu. Each tenure is quoted with its EMI *and* its total repayment,
 * because comparing only the monthly figure is exactly the mistake the level is
 * built to correct.
 */
router.get('/products', authenticate, asyncHandler(async (req, res) => {
    const amount = Math.max(0, parseInt((req.query.amount as string) || '0', 10) || 0);

    res.json({
        success: true,
        data: LOAN_PRODUCTS.map((p) => ({
            ...p,
            quotes: amount > 0
                ? p.tenures.map((months) => ({
                      months,
                      ...summariseLoan(Math.min(amount, p.maxPrincipal), p.annualRate, months),
                  }))
                : [],
        })),
    });
}));

const quoteSchema = z.object({
    productId: z.string(),
    principal: z.number().int().positive(),
    months: z.number().int().positive(),
});

/**
 * POST /api/loans/quote
 * Price a specific loan without taking it, including whether the bank would
 * actually approve it.
 */
router.post('/quote', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const data = quoteSchema.parse(req.body);

    const product = LOAN_PRODUCTS.find((p) => p.id === data.productId);
    if (!product) throw createError('Unknown loan product', 404, 'PRODUCT_NOT_FOUND');

    const [gameState, existing] = await Promise.all([
        prisma.gameState.findUnique({ where: { userId } }),
        prisma.loan.findMany({ where: { userId, isClosed: false } }),
    ]);
    if (!gameState) throw createError('Game state not found', 404, 'NOT_FOUND');

    const summary = summariseLoan(data.principal, product.annualRate, data.months);
    const committed = existing.reduce((sum, l) => sum + l.emi, 0);
    const affordability = isAffordable(gameState.monthlyIncome, committed, summary.emi);

    res.json({
        success: true,
        data: {
            ...summary,
            principal: data.principal,
            months: data.months,
            annualRate: product.annualRate,
            schedule: amortisationSchedule(data.principal, product.annualRate, data.months).slice(0, 12),
            affordability: {
                ...affordability,
                existingCommitment: committed,
                maxRatio: MAX_EMI_TO_INCOME_RATIO,
            },
        },
    });
}));

const applySchema = z.object({
    productId: z.string(),
    principal: z.number().int().positive(),
    months: z.number().int().positive(),
    propertyId: z.string().optional(),
});

/**
 * POST /api/loans/apply
 * Take a loan. The principal lands in cash; the EMI is collected by the worker
 * on the first of each in-game month.
 */
router.post('/apply', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const gameState = await assertLoansUnlocked(userId);
    const data = applySchema.parse(req.body);

    const product = LOAN_PRODUCTS.find((p) => p.id === data.productId);
    if (!product) throw createError('Unknown loan product', 404, 'PRODUCT_NOT_FOUND');
    if (!product.tenures.includes(data.months)) {
        throw createError(`Available tenures: ${product.tenures.join(', ')} months`, 400, 'INVALID_TENURE');
    }
    if (data.principal > product.maxPrincipal) {
        throw createError(`This product lends at most ${product.maxPrincipal / 100}`, 400, 'OVER_LIMIT');
    }

    const emi = calculateEMI(data.principal, product.annualRate, data.months);
    const existing = await prisma.loan.findMany({ where: { userId, isClosed: false } });
    const committed = existing.reduce((sum, l) => sum + l.emi, 0);
    const affordability = isAffordable(gameState.monthlyIncome, committed, emi);

    if (!affordability.affordable) {
        throw createError(
            `Refused. Your repayments would be ${Math.round(affordability.ratio * 100)}% of your income; the limit is ${Math.round(MAX_EMI_TO_INCOME_RATIO * 100)}%. Borrow less, or over a longer tenure.`,
            400,
            'UNAFFORDABLE'
        );
    }

    const loan = await prisma.loan.create({
        data: {
            userId,
            productId: product.id,
            kind: product.kind,
            principal: data.principal,
            outstanding: data.principal,
            annualRate: product.annualRate,
            tenureMonths: data.months,
            emi,
            // Written explicitly: an unset field would not match the
            // `propertyId: null` lookups used to attach a loan later.
            propertyId: data.propertyId ?? null,
        },
    });

    await recordTransaction({
        userId,
        type: 'loan',
        amount: data.principal,
        description: `${product.name} disbursed`,
    });

    await syncObjectives(userId);

    res.json({
        success: true,
        data: {
            loan: {
                id: loan.id,
                name: product.name,
                principal: loan.principal,
                outstanding: loan.outstanding,
                emi: loan.emi,
                annualRate: loan.annualRate,
                tenureMonths: loan.tenureMonths,
            },
            summary: summariseLoan(data.principal, product.annualRate, data.months),
        },
    });
}));

/**
 * GET /api/loans
 * Live loans with progress, for the Banking phone app.
 */
router.get('/', authenticate, asyncHandler(async (req, res) => {
    const loans = await prisma.loan.findMany({
        where: { userId: req.user!.id },
        orderBy: { openedAt: 'desc' },
    });

    res.json({
        success: true,
        data: loans.map((l) => {
            const product = LOAN_PRODUCTS.find((p) => p.id === l.productId);
            return {
                id: l.id,
                name: product?.name ?? (l.productId === CAR_FINANCE.productId ? 'Car Loan (dealer)' : l.kind),
                kind: l.kind,
                principal: l.principal,
                outstanding: l.outstanding,
                repaid: l.principal - l.outstanding,
                emi: l.emi,
                annualRate: l.annualRate,
                tenureMonths: l.tenureMonths,
                monthsPaid: l.monthsPaid,
                monthsRemaining: Math.max(0, l.tenureMonths - l.monthsPaid),
                interestPaid: l.interestPaid,
                missedPayments: l.missedPayments,
                isClosed: l.isClosed,
                progressPercent: l.principal > 0 ? ((l.principal - l.outstanding) / l.principal) * 100 : 100,
            };
        }),
    });
}));

const prepaySchema = z.object({ amount: z.number().int().positive() });

/**
 * POST /api/loans/:id/prepay
 * Pay extra off the principal.
 *
 * The EMI is deliberately left unchanged so the tenure shortens instead — which
 * is where the interest saving actually comes from, and is worth the player
 * seeing.
 */
router.post('/:id/prepay', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { amount } = prepaySchema.parse(req.body);

    const [loan, gameState] = await Promise.all([
        prisma.loan.findFirst({ where: { id: req.params.id, userId, isClosed: false } }),
        prisma.gameState.findUnique({ where: { userId } }),
    ]);

    if (!loan) throw createError('Loan not found', 404, 'LOAN_NOT_FOUND');
    if (!gameState) throw createError('Game state not found', 404, 'NOT_FOUND');

    const payment = Math.min(amount, loan.outstanding);
    if (gameState.cash < payment) throw createError('Insufficient cash', 400, 'INSUFFICIENT_FUNDS');

    const outstanding = loan.outstanding - payment;
    const closed = outstanding <= 0;

    await prisma.loan.update({
        where: { id: loan.id },
        data: {
            outstanding,
            isClosed: closed,
            closedAt: closed ? new Date() : null,
        },
    });

    await recordTransaction({
        userId,
        type: 'loan_repay',
        amount: -payment,
        description: closed ? 'Loan cleared' : 'Loan prepayment',
    });

    res.json({
        success: true,
        data: { paid: payment, outstanding, closed },
    });
}));

export default router;
