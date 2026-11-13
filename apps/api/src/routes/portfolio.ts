/**
 * Portfolio Routes
 */

import { Router } from 'express';
import { prisma } from '@fincraft/database';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';
import { fdEarlyBreak, type PortfolioHolding, type PortfolioResponse } from '@fincraft/shared';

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

        // Fixed deposits are a position rather than a quantity of something, so
        // they are valued from principal and carry their own fields.
        if (asset.category === 'fd') {
            if (!inv.principal || inv.principal <= 0) continue;
            // avgPrice holds the amount deposited (principal compounds monthly).
            const deposited = inv.avgPrice > 0 ? inv.avgPrice : inv.principal;
            const early = fdEarlyBreak(deposited, inv.principal);

            holdings.push({
                assetId: asset.id,
                investmentId: inv.id,
                symbol: asset.symbol,
                name: asset.name,
                category: 'fd',
                quantity: 1,
                avgPrice: inv.principal,
                currentPrice: inv.principal,
                currentValue: inv.principal,
                profitLoss: early.interest,
                profitLossPercent: deposited > 0 ? (early.interest / deposited) * 100 : 0,
                riskLevel: 'low',
                principal: inv.principal,
                maturityDate: inv.maturityDate?.toISOString(),
                apy: asset.apy || 0,
                isMatured: inv.isMatured,
                startDate: (inv.startDate ?? inv.createdAt).toISOString(),
                termMonths: inv.termMonths ?? undefined,
                deposited,
                interestEarned: early.interest,
                earlyBreakPayout: early.payout,
                earlyBreakPenalty: early.penalty,
            });

            totalFDValue += inv.principal;
            continue;
        }

        // Everything else is priced. This used to check only for 'stock', which
        // meant index funds, commodities, bonds, crypto and mutual funds were
        // bought successfully and then never appeared in the portfolio at all.
        if (inv.quantity <= 0) continue;

        const currentValue = Math.round(inv.quantity * asset.currentPrice);
        const avgValue = Math.round(inv.quantity * inv.avgPrice);
        const profitLoss = currentValue - avgValue;

        holdings.push({
            assetId: asset.id,
            investmentId: inv.id,
            symbol: asset.symbol,
            name: asset.name,
            category: asset.category as PortfolioHolding['category'],
            quantity: inv.quantity,
            avgPrice: inv.avgPrice,
            currentPrice: asset.currentPrice,
            currentValue,
            profitLoss,
            profitLossPercent: avgValue > 0 ? (profitLoss / avgValue) * 100 : 0,
            riskLevel: asset.riskLevel as 'low' | 'medium' | 'high',
            managementFee: asset.managementFee ?? undefined,
        });

        totalStockValue += currentValue;
    }

    const totalValue = totalStockValue + totalFDValue;

    // Diversification is measured across asset *categories*, not holdings. Four
    // equities in the same industry is four holdings and one bet, and scoring it
    // as diversified would teach exactly the wrong thing.
    const categoryTotals = new Map<string, number>();
    for (const holding of holdings) {
        categoryTotals.set(holding.category, (categoryTotals.get(holding.category) ?? 0) + holding.currentValue);
    }

    const byCategory = [...categoryTotals.entries()]
        .map(([category, value]) => ({
            category: category as PortfolioHolding['category'],
            value,
            share: totalValue > 0 ? value / totalValue : 0,
        }))
        .sort((a, b) => b.value - a.value);

    let diversificationScore = 0;
    if (totalValue > 0 && byCategory.length > 0) {
        diversificationScore = 1 - byCategory[0].share;
    }

    const response: PortfolioResponse = {
        holdings,
        byCategory,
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
