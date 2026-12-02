/**
 * Bottom-right panel — the in-game date, and nothing else.
 *
 * The date steps one day at a time. The worker advances simTime once per day
 * slot (DAY_MS, aligned to the wall clock), and this panel re-reads the game
 * state just after each slot turns, so the date never jumps several days. It
 * used to wait for the HUD's thirty-second refresh, which showed three days
 * landing at once.
 */

import { useEffect } from 'react';
import { CalendarDays } from 'lucide-react';
import { formatGameDate, daySlot } from '../../game/clock';
import { useGameStore } from '../../stores/game';

const panel = 'pointer-events-auto bg-slate-900/85 backdrop-blur-md rounded-2xl border border-slate-600/40 shadow-xl';

/**
 * How long after a day slot turns to re-read the game state: enough for the
 * worker's tick (a couple of hundred milliseconds for every player) to have
 * been written.
 */
const DAY_LAG_MS = 1500;

export default function StatusPanels() {
    const { gameState, refreshGameState } = useGameStore();

    useEffect(() => {
        let lastSlot = daySlot(Date.now() - DAY_LAG_MS);
        const tick = () => {
            const slot = daySlot(Date.now() - DAY_LAG_MS);
            // A new day has landed on the server: pull the date and balances.
            if (slot !== lastSlot) {
                lastSlot = slot;
                void refreshGameState();
            }
        };
        const id = setInterval(tick, 500);
        return () => clearInterval(id);
    }, [refreshGameState]);

    if (!gameState) return null;

    return (
        <div className={`absolute bottom-3 right-3 z-20 ${panel} h-[3.75rem] px-4 flex items-center gap-2.5 pointer-events-none`}>
            <CalendarDays className="w-5 h-5 text-sky-300" />
            <p className="text-white text-base font-extrabold leading-tight tabular-nums">
                {formatGameDate(gameState.simTime) || '--/--'}
            </p>
        </div>
    );
}
