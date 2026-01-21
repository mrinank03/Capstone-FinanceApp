/**
 * Feedback Page
 */

import { useEffect, useState } from 'react';
import {
    MessageSquare,
    TrendingUp,
    AlertTriangle,
    CheckCircle,
    Lightbulb,
    RefreshCw,
    Sparkles
} from 'lucide-react';
import { api } from '../services/api';

interface Feedback {
    financial_health_score: number;
    summary_sentence: string;
    wins: string[];
    blunders: string[];
    actions: string[];
    pro_tip: string;
    generatedBy: string;
}

export default function Feedback() {
    const [feedback, setFeedback] = useState<Feedback | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);

    useEffect(() => {
        fetchFeedback();
    }, []);

    const fetchFeedback = async () => {
        try {
            const response = await api.get('/api/feedback');
            setFeedback(response.data.data);
        } catch (error) {
            console.error('Failed to fetch feedback:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const refreshFeedback = async () => {
        setIsRefreshing(true);
        try {
            const response = await api.post('/api/feedback/ai');
            setFeedback(response.data.data);
        } catch (error) {
            console.error('Failed to refresh feedback:', error);
        } finally {
            setIsRefreshing(false);
        }
    };

    const getScoreGradient = (score: number) => {
        if (score >= 70) return 'from-success-400 to-success-600';
        if (score >= 40) return 'from-warning-400 to-warning-600';
        return 'from-danger-400 to-danger-600';
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent" />
            </div>
        );
    }

    if (!feedback) {
        return (
            <div className="text-center py-12">
                <MessageSquare className="w-16 h-16 text-slate-400 mx-auto mb-4" />
                <h2 className="text-xl font-semibold text-slate-900 dark:text-white mb-2">
                    No Feedback Yet
                </h2>
                <p className="text-slate-500 mb-4">
                    Start using the app to get personalized feedback!
                </p>
                <button onClick={refreshFeedback} className="btn-primary">
                    Generate Feedback
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-6 pb-20 lg:pb-0">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-white">
                        Financial Feedback
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <Sparkles className="w-4 h-4" />
                        Powered by {feedback.generatedBy === 'gemini' ? 'AI' : 'Smart Rules'}
                    </p>
                </div>
                <button
                    onClick={refreshFeedback}
                    disabled={isRefreshing}
                    className="btn-secondary"
                >
                    <RefreshCw className={`w-4 h-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
                    Refresh
                </button>
            </div>

            {/* Health Score */}
            <div className="card p-6 text-center">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                    Financial Health Score
                </h2>
                <div className={`text-6xl font-display font-bold mb-2 bg-gradient-to-r ${getScoreGradient(feedback.financial_health_score)} bg-clip-text text-transparent`}>
                    {feedback.financial_health_score}
                </div>
                <p className="text-slate-500 mb-4">out of 100</p>

                {/* Score bar */}
                <div className="w-full h-4 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div
                        className={`h-full bg-gradient-to-r ${getScoreGradient(feedback.financial_health_score)} transition-all duration-1000`}
                        style={{ width: `${feedback.financial_health_score}%` }}
                    />
                </div>

                <p className="mt-4 text-lg text-slate-700 dark:text-slate-300">
                    {feedback.summary_sentence}
                </p>
            </div>

            {/* Wins & Blunders */}
            <div className="grid md:grid-cols-2 gap-6">
                {/* Wins */}
                <div className="card p-6">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="p-2 bg-success-100 dark:bg-success-900/30 rounded-lg">
                            <CheckCircle className="w-5 h-5 text-success-500" />
                        </div>
                        <h3 className="font-semibold text-slate-900 dark:text-white">
                            What You're Doing Right
                        </h3>
                    </div>
                    <ul className="space-y-3">
                        {feedback.wins.length > 0 ? feedback.wins.map((win, i) => (
                            <li key={i} className="flex items-start gap-2">
                                <span className="text-success-500 mt-0.5">✓</span>
                                <span className="text-slate-700 dark:text-slate-300">{win}</span>
                            </li>
                        )) : (
                            <li className="text-slate-500">Keep going to earn your wins!</li>
                        )}
                    </ul>
                </div>

                {/* Blunders */}
                <div className="card p-6">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="p-2 bg-warning-100 dark:bg-warning-900/30 rounded-lg">
                            <AlertTriangle className="w-5 h-5 text-warning-500" />
                        </div>
                        <h3 className="font-semibold text-slate-900 dark:text-white">
                            Areas to Improve
                        </h3>
                    </div>
                    <ul className="space-y-3">
                        {feedback.blunders.length > 0 ? feedback.blunders.map((blunder, i) => (
                            <li key={i} className="flex items-start gap-2">
                                <span className="text-warning-500 mt-0.5">!</span>
                                <span className="text-slate-700 dark:text-slate-300">{blunder}</span>
                            </li>
                        )) : (
                            <li className="text-slate-500">No issues found - great job!</li>
                        )}
                    </ul>
                </div>
            </div>

            {/* Actions */}
            <div className="card p-6">
                <div className="flex items-center gap-2 mb-4">
                    <div className="p-2 bg-primary-100 dark:bg-primary-900/30 rounded-lg">
                        <TrendingUp className="w-5 h-5 text-primary-500" />
                    </div>
                    <h3 className="font-semibold text-slate-900 dark:text-white">
                        Action Steps
                    </h3>
                </div>
                <div className="space-y-3">
                    {feedback.actions.map((action, i) => (
                        <div key={i} className="flex items-start gap-3 p-3 bg-primary-50 dark:bg-primary-900/20 rounded-xl">
                            <span className="flex-shrink-0 w-6 h-6 bg-primary-500 text-white rounded-full flex items-center justify-center text-sm font-medium">
                                {i + 1}
                            </span>
                            <span className="text-slate-700 dark:text-slate-300">{action}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Pro Tip */}
            <div className="card p-6 bg-gradient-to-r from-accent-50 to-accent-100 dark:from-accent-900/30 dark:to-accent-800/30 border-accent-200 dark:border-accent-700">
                <div className="flex items-start gap-3">
                    <div className="p-2 bg-accent-200 dark:bg-accent-800 rounded-lg">
                        <Lightbulb className="w-5 h-5 text-accent-600 dark:text-accent-400" />
                    </div>
                    <div>
                        <h3 className="font-semibold text-accent-800 dark:text-accent-200 mb-1">
                            Pro Tip
                        </h3>
                        <p className="text-accent-700 dark:text-accent-300">
                            {feedback.pro_tip}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
