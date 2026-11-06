/**
 * Geometric Brownian Motion (GBM) for stock price simulation
 * 
 * Models stock prices using the standard GBM formula:
 * dS = μ*S*dt + σ*S*dW
 * 
 * Where:
 * - S = current price
 * - μ (mu) = drift (expected return)
 * - σ (sigma) = volatility
 * - dW = Wiener process increment
 * 
 * All prices are in integer coins (smallest unit).
 */

/**
 * Calculate the next price using Geometric Brownian Motion
 * 
 * Uses the discretized formula:
 * S(t+1) = S(t) * exp((μ - 0.5*σ²)*dt + σ*√dt*Z)
 * 
 * @param currentPrice - Current price in coins (integer)
 * @param drift - Annual expected return (mu), e.g., 0.10 for 10%
 * @param volatility - Annual volatility (sigma), e.g., 0.25 for 25%
 * @param z - Standard normal random variable (from RNG)
 * @param dt - Time step in years (default: 1/252 for daily with trading days)
 * @returns New price in coins (integer)
 */
export function gbmStep(
    currentPrice: number,
    drift: number,
    volatility: number,
    z: number,
    dt: number = 1 / 252  // Trading days in a year
): number {
    // Validate inputs
    if (currentPrice <= 0) {
        throw new Error('Price must be positive');
    }
    if (volatility < 0) {
        throw new Error('Volatility cannot be negative');
    }

    // Calculate drift and diffusion components
    const driftComponent = (drift - 0.5 * volatility ** 2) * dt;
    const diffusionComponent = volatility * Math.sqrt(dt) * z;

    // Calculate new price
    const newPrice = currentPrice * Math.exp(driftComponent + diffusionComponent);

    // Return as integer (coins), minimum 1 to prevent zero/negative prices
    return Math.max(1, Math.round(newPrice));
}

/**
 * Calculate the 7-day price change percentage
 * 
 * @param currentPrice - Current price
 * @param priceHistory - Array of historical prices (most recent last)
 * @returns Percentage change, e.g., -0.15 for -15%
 */
export function calculatePriceChange7d(
    currentPrice: number,
    priceHistory: number[]
): number {
    if (priceHistory.length < 7) {
        return 0;
    }

    const price7dAgo = priceHistory[priceHistory.length - 7];
    if (price7dAgo === 0) {
        return 0;
    }

    return (currentPrice - price7dAgo) / price7dAgo;
}

/**
 * Determine if panic selling conditions are met
 * 
 * @param priceChange7d - 7-day price change percentage
 * @param threshold - Threshold for panic conditions (default -0.20 for -20%)
 * @returns True if panic conditions met
 */
export function isPanicSellCondition(
    priceChange7d: number,
    threshold: number = -0.20
): boolean {
    return priceChange7d <= threshold;
}
