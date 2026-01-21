/**
 * Portfolio Routes
 */

import { Router } from 'express';
import { prisma } from '@fincraft/database';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';
import type { PortfolioHolding, PortfolioResponse } from '@fincraft/shared';

const router = Router();

/**
 * GET /api/portfolio
 * Get user's complete portfolio
 */
router.get('/', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    // Get all investments
    const investments = await prisma.investment.findMany({
        where: { userId },
        include: { asset: true },
    });

    // Get game state for cash
    const gameState = await prisma.gameState.findUnique({
        where: { userId },
    });

    if (!gameState) {
        throw createError('Game state not found', 404, 'STATE_NOT_FOUND');
    }

    // Build holdings array
    const holdings: PortfolioHolding[] = [];
    let totalStockValue = 0;
    let totalFDValue = 0;

    for (const inv of investments) {
        const asset = inv.asset;

        if (asset.category === 'stock' && inv.quantity > 0) {
            const currentValue = Math.round(inv.quantity * asset.currentPrice);
            const avgValue = Math.round(inv.quantity * inv.avgPrice);
            const profitLoss = currentValue - avgValue;
            const profitLossPercent = avgValue > 0 ? (profitLoss / avgValue) * 100 : 0;

            holdings.push({
                assetId: asset.id,
                symbol: asset.symbol,
                name: asset.name,
                category: 'stock',
                quantity: inv.quantity,
                avgPrice: inv.avgPrice,
                currentPrice: asset.currentPrice,
                currentValue,
                profitLoss,
                profitLossPercent,
                riskLevel: asset.riskLevel as 'low' | 'medium' | 'high',
            });

            totalStockValue += currentValue;
        } else if (asset.category === 'fd' && inv.principal && inv.principal > 0) {
            // For FDs, current value is principal + accrued interest
            // Simplified: just show principal for now
            holdings.push({
                assetId: asset.id,
                symbol: asset.symbol,
                name: asset.name,
                category: 'fd',
                quantity: 1,
                avgPrice: inv.principal,
                currentPrice: inv.principal,
                currentValue: inv.principal,
                profitLoss: 0, // Interest shown separately
                profitLossPercent: 0,
                riskLevel: 'low',
                principal: inv.principal,
                maturityDate: inv.maturityDate?.toISOString(),
                apy: asset.apy || 0,
                isMatured: inv.isMatured,
            });

            totalFDValue += inv.principal;
        }
    }

    const totalValue = totalStockValue + totalFDValue;

    // Calculate diversification score (1 - max share)
    let diversificationScore = 1;
    if (totalValue > 0) {
        const maxValue = Math.max(...holdings.map(h => h.currentValue));
        diversificationScore = 1 - (maxValue / totalValue);
    }

    const response: PortfolioResponse = {
        holdings,
        totalStockValue,
        totalFDValue,
        totalValue,
        diversificationScore,
    };

    res.json({
        success: true,
        data: response,
    });
}));

/**
 * GET /api/portfolio/transactions
 * Get transaction history
 */
router.get('/transactions', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { limit = '50', offset = '0', type } = req.query;

    const where: any = { userId };
    if (type && typeof type === 'string') {
        where.type = type;
    }

    const transactions = await prisma.transaction.findMany({
        where,
        orderBy: { timestamp: 'desc' },
        take: parseInt(limit as string),
        skip: parseInt(offset as string),
    });

    const total = await prisma.transaction.count({ where });

    res.json({
        success: true,
        data: {
            transactions,
            pagination: {
                total,
                limit: parseInt(limit as string),
                offset: parseInt(offset as string),
            },
        },
    });
}));

export default router;
