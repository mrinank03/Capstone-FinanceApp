/**
 * Cosmetics — avatar accessories, colours and vehicles.
 *
 * Replaces the localStorage-only Style Studio and Dealership, where
 * `buyAccessory()` / `buyVehicle()` pushed an id into a zustand store and no cash
 * ever moved. A ₹35,000 supercar was free, level requirements were unenforced,
 * and clearing site data wiped the wardrobe.
 *
 * The catalog stays in code (it drives procedural 3D geometry, so it is not shop
 * data) but it lives in @fincraft/shared where the server can price it. Ownership
 * is server state.
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@fincraft/database';
import {
    ACCESSORIES,
    VEHICLES,
    BODY_COLORS,
    SKIN_TONES,
    PANTS_COLORS,
    findCosmetic,
    getAccessory,
    DEFAULT_APPEARANCE,
    xpForAction,
} from '@fincraft/shared';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';
import { recordTransaction } from '../services/ledger';
import { updateUserLevel } from '../services/level';

const router = Router();

const purchaseSchema = z.object({ cosmeticId: z.string().min(1) });
const equipSchema = z.object({
    cosmeticId: z.string().min(1).nullable(),
    kind: z.enum(['accessory', 'vehicle']),
});

/** Colour values the client is allowed to set, so a palette cannot be bypassed. */
const ALLOWED_COLORS = {
    bodyColor: new Set(BODY_COLORS.map((c) => c.value)),
    skinTone: new Set(SKIN_TONES.map((c) => c.value)),
    pantsColor: new Set(PANTS_COLORS.map((c) => c.value)),
};

const appearanceSchema = z.object({
    bodyColor: z.string().optional(),
    skinTone: z.string().optional(),
    pantsColor: z.string().optional(),
});

/**
 * GET /api/cosmetics
 * The whole wardrobe: catalog, what is owned, what is equipped, and colours.
 * One call so the Style Studio and Dealership can render without guessing.
 */
router.get('/', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const [gameState, owned, appearance] = await Promise.all([
        prisma.gameState.findUnique({ where: { userId }, select: { level: true, cash: true } }),
        prisma.cosmeticOwnership.findMany({ where: { userId } }),
        prisma.appearance.findUnique({ where: { userId } }),
    ]);

    const level = gameState?.level ?? 1;
    const cash = gameState?.cash ?? 0;
    const ownedIds = new Set(owned.map((o) => o.cosmeticId));
    const equippedIds = new Set(owned.filter((o) => o.equipped).map((o) => o.cosmeticId));

    const decorate = <T extends { id: string; price: number; minLevel: number }>(item: T) => ({
        ...item,
        isOwned: ownedIds.has(item.id),
        isEquipped: equippedIds.has(item.id),
        // Free items count as affordable, which is how the starter hair works.
        canPurchase: !ownedIds.has(item.id) && level >= item.minLevel && cash >= item.price,
        lockedByLevel: level < item.minLevel,
    });

    res.json({
        success: true,
        data: {
            accessories: ACCESSORIES.map(decorate),
            vehicles: VEHICLES.map(decorate),
            palettes: { bodyColors: BODY_COLORS, skinTones: SKIN_TONES, pantsColors: PANTS_COLORS },
            appearance: {
                bodyColor: appearance?.bodyColor ?? DEFAULT_APPEARANCE.bodyColor,
                skinTone: appearance?.skinTone ?? DEFAULT_APPEARANCE.skinTone,
                pantsColor: appearance?.pantsColor ?? DEFAULT_APPEARANCE.pantsColor,
            },
            equippedAccessories: ACCESSORIES.filter((a) => equippedIds.has(a.id)).map((a) => a.id),
            equippedVehicle: VEHICLES.find((v) => equippedIds.has(v.id))?.id ?? null,
            level,
            cash,
        },
    });
}));

/**
 * POST /api/cosmetics/purchase
 * Buys a catalog item: checks level, debits cash through the ledger, records
 * ownership, and equips it so the purchase is visible immediately.
 */
router.post('/purchase', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { cosmeticId } = purchaseSchema.parse(req.body);

    // Price comes from the catalog, never from the request body.
    const item = findCosmetic(cosmeticId);
    if (!item) {
        throw createError('Unknown cosmetic', 404, 'COSMETIC_NOT_FOUND');
    }

    const existing = await prisma.cosmeticOwnership.findUnique({
        where: { userId_cosmeticId: { userId, cosmeticId } },
    });
    if (existing) {
        throw createError('You already own this', 409, 'ALREADY_OWNED');
    }

    const gameState = await prisma.gameState.findUnique({
        where: { userId },
        select: { level: true, cash: true },
    });
    if (!gameState) {
        throw createError('Game state not found', 404, 'STATE_NOT_FOUND');
    }

    if (gameState.level < item.minLevel) {
        throw createError(`${item.name} unlocks at level ${item.minLevel}`, 403, 'LEVEL_REQUIRED');
    }
    if (gameState.cash < item.price) {
        throw createError('Insufficient funds', 400, 'INSUFFICIENT_FUNDS');
    }

    // Free items skip the ledger — a zero-amount transaction is refused by the
    // invariant, and rightly so: nothing moved.
    const transaction = item.price > 0
        ? await recordTransaction({
            userId,
            type: 'shop_purchase',
            amount: -item.price,
            description: `Bought ${item.name}`,
        })
        : null;

    await prisma.cosmeticOwnership.create({
        data: { userId, cosmeticId, kind: item.kind, pricePaid: item.price },
    });

    await equipCosmetic(userId, cosmeticId, item.kind);

    const xpEarned = xpForAction('purchase');
    await prisma.gameState.update({ where: { userId }, data: { xp: { increment: xpEarned } } });
    const level = await updateUserLevel(userId);

    res.json({
        success: true,
        data: {
            cosmeticId,
            name: item.name,
            pricePaid: item.price,
            balanceAfter: transaction?.balanceAfter ?? gameState.cash,
            xpEarned,
            level,
        },
    });
}));

/**
 * POST /api/cosmetics/equip
 * Equips or unequips an owned item. `cosmeticId: null` clears the slot.
 */
router.post('/equip', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { cosmeticId, kind } = equipSchema.parse(req.body);

    if (cosmeticId === null) {
        await unequipKind(userId, kind);
        return res.json({ success: true, data: { equipped: null } });
    }

    const owned = await prisma.cosmeticOwnership.findUnique({
        where: { userId_cosmeticId: { userId, cosmeticId } },
    });
    if (!owned) {
        throw createError('You do not own this', 403, 'NOT_OWNED');
    }

    // Toggling the equipped item off is the same gesture as equipping it.
    if (owned.equipped) {
        await prisma.cosmeticOwnership.update({
            where: { id: owned.id },
            data: { equipped: false },
        });
        return res.json({ success: true, data: { equipped: null } });
    }

    await equipCosmetic(userId, cosmeticId, owned.kind);
    res.json({ success: true, data: { equipped: cosmeticId } });
}));

/**
 * PATCH /api/cosmetics/appearance
 * Sets avatar colours. Free, but validated against the palette.
 */
router.patch('/appearance', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const patch = appearanceSchema.parse(req.body);

    for (const [field, value] of Object.entries(patch) as [keyof typeof ALLOWED_COLORS, string][]) {
        if (value && !ALLOWED_COLORS[field].has(value)) {
            throw createError(`${value} is not an available ${field}`, 400, 'INVALID_COLOR');
        }
    }

    const appearance = await prisma.appearance.upsert({
        where: { userId },
        update: patch,
        create: { userId, ...DEFAULT_APPEARANCE, ...patch },
    });

    res.json({
        success: true,
        data: {
            bodyColor: appearance.bodyColor,
            skinTone: appearance.skinTone,
            pantsColor: appearance.pantsColor,
        },
    });
}));

// ===========================================
// EQUIP RULES
// ===========================================

/**
 * Accessories: one per slot type (you cannot wear two hats).
 * Vehicles: one at a time, since equipping one replaces the avatar entirely.
 */
async function equipCosmetic(userId: string, cosmeticId: string, kind: string): Promise<void> {
    if (kind === 'vehicle') {
        await prisma.cosmeticOwnership.updateMany({
            where: { userId, kind: 'vehicle', equipped: true },
            data: { equipped: false },
        });
    } else {
        const accessory = getAccessory(cosmeticId);
        if (accessory) {
            const sameType = ACCESSORIES.filter((a) => a.type === accessory.type).map((a) => a.id);
            await prisma.cosmeticOwnership.updateMany({
                where: { userId, cosmeticId: { in: sameType }, equipped: true },
                data: { equipped: false },
            });
        }
    }

    await prisma.cosmeticOwnership.update({
        where: { userId_cosmeticId: { userId, cosmeticId } },
        data: { equipped: true },
    });
}

async function unequipKind(userId: string, kind: 'accessory' | 'vehicle'): Promise<void> {
    await prisma.cosmeticOwnership.updateMany({
        where: { userId, kind, equipped: true },
        data: { equipped: false },
    });
}

export default router;
