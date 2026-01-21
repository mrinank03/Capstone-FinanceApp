/**
 * Events Routes
 */

import { Router } from 'express';
import { prisma } from '@fincraft/database';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';

const router = Router();

/**
 * GET /api/events/recent
 * Get recent events for the user
 */
router.get('/recent', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { limit = '20' } = req.query;

    const events = await prisma.occurredEvent.findMany({
        where: { userId },
        include: {
            definition: {
                select: {
                    name: true,
                    description: true,
                    severity: true,
                    isNegative: true,
                    tags: true,
                },
            },
        },
        orderBy: { occurredAt: 'desc' },
        take: parseInt(limit as string),
    });

    res.json({
        success: true,
        data: events.map(e => ({
            id: e.id,
            name: e.definition.name,
            description: e.definition.description,
            severity: e.definition.severity,
            impact: e.impact,
            isNegative: e.definition.isNegative,
            tags: e.definition.tags,
            occurredAt: e.occurredAt,
            wasHandled: e.wasHandled,
        })),
    });
}));

/**
 * GET /api/events/definitions
 * Get all event definitions (for reference)
 */
router.get('/definitions', authenticate, asyncHandler(async (req, res) => {
    const definitions = await prisma.eventDefinition.findMany({
        orderBy: { name: 'asc' },
    });

    res.json({
        success: true,
        data: definitions,
    });
}));

export default router;
