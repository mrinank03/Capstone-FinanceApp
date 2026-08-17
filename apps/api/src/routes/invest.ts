/**
 * Investment Routes (Buy/Sell stocks, FDs)
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma, DAILY_TIMEFRAME } from '@fincraft/database';
import { GAME_CONFIG } from '@fincraft/shared';
import { isPanicSellCondition, calculatePriceChange7d, calculateActionXP } from '@fincraft/simulation';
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
 * OHLC candles for an asset.
 *
 * This used to return `[]` for every request — nothing wrote `CandleData` at all,
 * and the default timeframe was `'daily'` while the model's default was `'1d'`.
 * The market runner now writes real OHLC built from four intraday sub-steps
 * (packages/simulation/src/market.ts), so there is genuine data to serve.
 *
 * The client's `timeframe` parameter names a *range* ('30d', '1y'), not a
 * granularity, and only daily candles exist today — so granularity is fixed and
 * `limit` decides how much history comes back. Week 7's intraday engine adds
 * 5-minute candles, at which point this maps range -> granularity properly.
 */
router.get('/candles/:assetId', authenticate, asyncHandler(async (req, res) => {
    const { assetId } = req.params;
    const limit = Math.min(1000, Math.max(1, parseInt(req.query.limit as string) || 30));

    const candles = await prisma.candleData.findMany({
        where: { assetId, timeframe: DAILY_TIMEFRAME },
        orderBy: { timestamp: 'desc' },
        take: limit,
    });

    // Reverse to get chronological order
    const candleData = candles.reverse().map(c => ({
        timestamp: c.timestamp.toISOString(),
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
        volume: c.volume,
    }));

    res.json({
        success: true,
        data: candleData,
    });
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

    const tradableCategories = ['stock', 'commodity', 'crypto', 'bond', 'mutual_fund'];
    if (!asset || !tradableCategories.includes(asset.category)) {
        throw createError('Asset not found or not tradeable', 404, 'ASSET_NOT_FOUND');
    }

    // Check if user has unlocked this asset
    if (asset.unlockLevel > gameState.level) {
        throw createError(
            `This asset unlocks at level ${asset.unlockLevel}. You are level ${gameState.level}.`,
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

    // Record transaction
    const transaction = await recordTransaction({
        userId,
        type: 'invest_sell',
        amount: saleValue,
        description: `Sold ${data.quantity.toFixed(4)} ${asset.symbol}`,
        assetId: asset.id,
        investmentId: investment.id,
    });

    res.json({
        success: true,
        data: {
            saleValue,
            transaction,
            priceChange7d,
            appliedPanicFee: isPanicSellCondition(priceChange7d),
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

    if (!gameState || gameState.cash < data.amount) {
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
            },
            transaction,
        },
    });
}));

export default router;
