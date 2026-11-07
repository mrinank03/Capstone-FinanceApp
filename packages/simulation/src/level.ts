/**
 * Level and XP Calculation Engine
 * 
 * Implements the level scoring formula from the spec:
 * level_score = 0.45*net_worth_norm + 0.25*savings_rate_norm + 0.15*diversification_norm + 0.15*engagement_norm
 */

import { GAME_CONFIG } from '@fincraft/shared';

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

