/**
 * Bottom corner panels — left: Money + Passive Income; right: Next Payday
 * countdown (ticks to the next payout cycle, then refreshes game state).
 */

import { useEffect, useState } from 'react';
import { Coins, Zap, Banknote } from 'lucide-react';
import { useGameStore } from '../../stores/game';
import { formatMoney } from '../../services/api';

const PAYDAY_PERIOD_S = 5 * 60; // one in-game payday cycle (5 real minutes)

const panel = 'pointer-events-auto bg-slate-900/85 backdrop-blur-md rounded-2xl border border-slate-600/40 shadow-xl';

export default function StatusPanels() {
    const { gameState, refreshGameState } = useGameStore();
    const [secondsLeft, setSecondsLeft] = useState(PAYDAY_PERIOD_S);

    useEffect(() => {
        const tick = () => {
            const now = Math.floor(Date.now() / 1000);
            const left = PAYDAY_PERIOD_S - (now % PAYDAY_PERIOD_S);
            setSecondsLeft(left);
            if (left === PAYDAY_PERIOD_S) refreshGameState(); // cycle rolled over
        };
        tick();
        const id = setInterval(tick, 1000);
        return () => clearInterval(id);
    }, [refreshGameState]);

    if (!gameState) return null;

    const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
    const ss = String(secondsLeft % 60).padStart(2, '0');
    // Integer paise all the way to the formatter — the view never divides by 100.
    const perDayPaise = Math.round(gameState.monthlyIncome / 30);

    return (
        <>
            {/* Bottom-left: money + passive income */}
            <div className={`absolute bottom-3 left-3 z-20 ${panel} px-4 py-2 flex items-center gap-4 pointer-events-none`}>
                <div className="flex items-center gap-1.5">
                    <Coins className="w-4 h-4 text-amber-400" />
                    <div>
                        <p className="text-[9px] text-slate-400 leading-tight">Money</p>
                        <p className="text-emerald-400 text-sm font-bold leading-tight tabular-nums">{formatMoney(gameState.cash)}</p>
                    </div>
                </div>
                <div className="w-px h-7 bg-slate-600" />
                <div className="flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-amber-400" />
                    <div>
                        <p className="text-[9px] text-slate-400 leading-tight">Passive Income</p>
                        <p className="text-amber-300 text-sm font-bold leading-tight tabular-nums">{formatMoney(perDayPaise)} / day</p>
                    </div>
                </div>
            </div>

            {/* Bottom-right: payday countdown */}
            <div className={`absolute bottom-3 right-3 z-20 ${panel} px-4 py-2 flex items-center gap-2.5 pointer-events-none`}>
                <Banknote className="w-6 h-6 text-emerald-400" />
                <div>
                    <p className="text-[9px] text-slate-400 leading-tight">Next Payday In:</p>
                    <p className="text-white text-base font-extrabold leading-tight tabular-nums tracking-wider">{mm}:{ss}</p>
                </div>
            </div>
        </>
    );
}
