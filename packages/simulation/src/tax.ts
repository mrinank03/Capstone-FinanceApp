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
    STCG_RATE,
    LTCG_RATE,
    CAPITAL_GAINS_ALLOWANCE,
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

// ===========================================
// CAPITAL GAINS TAX AND THE YEARLY RETURN
// ===========================================

export interface CapitalGainsTaxResult {
    /** Net gains after losses are set off, never below zero. */
    stcg: number;
    ltcg: number;
    stcgTaxable: number;
    ltcgTaxable: number;
    stcgTax: number;
    ltcgTax: number;
    allowance: number;
}

/**
 * Tax on a year's net capital gains. A loss first reduces gains of its own
 * kind; anything left over reduces the other kind. Each kind then gets the
 * tax-free allowance, and the rest is taxed at its flat rate.
 */
export function computeCapitalGainsTax(netStcg: number, netLtcg: number): CapitalGainsTaxResult {
    let st = netStcg;
    let lt = netLtcg;
    if (st < 0 && lt > 0) { lt = Math.max(0, lt + st); st = 0; }
    if (lt < 0 && st > 0) { st = Math.max(0, st + lt); lt = 0; }
    st = Math.max(0, st);
    lt = Math.max(0, lt);
    const stcgTaxable = Math.max(0, st - CAPITAL_GAINS_ALLOWANCE);
    const ltcgTaxable = Math.max(0, lt - CAPITAL_GAINS_ALLOWANCE);
    return {
        stcg: st,
        ltcg: lt,
        stcgTaxable,
        ltcgTaxable,
        stcgTax: bankersRound(stcgTaxable * STCG_RATE),
        ltcgTax: bankersRound(ltcgTaxable * LTCG_RATE),
        allowance: CAPITAL_GAINS_ALLOWANCE,
    };
}

export interface TaxReturnInput {
    salary: number;
    savingsInterest: number;
    fdInterest: number;
    gigIncome: number;
    rentIncome: number;
    /** Net short-term and long-term gains for the year (may be negative). */
    stcg: number;
    ltcg: number;
    /** Tax already taken off payslips during the year. */
    tdsPaid: number;
}

export interface TaxReturnResult {
    income: { salary: number; savingsInterest: number; fdInterest: number; gigIncome: number; rentIncome: number; total: number };
    incomeTax: IncomeTaxResult;
    capitalGains: CapitalGainsTaxResult;
    totalTax: number;
    tdsPaid: number;
    /** Positive: tax payable. Negative: refund due. */
    balance: number;
    /** Total tax over everything earned, gains included. */
    effectiveRate: number;
}

/** The whole return: income tax on the slabs, plus capital gains tax, minus TDS. */
export function computeTaxReturn(input: TaxReturnInput): TaxReturnResult {
    const total = input.salary + input.savingsInterest + input.fdInterest + input.gigIncome + input.rentIncome;
    const incomeTax = computeIncomeTax(total);
    const capitalGains = computeCapitalGainsTax(input.stcg, input.ltcg);
    const totalTax = incomeTax.totalTax + capitalGains.stcgTax + capitalGains.ltcgTax;
    const earned = total + capitalGains.stcg + capitalGains.ltcg;
    return {
        income: {
            salary: input.salary,
            savingsInterest: input.savingsInterest,
            fdInterest: input.fdInterest,
            gigIncome: input.gigIncome,
            rentIncome: input.rentIncome,
            total,
        },
        incomeTax,
        capitalGains,
        totalTax,
        tdsPaid: input.tdsPaid,
        balance: totalTax - input.tdsPaid,
        effectiveRate: earned > 0 ? totalTax / earned : 0,
    };
}
