// ===========================================
// UTILITY FUNCTIONS
// ===========================================

/**
 * Format coins to display string (e.g., 12345 -> "123.45")
 */
export function formatCoins(coins: number, decimals = 2): string {
    return (coins / 100).toFixed(decimals);
}

/**
 * Clamp a value between min and max
 */
export function clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
}

/**
 * Banker's rounding (round half to even)
 */
export function bankersRound(value: number): number {
    const rounded = Math.round(value);
    if (Math.abs(value - rounded) === 0.5) {
        return rounded % 2 === 0 ? rounded : rounded - 1;
    }
    return rounded;
}

/**
 * Generate a secure random seed
 */
export function generateSeed(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = 'seed_';
    for (let i = 0; i < 16; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

/**
 * Hash a string (simple djb2 hash for non-crypto purposes)
 */
export function hashString(str: string): string {
    let hash = 5381;
    for (let i = 0; i < str.length; i++) {
        hash = ((hash << 5) + hash) + str.charCodeAt(i);
        hash = hash & hash; // Convert to 32-bit integer
    }
    return 'h_' + Math.abs(hash).toString(36);
}

/**
 * Calculate percentage change
 */
export function percentChange(oldValue: number, newValue: number): number {
    if (oldValue === 0) return 0;
    return ((newValue - oldValue) / oldValue) * 100;
}

/**
 * Truncate string with ellipsis
 */
export function truncate(str: string, maxLength: number): string {
    if (str.length <= maxLength) return str;
    return str.slice(0, maxLength - 3) + '...';
}

// ===========================================
// ASSET HELPERS
// ===========================================

/**
 * Calculate monthly income based on user level
 * Level 1: 500 coins, increases by 250 per level
 */
export function getMonthlyIncomeForLevel(level: number): number {
    const baseIncome = 50000; // 500 coins (Level 1)
    const incomePerLevel = 25000; // 250 coins per level
    return baseIncome + (level - 1) * incomePerLevel;
}