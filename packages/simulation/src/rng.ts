/**
 * Deterministic RNG using seedrandom
 * 
 * Creates reproducible random sequences for simulation replay.
 * Seed is composed of user's seed + simulation time for reproducibility.
 */

import seedrandom from 'seedrandom';

export interface DeterministicRNG {
    /**
     * Returns a random number between 0 (inclusive) and 1 (exclusive)
     */
    random(): number;

    /**
     * Returns a random integer between min (inclusive) and max (inclusive)
     */
    randomInt(min: number, max: number): number;

    /**
     * Returns a sample from a normal distribution
     */
    randomNormal(mean: number, stdDev: number): number;

    /**
     * Returns true with the given probability
     */
    chance(probability: number): boolean;

    /**
     * Returns a random element from an array
     */
    pick<T>(array: T[]): T;

    /**
     * Shuffles an array in place
     */
    shuffle<T>(array: T[]): T[];
}

/**
 * Create a deterministic RNG with a combined seed
 * 
 * @param userSeed - The user's unique seed
 * @param simTimeISO - The simulation time as ISO string
 * @returns A deterministic RNG instance
 */
export function createRNG(userSeed: string, simTimeISO: string): DeterministicRNG {
    // Combine user seed with sim time for deterministic but time-varying randomness
    const combinedSeed = `${userSeed}_${simTimeISO}`;
    const rng = seedrandom(combinedSeed);

    return {
        random(): number {
            return rng();
        },

        randomInt(min: number, max: number): number {
            return Math.floor(rng() * (max - min + 1)) + min;
        },

        randomNormal(mean: number, stdDev: number): number {
            // Box-Muller transform for normal distribution
            const u1 = rng();
            const u2 = rng();
            const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
            return mean + stdDev * z0;
        },

        chance(probability: number): boolean {
            return rng() < probability;
        },

        pick<T>(array: T[]): T {
            if (array.length === 0) {
                throw new Error('Cannot pick from empty array');
            }
            return array[Math.floor(rng() * array.length)];
        },

        shuffle<T>(array: T[]): T[] {
            // Fisher-Yates shuffle
            for (let i = array.length - 1; i > 0; i--) {
                const j = Math.floor(rng() * (i + 1));
                [array[i], array[j]] = [array[j], array[i]];
            }
            return array;
        },
    };
}

/**
 * Create a simple RNG from just a seed string (for testing)
 */
export function createSimpleRNG(seed: string): DeterministicRNG {
    return createRNG(seed, '');
}
