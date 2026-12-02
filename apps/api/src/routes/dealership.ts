/**
 * Car dealership: the catalogue, and buying a car outright or on finance.
 *
 * Buying takes the down payment from cash and, if anything is left to pay,
 * opens a car loan for the rest. The loan pays the dealer directly, so the
 * principal never lands in the player's cash (unlike a Bank loan); the worker
 * then collects the EMI on the 1st of each month like any other loan.
 *
 * Financing follows the bank's rules: car loans unlock with loans (Level 3),
 * and every EMI together must fit within MAX_EMI_TO_INCOME_RATIO of income.
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@fincraft/database';
import {
    CAR_FINANCE,
    DEALER_CARS,
    DEALER_CAR_BY_ID,
    MAX_EMI_TO_INCOME_RATIO,
    carFinanceTerm,
    hasFeature,
} from '@fincraft/shared';
import { calculateEMI, isAffordable, summariseLoan } from '@fincraft/simulation';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';
import { recordTransaction } from '../services/ledger';

const router = Router();

/**
 * GET /api/dealership
 * The catalogue, the player's garage, and what the financing page needs to
 * work out an affordable loan: cash, income and EMIs already committed.
 */
router.get('/', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const [gameState, loans] = await Promise.all([
        prisma.gameState.findUnique({ where: { userId } }),
        prisma.loan.findMany({ where: { userId, isClosed: false }, select: { emi: true } }),
    ]);
    if (!gameState) throw createError('Game state not found', 404, 'NOT_FOUND');

    res.json({
        success: true,
        data: {
            cars: DEALER_CARS,
            owned: gameState.ownedVehicles,
            cash: gameState.cash,
            monthlyIncome: gameState.monthlyIncome,
            committedEmi: loans.reduce((sum, l) => sum + l.emi, 0),
            financeUnlocked: hasFeature(gameState.financeLevel, 'loans'),
            finance: {
                minDownPaymentRatio: CAR_FINANCE.minDownPaymentRatio,
                terms: CAR_FINANCE.terms,
                maxEmiToIncome: MAX_EMI_TO_INCOME_RATIO,
            },
        },
    });
}));

const buySchema = z.object({
    carId: z.string(),
    downPayment: z.number().int().nonnegative(),
    /** Loan term in months; omitted when paying in full. */
    months: z.number().int().positive().optional(),
});

/**
 * POST /api/dealership/buy
 * Pay in full, or put money down and finance the rest.
 */
router.post('/buy', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const data = buySchema.parse(req.body);

    const car = DEALER_CAR_BY_ID[data.carId];
    if (!car) throw createError('Unknown car', 404, 'CAR_NOT_FOUND');

    const gameState = await prisma.gameState.findUnique({ where: { userId } });
    if (!gameState) throw createError('Game state not found', 404, 'NOT_FOUND');
    if (gameState.ownedVehicles.includes(car.id)) throw createError('You already own this car.', 409, 'ALREADY_OWNED');

    const downPayment = Math.min(data.downPayment, car.price);
    const loanAmount = car.price - downPayment;

    let loanTerms: { months: number; apr: number; emi: number } | null = null;
    if (loanAmount > 0) {
        if (!hasFeature(gameState.financeLevel, 'loans')) {
            throw createError('Car loans unlock at Level 3. Until then, pay in full.', 403, 'FEATURE_LOCKED');
        }
        if (downPayment < Math.ceil(car.price * CAR_FINANCE.minDownPaymentRatio)) {
            throw createError(`Put at least ${Math.round(CAR_FINANCE.minDownPaymentRatio * 100)}% down.`, 400, 'DOWN_PAYMENT_TOO_LOW');
        }
        const term = data.months ? carFinanceTerm(data.months) : undefined;
        if (!term) throw createError('Pick a loan term.', 400, 'INVALID_TERM');

        const emi = calculateEMI(loanAmount, term.apr, term.months);
        const existing = await prisma.loan.findMany({ where: { userId, isClosed: false }, select: { emi: true } });
        const committed = existing.reduce((sum, l) => sum + l.emi, 0);
        const affordability = isAffordable(gameState.monthlyIncome, committed, emi);
        if (!affordability.affordable) {
            throw createError(
                `Refused. Your repayments would be ${Math.round(affordability.ratio * 100)}% of your income; the limit is ${Math.round(MAX_EMI_TO_INCOME_RATIO * 100)}%. Put more down, or choose a longer term.`,
                400,
                'UNAFFORDABLE',
            );
        }
        loanTerms = { months: term.months, apr: term.apr, emi };
    }

    // Down payment and ownership in one ledger write: the cash check and the
    // "not already owned" check run against the row inside the transaction,
    // so a double click cannot buy the car twice.
    await recordTransaction(
        {
            userId,
            type: 'shop_purchase',
            amount: -downPayment,
            description: loanAmount > 0 ? `Down payment — ${car.name}` : `Bought ${car.name}`,
        },
        (current) => {
            if (current.ownedVehicles.includes(car.id)) throw createError('You already own this car.', 409, 'ALREADY_OWNED');
            if (current.cash < downPayment) throw createError('Not enough cash for that down payment.', 400, 'INSUFFICIENT_FUNDS');
            return { ownedVehicles: { push: car.id } };
        },
    );

    let loan: { id: string } | null = null;
    if (loanTerms) {
        loan = await prisma.loan.create({
            data: {
                userId,
                productId: CAR_FINANCE.productId,
                kind: 'auto',
                principal: loanAmount,
                outstanding: loanAmount,
                annualRate: loanTerms.apr,
                tenureMonths: loanTerms.months,
                emi: loanTerms.emi,
                propertyId: null,
            },
        });
    }

    res.json({
        success: true,
        data: {
            car,
            downPayment,
            loan: loan && loanTerms
                ? { id: loan.id, principal: loanAmount, ...loanTerms, ...summariseLoan(loanAmount, loanTerms.apr, loanTerms.months) }
                : null,
        },
    });
}));

export default router;
