/**
 * Shared building blocks for side jobs: the seeded RNG, small helpers, the
 * round/score/step types, and the city spots jobs send the player to.
 *
 * Split out of jobs.ts so the step-based jobs (jobs-advanced.ts) can use the same
 * helpers without a circular import.
 */

// ===========================================
// SEEDED RNG
// ===========================================

export type Rng = () => number;

function hashSeed(seed: string): number {
    let h = 1779033703 ^ seed.length;
    for (let i = 0; i < seed.length; i++) {
        h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
        h = (h << 13) | (h >>> 19);
    }
    return h >>> 0;
}

/** mulberry32 — small, fast and identical on client and server. */
export function createRng(seed: string): Rng {
    let a = hashSeed(seed);
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export const int = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
export const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)];
export function shuffle<T>(rng: Rng, list: readonly T[]): T[] {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}
/** `count` distinct items from `list`. */
export const sample = <T>(rng: Rng, list: readonly T[], count: number) => shuffle(rng, list).slice(0, count);

/** Coins are integers: 100 = 1.00. Shown to the player as plain amounts. */
export const fmt = (coins: number) => {
    const sign = coins < 0 ? '−' : '';
    const abs = Math.abs(Math.round(coins));
    return sign + (abs / 100).toFixed(abs % 100 === 0 ? 0 : 2);
};

export type Answers = Record<string, unknown>;
export const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);
export const str = (v: unknown): string => (typeof v === 'string' ? v : '');
export const bool = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null);

/** Multiple-choice options around a correct value: the answer plus up to 3 neighbours. */
export function optionsAround(rng: Rng, correct: number, step: number): number[] {
    const set = new Set([correct]);
    for (const d of shuffle(rng, [-2, -1, 1, 2])) {
        if (set.size >= 4) break;
        const v = correct + d * step;
        if (v > 0) set.add(v);
    }
    return shuffle(rng, [...set]);
}

// ===========================================
// ROUNDS, SCORES, STEPS
// ===========================================

/** What the client sees. Never contains the answers. */
export type JobRound = Record<string, unknown>;

export interface GeneratedRound {
    round: JobRound;
    /** Server-only. */
    answer: Record<string, unknown>;
}

export interface ScoreResult {
    /** 0..1 — how close to the best possible shift. Sets the medal. */
    fraction: number;
    /** Human-readable score, e.g. "4/5" or "92%". */
    scoreLabel: string;
    /** One line per item, shown on the payslip. */
    notes: string[];
    /**
     * What the shift actually earned, in coins, when the job works it out
     * itself (the L2+ jobs). Pay is this, capped at the job's basePay — not a
     * flat base times the medal.
     */
    earned?: number;
    /** A charge for breaking a commitment (contract penalty, unpaid debt). */
    penalty?: number;
    /** The job's own clock ran out (Express). */
    late?: boolean;
}

/** Saved between steps on JobRun.progress. Only the server writes it. */
export type JobProgress = Record<string, unknown>;

export interface StepOutcome {
    progress: JobProgress;
    /** What the player is allowed to see now that they have committed. */
    reveal: Record<string, unknown>;
    /** True once the job has nothing left to step through. */
    done: boolean;
}

/** A step the job refuses (wrong order, unaffordable, already decided). */
export class JobStepError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'JobStepError';
    }
}

/**
 * The real finance maths, from @fincraft/simulation. Shared cannot import that
 * package (it depends on shared), so the API passes these in. Any job that
 * needs them fails loudly if they are missing rather than guessing.
 */
export interface JobMath {
    calculateEMI(principal: number, annualRate: number, months: number): number;
    computeIncomeTax(annualIncome: number): { totalTax: number; marginalRate: number; effectiveRate: number };
    computeCapitalGains(proceeds: number, costBasis: number, holdingDays: number): { gain: number; tax: number; rate: number };
}

export interface JobContext {
    math?: JobMath;
    /** Progress saved by earlier steps. */
    progress?: JobProgress;
    /** Settling a shift the player quit, rather than one they finished. */
    abandoned?: boolean;
    /** Milliseconds since epoch, for step timing checks. Server clock. */
    now?: number;
    /** Seconds the shift took, from its clock start. Set at submit. */
    elapsedSec?: number;
}

export function requireMath(ctx: JobContext | undefined): JobMath {
    if (!ctx?.math) throw new Error('This job needs the finance maths from @fincraft/simulation');
    return ctx.math;
}

// ===========================================
// CITY SPOTS
// ===========================================

/**
 * Addresses jobs send the player to. Grid tiles on the road network (the player
 * can only walk on roads), each beside a building so it reads as a real
 * address. Coordinates include the city margin, i.e. they are BUILDING_CONFIG
 * tiles. Every one is checked with isRoad / isWalkable.
 */
export const CITY_SPOTS = [
    { id: 'your_house', label: 'outside Your House', col: 40, row: 19 },
    { id: 'cafe', label: 'the Café corner', col: 47, row: 19 },
    { id: 'office_plaza', label: 'Office Plaza', col: 19, row: 25 },
    { id: 'hospital', label: 'the Hospital', col: 12, row: 31 },
    { id: 'warehouse', label: 'the Bike Workshop', col: 19, row: 37 },
    { id: 'maple', label: 'Maple House', col: 40, row: 37 },
    { id: 'oak', label: 'Oak House', col: 47, row: 37 },
    { id: 'depot', label: 'the Depot', col: 12, row: 37 },
    { id: 'pine', label: 'Pine House', col: 12, row: 43 },
    { id: 'school', label: 'the School gate', col: 19, row: 43 },
    { id: 'cedar', label: 'Cedar House', col: 26, row: 43 },
    { id: 'birch', label: 'Birch House', col: 33, row: 43 },
];

export type CitySpot = (typeof CITY_SPOTS)[number];

/** The houses, for jobs that call on residents. */
export const HOUSE_SPOT_IDS = ['maple', 'oak', 'pine', 'cedar', 'birch'];

export type Spot = { col: number; row: number };
/** Roads run on a grid, so the road distance between two spots is close to Manhattan. */
export const blocks = (a: Spot, b: Spot) => Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
