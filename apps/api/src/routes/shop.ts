/**
 * Shop Routes
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@fincraft/database';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';
import { recordTransaction } from '../services/ledger';
import { calculateActionXP } from '@fincraft/simulation';
import { updateUserLevel } from '../services/level';

const router = Router();

const purchaseSchema = z.object({
    itemId: z.string(),
});

/**
 * GET /api/shop/items
 * Get all shop items with ownership status
 */
router.get('/items', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    // Get game state for level check
    const gameState = await prisma.gameState.findUnique({
        where: { userId },
    });

    const userLevel = gameState?.level || 1;
    const userCash = gameState?.cash || 0;
    const userGems = gameState?.gems || 0;

    // Get all items and user's inventory
    const [items, inventory] = await Promise.all([
        prisma.shopItem.findMany({
            where: { isActive: true },
            orderBy: [{ category: 'asc' }, { price: 'asc' }],
        }),
        prisma.inventory.findMany({
            where: { userId },
            select: { itemId: true },
        }),
    ]);

    const ownedIds = new Set(inventory.map(i => i.itemId));

    const itemsWithStatus = items.map(item => ({
        id: item.id,
        name: item.name,
        description: item.description,
        price: item.price,
        currency: item.currency,
        category: item.category,
        xpReward: item.xpReward,
        minLevel: item.minLevel,
        passiveIncome: item.passiveIncome,
        imageUrl: item.imageUrl,
        isOwned: ownedIds.has(item.id),
        // Affordability has to be judged against the item's own currency --
        // comparing a gem price to a coin balance made premium items look
        // purchasable when they were not, and vice versa.
        canPurchase: !ownedIds.has(item.id) &&
            userLevel >= item.minLevel &&
            (item.currency === 'gems' ? userGems : userCash) >= item.price,
    }));

    res.json({
        success: true,
        data: itemsWithStatus,
    });
}));

/**
 * POST /api/shop/purchase
 * Purchase a shop item
 */
router.post('/purchase', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const data = purchaseSchema.parse(req.body);

    // Get item
    const item = await prisma.shopItem.findUnique({
        where: { id: data.itemId },
    });

    if (!item || !item.isActive) {
        throw createError('Item not found', 404, 'ITEM_NOT_FOUND');
    }

    // Check if already owned
    const existing = await prisma.inventory.findUnique({
        where: { userId_itemId: { userId, itemId: data.itemId } },
    });

    if (existing) {
        throw createError('Item already owned', 400, 'ALREADY_OWNED');
    }

    // Get game state
    const gameState = await prisma.gameState.findUnique({
        where: { userId },
    });

    if (!gameState) {
        throw createError('Game state not found', 404, 'STATE_NOT_FOUND');
    }

    // Check level requirement
    if (gameState.level < item.minLevel) {
        throw createError(`Requires level ${item.minLevel}`, 400, 'LEVEL_REQUIRED');
    }

    // Check funds against whichever currency the item is priced in.
    const payingGems = item.currency === 'gems';
    const balance = payingGems ? gameState.gems : gameState.cash;

    if (balance < item.price) {
        throw createError(
            payingGems ? 'Not enough gems' : 'Insufficient funds',
            400,
            payingGems ? 'INSUFFICIENT_GEMS' : 'INSUFFICIENT_FUNDS',
        );
    }

    // Create inventory entry
    await prisma.inventory.create({
        data: { userId, itemId: item.id },
    });

    // Gems are not part of the coin ledger, so they are debited directly and no
    // Transaction row is written -- recordTransaction also adjusts cash, which
    // would charge the player twice in different currencies.
    let transaction: Awaited<ReturnType<typeof recordTransaction>> | null = null;

    if (payingGems) {
        await prisma.gameState.update({
            where: { userId },
            data: { gems: { decrement: item.price } },
        });
    } else {
        transaction = await recordTransaction({
            userId,
            type: 'shop_purchase',
            amount: -item.price,
            description: `Purchased ${item.name}`,
            itemId: item.id,
        });
    }

    // Award XP
    const xpGained = item.xpReward + calculateActionXP('purchase');
    let newLevel: number | undefined;

    if (xpGained > 0) {
        await prisma.gameState.update({
            where: { userId },
            data: { xp: { increment: xpGained } },
        });

        // Update level based on new XP
        newLevel = await updateUserLevel(userId);
    }

    // If property, add passive income
    if (item.category === 'property' && item.passiveIncome) {
        await prisma.gameState.update({
            where: { userId },
            data: { monthlyIncome: { increment: item.passiveIncome } },
        });
    }

    res.json({
        success: true,
        data: {
            item: {
                id: item.id,
                name: item.name,
                category: item.category,
            },
            transaction,
            xpGained,
            newLevel,
        },
    });
}));

/**
 * GET /api/shop/inventory
 * Get user's inventory
 */
router.get('/inventory', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const inventory = await prisma.inventory.findMany({
        where: { userId },
        include: { item: true },
        orderBy: { unlockedAt: 'desc' },
    });

    res.json({
        success: true,
        data: inventory.map(inv => ({
            id: inv.item.id,
            name: inv.item.name,
            description: inv.item.description,
            category: inv.item.category,
            // What it cost and what it earns, so the client can show an owned
            // property as a holding rather than just a name.
            price: inv.item.price,
            currency: inv.item.currency,
            passiveIncome: inv.item.passiveIncome,
            isEquipped: inv.isEquipped,
            unlockedAt: inv.unlockedAt,
        })),
    });
}));

export default router;
