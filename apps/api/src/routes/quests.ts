/**
 * Side quests.
 *
 * Optional, decision-shaped scenarios that reinforce a concept the player has
 * already met. Outcomes are never sent with the quest — the client would
 * otherwise be able to show the player which branch pays best, which removes the
 * only interesting thing about them.
 *
 * Repeatable quests may be replayed for practice but pay out once.
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@fincraft/database';
import { SIDE_QUEST_BY_ID, questsAvailableAt, publicQuest, hasFeature } from '@fincraft/shared';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';
import { recordTransaction } from '../services/ledger';
import { syncObjectives } from '../services/progression';

const router = Router();

/**
 * GET /api/quests
 * Available quests plus which ones have already been played.
 */
router.get('/', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const [gameState, completed] = await Promise.all([
        prisma.gameState.findUnique({ where: { userId } }),
        prisma.completedQuest.findMany({ where: { userId } }),
    ]);
    if (!gameState) throw createError('Game state not found', 404, 'NOT_FOUND');

    const unlocked = hasFeature(gameState.financeLevel, 'side_quests');
    const playedIds = new Set(completed.map((c) => c.questId));

    res.json({
        success: true,
        data: {
            unlocked,
            unlocksAtLevel: 1,
            completedCount: completed.length,
            quests: unlocked
                ? questsAvailableAt(gameState.financeLevel).map((q) => ({
                      ...publicQuest(q),
                      completed: playedIds.has(q.id),
                      /** Replayable, but a second run pays nothing. */
                      replayable: q.repeatable && playedIds.has(q.id),
                  }))
                : [],
            history: completed.map((c) => ({
                questId: c.questId,
                title: SIDE_QUEST_BY_ID[c.questId]?.title ?? c.questId,
                choiceId: c.choiceId,
                quality: c.quality,
                cashChange: c.cashChange,
                completedAt: c.completedAt,
            })),
        },
    });
}));

const answerSchema = z.object({ choiceId: z.string() });

/**
 * POST /api/quests/:id
 * Take a branch. The consequence is applied to real balances before the
 * explanation is shown — the point is that the decision cost something.
 */
router.post('/:id', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { choiceId } = answerSchema.parse(req.body);

    const quest = SIDE_QUEST_BY_ID[req.params.id];
    if (!quest) throw createError('Unknown quest', 404, 'QUEST_NOT_FOUND');

    const gameState = await prisma.gameState.findUnique({ where: { userId } });
    if (!gameState) throw createError('Game state not found', 404, 'NOT_FOUND');
    if (!hasFeature(gameState.financeLevel, 'side_quests')) {
        throw createError('Side quests unlock at Level 1.', 403, 'FEATURE_LOCKED');
    }
    if (quest.minLevel > gameState.financeLevel) {
        throw createError(`This quest unlocks at Level ${quest.minLevel}.`, 403, 'QUEST_LOCKED');
    }

    const choice = quest.choices.find((c) => c.id === choiceId);
    if (!choice) throw createError('Unknown choice', 400, 'INVALID_CHOICE');

    const previous = await prisma.completedQuest.findFirst({ where: { userId, questId: quest.id } });
    if (previous && !quest.repeatable) {
        throw createError('You have already made this decision', 400, 'ALREADY_COMPLETED');
    }

    const pays = !previous;
    const outcome = choice.outcome;

    // A negative outcome is capped at what the player actually has, so a quest
    // can hurt without being able to bankrupt someone out of the game.
    let cashChange = pays ? outcome.cash : 0;
    if (cashChange < 0) cashChange = -Math.min(Math.abs(cashChange), gameState.cash);

    if (cashChange !== 0) {
        await recordTransaction({
            userId,
            type: cashChange > 0 ? 'quest_reward' : 'event_cost',
            amount: cashChange,
            description: `${quest.title} — ${choice.label}`,
        });
    }

    if (pays && (outcome.xp > 0 || outcome.gems > 0)) {
        await prisma.gameState.update({
            where: { userId },
            data: { xp: { increment: outcome.xp }, gems: { increment: outcome.gems } },
        });
    }

    await prisma.completedQuest.create({
        data: {
            userId,
            questId: quest.id,
            choiceId: choice.id,
            quality: outcome.quality,
            cashChange,
            wasRewarded: pays,
        },
    });

    await syncObjectives(userId);

    res.json({
        success: true,
        data: {
            outcome: {
                text: outcome.text,
                quality: outcome.quality,
                cashChange,
                xp: pays ? outcome.xp : 0,
                gems: pays ? outcome.gems : 0,
            },
            lesson: quest.lesson,
            narrator: quest.narrator,
            /** Every branch, revealed only now, so the player can see the road not taken. */
            allOutcomes: quest.choices.map((c) => ({
                id: c.id,
                label: c.label,
                quality: c.outcome.quality,
                chosen: c.id === choice.id,
            })),
            rewarded: pays,
        },
    });
}));

export default router;
