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

// Simple in-memory cache keyed by userId + category + level
// (in production, use Redis)
const learnCache = new Map<string, { topics: any[]; expiresAt: number }>();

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
    const cacheKey = `learn_${userId}_${level}_${category}_${count}`;

    // Return cached result if still valid (cache for 30 min)
    const cached = learnCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
        return res.json({
            success: true,
            data: {
                topics: cached.topics,
                level,
                ageBracket,
                generatedBy: 'gemini-cached',
            },
        });
    }

    // Attempt AI generation
    const generator = createLearnGenerator();
    let topics: any[] = [];

    if (generator) {
        try {
            topics = await generator.generateLearnTopics(
                level,
                ageBracket as any,
                category,
                count
            );
        } catch (error) {
            console.error('Learn topic generation error:', error);
        }
    }

    if (topics.length === 0) {
        return res.json({
            success: true,
            data: {
                topics: [],
                level,
                ageBracket,
                generatedBy: 'none',
                message: 'AI generation unavailable. Static topics are shown below.',
            },
        });
    }

    // Cache for 30 minutes
    learnCache.set(cacheKey, {
        topics,
        expiresAt: Date.now() + 30 * 60 * 1000,
    });

    return res.json({
        success: true,
        data: {
            topics,
            level,
            ageBracket,
            generatedBy: 'gemini',
        },
    });
}));

export default router;
