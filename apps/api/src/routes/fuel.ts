/**
 * Vehicle refuelling.
 *
 * The fuel gauge itself is client state — it depletes every frame while
 * driving, and a value that changes that often has no business living in the
 * database (see game3d/fuelState.ts on the web side for why it's a plain
 * mutable singleton rather than React/zustand state). But *paying* for a
 * refill is real money, so that half goes through the same ledger every other
 * purchase in the game does rather than faking a client-only cash edit that
 * the next gameState refetch would silently erase.
 */

import { Router } from 'express';
import { prisma } from '@fincraft/database';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';
import { recordTransaction } from '../services/ledger';

const router = Router();

/** Flat price for a full tank. Nothing else server-side needs this figure, so
 *  it lives here rather than in @fincraft/shared. */
export const REFUEL_COST = 10500;

/**
 * POST /api/fuel/refill
 * Debits REFUEL_COST cash and logs it as an expense. The client resets its own
 * fuel gauge to full once this succeeds.
 */
router.post('/refill', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const gameState = await prisma.gameState.findUnique({ where: { userId } });
    if (!gameState) throw createError('Game state not found', 404, 'STATE_NOT_FOUND');
    if (gameState.cash < REFUEL_COST) {
        throw createError('Insufficient funds', 400, 'INSUFFICIENT_FUNDS');
    }

    const transaction = await recordTransaction({
        userId,
        type: 'expense',
        amount: -REFUEL_COST,
        description: 'Vehicle refuel',
    });

    res.json({
        success: true,
        data: { cost: REFUEL_COST, balanceAfter: transaction.balanceAfter },
    });
}));

export default router;
