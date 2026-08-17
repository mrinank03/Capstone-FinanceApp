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
    Zap,
    Shield,
    TowerControl,
    Sparkles,
    Clock3,
    Hammer,
    Crosshair,
    ShieldCheck,
    Map
} from 'lucide-react';
import { XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { useGameStore } from '../stores/game';
import { formatMoney, api } from '../services/api';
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
    const [uiMode, setUiMode] = useState<'classic' | 'base'>('classic');
    const [selectedDistrict, setSelectedDistrict] = useState<'treasury' | 'investment' | 'income' | 'shield'>('treasury');
    const [upgradeProgress, setUpgradeProgress] = useState(0);
    const [yieldBoost, setYieldBoost] = useState(0);
    const [shieldBoost, setShieldBoost] = useState(0);
    const [isPulseActive, setIsPulseActive] = useState(false);
    const [actionFeed, setActionFeed] = useState<string[]>(['City systems online. Pick a district and deploy an action.']);

    const isStrategyUiEnabled = import.meta.env.VITE_EXPERIMENTAL_BASE_UI === 'true';

    useEffect(() => {
        fetchGameState();
        fetchRecentEvents();
    }, []);

    useEffect(() => {
        if (!isStrategyUiEnabled) {
            setUiMode('classic');
            return;
        }

        const savedMode = localStorage.getItem('fincraft-ui-mode');
        if (savedMode === 'base' || savedMode === 'classic') {
            setUiMode(savedMode);
        } else {
            setUiMode('base');
        }
    }, [isStrategyUiEnabled]);

    const fetchRecentEvents = async () => {
        try {
            const response = await api.get('/api/events/recent?limit=5');
            setRecentEvents(response.data.data || []);
        } catch (error) {
            console.error('Failed to fetch events:', error);
        }
    };

    const switchToMode = (mode: 'classic' | 'base') => {
        setUiMode(mode);
        localStorage.setItem('fincraft-ui-mode', mode);
    };

    const logAction = (message: string) => {
        const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        setActionFeed((prev) => [`${now} - ${message}`, ...prev].slice(0, 4));
    };

    useEffect(() => {
        if (!gameState) return;
        const baselineProgress = Math.min(92, 20 + gameState.level * 7);
        setUpgradeProgress(baselineProgress);
    }, [gameState?.level]);

    useEffect(() => {
        if (uiMode !== 'base' || !gameState) return;

        const timer = window.setInterval(() => {
            setUpgradeProgress((prev) => {
                if (prev >= 100) {
                    return 18 + gameState.level * 4;
                }
                return Math.min(100, prev + 2);
            });
        }, 1800);

        return () => window.clearInterval(timer);
    }, [uiMode, gameState?.level]);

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

    const districtCards = [
        {
            id: 'treasury' as const,
            name: 'Treasury Keep',
            icon: Coins,
            level: Math.max(1, Math.ceil(gameState.cash / 60000)),
            status: gameState.cash > gameState.monthlyIncome * 2 ? 'Stable reserve' : 'Low reserve',
            tone: gameState.cash > gameState.monthlyIncome * 2 ? 'good' : 'warn',
            actionLabel: 'Collect Reserve',
            description: 'Collect reserve to smooth monthly volatility and event impact.',
        },
        {
            id: 'investment' as const,
            name: 'Investment Lab',
            icon: TrendingUp,
            level: Math.max(1, Math.ceil(gameState.level / 2)),
            status: gameState.netWorth >= gameState.cash ? 'Portfolio growing' : 'Build allocation',
            tone: gameState.netWorth >= gameState.cash ? 'good' : 'warn',
            actionLabel: 'Run Scout Scan',
            description: 'Scout opportunities and shift capital toward better risk/reward setups.',
        },
        {
            id: 'income' as const,
            name: 'Income Forge',
            icon: TowerControl,
            level: Math.max(1, Math.ceil(gameState.monthlyIncome / 25000)),
            status: `${formatMoney(gameState.monthlyIncome + yieldBoost)} / month`,
            tone: 'neutral',
            actionLabel: 'Trigger Production Boost',
            description: 'Trigger temporary production boost for your monthly income stream.',
        },
        {
            id: 'shield' as const,
            name: 'Risk Shield',
            icon: Shield,
            level: Math.max(1, Math.min(10, gameState.level)),
            status: gameState.hearts >= 4 ? 'Healthy resilience' : 'Needs recovery',
            tone: gameState.hearts >= 4 ? 'good' : 'warn',
            actionLabel: 'Fortify Defenses',
            description: 'Raise resilience to absorb market shocks and random event hits.',
        },
    ] as const;

    const activeDistrict = districtCards.find((district) => district.id === selectedDistrict) || districtCards[0];

    const nextUpgradeHours = Math.max(1, Math.ceil((100 - upgradeProgress) / 8));

    const executeDistrictAction = () => {
        setIsPulseActive(true);
        window.setTimeout(() => setIsPulseActive(false), 450);

        if (activeDistrict.id === 'treasury') {
            logAction('Treasury reserve sweep completed. Cash flow stabilized for next event cycle.');
            return;
        }

        if (activeDistrict.id === 'investment') {
            logAction('Scout scan complete. Potential growth sectors flagged on your radar.');
            return;
        }

        if (activeDistrict.id === 'income') {
            const boost = Math.max(100, Math.round(gameState.monthlyIncome * 0.04));
            setYieldBoost((prev) => prev + boost);
            logAction(`Income Forge fired. Temporary yield bonus +${formatMoney(boost)} activated.`);
            return;
        }

        const boost = Math.min(15, shieldBoost + 4);
        setShieldBoost(boost);
        logAction(`Risk Shield fortified. Defensive coverage now +${boost}%.`);
    };

    if (uiMode === 'base') {
        return (
            <div className="space-y-6 pb-20 lg:pb-0">
                <div className="base-hero rounded-2xl p-6 text-white relative overflow-hidden">
                    <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <p className="text-amber-100 text-sm tracking-wide uppercase">Temporary Strategy View</p>
                            <h1 className="text-3xl font-display font-bold mt-1">Your Financial City</h1>
                            <p className="text-amber-50 mt-2">Interactive mode using your real economy values. No backend rewrite required.</p>
                            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-amber-50/90">
                                <span className="px-3 py-1 rounded-full bg-black/15">Shield +{shieldBoost}%</span>
                                <span className="px-3 py-1 rounded-full bg-black/15">Yield Boost {formatMoney(yieldBoost)}</span>
                                <span className="px-3 py-1 rounded-full bg-black/15">Upgrade ETA {nextUpgradeHours}h</span>
                            </div>
                        </div>
                        {isStrategyUiEnabled && (
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => switchToMode('classic')}
                                    className="btn-secondary bg-white/90 text-slate-800 hover:bg-white"
                                >
                                    Classic View
                                </button>
                                <button
                                    onClick={() => switchToMode('base')}
                                    className="btn-accent"
                                >
                                    Base View
                                </button>
                            </div>
                        )}
                    </div>
                    <div className="base-grid-overlay" />
                </div>

                <div className="grid xl:grid-cols-3 gap-6">
                    <div className="xl:col-span-2 card p-6 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-slate-800 dark:to-slate-800 border-amber-200/70 dark:border-slate-700">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-xl font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                                <Map className="w-5 h-5 text-amber-500" />
                                City District Map
                            </h2>
                            <span className="badge-primary">HQ Level {gameState.level}</span>
                        </div>

                        <div className="grid sm:grid-cols-2 gap-4">
                            {districtCards.map((district) => (
                                <button
                                    key={district.name}
                                    type="button"
                                    onClick={() => setSelectedDistrict(district.id)}
                                    className={`district-tile text-left rounded-xl border p-4 ${selectedDistrict === district.id
                                        ? 'border-amber-400 bg-amber-100/60 dark:bg-amber-900/20'
                                        : 'border-white/80 dark:border-slate-700 bg-white/70 dark:bg-slate-900/40'
                                        }`}
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <p className="font-semibold text-slate-900 dark:text-white">{district.name}</p>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Level {district.level}</p>
                                        </div>
                                        <district.icon className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                                    </div>
                                    <p className={`mt-3 text-sm ${district.tone === 'good'
                                        ? 'text-success-700 dark:text-success-400'
                                        : district.tone === 'warn'
                                            ? 'text-warning-700 dark:text-warning-400'
                                            : 'text-slate-700 dark:text-slate-300'
                                        }`}>
                                        {district.status}
                                    </p>
                                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{district.description}</p>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="card p-6">
                        <h2 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                            <Sparkles className="w-5 h-5 text-primary-500" />
                            Command Center
                        </h2>
                        <div className="mt-4 space-y-4">
                            <div className={`rounded-xl bg-slate-100 dark:bg-slate-700/60 p-4 transition-transform ${isPulseActive ? 'scale-[1.01]' : ''}`}>
                                <p className="text-sm font-medium text-slate-800 dark:text-slate-100">Active District: {activeDistrict.name}</p>
                                <p className="text-xs text-slate-500 mt-1">{activeDistrict.description}</p>
                            </div>

                            <button onClick={executeDistrictAction} className="btn-accent w-full gap-2">
                                <Hammer className="w-4 h-4" />
                                {activeDistrict.actionLabel}
                            </button>

                            <div className="rounded-xl bg-slate-100 dark:bg-slate-700/60 p-4">
                                <p className="text-sm font-medium text-slate-800 dark:text-slate-100 flex items-center gap-2">
                                    <Clock3 className="w-4 h-4 text-primary-500" />
                                    Income Forge - Level Up
                                </p>
                                <p className="text-xs text-slate-500 mt-1">Est. completion: {nextUpgradeHours}h</p>
                                <div className="progress-bar mt-3">
                                    <div className="progress-fill" style={{ width: `${upgradeProgress}%` }} />
                                </div>
                            </div>

                            <a href="/shop" className="btn-primary w-full">Open Builder Market</a>
                            <p className="text-xs text-slate-500">Actions are UI simulation only and safely reversible.</p>
                        </div>
                    </div>
                </div>

                <div className="grid lg:grid-cols-4 gap-4">
                    <div className="stat-card">
                        <span className="stat-label">Treasury</span>
                        <span className="stat-value text-amber-600 dark:text-amber-400">{formatMoney(gameState.cash)}</span>
                    </div>
                    <div className="stat-card">
                        <span className="stat-label">City Worth</span>
                        <span className="stat-value">{formatMoney(gameState.netWorth)}</span>
                    </div>
                    <div className="stat-card">
                        <span className="stat-label">Monthly Yield</span>
                        <span className="stat-value text-success-600 dark:text-success-400">{formatMoney(gameState.monthlyIncome + yieldBoost)}</span>
                    </div>
                    <div className="stat-card">
                        <span className="stat-label">Hearts</span>
                        <span className="stat-value text-danger-500">{gameState.hearts}/7</span>
                    </div>
                </div>

                <div className="grid lg:grid-cols-3 gap-6">
                    <div className="card p-6 lg:col-span-2">
                        <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                            <Crosshair className="w-5 h-5 text-danger-500" />
                            Tactical Missions
                        </h2>
                        <div className="grid sm:grid-cols-3 gap-3">
                            <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4">
                                <p className="text-xs text-slate-500">Mission 1</p>
                                <p className="font-medium text-slate-900 dark:text-white mt-1">Maintain 2x Monthly Reserve</p>
                                <p className={`text-xs mt-2 ${gameState.cash >= gameState.monthlyIncome * 2 ? 'text-success-600 dark:text-success-400' : 'text-warning-600 dark:text-warning-400'}`}>
                                    {gameState.cash >= gameState.monthlyIncome * 2 ? 'Completed' : 'In progress'}
                                </p>
                            </div>
                            <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4">
                                <p className="text-xs text-slate-500">Mission 2</p>
                                <p className="font-medium text-slate-900 dark:text-white mt-1">Reach HQ Level 5</p>
                                <p className={`text-xs mt-2 ${gameState.level >= 5 ? 'text-success-600 dark:text-success-400' : 'text-warning-600 dark:text-warning-400'}`}>
                                    {gameState.level >= 5 ? 'Completed' : `Level ${gameState.level}/5`}
                                </p>
                            </div>
                            <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4">
                                <p className="text-xs text-slate-500">Mission 3</p>
                                <p className="font-medium text-slate-900 dark:text-white mt-1">Keep Hearts Above 4</p>
                                <p className={`text-xs mt-2 ${gameState.hearts > 4 ? 'text-success-600 dark:text-success-400' : 'text-warning-600 dark:text-warning-400'}`}>
                                    {gameState.hearts > 4 ? 'Completed' : 'Recover with quiz streak'}
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="card p-6">
                        <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                            <ShieldCheck className="w-5 h-5 text-success-500" />
                            Action Feed
                        </h2>
                        <div className="space-y-3">
                            {actionFeed.map((log, idx) => (
                                <div key={`${log}-${idx}`} className="text-sm text-slate-700 dark:text-slate-300 rounded-lg bg-slate-100 dark:bg-slate-700/40 px-3 py-2">
                                    {log}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="grid lg:grid-cols-2 gap-6">
                    <div className="card p-6">
                        <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">City Growth Curve</h2>
                        <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={mockNetWorthHistory}>
                                    <defs>
                                        <linearGradient id="baseCurve" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.35} />
                                            <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} tickFormatter={(value) => `${(value / 100).toFixed(0)}`} />
                                    <Tooltip
                                        formatter={(value: number) => [`${formatMoney(value)} coins`, 'Worth']}
                                        contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#fff' }}
                                    />
                                    <Area type="monotone" dataKey="value" stroke="#f59e0b" strokeWidth={2} fill="url(#baseCurve)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    <div className="card p-6">
                        <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Recent City Events</h2>
                        {recentEvents.length > 0 ? (
                            <div className="space-y-3">
                                {recentEvents.slice(0, 5).map((event: any) => (
                                    <div key={event.id} className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-700 last:border-0">
                                        <div>
                                            <p className="font-medium text-slate-900 dark:text-white text-sm">{event.name}</p>
                                            <p className="text-xs text-slate-500">{new Date(event.occurredAt).toLocaleDateString()}</p>
                                        </div>
                                        <span className={`text-sm font-medium ${event.impact >= 0
                                            ? 'text-success-600 dark:text-success-400'
                                            : 'text-danger-600 dark:text-danger-400'
                                            }`}>
                                            {event.impact >= 0 ? '+' : ''}{formatMoney(event.impact)}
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
        );
    }

    return (
        <div className="space-y-6 pb-20 lg:pb-0">
            {isStrategyUiEnabled && (
                <div className="flex justify-end">
                    <div className="inline-flex gap-2 rounded-xl border border-slate-200 dark:border-slate-700 p-1 bg-white dark:bg-slate-800">
                        <button onClick={() => switchToMode('classic')} className="btn-ghost px-3 py-1 text-sm">Classic</button>
                        <button onClick={() => switchToMode('base')} className="btn-primary px-3 py-1 text-sm">Base View</button>
                    </div>
                </div>
            )}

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
                        {formatMoney(gameState.cash)}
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
                        {formatMoney(gameState.netWorth)}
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
                        {formatMoney(gameState.monthlyIncome)}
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
                                    formatter={(value: number) => [`${formatMoney(value)} coins`, 'Net Worth']}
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
                                            {event.impact >= 0 ? '+' : ''}{formatMoney(event.impact)}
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
