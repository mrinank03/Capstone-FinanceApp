/**
 * Level calculation helper for backend
 */

import { GAME_CONFIG } from '@fincraft/shared';
import { prisma } from '@fincraft/database';

/**
 * Calculate level from XP using progressive thresholds
 * Level 2 = 100 XP, Level 3 = 300 XP, Level 4 = 600 XP, etc.
 */
export function calculateLevelFromXP(xp: number): number {
    let level = 1;
    let cumulativeXP = 0;

    for (let l = 2; l <= GAME_CONFIG.MAX_LEVEL; l++) {
        const xpNeededForLevel = (l - 1) * 100;
        cumulativeXP += xpNeededForLevel;

        if (xp >= cumulativeXP) {
            level = l;
        } else {
            break;
        }
    }

    return level;
}

/**
 * Update user's level based on their current XP.
 *
 * This used to raise monthlyIncome with every XP level. Salary now comes from
 * the player's career job (routes/career.ts), so a level-up leaves it alone.
 */
export async function updateUserLevel(userId: string): Promise<number> {
    const gameState = await prisma.gameState.findUnique({
        where: { userId },
        select: { xp: true, level: true },
    });

    if (!gameState) {
        throw new Error('Game state not found');
    }

    const newLevel = calculateLevelFromXP(gameState.xp);

    if (newLevel !== gameState.level) {
        await prisma.gameState.update({
            where: { userId },
            data: { level: newLevel },
        });
    }

    return newLevel;
}
