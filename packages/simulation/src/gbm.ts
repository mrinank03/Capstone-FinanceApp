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
 * Simulate multiple days of price movement
 * 
 * @param startPrice - Starting price in coins
 * @param drift - Annual expected return
 * @param volatility - Annual volatility
 * @param days - Number of days to simulate
 * @param getZ - Function to get standard normal random values
 * @returns Array of prices for each day (including start)
 */
export function gbmSimulate(
    startPrice: number,
    drift: number,
    volatility: number,
    days: number,
    getZ: () => number
): number[] {
    const prices: number[] = [startPrice];
    let currentPrice = startPrice;

    for (let i = 0; i < days; i++) {
        currentPrice = gbmStep(currentPrice, drift, volatility, getZ());
        prices.push(currentPrice);
    }

    return prices;
}

/**
 * Apply temporary news/event modifier to drift
 * 
 * @param baseDrift - Base annual drift
 * @param newsImpact - Impact factor (-1 to 1, where 0.1 = +10% adjustment)
 * @returns Modified drift
 */
export function applyNewsModifier(baseDrift: number, newsImpact: number): number {
    // Clamp news impact to reasonable bounds
    const clampedImpact = Math.max(-0.5, Math.min(0.5, newsImpact));
    return baseDrift + clampedImpact;
}

/**
 * Calculate price volatility from historical prices
 * 
 * @param prices - Array of historical prices
 * @returns Annualized volatility estimate
 */
export function calculateHistoricalVolatility(prices: number[]): number {
    if (prices.length < 2) {
        return 0;
    }

    // Calculate daily returns
    const returns: number[] = [];
    for (let i = 1; i < prices.length; i++) {
        const dailyReturn = Math.log(prices[i] / prices[i - 1]);
        returns.push(dailyReturn);
    }

    // Calculate standard deviation of returns
    const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
    const squaredDeviations = returns.map(r => (r - mean) ** 2);
    const variance = squaredDeviations.reduce((a, b) => a + b, 0) / returns.length;
    const dailyVolatility = Math.sqrt(variance);

    // Annualize (multiply by sqrt of trading days)
    return dailyVolatility * Math.sqrt(252);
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
