/**
 * Game HUD — top bar in the Roblox-city style:
 * left = avatar + name + level + XP pill, center = coins + gems,
 * right = passive income + hearts.
 */

import { useEffect } from 'react';
import { Star, Heart, TrendingUp } from 'lucide-react';
import { levelProgress } from '@fincraft/shared';
import { useGameStore } from '../../stores/game';
import { useAuthStore } from '../../stores/auth';
import { useCustomizationStore } from '../../stores/customization';
import { GAME_EVENTS, dispatchGameEvent, type GameStateUpdateDetail } from '../../game3d/events';
import CoinCounter from './CoinCounter';
import { formatMoney } from '../../services/api';

const panel = 'pointer-events-auto bg-slate-900/85 backdrop-blur-md rounded-2xl border border-slate-600/40 shadow-xl';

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

    if (!gameState) return null;

    // One shared implementation of the XP curve — this component used to carry a
    // fourth copy of the threshold loop, subtly different from the API's.
    const levelInfo = levelProgress(gameState.xp);

    return (
        <div className="absolute top-0 left-0 right-0 z-20 pointer-events-none">
            <div className="flex items-start justify-between p-3 gap-2">
                {/* LEFT — player card */}
                <div className={`${panel} px-3 py-2 flex items-center gap-3`}>
                    <AvatarFace color={bodyColor} />
                    <div className="hidden sm:block min-w-0">
                        <p className="text-white font-bold text-sm leading-tight truncate max-w-[120px]">
                            {user?.displayName || 'Player'}
                        </p>
                        <div className="flex items-center gap-1 mt-0.5">
                            <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                            <span className="text-amber-400 text-xs font-bold">Level {levelInfo.level}</span>
                        </div>
                        {/* XP pill */}
                        <div className="mt-1 relative h-4 w-32 rounded-full bg-slate-800 overflow-hidden border border-slate-600/50">
                            <div
                                className="absolute inset-y-0 left-0 bg-gradient-to-r from-emerald-500 to-lime-400 transition-all duration-700"
                                style={{ width: `${levelInfo.percent}%` }}
                            />
                            <span className="absolute inset-0 flex items-center justify-center text-[9px] font-bold text-white drop-shadow">
                                {levelInfo.isMaxLevel
                                    ? 'MAX'
                                    : `${Math.round(levelInfo.xpInLevel)} / ${levelInfo.xpNeeded} XP`}
                            </span>
                        </div>
                    </div>
                </div>

                {/* CENTER — cash.
                    A second "gems" counter used to sit here showing a hardcoded
                    350 with a "Get more" button. It was removed rather than
                    implemented: a premium currency with a top-up button is a
                    gambling-adjacent pattern, and shipping one inside a financial
                    literacy app for minors contradicts the entire point of the
                    product (docs/story-mode-design.md §15). */}
                <div className={`${panel} px-4 py-2.5 flex items-center gap-4`}>
                    <CoinCounter value={gameState.cash} />
                </div>

                {/* RIGHT — passive income + hearts */}
                <div className={`${panel} px-4 py-2.5 flex items-center gap-3`}>
                    <div className="hidden sm:flex items-center gap-1.5">
                        <TrendingUp className="w-4 h-4 text-emerald-400" />
                        <div>
                            <p className="text-[10px] text-slate-400 leading-tight">Passive</p>
                            <p className="text-emerald-400 text-xs font-bold leading-tight">
                                {formatMoney(Math.round(gameState.monthlyIncome / 30))}/day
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
