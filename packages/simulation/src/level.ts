/**
 * Level & XP — thin wrapper over the shared progression module.
 *
 * The XP→level maths used to live here *and* in apps/api/src/services/level.ts
 * *and* inline in apps/worker/src/index.ts *and* inline in the web GameHUD, with
 * four subtly different loops. It now has exactly one definition, in
 * `@fincraft/shared/progression`, because that is the only package the web app
 * can also import.
 *
 * This file re-exports under the old names so existing call sites keep working,
 * and keeps the level-*score* model (the weighted net-worth / savings /
 * diversification / engagement formula from the original spec) which is separate
 * from XP thresholds and still referenced by the design.
 */

import { GAME_CONFIG, clamp, levelFromXp, levelProgress, xpForAction, levelTitle } from '@fincraft/shared';

// ===========================================
// XP-BASED LEVELLING (delegated)
// ===========================================

/**
 * @deprecated Import `levelProgress` from `@fincraft/shared` instead.
 * Retained because the API and worker still call this name.
 */
export function calculateLevelFromXP(xp: number): {
    level: number;
    xpForCurrentLevel: number;
    xpForNextLevel: number;
    progressPercent: number;
} {
    const progress = levelProgress(xp);
    return {
        level: progress.level,
        xpForCurrentLevel: xp - progress.xpInLevel,
        xpForNextLevel: progress.isMaxLevel ? xp - progress.xpInLevel : xp - progress.xpInLevel + progress.xpNeeded,
        progressPercent: Math.round(progress.percent),
    };
}

/** XP reward for an action. Delegates to the shared table. */
export function calculateActionXP(
    action: 'quiz_correct' | 'purchase' | 'investment' | 'streak_day' | 'gig_complete' | 'daily_login',
    multiplier: number = 1,
): number {
    return xpForAction(action, multiplier);
}

/** Flavour title for a level. */
export function getLevelTitle(level: number): string {
    return levelTitle(level);
}

export { levelFromXp, levelProgress };

// ===========================================
// LEVEL SCORE MODEL
// ===========================================
//
// The original spec's weighted score:
//   level_score = 0.45*net_worth + 0.25*savings_rate + 0.15*diversification
//                 + 0.15*engagement
//
// Not currently wired to anything — XP drives levels today. Kept because the
// design reuses these normalised metrics for the act Debriefs, where "how am I
// actually doing" needs to be more than an XP total.

export interface LevelMetrics {
    netWorth: number;
    baselineNetWorth: number;
    baselineRange: number;
    monthlySaved: number;
    targetSavings: number;
    /** 0..1 share of the largest single holding. */
    topAssetShare: number;
    activeDaysLast30: number;
}

export interface NormalizedMetrics {
    netWorthNorm: number;
    savingsRateNorm: number;
    diversificationNorm: number;
    engagementNorm: number;
}

export interface LevelResult {
    level: number;
    levelScore: number;
    normalizedMetrics: NormalizedMetrics;
    xpForNextLevel: number;
    progressPercent: number;
}

export function normalizeMetrics(metrics: LevelMetrics): NormalizedMetrics {
    return {
        netWorthNorm: clamp(
            (metrics.netWorth - metrics.baselineNetWorth) / Math.max(1, metrics.baselineRange),
            0,
            1,
        ),
        savingsRateNorm: clamp(metrics.monthlySaved / Math.max(1, metrics.targetSavings), 0, 1),
        // Evenly spread holdings => low top share => high diversification.
        diversificationNorm: clamp(1 - metrics.topAssetShare, 0, 1),
        engagementNorm: clamp(metrics.activeDaysLast30 / 30, 0, 1),
    };
}

export function calculateLevelScore(normalized: NormalizedMetrics): number {
    const { LEVEL_WEIGHTS } = GAME_CONFIG;
    return (
        LEVEL_WEIGHTS.NET_WORTH * normalized.netWorthNorm +
        LEVEL_WEIGHTS.SAVINGS_RATE * normalized.savingsRateNorm +
        LEVEL_WEIGHTS.DIVERSIFICATION * normalized.diversificationNorm +
        LEVEL_WEIGHTS.ENGAGEMENT * normalized.engagementNorm
    );
}

export function calculateLevel(levelScore: number): number {
    return clamp(Math.floor(levelScore * GAME_CONFIG.MAX_LEVEL) + 1, 1, GAME_CONFIG.MAX_LEVEL);
}

export function calculateLevelFromMetrics(metrics: LevelMetrics): LevelResult {
    const normalizedMetrics = normalizeMetrics(metrics);
    const levelScore = calculateLevelScore(normalizedMetrics);
    const level = calculateLevel(levelScore);

    const floor = (level - 1) / GAME_CONFIG.MAX_LEVEL;
    const ceiling = level / GAME_CONFIG.MAX_LEVEL;
    const isMax = level >= GAME_CONFIG.MAX_LEVEL;

    return {
        level,
        levelScore,
        normalizedMetrics,
        xpForNextLevel: isMax ? 0 : Math.round((ceiling - levelScore) * 1000),
        progressPercent: isMax ? 100 : Math.round(((levelScore - floor) / (ceiling - floor)) * 100),
    };
}

/**
 * Baselines per age bracket. The 8-11 bracket was removed with the audience
 * decision in docs/story-mode-design.md §16.1; the fallback is 12-14.
 */
export function getBaselinesByAgeBracket(ageBracket: string): {
    baselineNetWorth: number;
    baselineRange: number;
    targetSavings: number;
} {
    const baselines: Record<string, { baselineNetWorth: number; baselineRange: number; targetSavings: number }> = {
        '12-14': {
            baselineNetWorth: GAME_CONFIG.STARTING_CASH,
            baselineRange: 750000,   // ₹7,500 of headroom
            targetSavings: 9000,     // ₹90/month
        },
        '15-17': {
            baselineNetWorth: GAME_CONFIG.STARTING_CASH,
            baselineRange: 1000000,  // ₹10,000
            targetSavings: 12000,    // ₹120/month
        },
        '18+': {
            baselineNetWorth: GAME_CONFIG.STARTING_CASH,
            baselineRange: 1500000,  // ₹15,000
            targetSavings: 15000,    // ₹150/month
        },
    };

    return baselines[ageBracket] ?? baselines['12-14'];
}
