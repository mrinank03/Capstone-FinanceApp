/**
 * Quiz Routes: the monthly quiz at the Quiz Hall.
 *
 * Once per in-game calendar month, from Level 1. Five questions from the
 * 30-question bank for the player's level (six quizzes before any repeat) (the same topics as the level quiz that gates the next
 * level, never the same questions). Diamonds per correct answer scale with
 * level, with 30% on top for a perfect five. No hearts: it used to be a daily
 * quiz on real-world days with a heart allowance, which made no sense in a
 * game where a month passes in five real minutes.
 *
 * "This month" is calendarMonthKey(simTime), the same month the HUD shows and
 * the Job Centre uses. GameState.lastQuizAt holds the simTime of the last
 * completed monthly quiz.
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@fincraft/database';
import {
    MONTHLY_QUIZ_BANK,
    MONTHLY_QUIZ_MIN_LEVEL,
    MONTHLY_QUIZ_PERFECT_BONUS,
    MONTHLY_QUIZ_QUESTIONS,
    MONTHLY_QUIZ_SETS,
    calendarMonthKey,
    calendarMonthName,
    monthlyQuizGemsPerCorrect,
    monthlyQuizLevel,
    monthlyQuizReward,
    getLevelQuiz,
    type LevelQuizQuestion,
} from '@fincraft/shared';
import { ResponseCache, PrismaCacheStore, cacheKey, TTL } from '@fincraft/ai-client';
import { calculateActionXP } from '@fincraft/simulation';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';
import { updateUserLevel } from '../services/level';

const router = Router();

const answerSchema = z.object({
    answers: z.array(z.object({
        questionId: z.string(),
        selectedOption: z.number().min(0).max(3),
    })),
});

/**
 * The quiz dealt this month, per user: the answer key, so it never reaches the
 * client. Kept in the LlmCache table so an API restart mid-quiz does not lose
 * it, and so reopening the Quiz Hall in the same month deals the same five
 * questions instead of letting the player re-roll for easier ones.
 */
interface ActiveQuiz {
    monthKey: number;
    level: number;
    questions: LevelQuizQuestion[];
}
const activeQuiz = new ResponseCache(new PrismaCacheStore());
const activeQuizKey = (userId: string) => cacheKey('monthlyquiz', { userId });

/** Already played in the calendar month of simTime? */
function playedThisMonth(lastQuizAt: Date | null, simTime: Date): boolean {
    if (!lastQuizAt) return false;
    // lastQuizAt used to be a real-world date (the old daily quiz). One later
    // than the game's own date is from that era and does not count.
    if (lastQuizAt > simTime) return false;
    return calendarMonthKey(lastQuizAt) === calendarMonthKey(simTime);
}

function shuffle<T>(items: T[], random: () => number = Math.random): T[] {
    const a = [...items];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

/** Small deterministic PRNG (mulberry32) seeded from a string. */
function seeded(seed: string): () => number {
    let h = 1779033703 ^ seed.length;
    for (let i = 0; i < seed.length; i++) {
        h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
        h = (h << 13) | (h >>> 19);
    }
    let t = h >>> 0;
    return () => {
        t = (t + 0x6d2b79f5) >>> 0;
        let r = Math.imul(t ^ (t >>> 15), 1 | t);
        r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
        return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * How many monthly quizzes this player has completed at this level, read from
 * QuizAttempt (each stores the questions it dealt, whose ids start m<level>_).
 */
async function quizzesTakenAtLevel(userId: string, level: number): Promise<number> {
    const attempts = await prisma.quizAttempt.findMany({ where: { userId }, select: { questions: true } });
    const prefix = `m${level}_`;
    return attempts.filter((a) => {
        const first = Array.isArray(a.questions) ? (a.questions[0] as any) : null;
        return typeof first?.id === 'string' && first.id.startsWith(prefix);
    }).length;
}

/**
 * The questions for a player's n-th quiz at a level.
 *
 * The level's 30 questions are shuffled once per player per cycle (seeded, so
 * the order is stable) and cut into six sets of five. Quiz n takes set n % 6,
 * so six quizzes in a row at one level never repeat a question. After six, a
 * new cycle starts with a fresh order. Options are shuffled every time.
 */
function dealQuestions(userId: string, level: number, quizNumber: number): LevelQuizQuestion[] {
    const bank = MONTHLY_QUIZ_BANK[level] ?? [];
    const cycle = Math.floor(quizNumber / MONTHLY_QUIZ_SETS);
    const set = quizNumber % MONTHLY_QUIZ_SETS;
    const order = shuffle(bank, seeded(`${userId}:${level}:${cycle}`));
    return order.slice(set * MONTHLY_QUIZ_QUESTIONS, (set + 1) * MONTHLY_QUIZ_QUESTIONS).map((q) => {
        const optionOrder = shuffle(q.options.map((_, i) => i));
        return {
            ...q,
            options: optionOrder.map((i) => q.options[i]),
            correctIndex: optionOrder.indexOf(q.correctIndex),
        };
    });
}

const publicQuestions = (questions: LevelQuizQuestion[]) =>
    questions.map((q) => ({ id: q.id, question: q.question, options: q.options }));

async function loadState(userId: string) {
    const gameState = await prisma.gameState.findUnique({ where: { userId } });
    if (!gameState) throw createError('Game state not found', 404, 'STATE_NOT_FOUND');
    return gameState;
}

/**
 * GET /api/quiz/status
 * Whether the monthly quiz is unlocked and still available this month, and
 * what it pays.
 */
router.get('/status', authenticate, asyncHandler(async (req, res) => {
    const gameState = await loadState(req.user!.id);
    const monthKey = calendarMonthKey(gameState.simTime);
    const unlocked = gameState.financeLevel >= MONTHLY_QUIZ_MIN_LEVEL;
    const level = monthlyQuizLevel(gameState.financeLevel);

    res.json({
        success: true,
        data: {
            unlocked,
            unlockLevel: MONTHLY_QUIZ_MIN_LEVEL,
            level,
            topic: unlocked ? getLevelQuiz(level)?.title ?? null : null,
            questions: MONTHLY_QUIZ_QUESTIONS,
            gemsPerCorrect: unlocked ? monthlyQuizGemsPerCorrect(gameState.financeLevel) : 0,
            perfectBonus: MONTHLY_QUIZ_PERFECT_BONUS,
            maxGems: unlocked ? monthlyQuizReward(gameState.financeLevel, MONTHLY_QUIZ_QUESTIONS, MONTHLY_QUIZ_QUESTIONS).total : 0,
            available: unlocked && !playedThisMonth(gameState.lastQuizAt, gameState.simTime),
            month: calendarMonthName(monthKey),
            nextMonth: calendarMonthName(monthKey + 1),
            quizStreak: gameState.quizStreak,
        },
    });
}));

/**
 * GET /api/quiz/generate
 * This month's five questions. The same five until the month is played.
 */
router.get('/generate', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const gameState = await loadState(userId);

    if (gameState.financeLevel < MONTHLY_QUIZ_MIN_LEVEL) {
        throw createError(`The monthly quiz unlocks at Level ${MONTHLY_QUIZ_MIN_LEVEL}.`, 403, 'QUIZ_LOCKED');
    }
    if (playedThisMonth(gameState.lastQuizAt, gameState.simTime)) {
        throw createError("You've already taken this month's quiz. Come back next month.", 409, 'ALREADY_PLAYED');
    }

    const monthKey = calendarMonthKey(gameState.simTime);
    const level = monthlyQuizLevel(gameState.financeLevel);
    const cached = await activeQuiz.get<ActiveQuiz>(activeQuizKey(userId));
    let quiz = cached?.payload;
    if (!quiz || quiz.monthKey !== monthKey || quiz.level !== level || !quiz.questions?.length) {
        const taken = await quizzesTakenAtLevel(userId, level);
        quiz = { monthKey, level, questions: dealQuestions(userId, level, taken) };
        await activeQuiz.set(activeQuizKey(userId), 'quiz', quiz, 'monthly-bank', TTL.quiz);
    }

    res.json({
        success: true,
        data: {
            level,
            topic: getLevelQuiz(level)?.title ?? null,
            month: calendarMonthName(monthKey),
            gemsPerCorrect: monthlyQuizGemsPerCorrect(gameState.financeLevel),
            questions: publicQuestions(quiz.questions),
        },
    });
}));

/**
 * POST /api/quiz/answer
 * Grade the month's quiz, pay the diamonds, and close the month.
 */
router.post('/answer', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const data = answerSchema.parse(req.body);
    const gameState = await loadState(userId);
    const monthKey = calendarMonthKey(gameState.simTime);

    const cached = await activeQuiz.get<ActiveQuiz>(activeQuizKey(userId));
    const quiz = cached?.payload;
    if (!quiz || !quiz.questions?.length) {
        throw createError('No active quiz. Start the quiz first.', 400, 'NO_QUIZ');
    }

    // Grade every dealt question; one left unanswered counts as wrong.
    const results = quiz.questions.map((q) => {
        const answer = data.answers.find((a) => a.questionId === q.id);
        const selected = answer?.selectedOption ?? -1;
        return {
            questionId: q.id,
            question: q.question,
            selected: selected >= 0 ? q.options[selected] ?? null : null,
            correctAnswer: q.options[q.correctIndex],
            isCorrect: selected === q.correctIndex,
            explanation: q.explanation,
        };
    });
    const total = results.length;
    const correctCount = results.filter((r) => r.isCorrect).length;
    const perfect = correctCount === total;
    const reward = monthlyQuizReward(gameState.financeLevel, correctCount, total);
    const xpEarned = correctCount * calculateActionXP('quiz_correct') + (perfect ? 50 : 0);

    // Claim the month and pay in one conditional write, so a double submit
    // cannot pay twice: only a state not yet played this month matches.
    const monthStart = new Date(Date.UTC(gameState.simTime.getUTCFullYear(), gameState.simTime.getUTCMonth(), 1));
    const claimed = await prisma.gameState.updateMany({
        where: {
            userId,
            OR: [
                // Mongo: a never-written field is "unset", which null does not match.
                { lastQuizAt: { isSet: false } },
                { lastQuizAt: null },
                { lastQuizAt: { lt: monthStart } },
                { lastQuizAt: { gt: gameState.simTime } },
            ],
        },
        data: {
            lastQuizAt: gameState.simTime,
            gems: { increment: reward.total },
            xp: { increment: xpEarned },
            quizStreak: perfect ? gameState.quizStreak + 1 : 0,
        },
    });
    if (claimed.count === 0) {
        throw createError("You've already taken this month's quiz. Come back next month.", 409, 'ALREADY_PLAYED');
    }

    await updateUserLevel(userId);

    await prisma.quizAttempt.create({
        data: {
            userId,
            questions: quiz.questions as any,
            answers: data.answers,
            correctAnswers: correctCount,
            totalQuestions: total,
            heartsLost: 0,
            rewardEarned: 0,
        },
    });

    // Expire the dealt quiz.
    await activeQuiz.set(activeQuizKey(userId), 'quiz', [], 'expired', -1);

    res.json({
        success: true,
        data: {
            correctCount,
            totalQuestions: total,
            gemsPerCorrect: monthlyQuizGemsPerCorrect(gameState.financeLevel),
            gemsBase: reward.base,
            gemsBonus: reward.bonus,
            gemsEarned: reward.total,
            xpEarned,
            month: calendarMonthName(monthKey),
            nextMonth: calendarMonthName(monthKey + 1),
            newStreak: perfect ? gameState.quizStreak + 1 : 0,
            results,
        },
    });
}));

export default router;
