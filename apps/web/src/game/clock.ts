/**
 * Game clock.
 *
 * The unit is the in-game **month**: one passes every REAL_MINUTES_PER_MONTH
 * real minutes while the player is online, and almost everything they wait for
 * — payday, EMIs, rent, card interest, deposit compounding — happens on a month
 * boundary. Days are derived from it, thirty to the month.
 *
 * Both this and the worker derive from wall-clock time rather than from each
 * process's own start time, which is what keeps them in step: the worker aligns
 * its ticks to these boundaries and the HUD counts down to them.
 *
 * This deliberately lives in the web app rather than in @fincraft/shared. That
 * package is compiled to CommonJS, and Vite serves linked workspace sources raw,
 * so importing it from the browser fails at runtime. Nothing on the server needs
 * these helpers — the worker only reads SIM_MINUTES_PER_MONTH from the
 * environment — so keeping them here avoids the problem entirely.
 *
 * SIM_MINUTES_PER_MONTH (see docker-compose.yml, and .env if it overrides it)
 * must match REAL_MINUTES_PER_MONTH below, or the displayed countdown will drift
 * from the moment money actually moves.
 *
 * While the player is away the worker advances time twelve times more slowly and
 * stops after MAX_OFFLINE_DAYS. That only affects what happens between sessions;
 * the countdown here is always the online rate, because it is only ever on
 * screen while the player is online.
 */

export const REAL_MINUTES_PER_MONTH = 5;
export const DAYS_PER_MONTH = 30;

export const MONTH_LENGTH_MS = REAL_MINUTES_PER_MONTH * 60 * 1000;
export const DAY_LENGTH_MS = MONTH_LENGTH_MS / DAYS_PER_MONTH;

/** Kept for anything still reasoning in days. At a five-minute month this is 1/6. */
export const REAL_MINUTES_PER_DAY = REAL_MINUTES_PER_MONTH / DAYS_PER_MONTH;

/** How far through the current in-game day we are, 0 (midnight) .. 1. */
export function dayProgress(now: number = Date.now()): number {
    return (now % DAY_LENGTH_MS) / DAY_LENGTH_MS;
}

/** Milliseconds until the next in-game midnight. */
export function msUntilNextDay(now: number = Date.now()): number {
    return DAY_LENGTH_MS - (now % DAY_LENGTH_MS);
}

/** How far through the current in-game month we are, 0 .. 1. */
export function monthProgress(now: number = Date.now()): number {
    return (now % MONTH_LENGTH_MS) / MONTH_LENGTH_MS;
}

/**
 * Milliseconds until the next in-game month rolls over.
 *
 * This is the countdown that matters to the player: rent, EMIs, card interest
 * and deposit interest all land on the first of the month.
 */
export function msUntilNextMonth(now: number = Date.now()): number {
    return MONTH_LENGTH_MS - (now % MONTH_LENGTH_MS);
}

/** In-game hour (0-23) and minute (0-59) for a real timestamp. */
export function gameTimeOfDay(now: number = Date.now()): { hour: number; minute: number } {
    const totalMinutes = dayProgress(now) * 24 * 60;
    return {
        hour: Math.floor(totalMinutes / 60) % 24,
        minute: Math.floor(totalMinutes % 60),
    };
}

/** The clock as a 12-hour label, e.g. "9:05 AM". Not shown in the HUD — see below. */
export function formatGameClock(now: number = Date.now()): string {
    const { hour, minute } = gameTimeOfDay(now);
    const suffix = hour < 12 ? 'AM' : 'PM';
    const h12 = hour % 12 === 0 ? 12 : hour % 12;
    return `${h12}:${String(minute).padStart(2, '0')} ${suffix}`;
}

/**
 * The in-game date as DD/MM.
 *
 * The year is deliberately left off, and there is no wall clock anywhere in the
 * HUD. A day is ten real seconds, so an hour:minute readout would sweep past
 * faster than it could be read and invites the player to map it onto their own
 * clock. A date and a day counter say the only thing that is actually true:
 * how much game time has passed.
 */
export function formatGameDate(simTime: string | Date | undefined): string {
    if (!simTime) return '';
    const d = new Date(simTime);
    if (Number.isNaN(d.getTime())) return '';
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    return `${day}/${month}`;
}

/** How far through the current in-game month we are, for the payday bar. */
export function dayOfGameMonth(simTime: string | Date | undefined): number {
    if (!simTime) return 1;
    const d = new Date(simTime);
    return Number.isNaN(d.getTime()) ? 1 : d.getDate();
}

/** mm:ss for a countdown. */
export function formatCountdown(ms: number): string {
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}
