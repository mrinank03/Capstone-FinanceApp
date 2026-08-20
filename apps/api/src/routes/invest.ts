/**
 * Investment Routes (Buy/Sell stocks, FDs)
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@fincraft/database';
import {
    GAME_CONFIG,
    canTradeCategory,
    CATEGORY_LABELS,
    ASSET_CATEGORY_MIN_LEVEL,
    FD_PRODUCTS,
    FD_PREMATURE_APY,
} from '@fincraft/shared';
import {
    isPanicSellCondition,
    calculatePriceChange7d,
    calculateActionXP,
    computeCapitalGains,
    calculateMaturityAmount,
} from '@fincraft/simulation';
import { syncObjectives } from '../services/progression';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';
import { recordTransaction, TransactionInput } from '../services/ledger';
import { updateUserLevel } from '../services/level';

const router = Router();

// ===========================================
// VALIDATION SCHEMAS
// ===========================================

const buyStockSchema = z.object({
    assetId: z.string(),
    amount: z.number().positive().optional(),
    quantity: z.number().positive().optional(),
}).refine(data => data.amount || data.quantity, {
    message: 'Either amount or quantity must be provided',
});

const sellStockSchema = z.object({
    assetId: z.string(),
    quantity: z.number().positive(),
});

const openFDSchema = z.object({
    fdType: z.string(),
    amount: z.number().int().min(GAME_CONFIG.MIN_INVESTMENT),
});

// ===========================================
// ROUTES
// ===========================================

/**
 * GET /api/invest/assets
 * Get all available assets (filtered by user level)
 */
router.get('/assets', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    
    // Get user's game state to check level
    const gameState = await prisma.gameState.findUnique({
        where: { userId },
    });

    const userLevel = gameState?.level || 1;
    const category = req.query.category as string | undefined;

    const whereClause: any = { 
        isActive: true,
        // Remove level filter to show all assets (including locked ones)
    };

    if (category) {
        whereClause.category = category;
    }

    // Fetch all tradeable assets (not FDs)
    const tradeableCategories = ['stock', 'commodity', 'crypto', 'bond', 'mutual_fund'];
    whereClause.category = { in: tradeableCategories };

    const assets = await prisma.asset.findMany({
        where: whereClause,
        orderBy: [
            { category: 'asc' },
            { unlockLevel: 'asc' },
            { symbol: 'asc' }
        ],
    });

    // Add lock status to each asset
    const assetsWithLockStatus = assets.map(asset => ({
        ...asset,
        isLocked: asset.unlockLevel > userLevel,
    }));

    res.json({
        success: true,
        data: assetsWithLockStatus,
        userLevel,
    });
}));

/**
 * GET /api/invest/candles/:assetId
 * Get OHLC candlestick data for a stock
 */
// How many days of history each chart range covers. `all` means everything.
const TIMEFRAME_DAYS: Record<string, number | null> = {
    '1d': 1, '7d': 7, '30d': 30, '3m': 90, '1y': 365, 'all': null,
};

// Candles are bucketed down to roughly this many before being returned. A year
// of daily points drawn one-per-candle comes out about two pixels wide and reads
// as a solid smear, so longer ranges are aggregated into weekly or monthly
// candles instead of being sent raw.
const TARGET_CANDLES = 60;

router.get('/candles/:assetId', authenticate, asyncHandler(async (req, res) => {
    const { assetId } = req.params;
    const timeframe = (req.query.timeframe as string) || '30d';
    const days = timeframe in TIMEFRAME_DAYS ? TIMEFRAME_DAYS[timeframe] : 30;

    // PriceHistory holds one close per in-game day, which is the only price
    // series that actually exists — CandleData is never written to. Real OHLC is
    // derived from it here rather than invented in the client.
    const points = await prisma.priceHistory.findMany({
        where: { assetId },
        orderBy: { timestamp: 'desc' },
        ...(days ? { take: days } : {}),
        select: { timestamp: true, price: true },
    });
    points.reverse();

    if (points.length === 0) {
        res.json({ success: true, data: [] });
        return;
    }

    const bucketSize = Math.max(1, Math.ceil(points.length / TARGET_CANDLES));
    const candles: {
        timestamp: string; open: number; high: number; low: number; close: number; volume: number;
    }[] = [];

    for (let i = 0; i < points.length; i += bucketSize) {
        const bucket = points.slice(i, i + bucketSize);
        const closes = bucket.map(p => p.price);
        // Open is the previous candle's close so the series joins up; the very
        // first one has nothing before it, so it opens where it closes.
        const open = candles.length > 0 ? candles[candles.length - 1].close : closes[0];
        const close = closes[closes.length - 1];

        candles.push({
            timestamp: bucket[bucket.length - 1].timestamp.toISOString(),
            open,
            high: Math.max(open, ...closes),
            low: Math.min(open, ...closes),
            close,
            volume: 0,
        });
    }

    res.json({ success: true, data: candles });
}));

/**
 * GET /api/invest/price-history/:assetId
 * Get price history for a stock (for charts)
 */
router.get('/price-history/:assetId', authenticate, asyncHandler(async (req, res) => {
    const { assetId } = req.params;
    const limit = parseInt(req.query.limit as string) || 30; // Default 30 data points

    const priceHistory = await prisma.priceHistory.findMany({
        where: { assetId },
        orderBy: { timestamp: 'desc' },
        take: limit,
    });

    // Reverse to get chronological order
    const history = priceHistory.reverse().map(ph => ({
        date: ph.timestamp.toISOString(),
        price: ph.price,
    }));

    res.json({
        success: true,
        data: history,
    });
}));

/**
 * POST /api/invest/buy
 * Buy stocks, commodities, crypto, bonds, or mutual funds
 */
router.post('/buy', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const data = buyStockSchema.parse(req.body);

    // Get user's level
    const gameState = await prisma.gameState.findUnique({
        where: { userId },
    });

    if (!gameState) {
        throw createError('Game state not found', 404, 'NOT_FOUND');
    }

    // Get asset
    const asset = await prisma.asset.findUnique({
        where: { id: data.assetId },
    });

    const tradableCategories = ['stock', 'commodity', 'crypto', 'bond', 'mutual_fund', 'index_fund'];
    if (!asset || !tradableCategories.includes(asset.category)) {
        throw createError('Asset not found or not tradeable', 404, 'ASSET_NOT_FOUND');
    }

    // Access is decided by the curriculum, not by Asset.unlockLevel. That column
    // is keyed to the XP level, which rises just by playing, and would let a
    // player reach crypto without ever having met Milo.
    if (!canTradeCategory(gameState.financeLevel, asset.category)) {
        const required = ASSET_CATEGORY_MIN_LEVEL[asset.category];
        throw createError(
            `${CATEGORY_LABELS[asset.category] ?? asset.category} unlocks at Level ${required}. You are on Level ${gameState.financeLevel}.`,
            403,
            'ASSET_LOCKED'
        );
    }

    // Calculate quantity to buy
    let quantity: number;
    let totalCost: number;

    if (data.quantity) {
        quantity = data.quantity;
        totalCost = Math.round(quantity * asset.currentPrice);
    } else if (data.amount) {
        totalCost = data.amount;
        quantity = parseFloat((data.amount / asset.currentPrice).toFixed(4));
    } else {
        throw createError('Amount or quantity required', 400, 'INVALID_INPUT');
    }

    // Check minimum investment
    if (totalCost < GAME_CONFIG.MIN_INVESTMENT) {
        throw createError(`Minimum investment is ${GAME_CONFIG.MIN_INVESTMENT / 100} coins`, 400, 'MIN_INVESTMENT');
    }

    // Check user has enough cash (gameState already fetched above)
    if (gameState.cash < totalCost) {
        throw createError('Insufficient funds', 400, 'INSUFFICIENT_FUNDS');
    }

    // Get or create investment position
    let investment = await prisma.investment.findUnique({
        where: { userId_assetId: { userId, assetId: asset.id } },
    });

    // Calculate new average price
    let newQuantity: number;
    let newAvgPrice: number;

    if (investment) {
        const oldValue = investment.quantity * investment.avgPrice;
        newQuantity = investment.quantity + quantity;
        newAvgPrice = Math.round((oldValue + totalCost) / newQuantity);
    } else {
        newQuantity = quantity;
        newAvgPrice = asset.currentPrice;
    }

    // Update or create investment
    investment = await prisma.investment.upsert({
        where: { userId_assetId: { userId, assetId: asset.id } },
        update: {
            quantity: newQuantity,
            avgPrice: newAvgPrice,
        },
        create: {
            userId,
            assetId: asset.id,
            quantity: newQuantity,
            avgPrice: newAvgPrice,
            firstBoughtAt: new Date(),
        },
    });

    // Record transaction
    const transaction = await recordTransaction({
        userId,
        type: 'invest_buy',
        amount: -totalCost,
        description: `Bought ${quantity.toFixed(4)} ${asset.symbol}`,
        assetId: asset.id,
        investmentId: investment.id,
    });

    // Award XP for making an investment
    const xpEarned = calculateActionXP('investment'); // 15 XP
    await prisma.gameState.update({
        where: { userId },
        data: {
            xp: { increment: xpEarned },
        },
    });

    // Update level based on new XP
    const newLevel = await updateUserLevel(userId);

    // Buying is how several curriculum objectives are satisfied, so re-check
    // them here rather than waiting for the next poll.
    await syncObjectives(userId);

    res.json({
        success: true,
        data: {
            investment: {
                assetId: asset.id,
                symbol: asset.symbol,
                quantity: newQuantity,
                avgPrice: newAvgPrice,
                currentPrice: asset.currentPrice,
            },
            transaction,
            xpEarned,
            level: newLevel,
        },
    });
}));

/**
 * POST /api/invest/sell
 * Sell stocks
 */
router.post('/sell', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const data = sellStockSchema.parse(req.body);

    // Get investment
    const investment = await prisma.investment.findUnique({
        where: { userId_assetId: { userId, assetId: data.assetId } },
        include: { asset: true },
    });

    if (!investment || investment.quantity < data.quantity) {
        throw createError('Insufficient shares', 400, 'INSUFFICIENT_SHARES');
    }

    const asset = investment.asset;

    // Calculate sale value
    let saleValue = Math.round(data.quantity * asset.currentPrice);

    // Check for panic sell conditions
    const priceHistory = await prisma.priceHistory.findMany({
        where: { assetId: asset.id },
        orderBy: { timestamp: 'desc' },
        take: 7,
    });

    const prices = priceHistory.map(p => p.price).reverse();
    const priceChange7d = calculatePriceChange7d(asset.currentPrice, prices);

    if (isPanicSellCondition(priceChange7d)) {
        // Apply panic sell fee
        const fee = Math.round(saleValue * GAME_CONFIG.PANIC_SELL_FEE_RATE);
        saleValue -= fee;

        // Record fee transaction
        await recordTransaction({
            userId,
            type: 'fee',
            amount: -fee,
            description: `Panic sell fee on ${asset.symbol}`,
            assetId: asset.id,
        });
    }

    // Update investment
    const newQuantity = investment.quantity - data.quantity;

    if (newQuantity <= 0.0001) {
        // Delete position if nearly zero
        await prisma.investment.delete({
            where: { id: investment.id },
        });
    } else {
        await prisma.investment.update({
            where: { id: investment.id },
            data: { quantity: newQuantity },
        });
    }

    // Capital gains. A gain on paper is not a gain -- tax only bites here, at the
    // moment the profit becomes real, which is the Level 5 lesson made mechanical.
    const costBasis = Math.round(data.quantity * investment.avgPrice);
    const heldSince = investment.firstBoughtAt ?? investment.createdAt;
    const holdingDays = Math.max(0, Math.floor((Date.now() - heldSince.getTime()) / 86400000));
    const gains = computeCapitalGains(saleValue, costBasis, holdingDays);

    // Record transaction
    const transaction = await recordTransaction({
        userId,
        type: 'invest_sell',
        amount: saleValue,
        description: `Sold ${data.quantity.toFixed(4)} ${asset.symbol}`,
        assetId: asset.id,
        investmentId: investment.id,
    });

    if (gains.tax > 0) {
        await recordTransaction({
            userId,
            type: 'capital_gains_tax',
            amount: -gains.tax,
            description: `${gains.isLongTerm ? 'Long-term' : 'Short-term'} capital gains tax on ${asset.symbol}`,
            assetId: asset.id,
        });
        await prisma.gameState.update({
            where: { userId },
            data: { capitalGainsYTD: { increment: gains.gain } },
        });
    }

    await syncObjectives(userId);

    res.json({
        success: true,
        data: {
            saleValue,
            transaction,
            priceChange7d,
            appliedPanicFee: isPanicSellCondition(priceChange7d),
            capitalGains: {
                gain: gains.gain,
                isLongTerm: gains.isLongTerm,
                rate: gains.rate,
                tax: gains.tax,
                netProceeds: gains.netProceeds,
                holdingDays,
            },
        },
    });
}));

/**
 * POST /api/fd/open
 * Open a Fixed Deposit
 */
router.post('/fd/open', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const data = openFDSchema.parse(req.body);

    // Find FD asset
    const fdAsset = await prisma.asset.findFirst({
        where: { symbol: data.fdType, category: 'fd' },
    });

    if (!fdAsset) {
        throw createError('FD type not found', 404, 'FD_NOT_FOUND');
    }

    // Check user has enough cash
    const gameState = await prisma.gameState.findUnique({
        where: { userId },
    });

    if (!gameState) {
        throw createError('Game state not found', 404, 'NOT_FOUND');
    }
    if (!canTradeCategory(gameState.financeLevel, 'fd')) {
        throw createError('Fixed deposits unlock at Level 2.', 403, 'FEATURE_LOCKED');
    }
    if (gameState.cash < data.amount) {
        throw createError('Insufficient funds', 400, 'INSUFFICIENT_FUNDS');
    }

    // Calculate maturity date
    const startDate = new Date();
    const termMonths = fdAsset.minTerm || 6;
    const maturityDate = new Date(startDate);
    maturityDate.setMonth(maturityDate.getMonth() + termMonths);

    // Create FD investment
    const investment = await prisma.investment.create({
        data: {
            userId,
            assetId: fdAsset.id,
            principal: data.amount,
            termMonths,
            startDate,
            maturityDate,
            lockedUntil: maturityDate,
        },
    });

    // Record transaction
    const transaction = await recordTransaction({
        userId,
        type: 'fd_deposit',
        amount: -data.amount,
        description: `Opened ${fdAsset.name}`,
        assetId: fdAsset.id,
        investmentId: investment.id,
    });

    await syncObjectives(userId);

    res.json({
        success: true,
        data: {
            investment: {
                id: investment.id,
                type: fdAsset.symbol,
                principal: data.amount,
                apy: fdAsset.apy,
                termMonths,
                maturityDate: maturityDate.toISOString(),
                maturityAmount: calculateMaturityAmount(data.amount, fdAsset.apy ?? 0, termMonths),
            },
            transaction,
        },
    });
}));

/**
 * GET /api/invest/fd/products
 * The fixed-deposit menu, with the maturity figure worked out for a given amount
 * so Benny's panel can show what the deal is actually worth before it is taken.
 */
router.get('/fd/products', authenticate, asyncHandler(async (req, res) => {
    const amount = Math.max(0, parseInt((req.query.amount as string) || '0', 10) || 0);

    res.json({
        success: true,
        data: FD_PRODUCTS.map((p) => ({
            ...p,
            maturityAmount: amount > 0 ? calculateMaturityAmount(amount, p.apy, p.termMonths) : null,
            interestEarned: amount > 0 ? calculateMaturityAmount(amount, p.apy, p.termMonths) - amount : null,
            prematureApy: FD_PREMATURE_APY,
        })),
    });
}));

/**
 * POST /api/invest/fd/:id/close
 * Close a fixed deposit.
 *
 * Before maturity the contracted rate is torn up and interest is recomputed at
 * the penalty rate on the time actually served. The principal always comes back
 * -- what disappears is the growth the player thought they had, which is the
 * whole point of the Level 2 objective.
 */
router.post('/fd/:id/close', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const investment = await prisma.investment.findFirst({
        where: { id: req.params.id, userId },
        include: { asset: true },
    });

    if (!investment || investment.asset.category !== 'fd' || !investment.principal) {
        throw createError('Deposit not found', 404, 'FD_NOT_FOUND');
    }

    const now = new Date();
    const start = investment.startDate ?? investment.createdAt;
    const maturity = investment.maturityDate ?? now;
    const isPremature = now < maturity;

    const monthsServed = Math.max(
        0,
        Math.floor((now.getTime() - start.getTime()) / (30 * 86400000))
    );

    const apy = isPremature ? FD_PREMATURE_APY : investment.asset.apy ?? 0;
    const months = isPremature ? monthsServed : investment.termMonths ?? 0;
    const payout = calculateMaturityAmount(investment.principal, apy, months);
    const interest = payout - investment.principal;

    // Interest the player would have received had they waited, for the
    // explanation shown afterwards.
    const wouldHaveEarned =
        calculateMaturityAmount(
            investment.principal,
            investment.asset.apy ?? 0,
            investment.termMonths ?? 0
        ) - investment.principal;

    await prisma.investment.delete({ where: { id: investment.id } });

    const transaction = await recordTransaction({
        userId,
        type: isPremature ? 'fd_withdraw' : 'fd_maturity',
        amount: payout,
        description: isPremature
            ? `Broke ${investment.asset.name} early`
            : `${investment.asset.name} matured`,
        assetId: investment.assetId,
    });

    res.json({
        success: true,
        data: {
            payout,
            principal: investment.principal,
            interest,
            isPremature,
            penaltyApy: isPremature ? FD_PREMATURE_APY : null,
            interestForgone: isPremature ? Math.max(0, wouldHaveEarned - interest) : 0,
            monthsServed,
            transaction,
        },
    });
}));

export default router;
