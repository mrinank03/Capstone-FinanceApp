/**
 * Achievements Overlay — View player milestones and badges
 */

import { Trophy, Star, TrendingUp, ShieldCheck, Target, Zap } from 'lucide-react';
import { useGameStore } from '../../stores/game';
import { formatCoins } from '../../services/api';

interface Achievement {
    id: string;
    title: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
    color: string;
    progress: number;
    max: number;
    isCompleted: boolean;
}

export default function AchievementsOverlay({ onClose: _onClose }: { onClose: () => void }) {
    const { gameState } = useGameStore();

    // Mock achievement logic based on game state
    const achievements: Achievement[] = [
        {
            id: 'first_steps',
            title: 'First Steps',
            description: 'Reach Level 2 in FinCraft',
            icon: Star,
            color: 'from-amber-400 to-orange-500',
            progress: gameState?.level || 1,
            max: 2,
            isCompleted: (gameState?.level || 1) >= 2,
        },
        {
            id: 'saver',
            title: 'Savings Pro',
            description: 'Accumulate 15,000 coins in cash',
            icon: ShieldCheck,
            color: 'from-blue-400 to-indigo-500',
            progress: Math.min((gameState?.cash || 0) / 100, 15000),
            max: 15000,
            isCompleted: (gameState?.cash || 0) / 100 >= 15000,
        },
        {
            id: 'investor',
            title: 'Market Player',
            description: 'Make your first investment',
            icon: TrendingUp,
            color: 'from-emerald-400 to-teal-500',
            progress: gameState?.netWorth && gameState.netWorth > gameState.cash ? 1 : 0,
            max: 1,
            isCompleted: gameState?.netWorth && gameState.netWorth > gameState.cash ? true : false,
        },
        {
            id: 'quiz_master',
            title: 'Quiz Master',
            description: 'Reach a quiz streak of 3',
            icon: Zap,
            color: 'from-purple-400 to-fuchsia-500',
            progress: gameState?.quizStreak || 0,
            max: 3,
            isCompleted: (gameState?.quizStreak || 0) >= 3,
        },
        {
            id: 'net_worth',
            title: 'Tycoon',
            description: 'Reach a net worth of 50,000 coins',
            icon: Target,
            color: 'from-rose-400 to-pink-500',
            progress: Math.min((gameState?.netWorth || 0) / 100, 50000),
            max: 50000,
            isCompleted: (gameState?.netWorth || 0) / 100 >= 50000,
        },
    ];

    const completedCount = achievements.filter(a => a.isCompleted).length;

    return (
        <div className="space-y-4">
            <div className="bg-gradient-to-br from-amber-500 to-orange-600 rounded-2xl p-5 text-white flex items-center justify-between">
                <div>
                    <h3 className="font-bold text-xl flex items-center gap-2">
                        <Trophy className="w-6 h-6" /> Your Trophies
                    </h3>
                    <p className="text-amber-100 text-sm mt-1">
                        Unlocked {completedCount} of {achievements.length} achievements
                    </p>
                </div>
                <div className="text-4xl font-display font-black opacity-50">
                    {Math.round((completedCount / achievements.length) * 100)}%
                </div>
            </div>

            <div className="space-y-3">
                {achievements.map((a) => (
                    <div 
                        key={a.id} 
                        className={`card p-4 flex items-center gap-4 border transition-all ${
                            a.isCompleted 
                                ? 'border-amber-300 dark:border-amber-700 bg-amber-50/30 dark:bg-amber-900/10' 
                                : 'border-slate-200 dark:border-slate-700 opacity-70 grayscale-[0.3]'
                        }`}
                    >
                        <div className={`w-14 h-14 rounded-xl flex items-center justify-center text-white shadow-lg shrink-0 ${
                            a.isCompleted ? `bg-gradient-to-br ${a.color}` : 'bg-slate-300 dark:bg-slate-700'
                        }`}>
                            <a.icon className="w-7 h-7" />
                        </div>
                        
                        <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-start mb-1">
                                <h4 className={`font-bold ${a.isCompleted ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'}`}>
                                    {a.title}
                                </h4>
                                {a.isCompleted && (
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/30 px-2 py-0.5 rounded-full">
                                        Unlocked
                                    </span>
                                )}
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mb-2 truncate">
                                {a.description}
                            </p>
                            
                            {/* Progress bar */}
                            <div className="flex items-center gap-3">
                                <div className="flex-1 h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                    <div 
                                        className={`h-full rounded-full ${a.isCompleted ? `bg-gradient-to-r ${a.color}` : 'bg-slate-400 dark:bg-slate-500'}`}
                                        style={{ width: `${(a.progress / a.max) * 100}%` }}
                                    />
                                </div>
                                <span className="text-[10px] font-medium text-slate-500 w-16 text-right tabular-nums">
                                    {a.progress >= 1000 ? formatCoins(a.progress * 100) : a.progress} / {a.max >= 1000 ? formatCoins(a.max * 100) : a.max}
                                </span>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
