/**
 * Curriculum progression routes.
 *
 * The level quiz is the progression gate: objectives first, quiz second, next
 * level third. Correct answers never leave the server — the client is sent
 * questions without them and posts back indices to be marked here.
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@fincraft/database';
import {
    LEVELS,
    NARRATORS,
    DIALOGUES,
    getLevelQuiz,
    publicQuiz,
    getLevel,
    QUIZ_PASS_RATIO,
    MAX_FINANCE_LEVEL,
    getDialogue,
} from '@fincraft/shared';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate } from '../middleware/auth';
import { recordTransaction } from '../services/ledger';
import {
    getProgression,
    getLevelMap,
    completeClientObjective,
    markDialogueSeen,
    syncObjectives,
    advanceLevel,
} from '../services/progression';

const router = Router();

/**
 * GET /api/progression
 * Current level, its objectives, and what is unlocked.
 */
router.get('/', authenticate, asyncHandler(async (req, res) => {
    res.json({ success: true, data: await getProgression(req.user!.id) });
}));

/**
 * GET /api/progression/map
 * All eight levels with the player's standing against each.
 */
router.get('/map', authenticate, asyncHandler(async (req, res) => {
    res.json({
        success: true,
        data: {
            levels: await getLevelMap(req.user!.id),
            maxLevel: MAX_FINANCE_LEVEL,
        },
    });
}));

/**
 * GET /api/progression/narrators
 * The four narrators and the dialogue catalogue. Static, but served rather than
 * duplicated in the web bundle so a script change does not need a redeploy of
 * both sides.
 */
router.get('/narrators', authenticate, asyncHandler(async (_req, res) => {
    res.json({
        success: true,
        data: { narrators: NARRATORS, dialogues: DIALOGUES },
    });
}));

/**
 * POST /api/progression/objective/:id
 * Report a `visit` or `acknowledge` objective. Anything checkable from game
 * state is rejected here and verified server-side instead.
 */
router.post('/objective/:id', authenticate, asyncHandler(async (req, res) => {
    const result = await completeClientObjective(req.user!.id, req.params.id);
    if (!result.completed) {
        throw createError(result.reason || 'Objective not completed', 400, 'OBJECTIVE_REJECTED');
    }
    res.json({ success: true, data: await getProgression(req.user!.id) });
}));

/**
 * POST /api/progression/dialogue/:id
 * Mark a narrator script as read. If that script satisfies an objective, the
 * objective is completed in the same call.
 */
router.post('/dialogue/:id', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const dialogue = getDialogue(req.params.id);
    if (!dialogue) throw createError('Unknown dialogue', 404, 'DIALOGUE_NOT_FOUND');

    await markDialogueSeen(userId, dialogue.id);
    if (dialogue.completesObjective) {
        await completeClientObjective(userId, dialogue.completesObjective);
    }

    res.json({ success: true, data: await getProgression(userId) });
}));

/**
 * POST /api/progression/sync
 * Force a re-check of the state-driven objectives. The client calls this after
 * anything that might have satisfied one.
 */
router.post('/sync', authenticate, asyncHandler(async (req, res) => {
    const newlyCompleted = await syncObjectives(req.user!.id);
    res.json({
        success: true,
        data: { newlyCompleted, progression: await getProgression(req.user!.id) },
    });
}));

/**
 * GET /api/progression/quiz
 * The current level's quiz, without answers. Refused until every objective on
 * the level is done — the quiz assesses what the player did, so there has to be
 * something they did.
 */
router.get('/quiz', authenticate, asyncHandler(async (req, res) => {
    const progression = await getProgression(req.user!.id);

    if (progression.isTerminal) {
        throw createError(
            'You have passed every level. There is nothing left to sit.',
            400,
            'PROGRESSION_COMPLETE'
        );
    }

    if (!progression.quizUnlocked) {
        throw createError(
            `Finish your ${progression.objectivesTotal - progression.objectivesComplete} remaining objective(s) first.`,
            403,
            'QUIZ_LOCKED'
        );
    }

    const quiz = getLevelQuiz(progression.financeLevel);
    if (!quiz) throw createError('No quiz for this level', 404, 'QUIZ_NOT_FOUND');

    res.json({
        success: true,
        data: {
            ...publicQuiz(quiz),
            passRatio: QUIZ_PASS_RATIO,
            passMark: Math.ceil(quiz.questions.length * QUIZ_PASS_RATIO),
            alreadyPassed: progression.quizPassed,
        },
    });
}));

const submitSchema = z.object({
    answers: z.array(z.object({ id: z.string(), answer: z.number().int().min(0) })),
});

/**
 * POST /api/progression/quiz
 * Mark the level quiz. Passing raises financeLevel and pays the level reward;
 * failing costs nothing but the retry, because a gate that punishes you for
 * learning slowly is not a teaching tool.
 */
router.post('/quiz', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { answers } = submitSchema.parse(req.body);

    const progression = await getProgression(userId);
    if (progression.isTerminal) {
        throw createError('You have passed every level.', 400, 'PROGRESSION_COMPLETE');
    }
    if (!progression.quizUnlocked) {
        throw createError('Objectives are not complete', 403, 'QUIZ_LOCKED');
    }

    const level = getLevel(progression.financeLevel);
    const quiz = getLevelQuiz(level.level);
    if (!quiz) throw createError('No quiz for this level', 404, 'QUIZ_NOT_FOUND');

    const given = new Map(answers.map((a) => [a.id, a.answer]));
    const results = quiz.questions.map((q) => {
        const answer = given.get(q.id);
        const correct = answer === q.correctIndex;
        return {
            id: q.id,
            question: q.question,
            yourAnswer: answer ?? null,
            correctAnswer: q.correctIndex,
            correct,
            explanation: q.explanation,
        };
    });

    const correctCount = results.filter((r) => r.correct).length;
    const passMark = Math.ceil(quiz.questions.length * QUIZ_PASS_RATIO);
    const passed = correctCount >= passMark;
    const firstPass = passed && !progression.quizPassed;

    await prisma.quizAttempt.create({
        data: {
            userId,
            questions: quiz.questions.map((q) => ({ id: q.id, question: q.question })),
            answers: results.map((r) => ({ id: r.id, answer: r.yourAnswer, correct: r.correct })),
            correctAnswers: correctCount,
            totalQuestions: quiz.questions.length,
            rewardEarned: firstPass ? level.reward.coins : 0,
            financeLevel: level.level,
            passed,
        },
    });

    let nextLevel = level.level;
    if (passed) {
        nextLevel = await advanceLevel(userId, level.level);

        // The reward is paid once. Retaking a passed quiz for practice is
        // allowed and pays nothing, so the gate cannot be farmed.
        if (firstPass) {
            await recordTransaction({
                userId,
                type: 'quiz_reward',
                amount: level.reward.coins,
                description: `Level ${level.level} complete — ${level.name}`,
            });
            await prisma.gameState.update({
                where: { userId },
                data: {
                    gems: { increment: level.reward.gems },
                    xp: { increment: level.reward.xp },
                },
            });
        }
    }

    const nextDefinition = LEVELS.find((l) => l.level === nextLevel);

    res.json({
        success: true,
        data: {
            passed,
            correctCount,
            totalQuestions: quiz.questions.length,
            passMark,
            results,
            rewarded: firstPass ? level.reward : null,
            nextLevel: passed && nextLevel !== level.level ? {
                level: nextDefinition?.level,
                name: nextDefinition?.name,
                tagline: nextDefinition?.tagline,
                narrator: nextDefinition?.narrator,
                unlocks: nextDefinition?.unlocks,
            } : null,
            progressionComplete: passed && nextLevel === MAX_FINANCE_LEVEL,
            progression: await getProgression(userId),
        },
    });
}));

export default router;
