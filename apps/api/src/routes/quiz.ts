/**
 * Quiz Routes
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@fincraft/database';
import { GAME_CONFIG } from '@fincraft/shared';
import { createQuizGenerator } from '@fincraft/ai-client';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';
import { recordTransaction } from '../services/ledger';

const router = Router();

const answerSchema = z.object({
    answers: z.array(z.object({
        questionId: z.string(),
        selectedOption: z.number().min(0).max(3),
    })),
});

// Store generated questions temporarily (in production, use Redis)
const questionCache = new Map<string, { questions: any[]; expiresAt: number }>();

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
        const cached = questionCache.get(userId);
        if (cached && cached.expiresAt > Date.now()) {
            return res.json({
                success: true,
                data: {
                    questions: cached.questions.map(q => ({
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

    // Generate new questions
    const quizGenerator = createQuizGenerator();
    let questions: any[] = [];

    if (quizGenerator) {
        try {
            questions = await quizGenerator.generateQuestions(
                ageBracket as any,
                GAME_CONFIG.QUIZ_QUESTIONS_PER_DAY
            );
        } catch (error) {
            console.error('Quiz generation error:', error);
        }
    }

    // Fallback to static questions if generation fails
    if (questions.length === 0) {
        questions = getStaticQuestions(ageBracket);
    }

    // Cache questions
    questionCache.set(userId, {
        questions,
        expiresAt: Date.now() + 3600000, // 1 hour
    });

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

    // Get cached questions
    const cached = questionCache.get(userId);
    if (!cached) {
        throw createError('No active quiz. Generate questions first.', 400, 'NO_QUIZ');
    }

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
    let heartsLost = 0;

    for (const answer of data.answers) {
        const question = cached.questions.find(q => q.id === answer.questionId);
        if (!question) continue;

        const isCorrect = answer.selectedOption === question.correctIndex;

        if (isCorrect) {
            correctCount++;
        } else {
            heartsLost++;
        }

        results.push({
            questionId: answer.questionId,
            isCorrect,
            correctAnswer: question.correctIndex,
        });
    }

    // Calculate reward
    const baseReward = correctCount * GAME_CONFIG.QUIZ_BASE_REWARD;
    const streakBonus = gameState.quizStreak * GAME_CONFIG.QUIZ_STREAK_BONUS;
    const rewardEarned = baseReward + (correctCount === data.answers.length ? streakBonus : 0);

    // Update game state
    const newHearts = Math.max(0, gameState.hearts - heartsLost);
    const newStreak = correctCount === data.answers.length ? gameState.quizStreak + 1 : 0;

    await prisma.gameState.update({
        where: { userId },
        data: {
            hearts: newHearts,
            quizStreak: newStreak,
            lastQuizAt: new Date(),
        },
    });

    // Record quiz attempt
    await prisma.quizAttempt.create({
        data: {
            userId,
            questions: cached.questions,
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

    // Clear cache
    questionCache.delete(userId);

    res.json({
        success: true,
        data: {
            correctCount,
            totalQuestions: data.answers.length,
            heartsLost,
            heartsRemaining: newHearts,
            rewardEarned,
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

/**
 * Get static fallback questions
 */
function getStaticQuestions(ageBracket: string): any[] {
    const questions = [
        {
            id: 'static_1',
            question: 'What is saving money?',
            options: [
                'Spending all your money at once',
                'Keeping money for later use',
                'Giving money away',
                'Losing money'
            ],
            correctIndex: 1,
            explanation: 'Saving means keeping money aside for future use.',
            category: 'saving',
            difficulty: 'easy',
        },
        {
            id: 'static_2',
            question: 'What is a budget?',
            options: [
                'A type of wallet',
                'A plan for spending and saving money',
                'A game about money',
                'A type of coin'
            ],
            correctIndex: 1,
            explanation: 'A budget helps you plan how to use your money.',
            category: 'budgeting',
            difficulty: 'easy',
        },
        {
            id: 'static_3',
            question: 'Why is it good to save money?',
            options: [
                'To buy things later',
                'For emergencies',
                'To reach goals',
                'All of the above'
            ],
            correctIndex: 3,
            explanation: 'Saving helps with future purchases, emergencies, and reaching goals.',
            category: 'saving',
            difficulty: 'easy',
        },
    ];

    return questions;
}

export default router;
