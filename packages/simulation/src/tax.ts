/**
 * Tax calculations.
 *
 * The player-facing lesson at Level 4 is that bands are slices: only the income
 * inside a band pays that band's rate, so a raise never leaves you worse off.
 * `computeIncomeTax` therefore returns the per-band breakdown rather than a
 * single number — the UI needs to show the working, not the answer.
 */

import {
    INCOME_TAX_SLABS,
    CAPITAL_GAINS_RATE,
    LONG_TERM_CAPITAL_GAINS_RATE,
    LONG_TERM_HOLDING_DAYS,
    RENTAL_TAXABLE_SHARE,
    bankersRound,
    type TaxSlab,
} from '@fincraft/shared';

export interface TaxBandResult {
    from: number;
    to: number | null;
    rate: number;
    /** Income that fell inside this band. */
    taxableInBand: number;
    /** Tax charged on that slice. */
    tax: number;
}

export interface IncomeTaxResult {
    grossAnnualIncome: number;
    totalTax: number;
    /** Total tax divided by gross income — always below the top band rate. */
    effectiveRate: number;
    /** The rate of the highest band the player's income reaches. */
    marginalRate: number;
    bands: TaxBandResult[];
    netAnnualIncome: number;
}

export function computeIncomeTax(
    annualIncome: number,
    slabs: TaxSlab[] = INCOME_TAX_SLABS
): IncomeTaxResult {
    const income = Math.max(0, annualIncome);
    const bands: TaxBandResult[] = [];
    let totalTax = 0;
    let marginalRate = 0;

    for (const slab of slabs) {
        const upper = slab.to ?? Infinity;
        const taxableInBand = Math.max(0, Math.min(income, upper) - slab.from);
        const tax = bankersRound(taxableInBand * slab.rate);

        if (taxableInBand > 0) marginalRate = slab.rate;
        totalTax += tax;

        bands.push({
            from: slab.from,
            to: slab.to,
            rate: slab.rate,
            taxableInBand,
            tax,
        });
    }

    return {
        grossAnnualIncome: income,
        totalTax,
        effectiveRate: income > 0 ? totalTax / income : 0,
        marginalRate,
        bands,
        netAnnualIncome: income - totalTax,
    };
}

/** Monthly tax deduction, derived from the annual bill. */
export function monthlyTaxDeduction(annualIncome: number): number {
    return bankersRound(computeIncomeTax(annualIncome).totalTax / 12);
}

/**
 * Taxable portion of rental income.
 *
 * A flat maintenance allowance stands in for the deductions a real landlord
 * would claim — enough to make the point that rent is taxed, without a second
 * tax regime to learn.
 */
export function taxableRentalIncome(annualRent: number): number {
    return bankersRound(Math.max(0, annualRent) * RENTAL_TAXABLE_SHARE);
}

export interface CapitalGainsResult {
    gain: number;
    /** true when held past LONG_TERM_HOLDING_DAYS. */
    isLongTerm: boolean;
    rate: number;
    tax: number;
    netProceeds: number;
}

/**
 * Capital gains tax on a sale.
 *
 * Losses are not taxed and are returned with a zero bill rather than a negative
 * one — offsetting losses against other gains is a level of tax detail the game
 * deliberately does not teach.
 */
export function computeCapitalGains(
    proceeds: number,
    costBasis: number,
    holdingDays: number
): CapitalGainsResult {
    const gain = proceeds - costBasis;
    const isLongTerm = holdingDays >= LONG_TERM_HOLDING_DAYS;
    const rate = isLongTerm ? LONG_TERM_CAPITAL_GAINS_RATE : CAPITAL_GAINS_RATE;

    if (gain <= 0) {
        return { gain, isLongTerm, rate, tax: 0, netProceeds: proceeds };
    }

    const tax = bankersRound(gain * rate);
    return { gain, isLongTerm, rate, tax, netProceeds: proceeds - tax };
}
