/**
 * Game HUD — top bar, mirrored around the centre of the screen:
 * left = avatar + name + level + XP pill, center = coins + gems,
 * right = this month's salary status, the same size as the left card.
 */

import { useEffect, useCallback } from 'react';
import { Star, Plus, Gem, Briefcase } from 'lucide-react';
import { useGameStore } from '../../stores/game';
import { useAuthStore } from '../../stores/auth';
import { useOverlayStore } from '../../stores/overlay';
import { useProgressionStore } from '../../stores/progression';
import { useProfileStore } from '../../stores/profile';
import PlayerAvatar from '../PlayerAvatar';
import { GAME_EVENTS, dispatchGameEvent, type GameStateUpdateDetail } from '../../game3d/events';
import CoinCounter from './CoinCounter';
import { formatCoins } from '../../services/api';

// The left and right cards match so the top row mirrors around the centre.
const SIDE_PANEL = 'sm:w-[15.5rem] h-[4.25rem]';
const panel = 'pointer-events-auto bg-slate-900/85 backdrop-blur-md rounded-2xl border border-slate-600/40 shadow-xl';


export default function GameHUD() {
    const { gameState, fetchGameState, refreshGameState } = useGameStore();
    const { user } = useAuthStore();
    const { openOverlay } = useOverlayStore();
    // "Level" means the curriculum level everywhere else (phone, objectives, every
    // lock message). gameState.level is the XP level, which starts at 1 and is
    // shown on the XP pill instead, so the two never read as the same number.
    const financeLevel = useProgressionStore((s) => s.progression?.financeLevel ?? 0);
    const profile = useProfileStore((s) => s.profile);
    const fetchProfile = useProfileStore((s) => s.fetch);

    useEffect(() => {
        fetchProfile();
        fetchGameState();
        const interval = setInterval(() => refreshGameState(), 30000);
        return () => clearInterval(interval);
    }, [fetchGameState, refreshGameState, fetchProfile]);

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
                {/* Opens the profile panel. A button rather than a div so it is
                    reachable by keyboard and reads as clickable. */}
                <button
                    type="button"
                    onClick={() => openOverlay('profile')}
                    data-tutorial="player-card"
                    title="View your profile"
                    className={`${panel} ${SIDE_PANEL} px-3 flex items-center gap-3 text-left cursor-pointer hover:bg-slate-800/90 hover:border-slate-500/60 transition-colors`}
                >
                    <PlayerAvatar photo={profile?.avatar} />
                    <div className="hidden sm:block min-w-0">
                        <p className="text-white font-bold text-sm leading-tight truncate max-w-[120px]">
                            {profile?.displayName || user?.displayName || 'Player'}
                        </p>
                        <div className="flex items-center gap-1 mt-0.5">
                            <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                            <span className="text-amber-400 text-xs font-bold">Level {financeLevel}</span>
                        </div>
                        {/* XP pill */}
                        <div className="mt-1 relative h-4 w-32 rounded-full bg-slate-800 overflow-hidden border border-slate-600/50">
                            <div
                                className="absolute inset-y-0 left-0 bg-gradient-to-r from-emerald-500 to-lime-400 transition-all duration-700"
                                style={{ width: `${levelInfo.progress}%` }}
                            />
                            <span className="absolute inset-0 flex items-center justify-center text-[9px] font-bold text-white drop-shadow">
                                Lv {gameState.level} · {Math.round(levelInfo.xpInLevel)} / {levelInfo.xpNeeded} XP
                            </span>
                        </div>
                    </div>
                </button>

                {/* CENTER — currency */}
                <div data-tutorial="currency" className={`${panel} absolute left-1/2 -translate-x-1/2 px-4 py-2.5 flex items-center gap-4`}>
                    <CoinCounter value={gameState.cash} />
                    <div className="w-px h-6 bg-slate-600" />
                    <div className="flex items-center gap-1.5">
                        <Gem className="w-5 h-5 text-cyan-300" />
                        <span className="font-display font-bold text-cyan-300 text-sm tabular-nums">
                            {gameState.gems ?? 0}
                        </span>
                        {/* Opens the coin & gem store (coming soon), not the
                            clothes shop it used to borrow. */}
                        <button
                            onClick={() => openOverlay('currency_store')}
                            title="Get coins & gems"
                            className="ml-1 w-5 h-5 rounded-md bg-emerald-500 hover:bg-emerald-400 text-white flex items-center justify-center transition-colors cursor-pointer"
                        >
                            <Plus className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>

                {/* RIGHT — this month's salary: waiting at the Job Centre, or collected */}
                <div className={`${panel} ${SIDE_PANEL} px-3 flex items-center justify-center gap-2`}>
                    <div className="flex items-center gap-2">
                        <Briefcase className={`w-4 h-4 ${gameState.salaryDue ? 'text-amber-300' : 'text-emerald-400'}`} />
                        <div>
                            <p className="text-[10px] text-slate-400 leading-tight">
                                Salary {formatCoins(gameState.monthlyIncome)}/mo
                            </p>
                            {gameState.salaryDue ? (
                                <p className="text-amber-300 text-xs font-bold leading-tight flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse" />
                                    Collect at Job Centre
                                </p>
                            ) : (
                                <p className="text-emerald-400 text-xs font-bold leading-tight">Paid this month ✓</p>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
