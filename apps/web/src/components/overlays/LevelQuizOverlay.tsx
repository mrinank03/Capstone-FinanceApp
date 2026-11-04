/**
 * The level quiz — the gate between curriculum levels.
 *
 * Answers are marked server-side; the questions arrive without a correct index,
 * so the panel genuinely cannot leak the answers. Failing costs nothing but the
 * retry: a gate that punishes you for learning slowly is not a teaching tool,
 * and every question comes back with its explanation either way.
 */

import { useEffect, useState } from 'react';
import { Check, X, GraduationCap, Trophy, RefreshCw } from 'lucide-react';
import { api, formatCoins } from '../../services/api';
import { useProgressionStore } from '../../stores/progression';
import { useGameStore } from '../../stores/game';

interface Question {
    id: string;
    question: string;
    options: string[];
}

interface Result {
    id: string;
    question: string;
    yourAnswer: number | null;
    correctAnswer: number;
    correct: boolean;
    explanation: string;
}

export default function LevelQuizOverlay({ onClose }: { onClose: () => void }) {
    const [quiz, setQuiz] = useState<{ title: string; level: number; questions: Question[]; passMark: number } | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [answers, setAnswers] = useState<Record<string, number>>({});
    const [submitting, setSubmitting] = useState(false);
    const [outcome, setOutcome] = useState<any>(null);

    const fetchProgression = useProgressionStore((s) => s.fetch);
    const setPendingLevelUp = useProgressionStore((s) => s.setPendingLevelUp);
    const refreshGameState = useGameStore((s) => s.refreshGameState);

    const load = async () => {
        setError(null);
        setOutcome(null);
        setAnswers({});
        try {
            const response = await api.get('/api/progression/quiz');
            setQuiz(response.data.data);
        } catch (e: any) {
            setError(e.response?.data?.error ?? 'Could not load the quiz.');
        }
    };

    useEffect(() => { void load(); }, []);

    const submit = async () => {
        if (!quiz) return;
        setSubmitting(true);
        try {
            const response = await api.post('/api/progression/quiz', {
                answers: quiz.questions.map((q) => ({ id: q.id, answer: answers[q.id] ?? -1 })),
            });
            const data = response.data.data;
            setOutcome(data);

            await Promise.all([fetchProgression(), refreshGameState()]);

            if (data.nextLevel) {
                setPendingLevelUp({
                    level: data.nextLevel.level,
                    name: data.nextLevel.name,
                    tagline: data.nextLevel.tagline,
                    unlocks: data.nextLevel.unlocks ?? [],
                });
            }
        } catch (e: any) {
            setError(e.response?.data?.error ?? 'Could not submit your answers.');
        } finally {
            setSubmitting(false);
        }
    };

    if (error) {
        return (
            <div className="text-center py-10">
                <p className="text-slate-600 dark:text-slate-300">{error}</p>
                <button
                    onClick={onClose}
                    className="mt-4 px-4 py-2 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white font-semibold cursor-pointer"
                >
                    Close
                </button>
            </div>
        );
    }

    if (!quiz) {
        return (
            <div className="flex justify-center py-16">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary-500 border-t-transparent" />
            </div>
        );
    }

    // ---------- Results ----------
    if (outcome) {
        return (
            <div className="space-y-4">
                <div
                    className={`rounded-2xl p-5 text-center ${
                        outcome.passed
                            ? 'bg-emerald-50 dark:bg-emerald-900/25 border border-emerald-300 dark:border-emerald-700'
                            : 'bg-amber-50 dark:bg-amber-900/25 border border-amber-300 dark:border-amber-700'
                    }`}
                >
                    {outcome.passed ? (
                        <Trophy className="w-10 h-10 mx-auto text-emerald-500" />
                    ) : (
                        <RefreshCw className="w-10 h-10 mx-auto text-amber-500" />
                    )}
                    <p className="mt-2 text-xl font-display font-bold text-slate-900 dark:text-white">
                        {outcome.correctCount} of {outcome.totalQuestions} correct
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                        {outcome.passed
                            ? outcome.progressionComplete
                                ? 'That is the whole progression. Everything is unlocked.'
                                : `Level ${outcome.nextLevel?.level} unlocked — ${outcome.nextLevel?.name}.`
                            : `You need ${outcome.passMark} to pass. Read the explanations and try again — it costs nothing.`}
                    </p>

                    {outcome.rewarded && (
                        <p className="mt-2 text-sm font-bold text-emerald-600 dark:text-emerald-400">
                            +{formatCoins(outcome.rewarded.coins)} coins · +{outcome.rewarded.gems} gems · +{outcome.rewarded.xp} XP
                        </p>
                    )}
                </div>

                <div className="space-y-2">
                    {outcome.results.map((result: Result) => (
                        <div
                            key={result.id}
                            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3"
                        >
                            <div className="flex items-start gap-2">
                                {result.correct ? (
                                    <Check className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                                ) : (
                                    <X className="w-4 h-4 text-rose-500 mt-0.5 shrink-0" />
                                )}
                                <p className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                                    {result.question}
                                </p>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed pl-6">
                                {result.explanation}
                            </p>
                        </div>
                    ))}
                </div>

                <div className="flex gap-2">
                    {!outcome.passed && (
                        <button
                            onClick={load}
                            className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-white font-bold transition-colors cursor-pointer"
                        >
                            Try again
                        </button>
                    )}
                    <button
                        onClick={onClose}
                        className="flex-1 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white font-bold transition-colors cursor-pointer"
                    >
                        {outcome.passed ? 'Carry on' : 'Close'}
                    </button>
                </div>
            </div>
        );
    }

    // ---------- Questions ----------
    const answered = Object.keys(answers).length;

    return (
        <div className="space-y-4">
            <div className="rounded-2xl bg-primary-50 dark:bg-primary-900/25 border border-primary-200 dark:border-primary-800 p-4">
                <div className="flex items-center gap-2">
                    <GraduationCap className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                    <p className="font-display font-bold text-slate-900 dark:text-white">
                        Level {quiz.level} — {quiz.title}
                    </p>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {quiz.questions.length} questions. {quiz.passMark} correct to pass. Everything here is
                    something you have already done.
                </p>
            </div>

            {quiz.questions.map((question, index) => (
                <div
                    key={question.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4"
                >
                    <p className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                        {index + 1}. {question.question}
                    </p>
                    <div className="mt-2.5 space-y-1.5">
                        {question.options.map((option, optionIndex) => {
                            const selected = answers[question.id] === optionIndex;
                            return (
                                <button
                                    key={optionIndex}
                                    onClick={() => setAnswers((a) => ({ ...a, [question.id]: optionIndex }))}
                                    className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer border ${
                                        selected
                                            ? 'bg-primary-500 border-primary-500 text-white font-semibold'
                                            : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-primary-400'
                                    }`}
                                >
                                    {option}
                                </button>
                            );
                        })}
                    </div>
                </div>
            ))}

            <button
                onClick={submit}
                disabled={answered < quiz.questions.length || submitting}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold transition-colors cursor-pointer"
            >
                {submitting
                    ? 'Marking…'
                    : answered < quiz.questions.length
                    ? `${quiz.questions.length - answered} left to answer`
                    : 'Submit'}
            </button>
        </div>
    );
}
