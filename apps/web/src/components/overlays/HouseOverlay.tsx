/**
 * House Overlay — Player home with passive income, property portfolio, daily reward
 * Wired to GET /api/user/me
 */

import { useEffect, useState } from 'react';
import { Home, Gift, TrendingUp, Calendar, Coins } from 'lucide-react';
import { useGameStore } from '../../stores/game';
import { formatMoney } from '../../services/api';
import { api } from '../../services/api';

interface DailyState {
    claimedToday: boolean;
    currentStreak: number;
    availableReward: number;
}

export default function HouseOverlay({ onClose: _onClose }: { onClose: () => void }) {
    const { gameState, refreshGameState } = useGameStore();
    const [daily, setDaily] = useState<DailyState | null>(null);
    const [claimAnimation, setClaimAnimation] = useState<number | null>(null);
    const [claimError, setClaimError] = useState('');
    const [events, setEvents] = useState<any[]>([]);

    useEffect(() => {
        refreshGameState();
        fetchEvents();
        fetchDaily();
    }, [refreshGameState]);

    const fetchEvents = async () => {
        try {
            const res = await api.get('/api/events/recent?limit=5');
            setEvents(res.data.data || []);
        } catch { /* ignore */ }
    };

    // The claim used to be a localStorage date key that credited nothing and
    // could be re-armed by clearing site data. It is now server-side, timezone
    // aware, and pays a real streak bonus through the ledger.
    const fetchDaily = async () => {
        try {
            const res = await api.get('/api/rewards/daily');
            setDaily(res.data.data);
        } catch { /* leave the card hidden rather than showing a fake reward */ }
    };

    const claimDailyReward = async () => {
        setClaimError('');
        try {
            const res = await api.post('/api/rewards/daily/claim');
            setClaimAnimation(res.data.data.reward);
            await refreshGameState();
            await fetchDaily();
            setTimeout(() => setClaimAnimation(null), 1800);
        } catch (err: any) {
            setClaimError(err.response?.data?.error || 'Could not claim today\'s reward');
            await fetchDaily();
        }
    };

    if (!gameState) return null;

    return (
        <div className="space-y-5">
            {/* Welcome Home Banner */}
            <div className="bg-gradient-to-br from-rose-500 to-orange-500 rounded-2xl p-5 text-white">
                <div className="flex items-center gap-2 mb-2">
                    <Home className="w-6 h-6" />
                    <span className="font-display font-bold text-lg">Welcome Home!</span>
                </div>
                <p className="text-rose-100 text-sm">
                    Your financial headquarters. Track income, claim rewards, and view your progress.
                </p>
            </div>

            {/* Daily Reward */}
            {daily && (
                <div className={`card p-5 border-2 transition-all ${
                    daily.claimedToday
                        ? 'border-slate-200 dark:border-slate-700'
                        : 'border-amber-400 dark:border-amber-500 animate-pulse'
                }`}>
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl shrink-0 ${
                                daily.claimedToday
                                    ? 'bg-slate-100 dark:bg-slate-700'
                                    : 'bg-amber-100 dark:bg-amber-900/30'
                            }`}>
                                {daily.claimedToday ? '✅' : '🎁'}
                            </div>
                            <div className="min-w-0">
                                <p className="font-bold text-slate-900 dark:text-white">Daily Reward</p>
                                <p className="text-xs text-slate-500">
                                    {daily.claimedToday
                                        ? `Come back tomorrow — ${daily.currentStreak} day streak`
                                        : daily.currentStreak > 0
                                            ? `Keep your ${daily.currentStreak} day streak going`
                                            : 'Claim your daily bonus'}
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={() => void claimDailyReward()}
                            disabled={daily.claimedToday}
                            className={`shrink-0 px-4 py-2 rounded-xl font-medium text-sm ${
                                daily.claimedToday
                                    ? 'bg-slate-200 dark:bg-slate-700 text-slate-400'
                                    : 'bg-gradient-to-r from-amber-500 to-amber-600 text-white hover:from-amber-600 hover:to-amber-700 active:scale-95 transition-transform cursor-pointer'
                            }`}
                        >
                            {daily.claimedToday ? 'Claimed' : `Claim ${formatMoney(daily.availableReward)}`}
                        </button>
                    </div>
                    {claimAnimation !== null && (
                        <div className="text-center mt-3 text-amber-500 font-bold animate-bounce">
                            +{formatMoney(claimAnimation)} 🎉
                        </div>
                    )}
                    {claimError && (
                        <p className="mt-3 text-sm text-rose-500">{claimError}</p>
                    )}
                </div>
            )}

            {/* Stats Grid */}
            <div className="grid grid-cols-2 gap-3">
                <div className="card p-4 text-center">
                    <Coins className="w-5 h-5 text-amber-500 mx-auto mb-1" />
                    <p className="text-xs text-slate-500">Net Worth</p>
                    <p className="font-bold text-slate-900 dark:text-white">{formatMoney(gameState.netWorth)}</p>
                </div>
                <div className="card p-4 text-center">
                    <TrendingUp className="w-5 h-5 text-emerald-500 mx-auto mb-1" />
                    <p className="text-xs text-slate-500">Monthly Income</p>
                    <p className="font-bold text-emerald-600 dark:text-emerald-400">{formatMoney(gameState.monthlyIncome)}</p>
                </div>
                <div className="card p-4 text-center">
                    <Calendar className="w-5 h-5 text-primary-500 mx-auto mb-1" />
                    <p className="text-xs text-slate-500">Active Days</p>
                    <p className="font-bold text-slate-900 dark:text-white">{gameState.activeDays}</p>
                </div>
                <div className="card p-4 text-center">
                    <Gift className="w-5 h-5 text-purple-500 mx-auto mb-1" />
                    <p className="text-xs text-slate-500">Quiz Streak</p>
                    <p className="font-bold text-purple-600 dark:text-purple-400">{gameState.quizStreak} 🔥</p>
                </div>
            </div>

            {/* Passive Income Breakdown */}
            <div className="card p-4">
                <h4 className="font-semibold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-emerald-500" />
                    Income Sources
                </h4>
                <div className="space-y-2">
                    <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-700">
                        <span className="text-sm text-slate-600 dark:text-slate-300">💼 Monthly Salary</span>
                        <span className="text-sm font-medium text-emerald-600">{formatMoney(gameState.monthlyIncome)}</span>
                    </div>
                    <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-700">
                        <span className="text-sm text-slate-600 dark:text-slate-300">🏦 FD Interest</span>
                        <span className="text-sm font-medium text-emerald-600">Accruing</span>
                    </div>
                    <div className="flex items-center justify-between py-2">
                        <span className="text-sm text-slate-600 dark:text-slate-300">🏠 Property Income</span>
                        <span className="text-sm font-medium text-slate-400">Coming soon</span>
                    </div>
                </div>
            </div>

            {/* Recent Events */}
            {events.length > 0 && (
                <div className="card p-4">
                    <h4 className="font-semibold text-slate-900 dark:text-white mb-3">📋 Recent Activity</h4>
                    <div className="space-y-2">
                        {events.slice(0, 4).map((event: any) => (
                            <div key={event.id} className="flex items-center justify-between py-1.5 text-sm">
                                <span className="text-slate-600 dark:text-slate-300 truncate flex-1">{event.name}</span>
                                <span className={`font-medium ml-2 ${
                                    event.impact >= 0 ? 'text-emerald-600' : 'text-rose-600'
                                }`}>
                                    {event.impact >= 0 ? '+' : ''}{formatMoney(event.impact)}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
