/**
 * Mini-games.
 *
 * The other half of the side quest panel: short, repeatable drills for the
 * things repetition actually helps with — splitting a budget, recognising a
 * scam, reasoning about what a headline moves.
 *
 * The client posts what the player *picked*, never a score. Marking happens here
 * against answers that never leave the server, because the rewards are real
 * currency in the player's ledger and a client that could report its own score
 * could report a perfect one.
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@fincraft/database';
import {
    MINI_GAME_BY_ID,
    miniGamesAt,
    publicMiniGame,
    scoreMiniGame,
    hasFeature,
} from '@fincraft/shared';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';
import { recordTransaction } from '../services/ledger';

const router = Router();

/**
 * GET /api/minigames
 * Available games, plus the player's best score on each.
 */
router.get('/', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const [gameState, scores] = await Promise.all([
        prisma.gameState.findUnique({ where: { userId } }),
        prisma.miniGameScore.findMany({ where: { userId }, orderBy: { playedAt: 'desc' } }),
    ]);
    if (!gameState) throw createError('Game state not found', 404, 'NOT_FOUND');

    // Mini-games ride on the same unlock as the scenarios — they are two halves
    // of one panel, and unlocking them separately would just be confusing.
    const unlocked = hasFeature(gameState.financeLevel, 'side_quests');

    const best = new Map<string, { score: number; total: number; passed: boolean; plays: number }>();
    for (const row of scores) {
        const current = best.get(row.gameId);
        best.set(row.gameId, {
            score: Math.max(current?.score ?? 0, row.score),
            total: row.total,
            passed: (current?.passed ?? false) || row.passed,
            plays: (current?.plays ?? 0) + 1,
        });
    }

    res.json({
        success: true,
        data: {
            unlocked,
            unlocksAtLevel: 1,
            games: unlocked
                ? miniGamesAt(gameState.financeLevel).map((g) => ({
                      ...publicMiniGame(g),
                      best: best.get(g.id) ?? null,
                  }))
                : [],
            locked: miniGamesAt(99)
                .filter((g) => g.minLevel > gameState.financeLevel)
                .map((g) => ({ id: g.id, name: g.name, icon: g.icon, minLevel: g.minLevel })),
        },
    });
}));

/**
 * GET /api/minigames/:id
 * One game, without its answers.
 */
router.get('/:id', authenticate, asyncHandler(async (req, res) => {
    const game = MINI_GAME_BY_ID[req.params.id];
    if (!game) throw createError('Unknown mini-game', 404, 'GAME_NOT_FOUND');

    const gameState = await prisma.gameState.findUnique({ where: { userId: req.user!.id } });
    if (!gameState) throw createError('Game state not found', 404, 'NOT_FOUND');
    if (game.minLevel > gameState.financeLevel) {
        throw createError(`This unlocks at Level ${game.minLevel}.`, 403, 'GAME_LOCKED');
    }

    res.json({ success: true, data: publicMiniGame(game) });
}));

const submitSchema = z.object({
    answers: z.record(z.union([z.number(), z.boolean()])),
});

/**
 * POST /api/minigames/:id
 * Mark an attempt. Pays out the first time the game is passed and never again,
 * so a repeatable drill stays a drill rather than an income source.
 */
router.post('/:id', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { answers } = submitSchema.parse(req.body);

    const game = MINI_GAME_BY_ID[req.params.id];
    if (!game) throw createError('Unknown mini-game', 404, 'GAME_NOT_FOUND');

    const gameState = await prisma.gameState.findUnique({ where: { userId } });
    if (!gameState) throw createError('Game state not found', 404, 'NOT_FOUND');
    if (!hasFeature(gameState.financeLevel, 'side_quests')) {
        throw createError('Mini-games unlock at Level 1.', 403, 'FEATURE_LOCKED');
    }
    if (game.minLevel > gameState.financeLevel) {
        throw createError(`This unlocks at Level ${game.minLevel}.`, 403, 'GAME_LOCKED');
    }

    const result = scoreMiniGame(game, answers);

    const alreadyRewarded = await prisma.miniGameScore.findFirst({
        where: { userId, gameId: game.id, wasRewarded: true },
    });
    const pays = result.passed && !alreadyRewarded;

    await prisma.miniGameScore.create({
        data: {
            userId,
            gameId: game.id,
            score: result.score,
            total: result.total,
            passed: result.passed,
            wasRewarded: pays,
        },
    });

    if (pays) {
        await recordTransaction({
            userId,
            type: 'quest_reward',
            amount: game.reward.coins,
            description: `${game.name} — passed`,
        });
        await prisma.gameState.update({
            where: { userId },
            data: {
                gems: { increment: game.reward.gems },
                xp: { increment: game.reward.xp },
            },
        });
    }

    res.json({
        success: true,
        data: { ...result, rewarded: pays ? game.reward : null, passMark: game.passMark },
    });
}));

export default router;
