/**
 * Bottom corner panels — left: Money + Passive Income; right: the in-game date
 * and the countdown to the next day.
 *
 * There is deliberately no wall clock. simTime advances a whole day per tick, so
 * an hour:minute readout would be a fiction the player instinctively tries to map
 * onto their own clock. A date and a day counter say the only thing that is
 * actually true: how much game time has passed.
 *
 * The countdown is to the next in-game **month**, not the next day. A day is ten
 * real seconds, so a day counter would just flicker; the month is the boundary
 * the player actually waits for, because rent, EMIs, card interest and deposit
 * interest all land on the first.
 */

import { useEffect, useState } from 'react';
import { Coins, Zap, Banknote, CalendarDays } from 'lucide-react';
import {
    formatGameDate,
    formatCountdown,
    msUntilNextMonth,
    monthProgress,
    REAL_MINUTES_PER_MONTH,
} from '../../game/clock';
import { useGameStore } from '../../stores/game';
import { formatCoins } from '../../services/api';

const panel = 'pointer-events-auto bg-slate-900/85 backdrop-blur-md rounded-2xl border border-slate-600/40 shadow-xl';

export default function StatusPanels() {
    const { gameState, refreshGameState } = useGameStore();
    const [msLeft, setMsLeft] = useState(() => msUntilNextMonth());
    const [progress, setProgress] = useState(() => monthProgress());

    useEffect(() => {
        let previous = msUntilNextMonth();
        const tick = () => {
            const left = msUntilNextMonth();
            setMsLeft(left);
            setProgress(monthProgress());
            // The remaining time jumping back up means the month just rolled over,
            // which is when rent, EMIs and interest land — so pull the new balance.
            if (left > previous) refreshGameState();
            previous = left;
        };
        // Twice a second: a ten-second day means balances move faster than a
        // once-a-second poll makes look alive.
        const id = setInterval(tick, 500);
        return () => clearInterval(id);
    }, [refreshGameState]);

    if (!gameState) return null;

    const gameDate = formatGameDate(gameState.simTime);
    const perDay = gameState.monthlyIncome / 100 / 30;

    return (
        <>
            {/* Bottom-left: money + passive income */}
            <div className={`absolute bottom-3 left-3 z-20 ${panel} px-4 py-2 flex items-center gap-4 pointer-events-none`}>
                <div className="flex items-center gap-1.5">
                    <Coins className="w-4 h-4 text-amber-400" />
                    <div>
                        <p className="text-[9px] text-slate-400 leading-tight">Money</p>
                        <p className="text-emerald-400 text-sm font-bold leading-tight tabular-nums">{formatCoins(gameState.cash)}</p>
                    </div>
                </div>
                <div className="w-px h-7 bg-slate-600" />
                <div className="flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-amber-400" />
                    <div>
                        <p className="text-[9px] text-slate-400 leading-tight">Passive Income</p>
                        <p className="text-amber-300 text-sm font-bold leading-tight tabular-nums">${perDay.toFixed(0)} / day</p>
                    </div>
                </div>
            </div>

            {/* Bottom-right: in-game date + countdown to the next day */}
            <div className={`absolute bottom-3 right-3 z-20 ${panel} px-4 py-2 flex items-center gap-4 pointer-events-none`}>
                <div className="flex items-center gap-2">
                    <CalendarDays className="w-5 h-5 text-sky-300" />
                    <div>
                        <p className="text-[9px] text-slate-400 leading-tight">
                            Day {gameState.simDay ?? 0}
                        </p>
                        <p className="text-white text-base font-extrabold leading-tight tabular-nums">
                            {gameDate || '--/--'}
                        </p>
                    </div>
                </div>
                <div className="w-px h-7 bg-slate-600" />
                <div className="flex items-center gap-2">
                    <Banknote className="w-5 h-5 text-emerald-400" />
                    <div className="min-w-[5.5rem]">
                        <p className="text-[9px] text-slate-400 leading-tight">
                            Month end ({REAL_MINUTES_PER_MONTH}m month)
                        </p>
                        <p className="text-white text-base font-extrabold leading-tight tabular-nums tracking-wider">
                            {formatCountdown(msLeft)}
                        </p>
                        {/* Rent, EMIs and interest all land on the first. */}
                        <div className="mt-1 h-1 w-full rounded-full bg-slate-700 overflow-hidden">
                            <div
                                className="h-full bg-emerald-400 transition-[width] duration-500"
                                style={{ width: `${progress * 100}%` }}
                            />
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
