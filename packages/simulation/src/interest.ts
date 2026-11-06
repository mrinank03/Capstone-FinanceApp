/**
 * Interest calculations for Fixed Deposits (FDs)
 * 
 * Implements monthly compounding for FD interest.
 * All amounts are in integer coins (smallest unit).
 */

import { bankersRound } from '@fincraft/shared';

/**
 * Calculate monthly interest with compounding
 * 
 * Formula: interest = principal * ((1 + apy/12) - 1)
 * 
 * @param principal - Principal amount in coins (integer)
 * @param apy - Annual Percentage Yield (e.g., 0.065 for 6.5%)
 * @returns Monthly interest in coins (integer)
 */
export function calculateMonthlyInterest(principal: number, apy: number): number {
    if (principal <= 0) {
        return 0;
    }
    if (apy < 0) {
        throw new Error('APY cannot be negative');
    }

    const monthlyRate = apy / 12;
    const interest = principal * monthlyRate;

    // Use banker's rounding for fair distribution
    return bankersRound(interest);
}

/**
 * Calculate total amount at FD maturity
 * 
 * Uses compound interest formula: A = P * (1 + r/n)^(n*t)
 * Where n = 12 (monthly compounding)
 * 
 * @param principal - Initial deposit in coins
 * @param apy - Annual Percentage Yield
 * @param termMonths - Term length in months
 * @returns Total amount at maturity in coins
 */
export function calculateMaturityAmount(
    principal: number,
    apy: number,
    termMonths: number
): number {
    if (principal <= 0) {
        return 0;
    }
    if (termMonths <= 0) {
        return principal;
    }

    const monthlyRate = apy / 12;
    const maturityAmount = principal * Math.pow(1 + monthlyRate, termMonths);

    return bankersRound(maturityAmount);
}

