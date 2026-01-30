/**
 * Quiz Page
 */

import { useEffect, useState } from 'react';
import { Heart, Trophy, AlertCircle, CheckCircle, XCircle, Zap } from 'lucide-react';
import { api, formatCoins } from '../services/api';
import { useGameStore } from '../stores/game';

interface Question {
    id: string;
    question: string;
    options: string[];
    difficulty: string;
    category: string;
}

interface QuizResult {
    correctCount: number;
    totalQuestions: number;
    heartsLost: number;
    heartsRemaining: number;
    rewardEarned: number;
    xpEarned: number;
    xpBreakdown: {
        baseXP: number;
        perfectScoreBonus: number;
        streakBonus: number;
    };
    results: { questionId: string; isCorrect: boolean; correctAnswer: number }[];
}

export default function Quiz() {
    const [status, setStatus] = useState<any>(null);
    const [questions, setQuestions] = useState<Question[]>([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [answers, setAnswers] = useState<{ questionId: string; selectedOption: number }[]>([]);
    const [result, setResult] = useState<QuizResult | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [showingResult, setShowingResult] = useState(false);
    const { refreshGameState } = useGameStore();

    useEffect(() => {
        fetchStatus();
    }, []);

    const fetchStatus = async () => {
        try {
            const response = await api.get('/api/quiz/status');
            setStatus(response.data.data);
        } catch (error) {
            console.error('Failed to fetch status:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const startQuiz = async () => {
        setIsLoading(true);
        try {
            const response = await api.get('/api/quiz/generate');
            setQuestions(response.data.data.questions || []);
            setCurrentIndex(0);
            setAnswers([]);
            setResult(null);
        } catch (error: any) {
            alert(error.response?.data?.error || 'Failed to start quiz');
        } finally {
            setIsLoading(false);
        }
    };

    const selectAnswer = (optionIndex: number) => {
        const question = questions[currentIndex];
        setAnswers(prev => [...prev, { questionId: question.id, selectedOption: optionIndex }]);

        if (currentIndex < questions.length - 1) {
            setTimeout(() => setCurrentIndex(prev => prev + 1), 300);
        } else {
            // Submit answers
            submitAnswers([...answers, { questionId: question.id, selectedOption: optionIndex }]);
        }
    };

    const submitAnswers = async (allAnswers: typeof answers) => {
        setIsLoading(true);
        try {
            const response = await api.post('/api/quiz/answer', { answers: allAnswers });
            setResult(response.data.data);
            setShowingResult(true);
            refreshGameState();
        } catch (error: any) {
            alert(error.response?.data?.error || 'Failed to submit answers');
        } finally {
            setIsLoading(false);
        }
    };

    const resetQuiz = () => {
        setQuestions([]);
        setAnswers([]);
        setResult(null);
        setShowingResult(false);
        fetchStatus();
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent" />
            </div>
        );
    }

    // Show results
    if (showingResult && result) {
        const percentage = Math.round((result.correctCount / result.totalQuestions) * 100);

        return (
            <div className="max-w-md mx-auto space-y-6 pb-20 lg:pb-0">
                <div className="card p-8 text-center">
                    <div className={`w-20 h-20 mx-auto rounded-full flex items-center justify-center mb-4 ${percentage >= 70 ? 'bg-success-100 dark:bg-success-900/30' : 'bg-warning-100 dark:bg-warning-900/30'
                        }`}>
                        <Trophy className={`w-10 h-10 ${percentage >= 70 ? 'text-success-500' : 'text-warning-500'
                            }`} />
                    </div>

                    <h2 className="text-2xl font-display font-bold text-slate-900 dark:text-white mb-2">
                        {percentage >= 70 ? 'Great Job!' : 'Keep Learning!'}
                    </h2>

                    <p className="text-4xl font-bold text-primary-600 dark:text-primary-400 mb-4">
                        {result.correctCount}/{result.totalQuestions}
                    </p>

                    {result.rewardEarned > 0 && (
                        <div className="bg-accent-50 dark:bg-accent-900/30 rounded-xl p-4 mb-4">
                            <span className="text-accent-700 dark:text-accent-300 font-semibold">
                                +{formatCoins(result.rewardEarned)} coins earned!
                            </span>
                        </div>
                    )}

                    {/* XP Earned */}
                    {result.xpEarned > 0 && (
                        <div className="bg-primary-50 dark:bg-primary-900/30 rounded-xl p-4 mb-4">
                            <div className="flex items-center justify-center gap-2 mb-2">
                                <Zap className="w-5 h-5 text-primary-600 dark:text-primary-400 fill-primary-600 dark:fill-primary-400" />
                                <span className="text-primary-700 dark:text-primary-300 font-bold text-lg">
                                    +{result.xpEarned} XP Earned!
                                </span>
                            </div>
                            <div className="text-xs text-primary-600 dark:text-primary-400 space-y-1">
                                {result.xpBreakdown.baseXP > 0 && (
                                    <div>Base XP: +{result.xpBreakdown.baseXP}</div>
                                )}
                                {result.xpBreakdown.perfectScoreBonus > 0 && (
                                    <div className="font-semibold">Perfect Score Bonus: +{result.xpBreakdown.perfectScoreBonus}</div>
                                )}
                                {result.xpBreakdown.streakBonus > 0 && (
                                    <div className="font-semibold">Streak Bonus: +{result.xpBreakdown.streakBonus}</div>
                                )}
                            </div>
                        </div>
                    )}

                    <div className="flex items-center justify-center gap-1 mb-6">
                        {[...Array(7)].map((_, i) => (
                            <Heart
                                key={i}
                                className={`w-6 h-6 ${i < result.heartsRemaining
                                    ? 'text-danger-400 fill-danger-400'
                                    : 'text-slate-300'
                                    }`}
                            />
                        ))}
                    </div>

                    {/* Results breakdown */}
                    <div className="space-y-2 text-left mb-6">
                        {result.results.map((r, i) => (
                            <div key={r.questionId} className="flex items-center gap-2 text-sm">
                                {r.isCorrect ? (
                                    <CheckCircle className="w-5 h-5 text-success-500" />
                                ) : (
                                    <XCircle className="w-5 h-5 text-danger-500" />
                                )}
                                <span className="text-slate-600 dark:text-slate-400">
                                    Question {i + 1}
                                </span>
                            </div>
                        ))}
                    </div>

                    <button onClick={resetQuiz} className="btn-primary w-full">
                        Done
                    </button>
                </div>
            </div>
        );
    }

    // Show question
    if (questions.length > 0) {
        const question = questions[currentIndex];

        return (
            <div className="max-w-2xl mx-auto space-y-6 pb-20 lg:pb-0">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                        {[...Array(7)].map((_, i) => (
                            <Heart
                                key={i}
                                className={`w-5 h-5 ${i < (status?.hearts || 7)
                                    ? 'text-danger-400 fill-danger-400'
                                    : 'text-slate-300'
                                    }`}
                            />
                        ))}
                    </div>
                    <span className="text-slate-500 text-sm">
                        Question {currentIndex + 1} of {questions.length}
                    </span>
                </div>

                {/* Progress bar */}
                <div className="progress-bar">
                    <div
                        className="progress-fill"
                        style={{ width: `${((currentIndex) / questions.length) * 100}%` }}
                    />
                </div>

                {/* Question */}
                <div className="card p-6">
                    <div className="badge-primary mb-4">{question.category}</div>
                    <h2 className="text-xl font-semibold text-slate-900 dark:text-white mb-6">
                        {question.question}
                    </h2>

                    <div className="space-y-3">
                        {question.options.map((option, index) => (
                            <button
                                key={index}
                                onClick={() => selectAnswer(index)}
                                className="w-full p-4 text-left rounded-xl border-2 border-slate-200 dark:border-slate-700 hover:border-primary-400 dark:hover:border-primary-500 hover:bg-primary-50 dark:hover:bg-primary-900/20 transition-all"
                            >
                                <span className="flex items-center gap-3">
                                    <span className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center font-medium text-sm">
                                        {String.fromCharCode(65 + index)}
                                    </span>
                                    <span className="text-slate-700 dark:text-slate-200">{option}</span>
                                </span>
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    // Show start screen
    return (
        <div className="max-w-md mx-auto space-y-6 pb-20 lg:pb-0">
            <div className="card p-8 text-center">
                <div className="w-20 h-20 bg-primary-100 dark:bg-primary-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Zap className="w-10 h-10 text-primary-500" />
                </div>

                <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-white mb-2">
                    Daily Quiz
                </h1>
                <p className="text-slate-500 dark:text-slate-400 mb-6">
                    Test your finance knowledge and earn coins!
                </p>

                {/* Hearts */}
                <div className="bg-slate-100 dark:bg-slate-800 rounded-xl p-4 mb-6">
                    <div className="flex items-center justify-center gap-1 mb-2">
                        {[...Array(7)].map((_, i) => (
                            <Heart
                                key={i}
                                className={`w-6 h-6 ${i < (status?.hearts || 0)
                                    ? 'text-danger-400 fill-danger-400'
                                    : 'text-slate-300'
                                    }`}
                            />
                        ))}
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                        {status?.hearts || 0} hearts remaining today
                    </p>
                </div>

                {/* Streak */}
                {status?.quizStreak > 0 && (
                    <div className="bg-accent-50 dark:bg-accent-900/30 rounded-xl p-4 mb-6">
                        <p className="text-accent-700 dark:text-accent-300 font-semibold">
                            🔥 {status.quizStreak} day streak!
                        </p>
                    </div>
                )}

                {status?.hearts > 0 ? (
                    <button onClick={startQuiz} className="btn-accent w-full py-3 text-lg">
                        Start Quiz
                    </button>
                ) : (
                    <div className="text-center">
                        <AlertCircle className="w-12 h-12 text-slate-400 mx-auto mb-2" />
                        <p className="text-slate-500">No hearts left. Come back tomorrow!</p>
                    </div>
                )}
            </div>
        </div>
    );
}
