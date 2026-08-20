/**
 * Systematic investment plan maths.
 *
 * The Level 6 lesson lives in the gap between a five-year and a twenty-year
 * projection at the same monthly amount: contributions grow fourfold while the
 * final corpus grows far more. `projectSIP` returns the contribution and the
 * returns separately so the UI can show exactly where that gap comes from.
 */

import { bankersRound } from '@fincraft/shared';

export interface SIPProjection {
    monthlyAmount: number;
    months: number;
    annualReturn: number;
    /** What the player actually paid in. */
    totalInvested: number;
    /** Value at the end. */
    futureValue: number;
    /** futureValue - totalInvested. */
    totalReturns: number;
    /** Returns as a share of what was invested. */
    returnRatio: number;
}

/**
 * Future value of a series of month-end contributions.
 *
 *   FV = A * ((1 + r)^n - 1) / r
 *
 * with r the monthly rate. A zero return degrades to plain accumulation.
 */
export function projectSIP(
    monthlyAmount: number,
    months: number,
    annualReturn: number
): SIPProjection {
    const amount = Math.max(0, monthlyAmount);
    const n = Math.max(0, Math.floor(months));
    const totalInvested = amount * n;

    let futureValue: number;
    if (annualReturn === 0) {
        futureValue = totalInvested;
    } else {
        const r = annualReturn / 12;
        futureValue = bankersRound(amount * ((Math.pow(1 + r, n) - 1) / r));
    }

    const totalReturns = futureValue - totalInvested;
    return {
        monthlyAmount: amount,
        months: n,
        annualReturn,
        totalInvested,
        futureValue,
        totalReturns,
        returnRatio: totalInvested > 0 ? totalReturns / totalInvested : 0,
    };
}

/** Year-by-year points for charting a projection. */
export function sipGrowthSeries(
    monthlyAmount: number,
    months: number,
    annualReturn: number
): { month: number; invested: number; value: number }[] {
    const series: { month: number; invested: number; value: number }[] = [];
    const step = months <= 24 ? 1 : 12;

    for (let m = step; m <= months; m += step) {
        const p = projectSIP(monthlyAmount, m, annualReturn);
        series.push({ month: m, invested: p.totalInvested, value: p.futureValue });
    }

    // Always land exactly on the requested horizon.
    if (series.length === 0 || series[series.length - 1].month !== months) {
        const p = projectSIP(monthlyAmount, months, annualReturn);
        series.push({ month: months, invested: p.totalInvested, value: p.futureValue });
    }

    return series;
}

/**
 * Monthly amount needed to reach a target.
 *
 * Inverts the future-value formula, which is what the calculator's "I want X in
 * Y years" mode asks for.
 */
export function requiredMonthlyForTarget(
    target: number,
    months: number,
    annualReturn: number
): number {
    if (months <= 0) return 0;
    if (annualReturn === 0) return bankersRound(target / months);

    const r = annualReturn / 12;
    return bankersRound(target / ((Math.pow(1 + r, months) - 1) / r));
}
