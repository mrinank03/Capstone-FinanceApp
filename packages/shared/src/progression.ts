// ===========================================
// PROGRESSION — the single source of truth
// ===========================================
//
// This file replaces four copies of the same maths that had drifted apart:
//   packages/simulation/src/level.ts   (calculateLevelFromXP)
//   apps/api/src/services/level.ts     (calculateLevelFromXP)
//   apps/worker/src/index.ts           (inline loop)
//   apps/web/src/components/hud/GameHUD.tsx (inline loop)
//
// It lives in @fincraft/shared because that is the only package every app can
// import — api, worker and web all depend on it, so there is now exactly one
// definition of "what level is this XP".
//
// NOTE ON DIRECTION: XP is being renamed to "Money Sense" and will stop gating
// buildings and salary once life stages land (see docs/story-mode-design.md §2).
// Level maths stays here through that transition so there is one place to change.

import { GAME_CONFIG } from './constants';

/**
 * Cumulative XP required to *reach* each level, index 0 = level 1.
 *
 * Increment for level N is (N-1) * 100, so:
 *   L1=0  L2=100  L3=300  L4=600  L5=1000  L6=1500
 *   L7=2100  L8=2800  L9=3600  L10=4500
 *
 * Computed once at module load rather than looped at every call site — which is
 * what the four duplicate implementations were each doing slightly differently.
 */
export const XP_THRESHOLDS: readonly number[] = (() => {
    const thresholds = [0];
    let total = 0;
    for (let level = 2; level <= GAME_CONFIG.MAX_LEVEL; level++) {
        total += (level - 1) * 100;
        thresholds.push(total);
    }
    return Object.freeze(thresholds);
})();

/** XP needed to reach a given level (1-indexed). */
export function xpForLevel(level: number): number {
    const clamped = Math.max(1, Math.min(GAME_CONFIG.MAX_LEVEL, Math.floor(level)));
    return XP_THRESHOLDS[clamped - 1];
}

/** The level a given XP total earns. */
export function levelFromXp(xp: number): number {
    let level = 1;
    for (let i = 1; i < XP_THRESHOLDS.length; i++) {
        if (xp >= XP_THRESHOLDS[i]) level = i + 1;
        else break;
    }
    return level;
}

export interface LevelProgress {
    level: number;
    /** XP earned inside the current level. */
    xpInLevel: number;
    /** XP the current level spans. 0 at max level. */
    xpNeeded: number;
    /** 0-100. Always 100 at max level. */
    percent: number;
    isMaxLevel: boolean;
}

/**
 * Everything the HUD needs to draw an XP bar, computed once.
 * The old GameHUD version recomputed thresholds inline on every render.
 */
export function levelProgress(xp: number): LevelProgress {
    const level = levelFromXp(xp);
    const isMaxLevel = level >= GAME_CONFIG.MAX_LEVEL;

    if (isMaxLevel) {
        return { level, xpInLevel: 0, xpNeeded: 0, percent: 100, isMaxLevel: true };
    }

    const floor = xpForLevel(level);
    const ceiling = xpForLevel(level + 1);
    const xpInLevel = xp - floor;
    const xpNeeded = ceiling - floor;

    return {
        level,
        xpInLevel,
        xpNeeded,
        percent: Math.min(100, Math.max(0, (xpInLevel / xpNeeded) * 100)),
        isMaxLevel: false,
    };
}

/** XP awarded for a given action. */
export function xpForAction(
    action: 'quiz_correct' | 'purchase' | 'investment' | 'streak_day' | 'gig_complete' | 'daily_login',
    multiplier = 1,
): number {
    const base: Record<string, number> = {
        quiz_correct: 10,
        purchase: 5,
        investment: 15,
        streak_day: 20,
        gig_complete: 8,
        daily_login: 5,
    };
    return Math.round((base[action] ?? 0) * multiplier);
}

/** Flavour title per level. */
export function levelTitle(level: number): string {
    const titles = [
        'Curious Learner',
        'Coin Collector',
        'Savvy Saver',
        'Budget Builder',
        'Investment Apprentice',
        'Money Manager',
        'Portfolio Pro',
        'Finance Expert',
        'Wealth Wizard',
        'Master Investor',
    ];
    return titles[Math.min(Math.max(level, 1) - 1, titles.length - 1)];
}
