/**
 * Feedback Routes
 */

import { Router } from 'express';
import { prisma } from '@fincraft/database';
import { hashString } from '@fincraft/shared';
import type { SanitizedContext } from '@fincraft/shared';
import { createFeedbackGenerator } from '@fincraft/ai-client';
import { getLedgerSummary, calculateNetWorth } from '../services/ledger';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';

const router = Router();

// Simple cache for feedback (in production, use Redis)
const feedbackCache = new Map<string, { data: any; expiresAt: number }>();

/**
 * GET /api/feedback
 * Get latest feedback for current user
 */
router.get('/', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    // Check cache first
    const cacheKey = `feedback_${userId}`;
    const cached = feedbackCache.get(cacheKey);

    if (cached && cached.expiresAt > Date.now()) {
        return res.json({
            success: true,
            data: cached.data,
        });
    }

    // Build context and generate feedback
    const context = await buildSanitizedContext(userId, req.user!.ageBracket);

    const feedbackGenerator = createFeedbackGenerator();
    const startTime = Date.now();

    const feedback = await feedbackGenerator.generateFeedback(context);

    const latencyMs = Date.now() - startTime;

    // Store in database for audit
    const userHash = hashString(userId);
    const contextHash = hashString(JSON.stringify(context));

    await prisma.feedbackRequest.create({
        data: {
            userId,
            userHash,
            contextHash,
            sanitizedContext: context as any,
            ruleBasedOutput: feedback as any,
            finalOutput: feedback as any,
            geminiLatencyMs: latencyMs,
            usedFallback: feedbackGenerator.getName() === 'rule-based',
        },
    });

    // Build response
    const response = {
        ...feedback,
        metricBreakdown: {
            savingsRate: context.savingsRate,
            diversificationScore: 1 - Math.max(...context.portfolio.map(p => p.percent), 0),
            debtRatio: 0, // Phase 1: no debt
            quizPerformance: context.quizScore7dAvg / 100,
        },
        generatedBy: feedbackGenerator.getName(),
        cachedAt: new Date().toISOString(),
    };

    // Cache for 1 hour
    feedbackCache.set(cacheKey, {
        data: response,
        expiresAt: Date.now() + 3600000,
    });

    res.json({
        success: true,
        data: response,
    });
}));

/**
 * POST /api/ai/feedback
 * Generate AI feedback (explicit request)
 */
router.post('/ai', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const context = await buildSanitizedContext(userId, req.user!.ageBracket);

    const feedbackGenerator = createFeedbackGenerator();
    const startTime = Date.now();

    const feedback = await feedbackGenerator.generateFeedback(context);

    const latencyMs = Date.now() - startTime;

    res.json({
        success: true,
        data: {
            ...feedback,
            generatedBy: feedbackGenerator.getName(),
            latencyMs,
        },
    });
}));

/**
 * Build sanitized context for AI
 */
async function buildSanitizedContext(
    userId: string,
    ageBracket: string
): Promise<SanitizedContext> {
    // Get user data
    const [user, gameState, investments, recentEvents, quizAttempts] = await Promise.all([
        prisma.user.findUnique({
            where: { id: userId },
            select: { seed: true },
        }),
        prisma.gameState.findUnique({
            where: { userId },
        }),
        prisma.investment.findMany({
            where: { userId },
            include: { asset: true },
        }),
        prisma.occurredEvent.findMany({
            where: { userId },
            orderBy: { occurredAt: 'desc' },
            take: 10,
            include: { definition: true },
        }),
        prisma.quizAttempt.findMany({
            where: { userId },
            orderBy: { completedAt: 'desc' },
            take: 7,
        }),
    ]);

    if (!gameState) {
        throw createError('Game state not found', 404, 'STATE_NOT_FOUND');
    }

    // Calculate ledger summary for last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const ledgerSummary = await getLedgerSummary(userId, thirtyDaysAgo, new Date());

    // Calculate savings rate
    const monthlyIncome = gameState.monthlyIncome;
    const monthlyExpenses = Math.round(ledgerSummary.totalExpenses / 30 * 30);
    const monthlySaved = Math.max(0, monthlyIncome - monthlyExpenses);
    const savingsRate = monthlyIncome > 0 ? monthlySaved / monthlyIncome : 0;

    // Calculate emergency fund months
    const avgMonthlyExpenses = monthlyExpenses || 1;
    const emergencyFundMonths = gameState.cash / avgMonthlyExpenses;

    // Build portfolio breakdown
    const netWorth = await calculateNetWorth(userId);
    const portfolio = investments
        .filter(inv => inv.quantity > 0 || (inv.principal && inv.principal > 0))
        .map(inv => {
            const value = inv.asset.category === 'stock'
                ? inv.quantity * inv.asset.currentPrice
                : inv.principal || 0;

            return {
                asset: inv.asset.name,
                percent: netWorth > 0 ? value / netWorth : 0,
                risk: inv.asset.riskLevel as 'low' | 'medium' | 'high',
            };
        });

    // Add cash to portfolio
    if (gameState.cash > 0 && netWorth > 0) {
        portfolio.push({
            asset: 'Cash',
            percent: gameState.cash / netWorth,
            risk: 'low' as const,
        });
    }

    // Calculate quiz average
    const quizScore7dAvg = quizAttempts.length > 0
        ? quizAttempts.reduce((sum, q) => sum + (q.correctAnswers / q.totalQuestions) * 100, 0) / quizAttempts.length
        : 0;

    return {
        userHash: hashString(userId),
        ageBracket: ageBracket as any,
        netWorth,
        cash: gameState.cash,
        monthlyIncome,
        monthlyExpenses,
        savingsRate,
        emergencyFundMonths,
        portfolio,
        recentEvents: recentEvents.map(e => ({
            type: e.definition.name,
            ...(e.impact < 0 ? { cost: Math.abs(e.impact) } : { reward: e.impact }),
        })),
        quizScore7dAvg,
        level: gameState.level,
        seed: user?.seed || '',
    };
}

export default router;
