/**
 * Profile Overlay — CoC-style player card with stats and avatar
 */

import { useEffect } from 'react';
import { Star, ShieldCheck, TrendingUp, Clock, Zap, Target } from 'lucide-react';
import { useGameStore } from '../../stores/game';
import { useAuthStore } from '../../stores/auth';
import { useCustomizationStore } from '../../stores/customization';
import { formatCoins } from '../../services/api';

function LargeAvatarFace({ color }: { color: string }) {
    return (
        <div
            className="w-28 h-28 rounded-3xl flex items-center justify-center shadow-xl shrink-0 mx-auto border-4 border-white/20"
            style={{ background: `linear-gradient(160deg, ${color}, ${color}cc)` }}
        >
            <svg viewBox="0 0 40 40" className="w-16 h-16">
                <circle cx="14" cy="16" r="3.2" fill="#0f172a" />
                <circle cx="26" cy="16" r="3.2" fill="#0f172a" />
                <path d="M12 25 Q20 32 28 25" stroke="#0f172a" strokeWidth="3" fill="none" strokeLinecap="round" />
            </svg>
        </div>
    );
}

export default function ProfileOverlay({ onClose: _onClose }: { onClose: () => void }) {
    const { gameState } = useGameStore();
    const { user } = useAuthStore();
    const bodyColor = useCustomizationStore((s) => s.bodyColor);

    useEffect(() => {
        // Force refresh state when opening profile to get latest activeDays and createdAt
        // We do this silently to avoid triggering global `isLoading` which unmounts the app
        import('../../services/api').then(({ api }) => {
            api.get('/api/user/me').then(res => {
                useGameStore.setState({ gameState: res.data.data.gameState });
            }).catch(console.error);
            api.get('/api/auth/me').then(res => {
                useAuthStore.setState({ user: res.data.user });
            }).catch(console.error);
        });
    }, []);

    if (!gameState) return null;

    // Calculate XP progress
    const { xp, level } = gameState;
    let xpForCurrentLevel = 0;
    for (let i = 1; i < level; i++) xpForCurrentLevel += i * 100;
    const xpForNextLevel = xpForCurrentLevel + level * 100;
    
    const isMaxLevel = level >= 10;
    const xpInLevel = xp - xpForCurrentLevel;
    const xpNeeded = xpForNextLevel - xpForCurrentLevel;
    const progressPercent = isMaxLevel ? 100 : Math.min(100, Math.max(0, (xpInLevel / xpNeeded) * 100));

    return (
        <div className="space-y-6">
            {/* Header / Avatar */}
            <div className="relative bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl p-6 overflow-hidden mt-4">
                {/* Background decorative elements */}
                <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
                    <Star className="w-48 h-48 text-white rotate-12" />
                </div>
                
                <div className="relative z-10 text-center">
                    <div className="absolute -top-12 left-1/2 -translate-x-1/2">
                        <LargeAvatarFace color={bodyColor} />
                    </div>
                    
                    <div className="pt-16 pb-2">
                        <h2 className="text-3xl font-display font-black text-white drop-shadow-md">
                            {user?.displayName || 'Player'}
                        </h2>
                        <div className="flex items-center justify-center gap-1.5 mt-1">
                            <span className="bg-amber-500 text-white text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full">
                                FinCraft Beta
                            </span>
                            <span className="bg-slate-700 text-slate-300 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full">
                                Tag: #{user?.id?.substring(0, 5) || '12345'}
                            </span>
                        </div>
                    </div>

                    {/* Level & XP */}
                    <div className="mt-4 bg-black/40 backdrop-blur-sm rounded-xl p-4 border border-white/10">
                        <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                                <div className="w-8 h-8 rounded-full bg-gradient-to-b from-amber-300 to-orange-500 flex items-center justify-center shadow-lg border border-amber-200/50">
                                    <Star className="w-4 h-4 text-white fill-white" />
                                </div>
                                <span className="font-bold text-lg text-white">Level {level}</span>
                            </div>
                            <span className="text-sm font-bold text-emerald-400">
                                {isMaxLevel ? 'MAX' : `${Math.round(xpInLevel)} / ${xpNeeded} XP`}
                            </span>
                        </div>
                        <div className="h-3 bg-slate-800 rounded-full overflow-hidden border border-slate-700">
                            <div 
                                className="h-full bg-gradient-to-r from-emerald-500 to-lime-400 transition-all duration-1000"
                                style={{ width: `${progressPercent}%` }}
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* Core Stats Grid */}
            <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                        <Target className="w-5 h-5" />
                    </div>
                    <div>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Net Worth</p>
                        <p className="font-bold text-slate-900 dark:text-white text-lg leading-tight">
                            {formatCoins(gameState.netWorth)}
                        </p>
                    </div>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                        <TrendingUp className="w-5 h-5" />
                    </div>
                    <div>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Passive Income</p>
                        <p className="font-bold text-slate-900 dark:text-white text-lg leading-tight">
                            {formatCoins(gameState.monthlyIncome)}<span className="text-xs text-slate-400 font-normal">/mo</span>
                        </p>
                    </div>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
                        <Zap className="w-5 h-5" />
                    </div>
                    <div>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Quiz Streak</p>
                        <p className="font-bold text-slate-900 dark:text-white text-lg leading-tight">
                            {gameState.quizStreak} <span className="text-xs text-slate-400 font-normal">days</span>
                        </p>
                    </div>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center text-purple-600 dark:text-purple-400 shrink-0">
                        <Clock className="w-5 h-5" />
                    </div>
                    <div>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Days Active</p>
                        <p className="font-bold text-slate-900 dark:text-white text-lg leading-tight">
                            {gameState.activeDays} <span className="text-xs text-slate-400 font-normal">days</span>
                        </p>
                    </div>
                </div>
            </div>

            {/* Quick Actions / Info */}
            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4 border border-slate-100 dark:border-slate-700">
                <h3 className="font-bold text-sm text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-500" /> Account Status
                </h3>
                <div className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
                    <div className="flex justify-between">
                        <span>Member Since</span>
                        <span className="font-medium text-slate-900 dark:text-white">
                            {gameState.createdAt 
                                ? new Date(gameState.createdAt).toLocaleDateString() 
                                : user?.createdAt 
                                    ? new Date(user.createdAt).toLocaleDateString() 
                                    : 'Today'}
                        </span>
                    </div>
                    <div className="flex justify-between">
                        <span>Available Cash</span>
                        <span className="font-medium text-slate-900 dark:text-white">
                            {formatCoins(gameState.cash)}
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}
