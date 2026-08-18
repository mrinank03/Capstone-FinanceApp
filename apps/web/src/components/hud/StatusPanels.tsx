/**
 * Bottom corner panels — left: Money + Passive Income; right: the in-game clock
 * and the countdown to payday.
 *
 * Both come from the shared game clock rather than a local timer, so what the
 * player reads here lines up with the worker's payout: one in-game day passes
 * every 48 real minutes and income lands at in-game midnight.
 */

import { useEffect, useState } from 'react';
import { Coins, Zap, Banknote, Clock } from 'lucide-react';
import { formatGameClock, formatGameDate, msUntilNextDay, REAL_MINUTES_PER_DAY } from '../../game/clock';
import { useGameStore } from '../../stores/game';
import { formatCoins } from '../../services/api';

const panel = 'pointer-events-auto bg-slate-900/85 backdrop-blur-md rounded-2xl border border-slate-600/40 shadow-xl';

export default function StatusPanels() {
    const { gameState, refreshGameState } = useGameStore();
    const [clock, setClock] = useState(() => formatGameClock());
    const [msLeft, setMsLeft] = useState(() => msUntilNextDay());

    useEffect(() => {
        let previous = msUntilNextDay();
        const tick = () => {
            const left = msUntilNextDay();
            setClock(formatGameClock());
            setMsLeft(left);
            // The remaining time jumping back up means the day just rolled over,
            // which is when the worker credits income — so pull the new balance.
            if (left > previous) refreshGameState();
            previous = left;
        };
        const id = setInterval(tick, 1000);
        return () => clearInterval(id);
    }, [refreshGameState]);

    if (!gameState) return null;

    const gameDate = formatGameDate(gameState.simTime);
    const secondsLeft = Math.ceil(msLeft / 1000);
    const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
    const ss = String(secondsLeft % 60).padStart(2, '0');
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

            {/* Bottom-right: in-game clock + payday countdown */}
            <div className={`absolute bottom-3 right-3 z-20 ${panel} px-4 py-2 flex items-center gap-4 pointer-events-none`}>
                <div className="flex items-center gap-2">
                    <Clock className="w-5 h-5 text-sky-300" />
                    <div>
                        <p className="text-[9px] text-slate-400 leading-tight">City Time</p>
                        <p className="text-white text-base font-extrabold leading-tight tabular-nums">
                            {clock}
                            {gameDate && (
                                <span className="text-slate-300 font-bold text-sm"> · {gameDate}</span>
                            )}
                        </p>
                    </div>
                </div>
                <div className="w-px h-7 bg-slate-600" />
                <div className="flex items-center gap-2">
                    <Banknote className="w-5 h-5 text-emerald-400" />
                    <div>
                        <p className="text-[9px] text-slate-400 leading-tight">
                            Payday in ({REAL_MINUTES_PER_DAY}m day)
                        </p>
                        <p className="text-white text-base font-extrabold leading-tight tabular-nums tracking-wider">{mm}:{ss}</p>
                    </div>
                </div>
            </div>
        </>
    );
}
