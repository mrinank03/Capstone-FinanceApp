/**
 * Ledger Service - Immutable Transaction Recording
 */

import { prisma, TransactionType } from '@fincraft/database';

export interface TransactionInput {
    userId: string;
    type: TransactionType;
    amount: number;  // Positive for credit, negative for debit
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

/**
 * Record a transaction in the immutable ledger
 * Also updates the user's game state (cash and net worth)
 */
export async function recordTransaction(
    input: TransactionInput
): Promise<TransactionResult> {
    // Use a transaction to ensure atomicity
    return prisma.$transaction(async (tx) => {
        // Get current game state
        const gameState = await tx.gameState.findUnique({
            where: { userId: input.userId },
        });

        if (!gameState) {
            throw new Error('Game state not found');
        }

        // Calculate new balance
        const newCash = gameState.cash + input.amount;

        // Prevent negative balance (except for loans)
        if (newCash < 0 && input.type !== 'loan') {
            throw new Error('Insufficient funds');
        }

        // Create transaction record
        const transaction = await tx.transaction.create({
            data: {
                userId: input.userId,
                type: input.type,
                amount: input.amount,
                balanceAfter: newCash,
                description: input.description,
                assetId: input.assetId,
                eventId: input.eventId,
                investmentId: input.investmentId,
                itemId: input.itemId,
            },
        });

        // Update game state
        await tx.gameState.update({
            where: { userId: input.userId },
            data: {
                cash: newCash,
                // Net worth updates will be handled separately (includes investments)
            },
        });

        return {
            id: transaction.id,
            type: transaction.type,
            amount: transaction.amount,
            balanceAfter: transaction.balanceAfter,
            timestamp: transaction.timestamp,
            description: transaction.description || undefined,
        };
    });
}

/**
 * Calculate net worth from cash and investments
 */
export async function calculateNetWorth(userId: string): Promise<number> {
    const gameState = await prisma.gameState.findUnique({
        where: { userId },
    });

    if (!gameState) {
        throw new Error('Game state not found');
    }

    // Get all investments
    const investments = await prisma.investment.findMany({
        where: { userId },
        include: { asset: true },
    });

    let investmentValue = 0;

    for (const inv of investments) {
        if (inv.asset.category === 'stock') {
            investmentValue += Math.round(inv.quantity * inv.asset.currentPrice);
        } else if (inv.asset.category === 'fd' && inv.principal) {
            investmentValue += inv.principal;
            // Note: Could add accrued interest here
        }
    }

    return gameState.cash + investmentValue;
}

/**
 * Update net worth in game state
 */
export async function updateNetWorth(userId: string): Promise<number> {
    const netWorth = await calculateNetWorth(userId);

    await prisma.gameState.update({
        where: { userId },
        data: { netWorth },
    });

    return netWorth;
}

/**
 * Get ledger summary for a period
 */
export async function getLedgerSummary(
    userId: string,
    fromDate: Date,
    toDate: Date
): Promise<{
    totalIncome: number;
    totalExpenses: number;
    netChange: number;
    transactionCount: number;
}> {
    const transactions = await prisma.transaction.findMany({
        where: {
            userId,
            timestamp: {
                gte: fromDate,
                lte: toDate,
            },
        },
    });

    let totalIncome = 0;
    let totalExpenses = 0;

    for (const tx of transactions) {
        if (tx.amount > 0) {
            totalIncome += tx.amount;
        } else {
            totalExpenses += Math.abs(tx.amount);
        }
    }

    return {
        totalIncome,
        totalExpenses,
        netChange: totalIncome - totalExpenses,
        transactionCount: transactions.length,
    };
}
