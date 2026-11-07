/**
 * Banking — the savings account and the credit card.
 *
 * Savings is a balance separate from `cash` on purpose. The Level 1 lesson is
 * that money in your pocket earns nothing, and that needs somewhere for it to
 * not be; the worker credits interest on `savings` only.
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@fincraft/database';
import {
    SAVINGS_APY,
    dailySavingsInterest,
    CREDIT_CARD_APR,
    CREDIT_CARD_LIMIT,
    CREDIT_CARD_MIN_PAYMENT_RATIO,
    hasFeature,
    monthlyFixedExpenses,
    FIXED_EXPENSES,
} from '@fincraft/shared';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';
import { recordTransaction } from '../services/ledger';
import { syncObjectives } from '../services/progression';

const router = Router();

const amountSchema = z.object({ amount: z.number().int().positive() });

/**
 * GET /api/bank/account
 * Everything the bank knows about the player, shaped for Benny's panel.
 */
router.get('/account', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const [gameState, properties, loans] = await Promise.all([
        prisma.gameState.findUnique({ where: { userId } }),
        prisma.property.count({ where: { userId, isPrimary: true } }),
        prisma.loan.findMany({ where: { userId, isClosed: false } }),
    ]);

    if (!gameState) throw createError('Game state not found', 404, 'NOT_FOUND');

    const ownsHome = properties > 0;
    const cardUnlocked = hasFeature(gameState.financeLevel, 'credit_card');

    res.json({
        success: true,
        data: {
            cash: gameState.cash,
            savings: gameState.savings,
            savingsApy: SAVINGS_APY,
            interestEarned: gameState.interestEarned,
            // Shown per in-game day so the number lines up with when it lands.
            dailyInterest: Math.round(dailySavingsInterest(gameState.savings)),
            monthlyIncome: gameState.monthlyIncome,
            monthlyExpenses: monthlyFixedExpenses(ownsHome),
            expenseBreakdown: FIXED_EXPENSES.filter((e) => !(ownsHome && e.replacedByOwnership)),
            ownsHome,
            creditCard: cardUnlocked
                ? {
                      balance: gameState.creditCardBalance,
                      limit: CREDIT_CARD_LIMIT,
                      available: Math.max(0, CREDIT_CARD_LIMIT - gameState.creditCardBalance),
                      apr: CREDIT_CARD_APR,
                      minimumDue: Math.ceil(gameState.creditCardBalance * CREDIT_CARD_MIN_PAYMENT_RATIO),
                      interestCharged: gameState.creditCardInterest,
                  }
                : null,
            loanCommitment: loans.reduce((sum, l) => sum + l.emi, 0),
            savingsUnlocked: hasFeature(gameState.financeLevel, 'savings_interest'),
            fdUnlocked: hasFeature(gameState.financeLevel, 'fixed_deposits'),
            loansUnlocked: hasFeature(gameState.financeLevel, 'loans'),
        },
    });
}));

/**
 * POST /api/bank/deposit
 * Move cash into savings.
 */
router.post('/deposit', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { amount } = amountSchema.parse(req.body);

    const gameState = await prisma.gameState.findUnique({ where: { userId } });
    if (!gameState) throw createError('Game state not found', 404, 'NOT_FOUND');
    if (gameState.cash < amount) throw createError('Insufficient cash', 400, 'INSUFFICIENT_FUNDS');

    // Cash out and savings in commit together, or neither does.
    await recordTransaction(
        {
            userId,
            type: 'savings_deposit',
            amount: -amount,
            description: 'Deposit into savings',
        },
        () => ({ savings: { increment: amount } })
    ).catch((error) => {
        // The ledger re-checks cash inside the transaction; a concurrent spend
        // can make the pre-check above stale.
        if (error instanceof Error && error.message === 'Insufficient funds') {
            throw createError('Insufficient cash', 400, 'INSUFFICIENT_FUNDS');
        }
        throw error;
    });

    await syncObjectives(userId);
    const updated = await prisma.gameState.findUnique({ where: { userId } });

    res.json({
        success: true,
        data: { cash: updated!.cash, savings: updated!.savings },
    });
}));

/**
 * POST /api/bank/withdraw
 * Move savings back into cash. Always allowed — instant access is the entire
 * point of a savings account, and the contrast with a fixed deposit is the
 * lesson at Level 2.
 */
router.post('/withdraw', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { amount } = amountSchema.parse(req.body);

    const gameState = await prisma.gameState.findUnique({ where: { userId } });
    if (!gameState) throw createError('Game state not found', 404, 'NOT_FOUND');
    if (gameState.savings < amount) throw createError('Insufficient savings', 400, 'INSUFFICIENT_FUNDS');

    // Validated again inside the transaction, so two withdrawals racing each
    // other cannot both pass the check above and push savings negative.
    await recordTransaction(
        {
            userId,
            type: 'savings_withdraw',
            amount,
            description: 'Withdrawal from savings',
        },
        (current) => {
            if (current.savings < amount) {
                throw createError('Insufficient savings', 400, 'INSUFFICIENT_FUNDS');
            }
            return { savings: { decrement: amount } };
        }
    );

    const updated = await prisma.gameState.findUnique({ where: { userId } });
    res.json({ success: true, data: { cash: updated!.cash, savings: updated!.savings } });
}));

/**
 * POST /api/bank/card/repay
 * Pay down the credit-card balance. Clearing it in full is what makes the card
 * free; anything left accrues at CREDIT_CARD_APR next month.
 */
router.post('/card/repay', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { amount } = amountSchema.parse(req.body);

    const gameState = await prisma.gameState.findUnique({ where: { userId } });
    if (!gameState) throw createError('Game state not found', 404, 'NOT_FOUND');
    if (!hasFeature(gameState.financeLevel, 'credit_card')) {
        throw createError('Credit cards unlock at Level 3.', 403, 'FEATURE_LOCKED');
    }

    const payment = Math.min(amount, gameState.creditCardBalance);
    if (payment <= 0) throw createError('Nothing outstanding', 400, 'NOTHING_DUE');
    if (gameState.cash < payment) throw createError('Insufficient cash', 400, 'INSUFFICIENT_FUNDS');

    await recordTransaction({
        userId,
        type: 'card_repay',
        amount: -payment,
        description: 'Credit card repayment',
    });
    await prisma.gameState.update({
        where: { userId },
        data: { creditCardBalance: { decrement: payment } },
    });

    const updated = await prisma.gameState.findUnique({ where: { userId } });
    res.json({
        success: true,
        data: {
            paid: payment,
            balance: updated!.creditCardBalance,
            cleared: updated!.creditCardBalance === 0,
        },
    });
}));

export default router;
