/**
 * The monthly quiz (Quiz Hall).
 *
 * Once per in-game calendar month, from Level 1. Five questions on the topics
 * of the player's next level quiz; diamonds for each correct answer (2 per
 * level), plus 30% for a perfect five. No hearts.
 */

import { useEffect, useState } from 'react';
import { Gem, Trophy, Lock, CheckCircle, XCircle, CalendarCheck } from 'lucide-react';
import { api } from '../services/api';
import { useGameStore } from '../stores/game';

interface Status {
    unlocked: boolean;
    unlockLevel: number;
    level: number;
    topic: string | null;
    questions: number;
    gemsPerCorrect: number;
    perfectBonus: number;
    maxGems: number;
    available: boolean;
    month: string;
    nextMonth: string;
    quizStreak: number;
}

interface Question {
    id: string;
    question: string;
    options: string[];
}

interface QuizResult {
    correctCount: number;
    totalQuestions: number;
    gemsPerCorrect: number;
    gemsBase: number;
    gemsBonus: number;
    gemsEarned: number;
    xpEarned: number;
    month: string;
    nextMonth: string;
    results: {
        questionId: string;
        question: string;
        selected: string | null;
        correctAnswer: string;
        isCorrect: boolean;
        explanation: string;
    }[];
}

const card = 'rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800';

export default function Quiz() {
    const [status, setStatus] = useState<Status | null>(null);
    const [questions, setQuestions] = useState<Question[]>([]);
    const [index, setIndex] = useState(0);
    const [answers, setAnswers] = useState<{ questionId: string; selectedOption: number }[]>([]);
    const [picked, setPicked] = useState<number | null>(null);
    const [result, setResult] = useState<QuizResult | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const { refreshGameState } = useGameStore();

    const fetchStatus = async () => {
        try {
            const r = await api.get('/api/quiz/status');
            setStatus(r.data.data);
        } catch {
            setError('Could not reach the Quiz Hall.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { void fetchStatus(); }, []);

    const start = async () => {
        setLoading(true);
        setError('');
        try {
            const r = await api.get('/api/quiz/generate');
            setQuestions(r.data.data.questions ?? []);
            setIndex(0);
            setAnswers([]);
            setPicked(null);
        } catch (e: any) {
            setError(e.response?.data?.error ?? 'Could not start the quiz.');
            void fetchStatus();
        } finally {
            setLoading(false);
        }
    };

    const submit = async (all: typeof answers) => {
        setLoading(true);
        try {
            const r = await api.post('/api/quiz/answer', { answers: all });
            setResult(r.data.data);
            void refreshGameState();
        } catch (e: any) {
            setError(e.response?.data?.error ?? 'Could not submit your answers.');
            setQuestions([]);
            void fetchStatus();
        } finally {
            setLoading(false);
        }
    };

    const choose = (option: number) => {
        if (picked !== null) return;
        setPicked(option);
        const next = [...answers, { questionId: questions[index].id, selectedOption: option }];
        setAnswers(next);
        setTimeout(() => {
            setPicked(null);
            if (index < questions.length - 1) setIndex(index + 1);
            else void submit(next);
        }, 250);
    };

    const done = () => {
        setQuestions([]);
        setResult(null);
        setLoading(true);
        void fetchStatus();
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-10 w-10 border-2 border-primary-500 border-t-transparent" />
            </div>
        );
    }

    // ---- Results ----
    if (result) {
        const perfect = result.correctCount === result.totalQuestions;
        return (
            <div className="space-y-4">
                <div className={`${card} p-6 text-center`}>
                    <div className={`w-16 h-16 mx-auto rounded-full flex items-center justify-center mb-3 ${perfect ? 'bg-amber-100 dark:bg-amber-900/30' : 'bg-blue-100 dark:bg-blue-900/30'}`}>
                        <Trophy className={`w-8 h-8 ${perfect ? 'text-amber-500' : 'text-blue-500'}`} />
                    </div>
                    <h2 className="text-xl font-display font-bold text-slate-900 dark:text-white">
                        {perfect ? 'Perfect score!' : `${result.month} quiz done`}
                    </h2>
                    <p className="text-4xl font-display font-extrabold text-slate-900 dark:text-white mt-2 tabular-nums">
                        {result.correctCount}/{result.totalQuestions}
                    </p>

                    <div className="mt-4 rounded-xl bg-cyan-50 dark:bg-cyan-900/25 border border-cyan-200 dark:border-cyan-800 p-3">
                        <p className="flex items-center justify-center gap-1.5 text-lg font-extrabold text-cyan-700 dark:text-cyan-300">
                            <Gem className="w-5 h-5" /> +{result.gemsEarned} diamonds
                        </p>
                        <dl className="mt-2.5 pt-2.5 border-t border-cyan-200 dark:border-cyan-800 space-y-1 text-sm">
                            <div className="flex items-center justify-between">
                                <dt className="text-slate-600 dark:text-slate-300">
                                    Correct answer reward ({result.gemsPerCorrect} × score)
                                </dt>
                                <dd className="font-semibold text-slate-900 dark:text-white tabular-nums">{result.gemsBase}</dd>
                            </div>
                            <div className="flex items-center justify-between">
                                <dt className="text-slate-600 dark:text-slate-300">Bonus (+30%)</dt>
                                <dd className="font-semibold text-slate-900 dark:text-white tabular-nums">{result.gemsBonus}</dd>
                            </div>
                            <div className="flex items-center justify-between pt-1.5 mt-1.5 border-t border-cyan-200 dark:border-cyan-800">
                                <dt className="font-bold text-slate-900 dark:text-white">Total</dt>
                                <dd className="font-extrabold text-cyan-700 dark:text-cyan-300 tabular-nums">{result.gemsEarned}</dd>
                            </div>
                        </dl>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-3">
                        Next quiz opens on 1 {result.nextMonth}.
                    </p>
                </div>

                <div className="space-y-2">
                    {result.results.map((r, i) => (
                        <div key={r.questionId} className={`${card} p-3`}>
                            <div className="flex items-start gap-2">
                                {r.isCorrect
                                    ? <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                                    : <XCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />}
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                                        {i + 1}. {r.question}
                                    </p>
                                    {!r.isCorrect && r.selected && (
                                        <p className="text-xs text-rose-600 dark:text-rose-300 mt-1">Your answer: {r.selected}</p>
                                    )}
                                    <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-1">Answer: {r.correctAnswer}</p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">{r.explanation}</p>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                <button onClick={done} className="w-full py-3 rounded-xl bg-primary-600 hover:bg-primary-500 text-white font-bold transition-colors cursor-pointer">
                    Done
                </button>
            </div>
        );
    }

    // ---- Question ----
    if (questions.length > 0) {
        const q = questions[index];
        return (
            <div className="space-y-4">
                <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-slate-900 dark:text-white">Monthly Quiz</span>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                        Question {index + 1} of {questions.length}
                    </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div className="h-full bg-primary-500 transition-[width] duration-300" style={{ width: `${(index / questions.length) * 100}%` }} />
                </div>

                <div className={`${card} p-5`}>
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-5 leading-snug">{q.question}</h2>
                    <div className="space-y-2.5">
                        {q.options.map((option, i) => (
                            <button
                                key={i}
                                onClick={() => choose(i)}
                                className={`w-full p-3.5 text-left rounded-xl border transition-colors cursor-pointer ${
                                    picked === i
                                        ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/30'
                                        : 'border-slate-200 dark:border-slate-700 hover:border-primary-400'
                                }`}
                            >
                                <span className="flex items-center gap-3">
                                    <span className="w-7 h-7 shrink-0 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center font-semibold text-xs text-slate-700 dark:text-slate-200">
                                        {String.fromCharCode(65 + i)}
                                    </span>
                                    <span className="text-sm text-slate-700 dark:text-slate-200">{option}</span>
                                </span>
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    // ---- Start ----
    return (
        <div className={`${card} p-6 text-center`}>
            <div className="w-16 h-16 bg-primary-100 dark:bg-primary-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                <CalendarCheck className="w-8 h-8 text-primary-500" />
            </div>
            <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-white mb-1">Monthly Quiz</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
                Five questions, once every in-game month.
            </p>

            {error && <p className="mt-4 text-sm text-rose-600 dark:text-rose-300">{error}</p>}

            {!status?.unlocked ? (
                <div className="mt-6 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4">
                    <Lock className="w-6 h-6 text-slate-400 mx-auto mb-2" />
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                        Unlocks at Level {status?.unlockLevel ?? 1}.
                    </p>
                </div>
            ) : (
                <>
                    <div className="mt-6 grid grid-cols-2 gap-2 text-left">
                        <div className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3">
                            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Topic</p>
                            <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">{status.topic}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">Level {status.level}</p>
                        </div>
                        <div className="rounded-xl bg-cyan-50 dark:bg-cyan-900/25 border border-cyan-200 dark:border-cyan-800 p-3">
                            <p className="text-[10px] font-bold uppercase tracking-wide text-cyan-700 dark:text-cyan-300">Reward</p>
                            <p className="flex items-center gap-1 text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                                <Gem className="w-4 h-4 text-cyan-500" /> {status.gemsPerCorrect} per correct
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                +{Math.round(status.perfectBonus * 100)}% for 5/5 · up to {status.maxGems}
                            </p>
                        </div>
                    </div>

                    {status.available ? (
                        <button onClick={start} className="w-full mt-5 py-3 rounded-xl bg-primary-600 hover:bg-primary-500 text-white text-lg font-bold transition-colors cursor-pointer">
                            Start {status.month} quiz
                        </button>
                    ) : (
                        <div className="mt-5 rounded-xl bg-emerald-50 dark:bg-emerald-900/25 border border-emerald-200 dark:border-emerald-800 p-4">
                            <CheckCircle className="w-6 h-6 text-emerald-500 mx-auto mb-1.5" />
                            <p className="text-sm text-emerald-700 dark:text-emerald-300">
                                Done for {status.month}. The next quiz opens on 1 {status.nextMonth}.
                            </p>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
