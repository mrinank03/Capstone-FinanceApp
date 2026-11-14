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
import { z } from 'zod';
import { prisma } from '@fincraft/database';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';
import { recordTransaction } from '../services/ledger';

const router = Router();

/** Price of one percent of the tank: 1.00. Arrive at 23% and a fill costs 77. */
export const FUEL_PRICE_PER_PERCENT = 100;

const refillSchema = z.object({
    /** Fuel left in the tank, 0-100 (the gauge is client-side). */
    fuelPercent: z.number().min(0).max(100),
});

/** Cost to fill the tank from a reading: 1.00 for every whole percent missing. */
export function refillCost(fuelPercent: number): number {
    return (100 - Math.floor(Math.min(100, Math.max(0, fuelPercent)))) * FUEL_PRICE_PER_PERCENT;
}

/**
 * POST /api/fuel/refill
 * Fills the tank. Debits 1.00 for every percent that was missing and logs it as
 * an expense; the client then resets its own fuel gauge to full.
 */
router.post('/refill', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { fuelPercent } = refillSchema.parse(req.body ?? {});
    const cost = refillCost(fuelPercent);
    if (cost <= 0) {
        return res.json({ success: true, data: { cost: 0, litresPercent: 0 } });
    }

    const gameState = await prisma.gameState.findUnique({ where: { userId } });
    if (!gameState) throw createError('Game state not found', 404, 'STATE_NOT_FOUND');
    if (gameState.cash < cost) {
        throw createError('Insufficient funds', 400, 'INSUFFICIENT_FUNDS');
    }

    const filled = cost / FUEL_PRICE_PER_PERCENT;
    const transaction = await recordTransaction({
        userId,
        type: 'expense',
        amount: -cost,
        description: `Fuel — filled ${filled}% of the tank`,
    });

    res.json({
        success: true,
        data: { cost, filledPercent: filled, balanceAfter: transaction.balanceAfter },
    });
}));

export default router;
