/**
 * Game HUD — top bar in the Roblox-city style:
 * left = avatar + name + level + XP pill, center = coins + gems,
 * right = passive income + hearts.
 */

import { useEffect, useCallback } from 'react';
import { Star, Heart, TrendingUp, Plus, Gem, Shirt } from 'lucide-react';
import { useGameStore } from '../../stores/game';
import { useAuthStore } from '../../stores/auth';
import { useOverlayStore } from '../../stores/overlay';
import { useCustomizationStore } from '../../stores/customization';
import { GAME_EVENTS, dispatchGameEvent, type GameStateUpdateDetail } from '../../game3d/events';
import CoinCounter from './CoinCounter';

const panel = 'pointer-events-auto bg-slate-900 rounded-2xl border border-slate-600/40 shadow-xl';

// Little Roblox-ish face on the player's shirt colour
function AvatarFace({ color }: { color: string }) {
    return (
        <div
            className="w-11 h-11 rounded-xl flex items-center justify-center shadow-md shrink-0"
            style={{ background: `linear-gradient(160deg, ${color}, ${color}cc)` }}
        >
            <svg viewBox="0 0 40 40" className="w-8 h-8">
                <circle cx="14" cy="16" r="3.2" fill="#0f172a" />
                <circle cx="26" cy="16" r="3.2" fill="#0f172a" />
                <path d="M12 25 Q20 32 28 25" stroke="#0f172a" strokeWidth="3" fill="none" strokeLinecap="round" />
            </svg>
        </div>
    );
}

export default function GameHUD() {
    const { gameState, fetchGameState, refreshGameState } = useGameStore();
    const { user } = useAuthStore();
    const { openOverlay } = useOverlayStore();
    const bodyColor = useCustomizationStore((s) => s.bodyColor);

    useEffect(() => {
        fetchGameState();
        const interval = setInterval(() => refreshGameState(), 30000);
        return () => clearInterval(interval);
    }, [fetchGameState, refreshGameState]);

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

    const getLevelProgress = useCallback(() => {
        if (!gameState) return { progress: 0, xpInLevel: 0, xpNeeded: 100 };
        const { xp, level } = gameState;
        let xpForCurrentLevel = 0;
        for (let i = 1; i < level; i++) xpForCurrentLevel += i * 100;
        const xpForNextLevel = xpForCurrentLevel + level * 100;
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
                {/* LEFT — player card */}
                <button
                    onClick={() => openOverlay('profile')}
                    className={`${panel} px-3 py-2 flex items-center gap-3 hover:scale-105 active:scale-95 transition-all text-left`}
                >
                    <AvatarFace color={bodyColor} />
                    <div className="hidden sm:block min-w-0">
                        <p className="text-white font-bold text-sm leading-tight truncate max-w-[120px]">
                            {user?.displayName || 'Player'}
                        </p>
                        <div className="flex items-center gap-1 mt-0.5">
                            <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                            <span className="text-amber-400 text-xs font-bold">Level {gameState.level}</span>
                        </div>
                        {/* XP pill */}
                        <div className="mt-1 relative h-4 w-32 rounded-full bg-slate-800 overflow-hidden border border-slate-600/50">
                            <div
                                className="absolute inset-y-0 left-0 bg-gradient-to-r from-emerald-500 to-lime-400 transition-all duration-700"
                                style={{ width: `${levelInfo.progress}%` }}
                            />
                            <span className="absolute inset-0 flex items-center justify-center text-[9px] font-bold text-white drop-shadow">
                                {Math.round(levelInfo.xpInLevel)} / {levelInfo.xpNeeded} XP
                            </span>
                        </div>
                    </div>
                </button>

                {/* CENTER — currency */}
                <div className={`${panel} px-4 py-2.5 flex items-center gap-4`}>
                    <CoinCounter value={gameState.cash} />
                    <div className="w-px h-6 bg-slate-600" />
                    <div className="flex items-center gap-1.5">
                        <Gem className="w-5 h-5 text-cyan-300" />
                        <span className="font-display font-bold text-cyan-300 text-sm tabular-nums">
                            {gameState.gems ?? 0}
                        </span>
                        <button
                            onClick={() => openOverlay('iap')}
                            title="Get more"
                            className="ml-1 w-5 h-5 rounded-md bg-emerald-500 hover:bg-emerald-400 text-white flex items-center justify-center transition-colors cursor-pointer"
                        >
                            <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                            onClick={() => openOverlay('shop')}
                            title="Style Studio"
                            className="ml-1 w-7 h-7 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white flex items-center justify-center transition-colors cursor-pointer"
                        >
                            <Shirt className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                {/* RIGHT — passive income + hearts */}
                <div className={`${panel} px-4 py-2.5 flex items-center gap-3`}>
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
                    <div className="flex items-center gap-0.5">
                        {[...Array(7)].map((_, i) => (
                            <Heart
                                key={i}
                                className={`w-4 h-4 ${i < gameState.hearts ? 'text-rose-400 fill-rose-400' : 'text-slate-600'}`}
                            />
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
