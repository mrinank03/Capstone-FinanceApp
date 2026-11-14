/**
 * The financial products and rules the simulation runs on.
 *
 * Rates, slabs and catalogues live here as code for the same reason the
 * achievement catalogue does: they are rules the game applies, not rows a player
 * edits. The arithmetic that consumes them is in @fincraft/simulation.
 *
 * All money is in integer coins, where 100 coins = 1 displayed unit.
 */

import { FD_OPTIONS } from './constants';

// ===========================================
// SAVINGS
// ===========================================

/** Annual interest paid on the savings balance, credited daily. */
export const SAVINGS_APY = 0.035;

/**
 * Exact (fractional) interest one in-game day earns on a savings balance.
 *
 * The in-game year is 12 months of DAYS_PER_MONTH days — 360, not 365 — so
 * dividing by 365 quietly paid about 3.45% while the bank advertised 3.5%. The
 * result is in fractional coins; the worker carries the remainder between days
 * (GameState.savingsInterestCarry) so small balances still earn, and nothing is
 * lost or invented by rounding.
 */
export function dailySavingsInterest(savings: number): number {
    if (savings <= 0) return 0;
    return (savings * SAVINGS_APY) / (DAYS_PER_MONTH * 12);
}

// ===========================================
// FIXED DEPOSITS
// ===========================================

export interface FDProduct {
    id: string;
    name: string;
    termMonths: number;
    apy: number;
    minAmount: number;
    description: string;
}

/**
 * The fixed-deposit menu.
 *
 * Derived from FD_OPTIONS rather than restated, because those are the rows the
 * seed actually writes to the Asset table — two hand-maintained copies of the
 * same rates would drift the first time one of them was tuned.
 */
export const FD_PRODUCTS: FDProduct[] = FD_OPTIONS.map((fd) => ({
    id: fd.symbol,
    name: fd.name,
    termMonths: fd.termMonths,
    apy: fd.apy,
    minAmount: fd.minAmount,
    description:
        fd.termMonths <= 3
            ? 'Short lock, modest rate.'
            : fd.termMonths <= 6
            ? 'A middle option.'
            : fd.termMonths <= 12
            ? 'The usual starting point.'
            : 'Better rate, and you will not see this money for a long time.',
}));

/**
 * Share of the interest earned so far that is forfeited when a deposit is
 * broken before maturity. The principal always comes back in full; the player
 * keeps three quarters of the growth that has actually accrued. Feeling this
 * once is the point of the Level 2 objective.
 */
export const FD_EARLY_BREAK_PENALTY = 0.25;

/** What breaking a deposit right now would pay: value minus a quarter of the interest earned. */
export function fdEarlyBreak(deposited: number, currentValue: number): { interest: number; penalty: number; payout: number } {
    const interest = Math.max(0, currentValue - deposited);
    const penalty = Math.round(interest * FD_EARLY_BREAK_PENALTY);
    return { interest, penalty, payout: currentValue - penalty };
}

// ===========================================
// LOANS
// ===========================================

export type LoanKind = 'home' | 'personal' | 'auto' | 'credit_card';

export interface LoanProduct {
    id: string;
    kind: LoanKind;
    name: string;
    annualRate: number;
    /** Tenures the player may choose from, in months. */
    tenures: number[];
    /** Minimum share of the purchase price the player must fund themselves. */
    minDownPaymentRatio: number;
    maxPrincipal: number;
    description: string;
}

export const LOAN_PRODUCTS: LoanProduct[] = [
    {
        id: 'LOAN_HOME',
        kind: 'home',
        name: 'Home Loan',
        annualRate: 0.085,
        tenures: [60, 120, 180, 240],
        minDownPaymentRatio: 0.2,
        maxPrincipal: 35000000,
        description: 'The cheapest money you will ever borrow, secured against the house itself.',
    },
    {
        id: 'LOAN_AUTO',
        kind: 'auto',
        name: 'Car Loan',
        annualRate: 0.115,
        tenures: [24, 36, 60, 84],
        minDownPaymentRatio: 0.1,
        maxPrincipal: 5600000,
        description: 'Shorter and dearer than a home loan, against an asset that loses value.',
    },
    {
        id: 'LOAN_PERSONAL',
        kind: 'personal',
        name: 'Personal Loan',
        annualRate: 0.165,
        tenures: [12, 24, 36],
        minDownPaymentRatio: 0,
        maxPrincipal: 2100000,
        description: 'Unsecured, so the rate is high. Useful, and easy to regret.',
    },
];

/** Annual rate charged on a carried credit-card balance. */
export const CREDIT_CARD_APR = 0.36;
/** Credit limit granted when the card unlocks at Level 3. */
export const CREDIT_CARD_LIMIT = 700000;
/** Minimum share of the outstanding balance due each month. */
export const CREDIT_CARD_MIN_PAYMENT_RATIO = 0.05;

/**
 * Share of monthly income that may go to loan repayments. The bank refuses
 * anything above this, which is where the Level 3 affordability lesson bites.
 */
export const MAX_EMI_TO_INCOME_RATIO = 0.5;

// ===========================================
// TAX
// ===========================================

export interface TaxSlab {
    /** Lower bound of the band, inclusive, in coins per year. */
    from: number;
    /** Upper bound, exclusive. `null` means no upper bound. */
    to: number | null;
    rate: number;
}

/**
 * Income tax slabs, per financial year (1 April - 31 March, in-game dates).
 *
 * Modelled on the US federal brackets for a single filer, rounded, with no
 * standard deduction or credits: each rate applies only to the income inside
 * its slab. Taxable income is salary, savings interest, FD interest, gig pay
 * and rent.
 *
 * Salary is taxed as it is paid (TDS on the payslip); everything else is taxed
 * in the tax return filed on 31 March.
 */
export const INCOME_TAX_SLABS: TaxSlab[] = [
    { from: 0, to: 1_000_000, rate: 0.1 },
    { from: 1_000_000, to: 5_000_000, rate: 0.12 },
    { from: 5_000_000, to: 10_000_000, rate: 0.22 },
    { from: 10_000_000, to: 20_000_000, rate: 0.24 },
    { from: 20_000_000, to: 25_000_000, rate: 0.32 },
    { from: 25_000_000, to: 60_000_000, rate: 0.35 },
    { from: 60_000_000, to: null, rate: 0.37 },
];

/**
 * Capital gains on stocks and funds: flat rates on the year's net gain above a
 * tax-free allowance, separate from the income slabs. Nothing is taken when a
 * holding is sold; the gain is taxed in the 31 March return.
 */
export const STCG_RATE = 0.2;
export const LTCG_RATE = 0.1;
/** Tax-free allowance per year, for short-term and long-term gains each (2,000). */
export const CAPITAL_GAINS_ALLOWANCE = 200_000;

/** Holding period, in in-game days, from which a gain is long-term (12 months). */
export const LONG_TERM_HOLDING_DAYS = 365;

/** Kept for older callers: short-term and long-term rates. */
export const CAPITAL_GAINS_RATE = STCG_RATE;
export const LONG_TERM_CAPITAL_GAINS_RATE = LTCG_RATE;

/** Rent is taxed in full as income in the yearly return. */
export const RENTAL_TAXABLE_SHARE = 1;

/** Financial year containing simTime, named by the year it starts (April). */
export function taxYearOf(simTime: Date): number {
    return simTime.getUTCMonth() >= 3 ? simTime.getUTCFullYear() : simTime.getUTCFullYear() - 1;
}

/** "FY 2030-31" */
export function taxYearLabel(startYear: number): string {
    return `FY ${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`;
}

// ===========================================
// EXPENSES
// ===========================================

export interface FixedExpense {
    id: string;
    name: string;
    /** Monthly cost in coins. */
    amount: number;
    category: 'housing' | 'food' | 'transport' | 'utilities' | 'other';
    /** Removed once the player owns their primary home. */
    replacedByOwnership?: boolean;
}

export const FIXED_EXPENSES: FixedExpense[] = [
    { id: 'exp_rent', name: 'Rent', amount: 63000, category: 'housing', replacedByOwnership: true },
    { id: 'exp_food', name: 'Food', amount: 42000, category: 'food' },
    { id: 'exp_transport', name: 'Transport', amount: 17500, category: 'transport' },
    { id: 'exp_utilities', name: 'Utilities', amount: 14000, category: 'utilities' },
    { id: 'exp_phone', name: 'Phone & internet', amount: 8400, category: 'other' },
];

export function monthlyFixedExpenses(ownsPrimaryHome: boolean): number {
    return FIXED_EXPENSES
        .filter((e) => !(ownsPrimaryHome && e.replacedByOwnership))
        .reduce((sum, e) => sum + e.amount, 0);
}

// ===========================================
// RENT
// ===========================================

/** Annual rent a property earns, as a share of its purchase price. */
export const RENTAL_YIELD = 0.05;

/** Share of the year a rented property sits empty. */
export const VACANCY_RATE = 0.08;

// ===========================================
// SIP
// ===========================================

export const SIP_MIN_AMOUNT = 35000;
/** Day of the in-game month a SIP instalment is taken. */
export const SIP_DEBIT_DAY = 5;

// ===========================================
// TIME
// ===========================================

/**
 * The game's unit of time is the in-game **month**, not the day.
 *
 * Almost everything the player waits for is monthly — payday, EMIs, rent, credit
 * card interest, fixed-deposit compounding — so the month is what the pacing has
 * to be tuned against. Days are derived from it.
 *
 * Changing REAL_MINUTES_PER_MONTH_ONLINE means changing SIM_MINUTES_PER_MONTH in
 * docker-compose.yml (and .env if it overrides it) and REAL_MINUTES_PER_MONTH in
 * apps/web/src/game/clock.ts, or the countdown the player watches drifts from the
 * moment money actually moves.
 */
export const DAYS_PER_MONTH = 30;

/**
 * Calendar months of the in-game date (GameState.simTime).
 *
 * The date the player sees is a real calendar date, so "a month" for anything
 * the player does once a month (working a shift, a job switch taking effect)
 * is a calendar month: January, then February, whatever their lengths. A
 * fixed thirty-day block drifts away from the date on screen within a month.
 *
 * Always read in UTC. simTime carries a time of day, and in a local zone the
 * date can tip over a day early — the HUD showing 1 Feb while the server still
 * thinks it is 31 Jan. The worker, the API and the HUD all use UTC.
 */
export function calendarMonthKey(simTime: Date): number {
    return simTime.getUTCFullYear() * 12 + simTime.getUTCMonth();
}

/** Days left in the calendar month, counting today: 1 on the last day. */
export function daysLeftInCalendarMonth(simTime: Date): number {
    const daysInMonth = new Date(Date.UTC(simTime.getUTCFullYear(), simTime.getUTCMonth() + 1, 0)).getUTCDate();
    return daysInMonth - simTime.getUTCDate() + 1;
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "February" for a calendarMonthKey. */
export function calendarMonthName(monthKey: number): string {
    return MONTH_NAMES[((monthKey % 12) + 12) % 12];
}

/** Real minutes per in-game month while the player is online. */
export const REAL_MINUTES_PER_MONTH_ONLINE = 5;

/** Real minutes per in-game month while the player is away. */
export const REAL_MINUTES_PER_MONTH_OFFLINE = 60;

export const REAL_MINUTES_PER_DAY_OFFLINE = REAL_MINUTES_PER_MONTH_OFFLINE / DAYS_PER_MONTH;

/**
 * How much slower time runs while away.
 *
 * The worker uses this directly rather than recomputing it, so the two rates
 * cannot drift apart.
 */
export const OFFLINE_SLOWDOWN = REAL_MINUTES_PER_MONTH_OFFLINE / REAL_MINUTES_PER_MONTH_ONLINE;

/** A player is treated as online if seen within this many milliseconds. */
export const ONLINE_THRESHOLD_MS = 3 * 60 * 1000;

/**
 * Most in-game days that can accrue while away, however long the player is gone.
 *
 * One in-game month. At the offline rate that is an hour of real absence, after
 * which the world stops moving — without it, someone returning after a weekend
 * would find a financial life transformed by events they never saw, which is
 * neither fun nor educational.
 */
export const MAX_OFFLINE_DAYS = DAYS_PER_MONTH;

/**
 * Price points kept per asset.
 *
 * At a ten-second day the market steps 8,640 times per real day per asset, so an
 * unbounded PriceHistory is a genuine problem rather than a theoretical one. The
 * worker prunes to this depth, which is far more than any chart draws.
 */
export const PRICE_HISTORY_LIMIT = 1000;

// ===========================================
// PROPERTY
// ===========================================

export interface PropertyListing {
    id: string;
    name: string;
    description: string;
    price: number;
    /**
     * Finance level from which this can be bought. Every listing opens at
     * Level 3, together with the property market itself: once you can buy
     * property, you can buy any of it, and the price is the only gate.
     */
    minLevel: number;
    /** Whether this can serve as the player's primary home. */
    canBePrimary: boolean;
    /** Monthly rent if let out. Derived from RENTAL_YIELD but stated so the
     *  listing can show a number without the UI recomputing it. */
    monthlyRent: number;
    /** Annual appreciation applied by the worker. */
    appreciation: number;
}

const yieldRent = (price: number) =>
    Math.round((price * RENTAL_YIELD * (1 - VACANCY_RATE)) / 12);

export const PROPERTY_LISTINGS: PropertyListing[] = [
    {
        id: 'prop_starter_flat',
        name: 'Starter Flat',
        description: 'Two rooms above the bakery. Small, central, and yours.',
        price: 3150000,
        minLevel: 3,
        canBePrimary: true,
        monthlyRent: yieldRent(3150000),
        appreciation: 0.04,
    },
    {
        id: 'prop_townhouse',
        name: 'Riverside Townhouse',
        description: 'Three floors and a view. The EMI will be felt.',
        price: 6300000,
        minLevel: 3,
        canBePrimary: true,
        monthlyRent: yieldRent(6300000),
        appreciation: 0.045,
    },
    {
        id: 'prop_studio',
        name: 'City Studio',
        description: 'Too small to live in comfortably. Ideal to let out.',
        price: 2240000,
        minLevel: 3,
        canBePrimary: false,
        monthlyRent: yieldRent(2240000),
        appreciation: 0.035,
    },
    {
        id: 'prop_duplex',
        name: 'Suburban Duplex',
        description: 'Two units, two tenants, one mortgage.',
        price: 8400000,
        minLevel: 3,
        canBePrimary: true,
        monthlyRent: yieldRent(8400000),
        appreciation: 0.05,
    },
    {
        id: 'prop_penthouse',
        name: 'Skyline Penthouse',
        description: 'Expensive to buy, expensive to hold, excellent to own.',
        price: 19600000,
        minLevel: 3,
        canBePrimary: true,
        monthlyRent: yieldRent(19600000),
        appreciation: 0.055,
    },
    {
        id: 'prop_shopfront',
        name: 'High Street Shopfront',
        description: 'A commercial let. Higher yield, and a tenant who can leave.',
        price: 11200000,
        minLevel: 3,
        canBePrimary: false,
        monthlyRent: yieldRent(11200000),
        appreciation: 0.045,
    },
    {
        id: 'prop_student_bedsit',
        name: 'Student Bedsit',
        description: 'One room near the college. Cheap, and never empty for long.',
        price: 1750000,
        minLevel: 3,
        canBePrimary: false,
        monthlyRent: yieldRent(1750000),
        appreciation: 0.03,
    },
    {
        id: 'prop_garden_cottage',
        name: 'Garden Cottage',
        description: 'Small, quiet, with a garden you will actually use.',
        price: 4200000,
        minLevel: 3,
        canBePrimary: true,
        monthlyRent: yieldRent(4200000),
        appreciation: 0.04,
    },
    {
        id: 'prop_downtown_loft',
        name: 'Downtown Loft',
        description: 'Open plan, high ceilings, five minutes from everything.',
        price: 5600000,
        minLevel: 3,
        canBePrimary: true,
        monthlyRent: yieldRent(5600000),
        appreciation: 0.045,
    },
    {
        id: 'prop_cafe_unit',
        name: 'Corner Café Unit',
        description: 'A small commercial let on a busy corner.',
        price: 7000000,
        minLevel: 3,
        canBePrimary: false,
        monthlyRent: yieldRent(7000000),
        appreciation: 0.04,
    },
    {
        id: 'prop_lakeside_bungalow',
        name: 'Lakeside Bungalow',
        description: 'Single storey, water view, room for a family.',
        price: 8400000,
        minLevel: 3,
        canBePrimary: true,
        monthlyRent: yieldRent(8400000),
        appreciation: 0.045,
    },
    {
        id: 'prop_twin_townhouses',
        name: 'Twin Townhouses',
        description: 'Two homes side by side: live in one, let the other, or let both.',
        price: 15000000,
        minLevel: 3,
        canBePrimary: true,
        monthlyRent: yieldRent(15000000),
        appreciation: 0.05,
    },
    {
        id: 'prop_beach_villa',
        name: 'Beach Villa',
        description: 'On the sand, with the sea at the bottom of the garden.',
        price: 24500000,
        minLevel: 3,
        canBePrimary: true,
        monthlyRent: yieldRent(24500000),
        appreciation: 0.055,
    },
    {
        id: 'prop_office_floor',
        name: 'Office Floor',
        description: 'A whole floor of a city office block, let to businesses.',
        price: 28000000,
        minLevel: 3,
        canBePrimary: false,
        monthlyRent: yieldRent(28000000),
        appreciation: 0.05,
    },
    {
        id: 'prop_hillside_mansion',
        name: 'Hillside Mansion',
        description: 'Gates, a long drive and a view over the whole city.',
        price: 42000000,
        minLevel: 3,
        canBePrimary: true,
        monthlyRent: yieldRent(42000000),
        appreciation: 0.06,
    },
];

export const PROPERTY_BY_ID: Record<string, PropertyListing> = PROPERTY_LISTINGS.reduce(
    (acc, p) => {
        acc[p.id] = p;
        return acc;
    },
    {} as Record<string, PropertyListing>
);

export function propertiesAvailableAt(financeLevel: number): PropertyListing[] {
    return PROPERTY_LISTINGS.filter((p) => p.minLevel <= financeLevel);
}
