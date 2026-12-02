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
    getLevel,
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

// The level quiz used to be fetched whole (GET /quiz) and marked in one go
// (POST /quiz). Both were removed: a one-shot submit would let anyone skip the
// hearts. The quiz is now played one question at a time, below.

// ===========================================
// SEQUENTIAL QUIZ: one question at a time, three hearts
// ===========================================
//
// The level quiz is played one question at a time. Each answer is marked the
// moment it is picked. A wrong pick costs one of three hearts and the player
// stays on the question until they find the right answer. Running out of
// hearts fails the attempt; it can be retried at any time. Options are
// shuffled per attempt, and the shuffle lives on the server (GameState.
// levelQuizRun), so the client only ever sends a position on screen.

export const LEVEL_QUIZ_HEARTS = 3;

interface QuizRun {
    level: number;
    /** order[q][shown position] = index into the question's real options. */
    order: number[][];
    hearts: number;
    index: number;
    mistakes: number;
    /** Positions already tried (and wrong) on the current question. */
    tried: number[];
}

function shuffled(n: number): number[] {
    const a = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function shownQuestion(quiz: NonNullable<ReturnType<typeof getLevelQuiz>>, run: QuizRun) {
    const q = quiz.questions[run.index];
    return {
        index: run.index,
        id: q.id,
        question: q.question,
        options: run.order[run.index].map((i) => q.options[i]),
        tried: run.tried,
    };
}

async function loadRunnableQuiz(userId: string) {
    const progression = await getProgression(userId);
    if (progression.isTerminal) throw createError('You have passed every level.', 400, 'PROGRESSION_COMPLETE');
    if (!progression.quizUnlocked) {
        throw createError(
            `Finish your ${progression.objectivesTotal - progression.objectivesComplete} remaining objective(s) first.`,
            403,
            'QUIZ_LOCKED',
        );
    }
    const level = getLevel(progression.financeLevel);
    const quiz = getLevelQuiz(level.level);
    if (!quiz) throw createError('No quiz for this level', 404, 'QUIZ_NOT_FOUND');
    return { progression, level, quiz };
}

/**
 * POST /api/progression/quiz/start
 * Begin a fresh attempt: full hearts, first question, newly shuffled options.
 */
router.post('/quiz/start', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { progression, level, quiz } = await loadRunnableQuiz(userId);
    const run: QuizRun = {
        level: level.level,
        order: quiz.questions.map((q) => shuffled(q.options.length)),
        hearts: LEVEL_QUIZ_HEARTS,
        index: 0,
        mistakes: 0,
        tried: [],
    };
    await prisma.gameState.update({ where: { userId }, data: { levelQuizRun: run as any } });
    res.json({
        success: true,
        data: {
            level: level.level,
            title: quiz.title,
            narrator: NARRATORS[level.narrator] ?? NARRATORS.fin,
            total: quiz.questions.length,
            hearts: run.hearts,
            maxHearts: LEVEL_QUIZ_HEARTS,
            alreadyPassed: progression.quizPassed,
            question: shownQuestion(quiz, run),
        },
    });
}));

const pickSchema = z.object({ position: z.number().int().min(0) });

/**
 * POST /api/progression/quiz/answer
 * Mark one pick. Right: the explanation, then the next question (or the pass).
 * Wrong: one heart gone and the same question again (or the fail, at zero).
 */
router.post('/quiz/answer', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { position } = pickSchema.parse(req.body);
    const { progression, level, quiz } = await loadRunnableQuiz(userId);

    const state = await prisma.gameState.findUnique({ where: { userId }, select: { levelQuizRun: true } });
    const run = state?.levelQuizRun as unknown as QuizRun | null;
    if (!run || run.level !== level.level) throw createError('No quiz in progress. Start it again.', 409, 'NO_QUIZ_RUN');

    const q = quiz.questions[run.index];
    const order = run.order[run.index];
    if (position >= order.length) throw createError('No such option', 400, 'BAD_OPTION');
    if (run.tried.includes(position)) throw createError('You already tried that one.', 400, 'ALREADY_TRIED');

    const correct = order[position] === q.correctIndex;

    if (!correct) {
        const next: QuizRun = { ...run, hearts: run.hearts - 1, mistakes: run.mistakes + 1, tried: [...run.tried, position] };
        const failed = next.hearts <= 0;
        if (failed) {
            await prisma.quizAttempt.create({
                data: {
                    userId,
                    questions: quiz.questions.map((x) => ({ id: x.id, question: x.question })),
                    answers: [],
                    correctAnswers: run.index,
                    totalQuestions: quiz.questions.length,
                    rewardEarned: 0,
                    financeLevel: level.level,
                    passed: false,
                },
            });
        }
        await prisma.gameState.update({ where: { userId }, data: { levelQuizRun: failed ? null : (next as any) } });
        res.json({ success: true, data: { correct: false, position, hearts: next.hearts, failed, reachedQuestion: run.index + 1 } });
        return;
    }

    const last = run.index >= quiz.questions.length - 1;
    if (!last) {
        const next: QuizRun = { ...run, index: run.index + 1, tried: [] };
        await prisma.gameState.update({ where: { userId }, data: { levelQuizRun: next as any } });
        res.json({
            success: true,
            data: { correct: true, position, explanation: q.explanation, hearts: next.hearts, passed: false, next: shownQuestion(quiz, next) },
        });
        return;
    }

    // Last question right with hearts to spare: the level is passed.
    await prisma.gameState.update({ where: { userId }, data: { levelQuizRun: null } });
    const firstPass = !progression.quizPassed;
    await prisma.quizAttempt.create({
        data: {
            userId,
            questions: quiz.questions.map((x) => ({ id: x.id, question: x.question })),
            answers: [],
            correctAnswers: quiz.questions.length,
            totalQuestions: quiz.questions.length,
            rewardEarned: firstPass ? level.reward.coins : 0,
            financeLevel: level.level,
            passed: true,
        },
    });
    const nextLevel = await advanceLevel(userId, level.level);
    if (firstPass) {
        await recordTransaction({ userId, type: 'quiz_reward', amount: level.reward.coins, description: `Level ${level.level} complete — ${level.name}` });
        await prisma.gameState.update({
            where: { userId },
            data: { gems: { increment: level.reward.gems }, xp: { increment: level.reward.xp } },
        });
    }
    const nextDefinition = LEVELS.find((l) => l.level === nextLevel);
    res.json({
        success: true,
        data: {
            correct: true,
            position,
            explanation: q.explanation,
            hearts: run.hearts,
            passed: true,
            mistakes: run.mistakes,
            rewarded: firstPass ? level.reward : null,
            nextLevel: nextLevel !== level.level ? {
                level: nextDefinition?.level,
                name: nextDefinition?.name,
                tagline: nextDefinition?.tagline,
                narrator: nextDefinition?.narrator,
                unlocks: nextDefinition?.unlocks,
            } : null,
            progressionComplete: nextLevel === MAX_FINANCE_LEVEL,
        },
    });
}));

export default router;
