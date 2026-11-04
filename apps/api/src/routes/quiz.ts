/**
 * Quiz Routes
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@fincraft/database';
import { GAME_CONFIG } from '@fincraft/shared';
import { createQuizGenerator, ResponseCache, PrismaCacheStore, cacheKey, TTL } from '@fincraft/ai-client';
import { calculateActionXP } from '@fincraft/simulation';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';
import { recordTransaction } from '../services/ledger';
import { updateUserLevel } from '../services/level';

const router = Router();

const answerSchema = z.object({
    answers: z.array(z.object({
        questionId: z.string(),
        selectedOption: z.number().min(0).max(3),
    })),
});

/**
 * The active quiz, per user.
 *
 * This is not a response cache -- it is the answer key. POST /answer grades
 * against it, and correctIndex is never sent to the client, so it cannot be
 * recomputed from the request. It lived in a Map, which meant a tsx reload
 * mid-quiz made POST /answer fail with 'No active quiz'.
 *
 * It shares the LlmCache table rather than adding a model: same shape, same
 * expiry, one place that holds a JSON blob with a TTL.
 */
const activeQuiz = new ResponseCache(new PrismaCacheStore());

const activeQuizKey = (userId: string) => cacheKey('activequiz', { userId });

/**
 * GET /api/quiz/generate
 * Generate quiz questions for the user
 */
router.get('/generate', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const ageBracket = req.user!.ageBracket;

    // Get game state
    const gameState = await prisma.gameState.findUnique({
        where: { userId },
    });

    if (!gameState) {
        throw createError('Game state not found', 404, 'STATE_NOT_FOUND');
    }

    // Check hearts
    if (gameState.hearts <= 0) {
        throw createError('No hearts remaining. Try again tomorrow!', 400, 'NO_HEARTS');
    }

    // Check if already took quiz today
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (gameState.lastQuizAt && gameState.lastQuizAt >= today) {
        // Return cached questions if available
        const cached = await activeQuiz.get<any[]>(activeQuizKey(userId));
        if (cached) {
            return res.json({
                success: true,
                data: {
                    questions: cached.payload.map(q => ({
                        id: q.id,
                        question: q.question,
                        options: q.options,
                        difficulty: q.difficulty,
                        category: q.category,
                    })),
                    heartsRemaining: gameState.hearts,
                },
            });
        }
    }

    // The chain always returns questions -- rule-based is tier 3 and cannot
    // fail -- so there is no null-check and no static fallback here any more.
    const quizGenerator = createQuizGenerator();
    const questions = await quizGenerator.generateQuestions(
        ageBracket as any,
        GAME_CONFIG.QUIZ_QUESTIONS_PER_DAY
    );

    await activeQuiz.set(activeQuizKey(userId), 'quiz', questions, quizGenerator.getName(), TTL.quiz);

    res.json({
        success: true,
        data: {
            questions: questions.map(q => ({
                id: q.id,
                question: q.question,
                options: q.options,
                difficulty: q.difficulty,
                category: q.category,
            })),
            heartsRemaining: gameState.hearts,
        },
    });
}));

/**
 * POST /api/quiz/answer
 * Submit quiz answers
 */
router.post('/answer', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const data = answerSchema.parse(req.body);

    const cached = await activeQuiz.get<any[]>(activeQuizKey(userId));
    if (!cached) {
        throw createError('No active quiz. Generate questions first.', 400, 'NO_QUIZ');
    }
    const activeQuestions = cached.payload;

    // Get game state
    const gameState = await prisma.gameState.findUnique({
        where: { userId },
    });

    if (!gameState) {
        throw createError('Game state not found', 404, 'STATE_NOT_FOUND');
    }

    // Check hearts
    if (gameState.hearts <= 0) {
        throw createError('No hearts remaining', 400, 'NO_HEARTS');
    }

    // Grade answers
    const results: { questionId: string; isCorrect: boolean; correctAnswer: number }[] = [];
    let correctCount = 0;
    let wrongCount = 0;

    for (const answer of data.answers) {
        const question = activeQuestions.find(q => q.id === answer.questionId);
        if (!question) continue;

        const isCorrect = answer.selectedOption === question.correctIndex;

        if (isCorrect) {
            correctCount++;
        } else {
            wrongCount++;
        }

        results.push({
            questionId: answer.questionId,
            isCorrect,
            correctAnswer: question.correctIndex,
        });
    }

    // Calculate hearts lost based on performance
    // If 75% or more correct, only deduct 0.5 hearts per wrong answer
    const percentCorrect = (correctCount / data.answers.length) * 100;
    const heartPenaltyPerWrong = percentCorrect >= 75 ? 0.5 : 1;
    const heartsLost = wrongCount * heartPenaltyPerWrong;

    // Calculate reward
    const baseReward = correctCount * GAME_CONFIG.QUIZ_BASE_REWARD;
    const streakBonus = gameState.quizStreak * GAME_CONFIG.QUIZ_STREAK_BONUS;
    const rewardEarned = baseReward + (correctCount === data.answers.length ? streakBonus : 0);

    // Calculate XP rewards
    const xpPerCorrect = calculateActionXP('quiz_correct'); // 10 XP per correct
    const baseXP = correctCount * xpPerCorrect;
    const perfectScoreBonus = correctCount === data.answers.length ? 50 : 0; // Bonus for perfect score
    const streakXPBonus = correctCount === data.answers.length ? calculateActionXP('streak_day') : 0; // 20 XP for streak
    const totalXP = baseXP + perfectScoreBonus + streakXPBonus;

    // Update game state
    const newHearts = Math.max(0, gameState.hearts - heartsLost);
    const newStreak = correctCount === data.answers.length ? gameState.quizStreak + 1 : 0;

    await prisma.gameState.update({
        where: { userId },
        data: {
            hearts: newHearts,
            quizStreak: newStreak,
            lastQuizAt: new Date(),
            xp: { increment: totalXP }, // Add XP to player
        },
    });

    // Update level based on new XP
    const newLevel = await updateUserLevel(userId);

    // Record quiz attempt
    await prisma.quizAttempt.create({
        data: {
            userId,
            questions: activeQuestions,
            answers: data.answers,
            correctAnswers: correctCount,
            totalQuestions: data.answers.length,
            heartsLost,
            rewardEarned,
        },
    });

    // Record reward transaction if any
    if (rewardEarned > 0) {
        await recordTransaction({
            userId,
            type: 'quiz_reward',
            amount: rewardEarned,
            description: `Quiz reward: ${correctCount}/${data.answers.length} correct`,
        });
    }

    // Expire the active quiz by overwriting it with an already-past TTL.
    await activeQuiz.set(activeQuizKey(userId), 'quiz', [], 'expired', -1);

    res.json({
        success: true,
        data: {
            correctCount,
            totalQuestions: data.answers.length,
            heartsLost,
            heartsRemaining: newHearts,
            rewardEarned,
            xpEarned: totalXP,
            xpBreakdown: {
                baseXP,
                perfectScoreBonus,
                streakBonus: streakXPBonus,
            },
            newStreak,
            results,
        },
    });
}));

/**
 * GET /api/quiz/status
 * Get quiz status (hearts, streak, etc.)
 */
router.get('/status', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const gameState = await prisma.gameState.findUnique({
        where: { userId },
    });

    if (!gameState) {
        throw createError('Game state not found', 404, 'STATE_NOT_FOUND');
    }

    // Check if hearts should reset (new day)
    const now = new Date();
    const lastReset = new Date(gameState.lastHeartsReset);
    const shouldReset = now.toDateString() !== lastReset.toDateString();

    let hearts = gameState.hearts;
    if (shouldReset) {
        hearts = GAME_CONFIG.HEARTS_PER_DAY;
        await prisma.gameState.update({
            where: { userId },
            data: {
                hearts,
                lastHeartsReset: now,
            },
        });
    }

    res.json({
        success: true,
        data: {
            hearts,
            maxHearts: GAME_CONFIG.HEARTS_PER_DAY,
            quizStreak: gameState.quizStreak,
            lastQuizAt: gameState.lastQuizAt,
            canTakeQuiz: hearts > 0,
        },
    });
}));


export default router;
