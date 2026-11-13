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

/**
 * One in-game day: ten real seconds at a five-minute month. The worker ticks
 * one day at a time on these wall-clock boundaries, so the HUD can tell when a
 * new day has landed without asking the server.
 */
export const DAY_MS = MONTH_LENGTH_MS / DAYS_PER_MONTH;

/** Milliseconds until the worker's next day tick. */
export function msUntilNextDay(now: number = Date.now()): number {
    return DAY_MS - (now % DAY_MS);
}

/** Which wall-clock day slot `now` is in; changes exactly when a day ticks. */
export function daySlot(now: number = Date.now()): number {
    return Math.floor(now / DAY_MS);
}

/**
 * Milliseconds until the in-game calendar month ends — the 1st, when rent, EMIs
 * and interest land. Months are calendar months (28 to 31 days), read from the
 * in-game date in UTC like the server does.
 */
export function msUntilMonthEnd(simTime: string | Date, now: number = Date.now()): number {
    const d = new Date(simTime);
    const daysInMonth = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    const fullDaysAfterToday = daysInMonth - d.getUTCDate();
    return fullDaysAfterToday * DAY_MS + msUntilNextDay(now);
}

/** How far through the in-game calendar month we are, 0 .. 1. */
export function monthProgressOf(simTime: string | Date, now: number = Date.now()): number {
    const d = new Date(simTime);
    const daysInMonth = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    return 1 - msUntilMonthEnd(simTime, now) / (daysInMonth * DAY_MS);
}

/**
 * The in-game date as DD/MM.
 *
 * Read in UTC, like the server: simTime carries a time of day, and in a local
 * zone ahead of UTC the date would tip over early and show a day the server
 * has not reached yet.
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
    const day = String(d.getUTCDate()).padStart(2, '0');
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    return `${day}/${month}`;
}

/** mm:ss for a countdown. */
export function formatCountdown(ms: number): string {
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}
