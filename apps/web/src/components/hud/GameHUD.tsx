/**
 * Game HUD — Top bar overlay on the Phaser canvas
 * Shows player info, coins, level, XP, hearts, passive income
 */

import { useEffect, useCallback } from 'react';
import { Star, Heart, TrendingUp, Zap } from 'lucide-react';
import { useGameStore } from '../../stores/game';
import { useAuthStore } from '../../stores/auth';
import { GAME_EVENTS, dispatchGameEvent, type GameStateUpdateDetail } from '../../game3d/events';
import CoinCounter from './CoinCounter';

export default function GameHUD() {
    const { gameState, fetchGameState, refreshGameState } = useGameStore();
    const { user } = useAuthStore();

    // Fetch game state on mount and poll every 30s
    useEffect(() => {
        fetchGameState();
        const interval = setInterval(() => {
            refreshGameState();
        }, 30000);
        return () => clearInterval(interval);
    }, [fetchGameState, refreshGameState]);

    // Push game state to Phaser whenever it changes
    useEffect(() => {
        if (!gameState) return;
        dispatchGameEvent<GameStateUpdateDetail>(GAME_EVENTS.GAME_STATE_UPDATE, {
            level: gameState.level,
            cash: gameState.cash,
            xp: gameState.xp,
            hearts: gameState.hearts,
            netWorth: gameState.netWorth,
        });
    }, [gameState]);

    // Calculate level progress
    const getLevelProgress = useCallback(() => {
        if (!gameState) return { progress: 0, xpInLevel: 0, xpNeeded: 100 };
        const { xp, level } = gameState;
        let xpForCurrentLevel = 0;
        for (let i = 1; i < level; i++) {
            xpForCurrentLevel += i * 100;
        }
        const xpForNextLevel = xpForCurrentLevel + (level * 100);
        if (level >= 10) return { progress: 100, xpInLevel: 0, xpNeeded: 0 };
        const xpInLevel = xp - xpForCurrentLevel;
        const xpNeeded = xpForNextLevel - xpForCurrentLevel;
        return {
            progress: Math.min(100, Math.max(0, (xpInLevel / xpNeeded) * 100)),
            xpInLevel,
            xpNeeded,
        };
    }, [gameState]);

    if (!gameState) return null;

    const levelInfo = getLevelProgress();

    return (
        <div className="absolute top-0 left-0 right-0 z-20 pointer-events-none">
            <div className="flex items-start justify-between p-3 gap-2">
                {/* LEFT — Player info + Level */}
                <div className="pointer-events-auto bg-slate-900/80 backdrop-blur-md rounded-2xl px-4 py-2.5 flex items-center gap-3 border border-slate-700/50 shadow-xl">
                    {/* Avatar */}
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-white font-bold text-sm shadow-md">
                        {user?.displayName?.charAt(0)?.toUpperCase() || '?'}
                    </div>

                    <div className="hidden sm:block">
                        <p className="text-white font-semibold text-sm leading-tight">
                            {user?.displayName || 'Player'}
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                            <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                            <span className="text-amber-400 text-xs font-bold">
                                Level {gameState.level}
                            </span>
                        </div>
                    </div>

                    {/* XP Bar */}
                    <div className="hidden md:block w-24">
                        <div className="flex items-center justify-between mb-0.5">
                            <Zap className="w-3 h-3 text-purple-400 fill-purple-400" />
                            <span className="text-[10px] text-slate-400">
                                {Math.round(levelInfo.xpInLevel)}/{levelInfo.xpNeeded}
                            </span>
                        </div>
                        <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-gradient-to-r from-purple-400 to-purple-600 rounded-full transition-all duration-700"
                                style={{ width: `${levelInfo.progress}%` }}
                            />
                        </div>
                    </div>
                </div>

                {/* CENTER — Coins + Premium Currency */}
                <div className="pointer-events-auto bg-slate-900/80 backdrop-blur-md rounded-2xl px-4 py-2.5 flex items-center gap-4 border border-slate-700/50 shadow-xl">
                    <CoinCounter value={gameState.cash} />
                    <div className="w-px h-6 bg-slate-600" />
                    <div className="flex items-center gap-1.5">
                        <div className="w-5 h-5 bg-gradient-to-br from-cyan-400 to-blue-500 rounded-sm rotate-45 flex items-center justify-center shadow-sm">
                            <span className="text-[8px] text-white -rotate-45 font-bold">💎</span>
                        </div>
                        <span className="font-display font-bold text-cyan-300 text-sm">350</span>
                    </div>
                </div>

                {/* RIGHT — Passive Income + Hearts */}
                <div className="pointer-events-auto bg-slate-900/80 backdrop-blur-md rounded-2xl px-4 py-2.5 flex items-center gap-3 border border-slate-700/50 shadow-xl">
                    {/* Passive Income */}
                    <div className="hidden sm:flex items-center gap-1.5">
                        <TrendingUp className="w-4 h-4 text-emerald-400" />
                        <div>
                            <p className="text-[10px] text-slate-400 leading-tight">Passive</p>
                            <p className="text-emerald-400 text-xs font-bold leading-tight">
                                ${(gameState.monthlyIncome / 100 / 30).toFixed(0)}/day
                            </p>
                        </div>
                    </div>

                    <div className="hidden sm:block w-px h-6 bg-slate-600" />

                    {/* Hearts */}
                    <div className="flex items-center gap-0.5">
                        {[...Array(7)].map((_, i) => (
                            <Heart
                                key={i}
                                className={`w-4 h-4 ${
                                    i < gameState.hearts
                                        ? 'text-rose-400 fill-rose-400'
                                        : 'text-slate-600'
                                }`}
                            />
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
