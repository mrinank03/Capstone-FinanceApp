// ===========================================
// WORK — gig definitions
// ===========================================
//
// Server-authoritative on purpose. These used to live inside
// apps/web/.../JobCenterOverlay.tsx, where the reward was a client-side number
// the UI displayed and nobody ever paid. The catalog now lives here so the API
// is the only thing that decides what a gig is worth.
//
// Amounts are integer paise (see ./money.ts). Rewards follow the gig table in
// docs/story-mode-design.md §8.1 (₹120–₹400 per gig).

export interface GigDef {
    id: string;
    title: string;
    emoji: string;
    description: string;
    /** Payout in paise. */
    reward: number;
    /** Money Sense awarded on completion. */
    xp: number;
    /** Taps needed to finish the mini-game. */
    tapsRequired: number;
    /** Seconds allowed once started. */
    timeLimitSec: number;
    /** Seconds before the same gig can be run again. */
    cooldownSec: number;
    /** Life stage this gig becomes available in. */
    minStage: number;
    /** What this gig is teaching, shown in the debrief. */
    teaches: string;
}

export const GIGS: readonly GigDef[] = [
    {
        id: 'flyer_run',
        title: 'Flyer Round',
        emoji: '📰',
        description: 'Post flyers through every door on the street.',
        reward: 12000,          // ₹120
        xp: 6,
        tapsRequired: 12,
        timeLimitSec: 8,
        cooldownSec: 25,
        minStage: 1,
        teaches: 'Wage work pays for effort, not for results.',
    },
    {
        id: 'dog_walk',
        title: 'Dog Walking',
        emoji: '🐕',
        description: "Take the neighbour's dog around the block.",
        reward: 20000,          // ₹200
        xp: 8,
        tapsRequired: 15,
        timeLimitSec: 8,
        cooldownSec: 30,
        minStage: 1,
        teaches: 'You can set your own rate when the work is yours.',
    },
    {
        id: 'car_wash',
        title: 'Car Wash',
        emoji: '🚿',
        description: 'Wash and dry a car until it shines.',
        reward: 20000,          // ₹200
        xp: 8,
        tapsRequired: 18,
        timeLimitSec: 10,
        cooldownSec: 30,
        minStage: 1,
        teaches: 'More effort for the same pay is a worse deal.',
    },
    {
        id: 'stall_help',
        title: 'Market Stall Help',
        emoji: '🍎',
        description: 'Help run the fruit stall through the morning rush.',
        reward: 25000,          // ₹250
        xp: 10,
        tapsRequired: 22,
        timeLimitSec: 12,
        cooldownSec: 40,
        minStage: 1,
        teaches: 'Busy hours pay better than quiet ones.',
    },
    {
        id: 'tutoring',
        title: 'Tutor a Junior',
        emoji: '📐',
        description: 'Walk a younger student through their maths homework.',
        reward: 35000,          // ₹350
        xp: 12,
        tapsRequired: 20,
        timeLimitSec: 10,
        cooldownSec: 45,
        minStage: 1,
        teaches: 'Skills pay more per hour than muscle.',
    },
    {
        id: 'pet_sitting',
        title: 'Pet Sitting',
        emoji: '🐈',
        description: 'Mind two cats and a very loud parrot for the evening.',
        reward: 40000,          // ₹400
        xp: 14,
        tapsRequired: 25,
        timeLimitSec: 12,
        cooldownSec: 60,
        minStage: 1,
        teaches: 'Responsibility carries a risk premium.',
    },
] as const;

export function getGig(id: string): GigDef | undefined {
    return GIGS.find((g) => g.id === id);
}

/**
 * Anti-cheat bounds for a claimed gig run, all enforced server-side.
 *
 * A human cannot tap faster than ~10/second sustained, so a run that completes
 * quicker than `tapsRequired / MAX_TAPS_PER_SEC` was scripted. The grace window
 * exists so a slow network round-trip does not void an honest run.
 */
export const GIG_LIMITS = {
    MAX_TAPS_PER_SEC: 10,
    /** Seconds of slack added to the time limit for latency. */
    CLAIM_GRACE_SEC: 2,
    /** A run left unclaimed this long is abandoned. */
    RUN_EXPIRY_SEC: 120,
} as const;

/** Fastest an honest run of this gig could legitimately finish, in ms. */
export function minimumRunMs(gig: Pick<GigDef, 'tapsRequired'>): number {
    return Math.floor((gig.tapsRequired / GIG_LIMITS.MAX_TAPS_PER_SEC) * 1000);
}

/** Latest an honest run of this gig could finish, in ms. */
export function maximumRunMs(gig: Pick<GigDef, 'timeLimitSec'>): number {
    return (gig.timeLimitSec + GIG_LIMITS.CLAIM_GRACE_SEC) * 1000;
}

// ===========================================
// DAILY REWARD
// ===========================================

export const DAILY_REWARD = {
    /** Base payout in paise. */
    BASE: 10000,              // ₹100
    /** Added per consecutive day, capped by STREAK_CAP. */
    STREAK_BONUS: 2000,       // ₹20
    STREAK_CAP: 7,
    XP: 5,
} as const;

/** Payout in paise for a given login streak (day 1 = streak 0). */
export function dailyRewardFor(streakDays: number): number {
    const capped = Math.max(0, Math.min(DAILY_REWARD.STREAK_CAP, streakDays));
    return DAILY_REWARD.BASE + capped * DAILY_REWARD.STREAK_BONUS;
}
