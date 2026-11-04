/**
 * Loan mathematics — EMI, amortisation and affordability.
 *
 * The EMI formula is the one piece of arithmetic the Level 3 lesson depends on:
 * the player has to be able to see that stretching a tenure lowers the monthly
 * payment and raises the total paid, and that early instalments are mostly
 * interest. Everything here works in integer coins.
 */

import { bankersRound, MAX_EMI_TO_INCOME_RATIO } from '@fincraft/shared';

/**
 * Equated monthly instalment.
 *
 *   EMI = P * r * (1 + r)^n / ((1 + r)^n - 1)
 *
 * where r is the monthly rate and n the tenure in months. A zero rate degrades
 * to plain division rather than dividing by zero.
 *
 * @param principal   Amount borrowed, in coins
 * @param annualRate  Annual interest rate, e.g. 0.085
 * @param months      Tenure in months
 */
export function calculateEMI(principal: number, annualRate: number, months: number): number {
    if (principal <= 0 || months <= 0) return 0;
    if (annualRate <= 0) return bankersRound(principal / months);

    const r = annualRate / 12;
    const growth = Math.pow(1 + r, months);
    return bankersRound((principal * r * growth) / (growth - 1));
}

export interface AmortisationRow {
    month: number;
    payment: number;
    interest: number;
    principal: number;
    /** Balance remaining after this payment. */
    balance: number;
}

/**
 * Full amortisation schedule.
 *
 * The final row absorbs any rounding drift so the balance lands exactly on zero
 * rather than a few coins either side.
 */
export function amortisationSchedule(
    principal: number,
    annualRate: number,
    months: number
): AmortisationRow[] {
    const emi = calculateEMI(principal, annualRate, months);
    const r = annualRate / 12;
    const rows: AmortisationRow[] = [];

    let balance = principal;
    for (let month = 1; month <= months; month++) {
        const interest = bankersRound(balance * r);
        let principalPart = emi - interest;
        let payment = emi;

        // Last instalment clears whatever is left.
        if (month === months || principalPart >= balance) {
            principalPart = balance;
            payment = balance + interest;
        }

        balance -= principalPart;
        rows.push({ month, payment, interest, principal: principalPart, balance: Math.max(0, balance) });

        if (balance <= 0) break;
    }

    return rows;
}

export interface LoanSummary {
    emi: number;
    totalPaid: number;
    totalInterest: number;
    /** Total interest as a share of the amount borrowed. */
    interestRatio: number;
}

export function summariseLoan(principal: number, annualRate: number, months: number): LoanSummary {
    const schedule = amortisationSchedule(principal, annualRate, months);
    const totalPaid = schedule.reduce((sum, row) => sum + row.payment, 0);
    const totalInterest = totalPaid - principal;

    return {
        emi: calculateEMI(principal, annualRate, months),
        totalPaid,
        totalInterest,
        interestRatio: principal > 0 ? totalInterest / principal : 0,
    };
}

/**
 * Interest and principal split for a single payment against a live balance.
 * Used by the worker, which does not keep a stored schedule around.
 */
export function splitPayment(
    outstanding: number,
    annualRate: number,
    emi: number
): { interest: number; principal: number; payment: number } {
    const interest = bankersRound(outstanding * (annualRate / 12));
    let principal = emi - interest;
    let payment = emi;

    if (principal >= outstanding) {
        principal = outstanding;
        payment = outstanding + interest;
    }

    return { interest, principal, payment };
}

/**
 * Whether the bank will lend, given what the player already owes each month.
 *
 * This is the mechanic behind the Level 3 affordability objective: a tenure the
 * player cannot service is refused rather than silently accepted.
 */
export function isAffordable(
    monthlyIncome: number,
    existingMonthlyRepayments: number,
    proposedEMI: number
): { affordable: boolean; ratio: number; maxEMI: number } {
    const maxEMI = Math.floor(monthlyIncome * MAX_EMI_TO_INCOME_RATIO);
    const total = existingMonthlyRepayments + proposedEMI;
    return {
        affordable: total <= maxEMI,
        ratio: monthlyIncome > 0 ? total / monthlyIncome : Infinity,
        maxEMI,
    };
}

/** Interest accrued on a carried credit-card balance for one month. */
export function creditCardMonthlyInterest(balance: number, apr: number): number {
    if (balance <= 0) return 0;
    return bankersRound(balance * (apr / 12));
}
