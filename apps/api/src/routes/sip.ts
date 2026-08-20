/**
 * Systematic investment plans, and the calculator that sells them.
 *
 * The calculator is deliberately open to anyone from Level 6 onward without
 * needing an active plan: the Level 6 objective is to compare five years
 * against twenty and see how much of the difference is compounding rather than
 * contribution.
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@fincraft/database';
import { SIP_MIN_AMOUNT, SIP_DEBIT_DAY, hasFeature, canTradeCategory } from '@fincraft/shared';
import { projectSIP, sipGrowthSeries, requiredMonthlyForTarget } from '@fincraft/simulation';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';
import { syncObjectives } from '../services/progression';

const router = Router();

const calcSchema = z.object({
    monthlyAmount: z.number().int().positive(),
    years: z.number().positive().max(40),
    annualReturn: z.number().min(0).max(0.4),
});

/**
 * POST /api/sip/calculate
 * Project a plan. Returns the five- and twenty-year figures alongside the
 * requested horizon so the comparison the lesson depends on is always visible.
 */
router.post('/calculate', authenticate, asyncHandler(async (req, res) => {
    const data = calcSchema.parse(req.body);
    const months = Math.round(data.years * 12);

    res.json({
        success: true,
        data: {
            projection: projectSIP(data.monthlyAmount, months, data.annualReturn),
            series: sipGrowthSeries(data.monthlyAmount, months, data.annualReturn),
            comparison: [5, 10, 20].map((years) => ({
                years,
                ...projectSIP(data.monthlyAmount, years * 12, data.annualReturn),
            })),
        },
    });
}));

const targetSchema = z.object({
    target: z.number().int().positive(),
    years: z.number().positive().max(40),
    annualReturn: z.number().min(0).max(0.4),
});

/**
 * POST /api/sip/required
 * The "I want this much in this many years" direction.
 */
router.post('/required', authenticate, asyncHandler(async (req, res) => {
    const data = targetSchema.parse(req.body);
    const months = Math.round(data.years * 12);
    const monthly = requiredMonthlyForTarget(data.target, months, data.annualReturn);

    res.json({
        success: true,
        data: {
            monthlyAmount: monthly,
            projection: projectSIP(monthly, months, data.annualReturn),
        },
    });
}));

/**
 * GET /api/sip
 * The player's plans.
 */
router.get('/', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const plans = await prisma.sipPlan.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
    });

    const assets = await prisma.asset.findMany({
        where: { id: { in: plans.map((p) => p.assetId) } },
    });
    const assetById = new Map(assets.map((a) => [a.id, a]));

    res.json({
        success: true,
        data: {
            debitDay: SIP_DEBIT_DAY,
            minAmount: SIP_MIN_AMOUNT,
            plans: plans.map((p) => {
                const asset = assetById.get(p.assetId);
                return {
                    id: p.id,
                    assetId: p.assetId,
                    symbol: asset?.symbol ?? '—',
                    name: asset?.name ?? 'Unknown asset',
                    amount: p.amount,
                    instalments: p.instalments,
                    totalInvested: p.totalInvested,
                    missed: p.missed,
                    isActive: p.isActive,
                    createdAt: p.createdAt,
                };
            }),
        },
    });
}));

const createSchema = z.object({
    assetId: z.string(),
    amount: z.number().int().min(SIP_MIN_AMOUNT),
});

/**
 * POST /api/sip
 * Start a plan. The worker debits it on SIP_DEBIT_DAY of each in-game month; a
 * month with too little cash is recorded as missed rather than failing the plan,
 * because a missed instalment is a real outcome worth showing.
 */
router.post('/', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const data = createSchema.parse(req.body);

    const gameState = await prisma.gameState.findUnique({ where: { userId } });
    if (!gameState) throw createError('Game state not found', 404, 'NOT_FOUND');
    if (!hasFeature(gameState.financeLevel, 'sip')) {
        throw createError('SIPs unlock at Level 6.', 403, 'FEATURE_LOCKED');
    }

    const asset = await prisma.asset.findUnique({ where: { id: data.assetId } });
    if (!asset || asset.category === 'fd') {
        throw createError('You cannot run a SIP into that asset', 400, 'INVALID_ASSET');
    }
    if (!canTradeCategory(gameState.financeLevel, asset.category)) {
        throw createError('That asset is not unlocked yet', 403, 'ASSET_LOCKED');
    }

    const existing = await prisma.sipPlan.findFirst({
        where: { userId, assetId: asset.id, isActive: true },
    });
    if (existing) throw createError('You already have a plan for this asset', 400, 'DUPLICATE_PLAN');

    const plan = await prisma.sipPlan.create({
        data: { userId, assetId: asset.id, amount: data.amount },
    });

    await syncObjectives(userId);

    res.json({
        success: true,
        data: {
            id: plan.id,
            symbol: asset.symbol,
            amount: plan.amount,
            debitDay: SIP_DEBIT_DAY,
        },
    });
}));

/**
 * DELETE /api/sip/:id
 * Stop a plan. Units already bought are kept — this cancels future instalments,
 * it does not sell anything.
 */
router.delete('/:id', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const plan = await prisma.sipPlan.findFirst({ where: { id: req.params.id, userId } });
    if (!plan) throw createError('Plan not found', 404, 'PLAN_NOT_FOUND');

    await prisma.sipPlan.update({
        where: { id: plan.id },
        data: { isActive: false, cancelledAt: new Date() },
    });

    res.json({
        success: true,
        data: { id: plan.id, totalInvested: plan.totalInvested, instalments: plan.instalments },
    });
}));

export default router;
