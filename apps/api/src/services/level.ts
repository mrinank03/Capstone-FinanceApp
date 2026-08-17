/**
 * Level updates.
 *
 * The XP→level maths itself is no longer here — it lives once in
 * `@fincraft/shared/progression`, which the API, worker and web app all import.
 * This file keeps only the database side: reading XP and persisting a level change.
 */

import { getMonthlyIncomeForLevel, levelFromXp } from '@fincraft/shared';
import { prisma } from '@fincraft/database';

/**
 * @deprecated Import `levelFromXp` from `@fincraft/shared` instead.
 * Kept so callers of the old name still resolve.
 */
export const calculateLevelFromXP = levelFromXp;

/**
 * Recalculate a user's level from their XP and persist it if it changed.
 * Returns the current level either way.
 *
 * NOTE: this also moves `monthlyIncome`, because salary is currently a function
 * of level — answering quiz questions raises your pay. That is the design flaw
 * story mode exists to fix (docs/story-mode-design.md §1.4); it stays wired here
 * until careers land in week 11, at which point income comes from `Employment`
 * and this function only touches the level.
 */
export async function updateUserLevel(userId: string): Promise<number> {
    const gameState = await prisma.gameState.findUnique({
        where: { userId },
        select: { xp: true, level: true },
    });

    if (!gameState) {
        throw new Error('Game state not found');
    }

    const newLevel = levelFromXp(gameState.xp);

    if (newLevel !== gameState.level) {
        await prisma.gameState.update({
            where: { userId },
            data: {
                level: newLevel,
                monthlyIncome: getMonthlyIncomeForLevel(newLevel),
            },
        });
    }

    return newLevel;
}
