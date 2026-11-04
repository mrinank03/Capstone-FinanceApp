/**
 * Learn Routes
 * AI-powered generation of personalised learning topics
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@fincraft/database';
import { createLearnGenerator } from '@fincraft/ai-client';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';

const router = Router();

const querySchema = z.object({
    category: z.enum(['all', 'basics', 'trading', 'investing', 'market', 'risk']).default('all'),
    count: z.coerce.number().min(1).max(8).default(4),
});

/**
 * GET /api/learn/topics
 * Generate AI-personalised learning topics for the authenticated user
 * Query params: category, count
 */
router.get('/topics', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const ageBracket = req.user!.ageBracket;

    const parseResult = querySchema.safeParse(req.query);
    if (!parseResult.success) {
        throw createError('Invalid query parameters', 400, 'INVALID_PARAMS');
    }

    const { category, count } = parseResult.data;

    // Fetch player level
    const gameState = await prisma.gameState.findUnique({
        where: { userId },
        select: { level: true },
    });

    if (!gameState) {
        throw createError('Game state not found', 404, 'STATE_NOT_FOUND');
    }

    const level = gameState.level;
    const generator = createLearnGenerator();
    const topics = await generator.generateLearnTopics(
        level,
        ageBracket as any,
        category,
        count
    );

    return res.json({
        success: true,
        data: {
            topics,
            level,
            ageBracket,
            // The chain always returns something, so there is no empty branch.
            // getName() is the provider that actually produced these -- which
            // may be 'rule-based', and saying so is the point.
            generatedBy: generator.getName(),
        },
    });
}));

export default router;
