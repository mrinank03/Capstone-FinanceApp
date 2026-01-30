/**
 * Dashboard Page
 */

import { useEffect, useState } from 'react';
import {
    Coins,
    TrendingUp,
    Wallet,
    PiggyBank,
    Star,
    Calendar,
    Zap
} from 'lucide-react';
import { XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { useGameStore } from '../stores/game';
import { formatCoins, api } from '../services/api';
import Avatar from '../components/Avatar';

// Mock data for chart - in production, fetch from API
const mockNetWorthHistory = [
    { day: 'Mon', value: 95000 },
    { day: 'Tue', value: 98000 },
    { day: 'Wed', value: 97000 },
    { day: 'Thu', value: 102000 },
    { day: 'Fri', value: 105000 },
    { day: 'Sat', value: 103000 },
    { day: 'Today', value: 108000 },
];

export default function Dashboard() {
    const { gameState, fetchGameState } = useGameStore();
    const [recentEvents, setRecentEvents] = useState<any[]>([]);

    useEffect(() => {
        fetchGameState();
        fetchRecentEvents();
    }, []);

    const fetchRecentEvents = async () => {
        try {
            const response = await api.get('/api/events/recent?limit=5');
            setRecentEvents(response.data.data || []);
        } catch (error) {
            console.error('Failed to fetch events:', error);
        }
    };

    if (!gameState) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent" />
            </div>
        );
    }

    // Calculate level progress using the new XP system
    // Level thresholds: L1=0, L2=100, L3=300, L4=600, L5=1000, etc.
    const calculateLevelProgress = (xp: number, level: number) => {
        // Calculate XP needed for current level
        let xpForCurrentLevel = 0;
        for (let i = 1; i < level; i++) {
            xpForCurrentLevel += i * 100;
        }

        // XP needed for next level
        const xpForNextLevel = xpForCurrentLevel + (level * 100);

        // If at max level
        if (level >= 10) {
            return {
                progress: 100,
                xpInLevel: 0,
                xpNeeded: 0,
                xpForNextLevel: xpForCurrentLevel
            };
        }

        // Progress in current level
        const xpInLevel = xp - xpForCurrentLevel;
        const xpNeeded = xpForNextLevel - xpForCurrentLevel;
        const progress = Math.min(100, Math.max(0, (xpInLevel / xpNeeded) * 100));

        return {
            progress,
            xpInLevel,
            xpNeeded,
            xpForNextLevel
        };
    };

    const levelInfo = calculateLevelProgress(gameState.xp, gameState.level);

    return (
        <div className="space-y-6 pb-20 lg:pb-0">
            {/* Welcome Header with Avatar */}
            <div className="bg-gradient-to-r from-primary-500 to-primary-600 rounded-2xl p-6 text-white">
                <div className="flex items-center gap-6">
                    {/* Avatar */}
                    <div className="flex-shrink-0">
                        <Avatar />
                    </div>

                    {/* Welcome text */}
                    <div className="flex-1">
                        <h1 className="text-2xl font-display font-bold mb-2">
                            Welcome back! 🎉
                        </h1>
                        <p className="text-primary-100">
                            Keep up the great work managing your finances!
                        </p>
                    </div>
                </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Cash */}
                <div className="stat-card bg-gradient-to-br from-accent-50 to-white dark:from-accent-900/20 dark:to-slate-800 border-accent-200 dark:border-accent-800">
                    <div className="flex items-center gap-3 mb-3">
                        <div className="p-2 bg-accent-100 dark:bg-accent-800 rounded-lg">
                            <Coins className="w-5 h-5 text-accent-600 dark:text-accent-400" />
                        </div>
                        <span className="stat-label">Cash</span>
                    </div>
                    <span className="stat-value text-accent-700 dark:text-accent-300">
                        {formatCoins(gameState.cash)}
                    </span>
                </div>

                {/* Net Worth */}
                <div className="stat-card">
                    <div className="flex items-center gap-3 mb-3">
                        <div className="p-2 bg-primary-100 dark:bg-primary-800 rounded-lg">
                            <Wallet className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                        </div>
                        <span className="stat-label">Net Worth</span>
                    </div>
                    <span className="stat-value">
                        {formatCoins(gameState.netWorth)}
                    </span>
                    <div className="flex items-center gap-1 mt-2 text-sm">
                        <TrendingUp className="w-4 h-4 text-success-500" />
                        <span className="text-success-600 dark:text-success-400">+5.2%</span>
                    </div>
                </div>

                {/* Monthly Income */}
                <div className="stat-card">
                    <div className="flex items-center gap-3 mb-3">
                        <div className="p-2 bg-success-100 dark:bg-success-800 rounded-lg">
                            <PiggyBank className="w-5 h-5 text-success-600 dark:text-success-400" />
                        </div>
                        <span className="stat-label">Monthly Income</span>
                    </div>
                    <span className="stat-value text-success-600 dark:text-success-400">
                        {formatCoins(gameState.monthlyIncome)}
                    </span>
                </div>

                {/* Level */}
                <div className="stat-card">
                    <div className="flex items-center gap-3 mb-3">
                        <div className="p-2 bg-purple-100 dark:bg-purple-800 rounded-lg">
                            <Star className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                        </div>
                        <span className="stat-label">Level {gameState.level}</span>
                    </div>
                    <div className="progress-bar mt-2">
                        <div className="progress-fill bg-gradient-to-r from-purple-400 to-purple-600"
                            style={{ width: `${levelInfo.progress}%` }} />
                    </div>
                    <span className="text-xs text-slate-500 mt-1">
                        {Math.round(levelInfo.xpInLevel)}/{levelInfo.xpNeeded} XP ({levelInfo.progress.toFixed(0)}%)
                    </span>
                </div>
            </div>

            {/* Charts Row */}
            <div className="grid lg:grid-cols-2 gap-6">
                {/* Net Worth Chart */}
                <div className="card p-6">
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 text-primary-500" />
                        Net Worth Trend
                    </h2>
                    <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={mockNetWorthHistory}>
                                <defs>
                                    <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <XAxis
                                    dataKey="day"
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fill: '#64748b', fontSize: 12 }}
                                />
                                <YAxis
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fill: '#64748b', fontSize: 12 }}
                                    tickFormatter={(value) => `${(value / 100).toFixed(0)}`}
                                />
                                <Tooltip
                                    formatter={(value: number) => [`${formatCoins(value)} coins`, 'Net Worth']}
                                    contentStyle={{
                                        backgroundColor: '#1e293b',
                                        border: 'none',
                                        borderRadius: '8px',
                                        color: '#fff'
                                    }}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="value"
                                    stroke="#0ea5e9"
                                    strokeWidth={2}
                                    fill="url(#colorValue)"
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Quick Actions & Events */}
                <div className="space-y-6">
                    {/* Quick Actions */}
                    <div className="card p-6">
                        <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                            <Zap className="w-5 h-5 text-accent-500" />
                            Quick Actions
                        </h2>
                        <div className="grid grid-cols-2 gap-3">
                            <a href="/quiz" className="btn-primary py-3 text-center">
                                Take Quiz
                            </a>
                            <a href="/portfolio" className="btn-secondary py-3 text-center">
                                Invest
                            </a>
                            <a href="/shop" className="btn-secondary py-3 text-center">
                                Shop
                            </a>
                            <a href="/feedback" className="btn-secondary py-3 text-center">
                                Get Tips
                            </a>
                        </div>
                    </div>

                    {/* Recent Events */}
                    <div className="card p-6">
                        <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                            <Calendar className="w-5 h-5 text-primary-500" />
                            Recent Events
                        </h2>
                        {recentEvents.length > 0 ? (
                            <div className="space-y-3">
                                {recentEvents.slice(0, 4).map((event: any) => (
                                    <div key={event.id} className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-700 last:border-0">
                                        <div>
                                            <p className="font-medium text-slate-900 dark:text-white text-sm">
                                                {event.name}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                {new Date(event.occurredAt).toLocaleDateString()}
                                            </p>
                                        </div>
                                        <span className={`text-sm font-medium ${event.impact >= 0
                                            ? 'text-success-600 dark:text-success-400'
                                            : 'text-danger-600 dark:text-danger-400'
                                            }`}>
                                            {event.impact >= 0 ? '+' : ''}{formatCoins(event.impact)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-slate-500 text-sm">No recent events</p>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
