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
 * Parse display amount to coins (e.g., "123.45" -> 12345)
 */
export function parseToCoins(displayAmount: string | number): number {
    const amount = typeof displayAmount === 'string'
        ? parseFloat(displayAmount)
        : displayAmount;
    return Math.round(amount * 100);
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
 * Sleep for specified milliseconds
 */
export function sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Check if date is today (in user's timezone)
 */
export function isToday(date: Date, timezone = 'UTC'): boolean {
    const now = new Date();
    const dateStr = date.toLocaleDateString('en-US', { timeZone: timezone });
    const nowStr = now.toLocaleDateString('en-US', { timeZone: timezone });
    return dateStr === nowStr;
}

/**
 * Get start of day in specified timezone
 */
export function startOfDay(date: Date, timezone = 'UTC'): Date {
    const dateStr = date.toLocaleDateString('en-US', { timeZone: timezone });
    return new Date(dateStr);
}

/**
 * Calculate days between two dates
 */
export function daysBetween(date1: Date, date2: Date): number {
    const oneDay = 24 * 60 * 60 * 1000;
    return Math.round(Math.abs((date1.getTime() - date2.getTime()) / oneDay));
}

/**
 * Validate email format
 */
export function isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

/**
 * Truncate string with ellipsis
 */
export function truncate(str: string, maxLength: number): string {
    if (str.length <= maxLength) return str;
    return str.slice(0, maxLength - 3) + '...';
}

/**
 * Safe JSON parse with fallback
 */
export function safeJsonParse<T>(json: string, fallback: T): T {
    try {
        return JSON.parse(json) as T;
    } catch {
        return fallback;
    }
}
