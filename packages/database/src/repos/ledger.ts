/**
 * The ledger — the only way money moves.
 *
 * WHY THIS LIVES HERE
 * -------------------
 * `recordTransaction` used to exist only in `apps/api/src/services/ledger.ts`,
 * which the worker cannot import. So the worker wrote its own cash mutations
 * inline — and got the running balance wrong: FD interest computed
 * `balanceAfter: newCash + totalInterest` against an accumulator, so with two
 * deposits the second row recorded a balance that never existed.
 *
 * There is now one implementation, in the package that owns the Prisma client,
 * used by the API and the worker alike. The invariant it enforces
 * (`cash == sum(transactions)`) is a pure function in
 * `@fincraft/shared/ledger`, so it is unit-tested without a database.
 */

import { applyToBalance } from '@fincraft/shared';
import type { TransactionType as SharedTransactionType } from '@fincraft/shared';
import { prisma } from '../index';
import type { TransactionType } from '@prisma/client';

export interface TransactionInput {
    userId: string;
    type: TransactionType;
    /** Signed integer paise. Positive credits, negative debits. */
    amount: number;
    description?: string;
    assetId?: string;
    eventId?: string;
    investmentId?: string;
    itemId?: string;
}

export interface TransactionResult {
    id: string;
    type: TransactionType;
    amount: number;
    balanceAfter: number;
    timestamp: Date;
    description?: string;
}

export class LedgerError extends Error {
    constructor(message: string, readonly code: 'INSUFFICIENT_FUNDS' | 'INVALID_AMOUNT' | 'NO_GAME_STATE') {
        super(message);
        this.name = 'LedgerError';
    }
}

/**
 * Record a transaction and move the balance atomically.
 *
 * Every credit and debit in the game goes through here — gig payouts, cosmetic
 * purchases, daily rewards, salary, interest, event impacts, trades. If a
 * feature changes a player's cash without a row here, the invariant breaks and
 * the reconciliation check in `reconcile()` will catch it.
 */
export async function recordTransaction(input: TransactionInput): Promise<TransactionResult> {
    return prisma.$transaction(async (tx) => {
        const gameState = await tx.gameState.findUnique({ where: { userId: input.userId } });
        if (!gameState) {
            throw new LedgerError('Game state not found', 'NO_GAME_STATE');
        }

        const change = applyToBalance(
            gameState.cash,
            input.amount,
            input.type as unknown as SharedTransactionType,
        );

        if (!change.ok) {
            if (change.reason === 'insufficient_funds') {
                throw new LedgerError('Insufficient funds', 'INSUFFICIENT_FUNDS');
            }
            throw new LedgerError(
                change.reason === 'not_an_integer'
                    ? 'Amount must be whole paise'
                    : 'Amount must be non-zero',
                'INVALID_AMOUNT',
            );
        }

        const transaction = await tx.transaction.create({
            data: {
                userId: input.userId,
                type: input.type,
                amount: input.amount,
                balanceAfter: change.balanceAfter,
                description: input.description,
                assetId: input.assetId,
                eventId: input.eventId,
                investmentId: input.investmentId,
                itemId: input.itemId,
            },
        });

        await tx.gameState.update({
            where: { userId: input.userId },
            data: { cash: change.balanceAfter },
        });

        return {
            id: transaction.id,
            type: transaction.type,
            amount: transaction.amount,
            balanceAfter: transaction.balanceAfter,
            timestamp: transaction.timestamp,
            description: transaction.description ?? undefined,
        };
    });
}

/**
 * Like `recordTransaction`, but returns null instead of throwing when the player
 * cannot afford it. For background work (the worker applying an event cost) where
 * a shortfall is a normal outcome rather than an error to surface.
 */
export async function tryRecordTransaction(
    input: TransactionInput,
): Promise<TransactionResult | null> {
    try {
        return await recordTransaction(input);
    } catch (error) {
        if (error instanceof LedgerError && error.code === 'INSUFFICIENT_FUNDS') {
            return null;
        }
        throw error;
    }
}

/**
 * Net worth = cash + every holding, valued at the current price.
 *
 * The previous implementation only counted `stock` and `fd`, so commodity,
 * crypto, bond and mutual-fund positions were invisible — a player could hold
 * ₹50,000 of gold and see it nowhere in their net worth.
 */
export async function calculateNetWorth(userId: string): Promise<number> {
    const [gameState, investments] = await Promise.all([
        prisma.gameState.findUnique({ where: { userId }, select: { cash: true } }),
        prisma.investment.findMany({ where: { userId }, include: { asset: true } }),
    ]);

    if (!gameState) {
        throw new LedgerError('Game state not found', 'NO_GAME_STATE');
    }

    let holdingsValue = 0;

    for (const investment of investments) {
        if (investment.asset.category === 'fd') {
            // Principal only. Accrued interest is credited to cash monthly by the
            // worker, so counting it here as well would double it.
            holdingsValue += investment.principal ?? 0;
        } else {
            holdingsValue += Math.round(investment.quantity * investment.asset.currentPrice);
        }
    }

    return gameState.cash + holdingsValue;
}

export async function updateNetWorth(userId: string): Promise<number> {
    const netWorth = await calculateNetWorth(userId);
    await prisma.gameState.update({ where: { userId }, data: { netWorth } });
    return netWorth;
}

/**
 * Does the stored cash balance match the transaction log?
 *
 * Exposed so a dev endpoint and the test suite can assert the core invariant
 * against real data. `openingBalance` is the starting cash a player was created
 * with, since that grant predates any transaction row.
 */
export async function reconcile(
    userId: string,
    openingBalance: number,
): Promise<{ ok: boolean; storedCash: number; replayedCash: number; drift: number }> {
    const [gameState, transactions] = await Promise.all([
        prisma.gameState.findUnique({ where: { userId }, select: { cash: true } }),
        prisma.transaction.findMany({ where: { userId }, select: { amount: true } }),
    ]);

    if (!gameState) {
        throw new LedgerError('Game state not found', 'NO_GAME_STATE');
    }

    const replayedCash = transactions.reduce((sum, tx) => sum + tx.amount, openingBalance);

    return {
        ok: replayedCash === gameState.cash,
        storedCash: gameState.cash,
        replayedCash,
        drift: gameState.cash - replayedCash,
    };
}

export async function getLedgerSummary(
    userId: string,
    fromDate: Date,
    toDate: Date,
): Promise<{ totalIncome: number; totalExpenses: number; netChange: number; transactionCount: number }> {
    const transactions = await prisma.transaction.findMany({
        where: { userId, timestamp: { gte: fromDate, lte: toDate } },
        select: { amount: true },
    });

    let totalIncome = 0;
    let totalExpenses = 0;

    for (const tx of transactions) {
        if (tx.amount > 0) totalIncome += tx.amount;
        else totalExpenses += Math.abs(tx.amount);
    }

    return {
        totalIncome,
        totalExpenses,
        netChange: totalIncome - totalExpenses,
        transactionCount: transactions.length,
    };
}
