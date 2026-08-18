/**
 * AI Advisor Overlay — Financial health report from Gemini AI
 * Wraps logic from pages/Feedback.tsx, wired to GET /api/feedback
 */

import { useEffect, useState } from 'react';
import {
    MessageSquare, TrendingUp, AlertTriangle, CheckCircle,
    Lightbulb, RefreshCw, Sparkles
} from 'lucide-react';
import { api } from '../../services/api';

interface Feedback {
    financial_health_score: number;
    summary_sentence: string;
    wins: string[];
    blunders: string[];
    actions: string[];
    pro_tip: string;
    generatedBy: string;
}

export default function AdvisorOverlay({ onClose: _onClose }: { onClose: () => void }) {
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
        } catch (err) {
            console.error('Failed to fetch feedback:', err);
        } finally {
            setIsLoading(false);
        }
    };

    const refreshFeedback = async () => {
        setIsRefreshing(true);
        try {
            const response = await api.post('/api/feedback/ai');
            setFeedback(response.data.data);
        } catch (err) {
            console.error('Failed to refresh:', err);
        } finally {
            setIsRefreshing(false);
        }
    };

    const getScoreColor = (score: number) => {
        if (score >= 70) return 'text-emerald-500';
        if (score >= 40) return 'text-amber-500';
        return 'text-rose-500';
    };

    const getScoreGradient = (score: number) => {
        if (score >= 70) return 'from-emerald-400 to-emerald-600';
        if (score >= 40) return 'from-amber-400 to-amber-600';
        return 'from-rose-400 to-rose-600';
    };

    if (isLoading) {
        return (
            <div className="flex justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary-500 border-t-transparent" />
            </div>
        );
    }

    if (!feedback) {
        return (
            <div className="text-center py-8">
                <MessageSquare className="w-12 h-12 text-slate-400 mx-auto mb-3" />
                <p className="text-slate-500 mb-4">No feedback yet. Generate your first report!</p>
                <button onClick={refreshFeedback} className="btn-primary">
                    Generate Feedback
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-5">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Sparkles className="w-3.5 h-3.5" />
                    Powered by {feedback.generatedBy === 'gemini' ? 'AI' : 'Smart Rules'}
                </div>
                <button
                    onClick={refreshFeedback}
                    disabled={isRefreshing}
                    className="flex items-center gap-1 text-xs text-primary-500 hover:text-primary-700"
                >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                    Refresh
                </button>
            </div>

            {/* Score */}
            <div className="text-center py-4">
                <p className="text-sm text-slate-500 mb-2">Financial Health Score</p>
                <p className={`text-5xl font-display font-bold ${getScoreColor(feedback.financial_health_score)}`}>
                    {feedback.financial_health_score}
                </p>
                <p className="text-xs text-slate-400 mt-1">out of 100</p>
                <div className="w-full h-3 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden mt-3">
                    <div
                        className={`h-full bg-gradient-to-r ${getScoreGradient(feedback.financial_health_score)} rounded-full transition-all duration-1000`}
                        style={{ width: `${feedback.financial_health_score}%` }}
                    />
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-3">{feedback.summary_sentence}</p>
            </div>

            {/* Wins */}
            <div className="card p-4">
                <div className="flex items-center gap-2 mb-3">
                    <CheckCircle className="w-4 h-4 text-emerald-500" />
                    <h4 className="font-semibold text-slate-900 dark:text-white text-sm">What You're Doing Right</h4>
                </div>
                <ul className="space-y-2">
                    {feedback.wins.length > 0 ? feedback.wins.map((w, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm">
                            <span className="text-emerald-500 mt-0.5">✓</span>
                            <span className="text-slate-600 dark:text-slate-300">{w}</span>
                        </li>
                    )) : (
                        <li className="text-sm text-slate-400">Keep going to earn wins!</li>
                    )}
                </ul>
            </div>

            {/* Blunders */}
            <div className="card p-4">
                <div className="flex items-center gap-2 mb-3">
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                    <h4 className="font-semibold text-slate-900 dark:text-white text-sm">Areas to Improve</h4>
                </div>
                <ul className="space-y-2">
                    {feedback.blunders.length > 0 ? feedback.blunders.map((b, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm">
                            <span className="text-amber-500 mt-0.5">!</span>
                            <span className="text-slate-600 dark:text-slate-300">{b}</span>
                        </li>
                    )) : (
                        <li className="text-sm text-slate-400">No issues — great job!</li>
                    )}
                </ul>
            </div>

            {/* Actions */}
            <div className="card p-4">
                <div className="flex items-center gap-2 mb-3">
                    <TrendingUp className="w-4 h-4 text-primary-500" />
                    <h4 className="font-semibold text-slate-900 dark:text-white text-sm">Action Steps</h4>
                </div>
                <div className="space-y-2">
                    {feedback.actions.map((a, i) => (
                        <div key={i} className="flex items-start gap-2 bg-primary-50 dark:bg-primary-900/20 rounded-lg p-2.5 text-sm">
                            <span className="w-5 h-5 bg-primary-500 text-white rounded-full flex items-center justify-center text-xs flex-shrink-0">
                                {i + 1}
                            </span>
                            <span className="text-slate-600 dark:text-slate-300">{a}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Pro Tip */}
            <div className="bg-gradient-to-r from-amber-50 to-amber-100 dark:from-amber-900/20 dark:to-amber-800/20 rounded-xl p-4 flex items-start gap-3">
                <Lightbulb className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                <div>
                    <p className="font-semibold text-amber-800 dark:text-amber-200 text-sm mb-0.5">Pro Tip</p>
                    <p className="text-amber-700 dark:text-amber-300 text-sm">{feedback.pro_tip}</p>
                </div>
            </div>
        </div>
    );
}
