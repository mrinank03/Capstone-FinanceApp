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

/**
 * Calculate total interest earned over the term
 * 
 * @param principal - Initial deposit in coins
 * @param apy - Annual Percentage Yield
 * @param termMonths - Term length in months
 * @returns Total interest earned in coins
 */
export function calculateTotalInterest(
    principal: number,
    apy: number,
    termMonths: number
): number {
    const maturityAmount = calculateMaturityAmount(principal, apy, termMonths);
    return maturityAmount - principal;
}

/**
 * Calculate penalty for early FD withdrawal
 * 
 * Typically forfeits a portion of earned interest.
 * 
 * @param principal - Initial deposit in coins
 * @param apy - Annual Percentage Yield
 * @param monthsCompleted - Months already completed
 * @param penaltyRate - Penalty rate (e.g., 0.5 for 50% of interest forfeited)
 * @returns Withdrawal amount in coins (after penalty)
 */
export function calculateEarlyWithdrawal(
    principal: number,
    apy: number,
    monthsCompleted: number,
    penaltyRate: number = 0.5
): { amount: number; interestEarned: number; penaltyAmount: number } {
    // Calculate interest earned so far
    const interestEarned = calculateTotalInterest(principal, apy, monthsCompleted);

    // Calculate penalty
    const penaltyAmount = bankersRound(interestEarned * penaltyRate);

    // Net amount after penalty
    const amount = principal + interestEarned - penaltyAmount;

    return {
        amount,
        interestEarned,
        penaltyAmount,
    };
}

/**
 * Accrue interest for a month (used by tick engine)
 * 
 * @param fdPositions - Array of FD positions with principal and apy
 * @returns Array of interest amounts for each position
 */
export function accrueMonthlyInterest(
    fdPositions: { principal: number; apy: number }[]
): number[] {
    return fdPositions.map(fd => calculateMonthlyInterest(fd.principal, fd.apy));
}

/**
 * Calculate effective annual rate from APY
 * (APY already accounts for compounding, so this is identity for display)
 */
export function effectiveAnnualRate(apy: number): number {
    return apy;
}

/**
 * Calculate monthly payment for a loan (for future use)
 * 
 * Uses standard amortization formula:
 * M = P * [r(1+r)^n] / [(1+r)^n - 1]
 * 
 * @param principal - Loan principal in coins
 * @param annualRate - Annual interest rate
 * @param termMonths - Loan term in months
 * @returns Monthly payment in coins
 */
export function calculateLoanPayment(
    principal: number,
    annualRate: number,
    termMonths: number
): number {
    if (principal <= 0 || termMonths <= 0) {
        return 0;
    }

    const monthlyRate = annualRate / 12;

    if (monthlyRate === 0) {
        return bankersRound(principal / termMonths);
    }

    const rateExp = Math.pow(1 + monthlyRate, termMonths);
    const payment = principal * (monthlyRate * rateExp) / (rateExp - 1);

    return bankersRound(payment);
}
