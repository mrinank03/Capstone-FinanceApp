/**
 * Game clock.
 *
 * One in-game day passes every REAL_MINUTES_PER_DAY real minutes, and the day
 * boundary is where income lands — so the clock the player reads and the moment
 * the worker pays out have to be the same thing. Both are derived from wall-clock
 * time rather than from each process's own start time, which is what keeps them in
 * step: the worker aligns its ticks to these boundaries and the HUD counts down
 * to them.
 *
 * This deliberately lives in the web app rather than in @fincraft/shared. That
 * package is compiled to CommonJS, and Vite serves linked workspace sources raw,
 * so importing it from the browser fails at runtime. Nothing on the server needs
 * these helpers — the worker only reads SIM_MINUTES_PER_DAY from the environment
 * — so keeping them here avoids the problem entirely.
 *
 * SIM_MINUTES_PER_DAY (see .env and docker-compose.yml) must match
 * REAL_MINUTES_PER_DAY below, or the displayed countdown will drift from the real
 * payday.
 */

export const REAL_MINUTES_PER_DAY = 5;
export const DAY_LENGTH_MS = REAL_MINUTES_PER_DAY * 60 * 1000;

/** How far through the current in-game day we are, 0 (midnight) .. 1. */
export function dayProgress(now: number = Date.now()): number {
    return (now % DAY_LENGTH_MS) / DAY_LENGTH_MS;
}

/** Milliseconds until the next in-game midnight, which is when income lands. */
export function msUntilNextDay(now: number = Date.now()): number {
    return DAY_LENGTH_MS - (now % DAY_LENGTH_MS);
}

/** In-game hour (0-23) and minute (0-59) for a real timestamp. */
export function gameTimeOfDay(now: number = Date.now()): { hour: number; minute: number } {
    const totalMinutes = dayProgress(now) * 24 * 60;
    return {
        hour: Math.floor(totalMinutes / 60) % 24,
        minute: Math.floor(totalMinutes % 60),
    };
}

/** The clock as a 12-hour label, e.g. "9:05 AM" or "12:30 AM". */
export function formatGameClock(now: number = Date.now()): string {
    const { hour, minute } = gameTimeOfDay(now);
    const suffix = hour < 12 ? 'AM' : 'PM';
    const h12 = hour % 12 === 0 ? 12 : hour % 12;
    return `${h12}:${String(minute).padStart(2, '0')} ${suffix}`;
}

/**
 * The in-game date as day and month, e.g. "19 Aug".
 *
 * The year is deliberately left off. simTime advances a whole day per tick, so
 * at a five-minute day it runs years ahead of the real calendar within a single
 * session — showing 2031 next to a wall clock just reads as a bug.
 */
export function formatGameDate(simTime: string | Date | undefined): string {
    if (!simTime) return '';
    const d = new Date(simTime);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
