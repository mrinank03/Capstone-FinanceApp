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

export const FD_PRODUCT_BY_ID: Record<string, FDProduct> = FD_PRODUCTS.reduce((acc, p) => {
    acc[p.id] = p;
    return acc;
}, {} as Record<string, FDProduct>);

/**
 * Interest rate applied instead of the contracted rate when a deposit is broken
 * before maturity. Deliberately punitive, because feeling this once is the
 * entire point of the Level 2 objective.
 */
export const FD_PREMATURE_APY = 0.01;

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
        maxPrincipal: 5000000,
        description: 'The cheapest money you will ever borrow, secured against the house itself.',
    },
    {
        id: 'LOAN_AUTO',
        kind: 'auto',
        name: 'Car Loan',
        annualRate: 0.115,
        tenures: [24, 36, 60, 84],
        minDownPaymentRatio: 0.1,
        maxPrincipal: 800000,
        description: 'Shorter and dearer than a home loan, against an asset that loses value.',
    },
    {
        id: 'LOAN_PERSONAL',
        kind: 'personal',
        name: 'Personal Loan',
        annualRate: 0.165,
        tenures: [12, 24, 36],
        minDownPaymentRatio: 0,
        maxPrincipal: 300000,
        description: 'Unsecured, so the rate is high. Useful, and easy to regret.',
    },
];

/** Annual rate charged on a carried credit-card balance. */
export const CREDIT_CARD_APR = 0.36;
/** Credit limit granted when the card unlocks at Level 3. */
export const CREDIT_CARD_LIMIT = 100000;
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
 * Progressive income tax bands, applied to annual taxable income.
 *
 * Simplified on purpose: real tax codes have deductions, exemptions and regimes
 * that would bury the one idea the player needs — that only the money inside a
 * band pays that band's rate.
 */
export const INCOME_TAX_SLABS: TaxSlab[] = [
    { from: 0, to: 300000, rate: 0 },
    { from: 300000, to: 700000, rate: 0.05 },
    { from: 700000, to: 1200000, rate: 0.1 },
    { from: 1200000, to: 2000000, rate: 0.2 },
    { from: 2000000, to: null, rate: 0.3 },
];

/** Tax on realised investment profit, charged when a holding is sold. */
export const CAPITAL_GAINS_RATE = 0.15;

/**
 * Holding period, in in-game days, above which the lower long-term rate applies.
 * One in-game year at the game's day length.
 */
export const LONG_TERM_HOLDING_DAYS = 365;
export const LONG_TERM_CAPITAL_GAINS_RATE = 0.1;

/** Share of rental income that is taxable, after a standard maintenance allowance. */
export const RENTAL_TAXABLE_SHARE = 0.7;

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
    { id: 'exp_rent', name: 'Rent', amount: 9000, category: 'housing', replacedByOwnership: true },
    { id: 'exp_food', name: 'Food', amount: 6000, category: 'food' },
    { id: 'exp_transport', name: 'Transport', amount: 2500, category: 'transport' },
    { id: 'exp_utilities', name: 'Utilities', amount: 2000, category: 'utilities' },
    { id: 'exp_phone', name: 'Phone & internet', amount: 1200, category: 'other' },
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

export const SIP_MIN_AMOUNT = 5000;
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

/** Real minutes per in-game month while the player is online. */
export const REAL_MINUTES_PER_MONTH_ONLINE = 5;

/** Real minutes per in-game month while the player is away. */
export const REAL_MINUTES_PER_MONTH_OFFLINE = 60;

/** Derived day lengths, in milliseconds. Online: 10s. Offline: 2min. */
export const MS_PER_DAY_ONLINE =
    (REAL_MINUTES_PER_MONTH_ONLINE * 60 * 1000) / DAYS_PER_MONTH;
export const MS_PER_DAY_OFFLINE =
    (REAL_MINUTES_PER_MONTH_OFFLINE * 60 * 1000) / DAYS_PER_MONTH;

/** Real minutes per in-game day, kept for anything that reasons in days. */
export const REAL_MINUTES_PER_DAY_ONLINE = REAL_MINUTES_PER_MONTH_ONLINE / DAYS_PER_MONTH;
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
    /** Minimum finance level before this appears in Rex's listings. */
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
        price: 450000,
        minLevel: 3,
        canBePrimary: true,
        monthlyRent: yieldRent(450000),
        appreciation: 0.04,
    },
    {
        id: 'prop_townhouse',
        name: 'Riverside Townhouse',
        description: 'Three floors and a view. The EMI will be felt.',
        price: 900000,
        minLevel: 3,
        canBePrimary: true,
        monthlyRent: yieldRent(900000),
        appreciation: 0.045,
    },
    {
        id: 'prop_studio',
        name: 'City Studio',
        description: 'Too small to live in comfortably. Ideal to let out.',
        price: 320000,
        minLevel: 4,
        canBePrimary: false,
        monthlyRent: yieldRent(320000),
        appreciation: 0.035,
    },
    {
        id: 'prop_duplex',
        name: 'Suburban Duplex',
        description: 'Two units, two tenants, one mortgage.',
        price: 1200000,
        minLevel: 4,
        canBePrimary: true,
        monthlyRent: yieldRent(1200000),
        appreciation: 0.05,
    },
    {
        id: 'prop_penthouse',
        name: 'Skyline Penthouse',
        description: 'Expensive to buy, expensive to hold, excellent to own.',
        price: 2800000,
        minLevel: 5,
        canBePrimary: true,
        monthlyRent: yieldRent(2800000),
        appreciation: 0.055,
    },
    {
        id: 'prop_shopfront',
        name: 'High Street Shopfront',
        description: 'A commercial let. Higher yield, and a tenant who can leave.',
        price: 1600000,
        minLevel: 5,
        canBePrimary: false,
        monthlyRent: yieldRent(1600000),
        appreciation: 0.045,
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
