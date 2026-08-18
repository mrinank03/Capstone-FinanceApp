/**
 * Level and XP Calculation Engine
 * 
 * Implements the level scoring formula from the spec:
 * level_score = 0.45*net_worth_norm + 0.25*savings_rate_norm + 0.15*diversification_norm + 0.15*engagement_norm
 */

import { GAME_CONFIG, clamp } from '@fincraft/shared';

/**
 * Input metrics for level calculation
 */
export interface LevelMetrics {
    netWorth: number;
    baselineNetWorth: number;
    baselineRange: number;
    monthlySaved: number;
    targetSavings: number;
    topAssetShare: number;  // 0 to 1, share of largest asset
    activeDaysLast30: number;
}

/**
 * Normalized metrics (0-1 scale)
 */
export interface NormalizedMetrics {
    netWorthNorm: number;
    savingsRateNorm: number;
    diversificationNorm: number;
    engagementNorm: number;
}

/**
 * Level calculation result
 */
export interface LevelResult {
    level: number;
    levelScore: number;
    normalizedMetrics: NormalizedMetrics;
    xpForNextLevel: number;
    progressPercent: number;
}

/**
 * Calculate normalized metrics from raw inputs
 */
export function normalizeMetrics(metrics: LevelMetrics): NormalizedMetrics {
    const { LEVEL_WEIGHTS } = GAME_CONFIG;

    // Net worth normalized: (netWorth - baseline) / baselineRange, clamped to [0,1]
    const netWorthNorm = clamp(
        (metrics.netWorth - metrics.baselineNetWorth) / Math.max(1, metrics.baselineRange),
        0,
        1
    );

    // Savings rate normalized: monthlySaved / targetSavings, clamped to [0,1]
    const savingsRateNorm = clamp(
        metrics.monthlySaved / Math.max(1, metrics.targetSavings),
        0,
        1
    );

    // Diversification normalized: 1 - topAssetShare
    // If assets are evenly distributed, topAssetShare is low, so diversification is high
    const diversificationNorm = clamp(1 - metrics.topAssetShare, 0, 1);

    // Engagement normalized: activeDays / 30
    const engagementNorm = clamp(metrics.activeDaysLast30 / 30, 0, 1);

    return {
        netWorthNorm,
        savingsRateNorm,
        diversificationNorm,
        engagementNorm,
    };
}

/**
 * Calculate level score from normalized metrics
 */
export function calculateLevelScore(normalized: NormalizedMetrics): number {
    const { LEVEL_WEIGHTS } = GAME_CONFIG;

    return (
        LEVEL_WEIGHTS.NET_WORTH * normalized.netWorthNorm +
        LEVEL_WEIGHTS.SAVINGS_RATE * normalized.savingsRateNorm +
        LEVEL_WEIGHTS.DIVERSIFICATION * normalized.diversificationNorm +
        LEVEL_WEIGHTS.ENGAGEMENT * normalized.engagementNorm
    );
}

/**
 * Calculate level from level score
 * 
 * level = floor(level_score * MAX_LEVEL) + 1
 */
export function calculateLevel(levelScore: number): number {
    const level = Math.floor(levelScore * GAME_CONFIG.MAX_LEVEL) + 1;
    return clamp(level, 1, GAME_CONFIG.MAX_LEVEL);
}

/**
 * Calculate level directly from XP with progressive thresholds
 */
export function calculateLevelFromXP(xp: number): {
    level: number;
    xpForCurrentLevel: number;
    xpForNextLevel: number;
    progressPercent: number;
} {
    // Progressive XP thresholds: Level 2 = 100 XP, Level 3 = 300 XP (100+200), Level 4 = 600 XP (100+200+300), etc.
    // Formula: XP needed for level N = SUM(i * 100) for i from 1 to N-1
    // This means: L1=0, L2=100, L3=300, L4=600, L5=1000, L6=1500, L7=2100, L8=2800, L9=3600, L10=4500

    let currentLevel = 1;
    let xpForCurrentLevel = 0;
    let xpForNextLevel = 100; // First threshold (Level 2)

    // Find which level the player is at
    for (let level = 2; level <= GAME_CONFIG.MAX_LEVEL; level++) {
        const xpNeeded = (level - 1) * 100; // XP needed from previous level to this level
        const totalXpNeeded = xpForNextLevel;

        if (xp >= totalXpNeeded) {
            currentLevel = level;
            xpForCurrentLevel = totalXpNeeded;
            xpForNextLevel = totalXpNeeded + (level * 100); // Next level threshold
        } else {
            break;
        }
    }

    // If at max level
    if (currentLevel >= GAME_CONFIG.MAX_LEVEL) {
        return {
            level: GAME_CONFIG.MAX_LEVEL,
            xpForCurrentLevel,
            xpForNextLevel: xpForCurrentLevel,
            progressPercent: 100,
        };
    }

    // Calculate progress in current level
    const xpInCurrentLevel = xp - xpForCurrentLevel;
    const xpNeededForNextLevel = xpForNextLevel - xpForCurrentLevel;
    const progressPercent = Math.round((xpInCurrentLevel / xpNeededForNextLevel) * 100);

    return {
        level: currentLevel,
        xpForCurrentLevel,
        xpForNextLevel,
        progressPercent: Math.min(100, Math.max(0, progressPercent)),
    };
}

/**
 * Full level calculation from metrics
 */
export function calculateLevelFromMetrics(metrics: LevelMetrics): LevelResult {
    const normalizedMetrics = normalizeMetrics(metrics);
    const levelScore = calculateLevelScore(normalizedMetrics);
    const level = calculateLevel(levelScore);

    // Calculate progress to next level
    const levelThreshold = (level - 1) / GAME_CONFIG.MAX_LEVEL;
    const nextLevelThreshold = level / GAME_CONFIG.MAX_LEVEL;
    const progressInLevel = levelScore - levelThreshold;
    const levelRange = nextLevelThreshold - levelThreshold;
    const progressPercent = level >= GAME_CONFIG.MAX_LEVEL
        ? 100
        : Math.round((progressInLevel / levelRange) * 100);

    // XP for next level (abstract units for UI display)
    const xpForNextLevel = level >= GAME_CONFIG.MAX_LEVEL
        ? 0
        : Math.round((nextLevelThreshold - levelScore) * 1000);

    return {
        level,
        levelScore,
        normalizedMetrics,
        xpForNextLevel,
        progressPercent,
    };
}

/**
 * Calculate XP reward for an action
 */
export function calculateActionXP(
    action: 'quiz_correct' | 'purchase' | 'investment' | 'streak_day',
    multiplier: number = 1
): number {
    const baseXP: Record<string, number> = {
        quiz_correct: 10,
        purchase: 5,
        investment: 15,
        streak_day: 20,
    };

    return Math.round((baseXP[action] || 0) * multiplier);
}

/**
 * Get level title based on level number
 */
export function getLevelTitle(level: number): string {
    const titles = [
        'Curious Learner',      // Level 1
        'Coin Collector',       // Level 2
        'Savvy Saver',          // Level 3
        'Budget Builder',       // Level 4
        'Investment Apprentice', // Level 5
        'Money Manager',        // Level 6
        'Portfolio Pro',        // Level 7
        'Finance Expert',       // Level 8
        'Wealth Wizard',        // Level 9
        'Master Investor',      // Level 10
    ];

    return titles[Math.min(level - 1, titles.length - 1)] || 'Curious Learner';
}

/**
 * Calculate baseline values for a user based on age bracket
 */
export function getBaselinesByAgeBracket(ageBracket: string): {
    baselineNetWorth: number;
    baselineRange: number;
    targetSavings: number;
} {
    const baselines: Record<string, { baselineNetWorth: number; baselineRange: number; targetSavings: number }> = {
        '8-11': {
            baselineNetWorth: GAME_CONFIG.STARTING_CASH,
            baselineRange: 500000,   // 5000 coins range
            targetSavings: 6000,     // 60 coins/month target savings
        },
        '12-14': {
            baselineNetWorth: GAME_CONFIG.STARTING_CASH,
            baselineRange: 750000,
            targetSavings: 9000,
        },
        '15-17': {
            baselineNetWorth: GAME_CONFIG.STARTING_CASH,
            baselineRange: 1000000,
            targetSavings: 12000,
        },
        '18+': {
            baselineNetWorth: GAME_CONFIG.STARTING_CASH,
            baselineRange: 1500000,
            targetSavings: 15000,
        },
    };

    return baselines[ageBracket] || baselines['12-14'];
}
