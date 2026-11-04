/**
 * Curriculum levels 0-7.
 *
 * This is the backbone of the game: each level introduces one area of personal
 * finance, gates the next behind a set of required objectives plus a mandatory
 * quiz, and unlocks a slice of the UI so a new player is never shown every
 * financial system at once.
 *
 * Like the achievement catalogue this lives in code rather than the database —
 * an objective is a rule evaluated against game state, not a row, so there is
 * nothing to seed and nothing to keep in sync. Only the player's *progress*
 * (which objectives are done, which quizzes are passed) is persisted, on
 * GameState.
 *
 * Note the distinction from GameState.level: that stays the XP/net-worth driven
 * number the HUD bar shows. `financeLevel` below is the curriculum position and
 * is what every feature gate keys off.
 */

export type NarratorId = 'fin' | 'benny' | 'milo' | 'rex';

/**
 * What an objective watches. The API evaluates these against real state rather
 * than trusting the client, except for `visit`/`acknowledge` kinds which are
 * genuinely UI events and are recorded when the client reports them.
 */
export type ObjectiveKind =
    | 'visit'          // player opened a place/panel
    | 'acknowledge'    // player read and dismissed an explanation
    | 'state'          // a predicate over game state (checked server-side)
    | 'action';        // a specific action was performed (checked server-side)

export interface Objective {
    id: string;
    label: string;
    /** One line shown under the label in the tracker. */
    hint: string;
    kind: ObjectiveKind;
    /** For `visit`: the overlay id. For `acknowledge`: the dialogue id. */
    target?: string;
    /** For `state`/`action`: the server-side check to run. See progression service. */
    check?: string;
    /** Optional numeric threshold the check compares against. */
    threshold?: number;
}

/** Feature ids gated by level. Keep in sync with FEATURE_UNLOCKS below. */
export type FeatureId =
    | 'savings_interest'
    | 'side_quests'
    | 'fixed_deposits'
    | 'loans'
    | 'credit_card'
    | 'property_purchase'
    | 'taxes'
    | 'rental_income'
    | 'index_funds'
    | 'mutual_funds'
    | 'commodities'
    | 'capital_gains'
    | 'equities'
    | 'debt_instruments'
    | 'sip'
    | 'sip_calculator'
    | 'portfolio_analytics'
    | 'diversification'
    | 'crypto';

export interface LevelDefinition {
    level: number;
    /** A terminal rank rather than a playable level: no objectives, no quiz. */
    isTerminal?: boolean;
    name: string;
    tagline: string;
    /** The narrator who leads this level. */
    narrator: NarratorId;
    /** Supporting narrators who also appear. */
    supporting: NarratorId[];
    /** The question the level exists to answer, shown on the level card. */
    question: string;
    concepts: string[];
    objectives: Objective[];
    /** Features that become available the moment this level is reached. */
    unlocks: FeatureId[];
    /** Buildings/overlays that become openable at this level. */
    unlocksOverlays: string[];
    /** Phone apps that appear at this level. */
    unlocksPhoneApps: string[];
    /** Reward for passing the level quiz. */
    reward: { coins: number; gems: number; xp: number };
}

export const MIN_FINANCE_LEVEL = 0;

/**
 * The highest financeLevel a player can hold.
 *
 * Levels 0-7 are played. Level 8 is a terminal rank awarded for passing the
 * Level 7 quiz — it has no objectives, no quiz and unlocks nothing, because
 * everything is already open by then. It exists so finishing the curriculum is
 * something the player visibly *holds* rather than a banner that disappears.
 */
export const MAX_FINANCE_LEVEL = 8;

/** The last level with actual content. Level 8 is the graduation rank above it. */
export const FINAL_PLAYABLE_LEVEL = 7;

/**
 * Fraction of quiz questions that must be right to pass a level gate.
 *
 * 0.8 of a five-question quiz is four correct. Failing costs nothing but the
 * retry and every question returns its explanation either way, so a demanding
 * mark makes the gate mean something without making it punishing.
 */
export const QUIZ_PASS_RATIO = 0.8;

export const LEVELS: LevelDefinition[] = [
    // ===================================================================
    {
        level: 0,
        name: 'Financial Foundations',
        tagline: 'Where your money comes from, and where it goes',
        narrator: 'fin',
        supporting: [],
        question: 'What is left after I get paid?',
        concepts: ['Income', 'Fixed expenses', 'Income tax (as a black box)', 'Savings account', 'Money available to save'],
        objectives: [
            {
                id: 'l0_find_house',
                label: 'Find your house',
                hint: 'Fin marked it on your compass. Walk over and step inside.',
                kind: 'visit',
                target: 'house',
            },
            {
                id: 'l0_visit_job',
                label: 'Go to work',
                hint: 'The Job Centre is where your salary comes from.',
                kind: 'visit',
                target: 'job_center',
            },
            {
                id: 'l0_learn_income',
                label: 'Learn what you earn',
                hint: 'Check your monthly income on the Finances app.',
                kind: 'acknowledge',
                target: 'l0_income',
            },
            {
                id: 'l0_visit_bank',
                label: 'Visit the bank',
                hint: 'Your salary lands in a savings account. Go and see it.',
                kind: 'visit',
                target: 'bank',
            },
            {
                id: 'l0_review_expenses',
                label: 'Review your fixed expenses',
                hint: 'Rent, food, transport — money that leaves every month whatever you do.',
                kind: 'acknowledge',
                target: 'l0_expenses',
            },
            {
                id: 'l0_review_tax',
                label: 'See how much tax you pay',
                hint: "You will learn how it is calculated later. For now, just see the number.",
                kind: 'acknowledge',
                target: 'l0_tax',
            },
        ],
        unlocks: [],
        unlocksOverlays: ['house', 'job_center', 'bank', 'quiz'],
        unlocksPhoneApps: ['finances', 'quests', 'jobs'],
        reward: { coins: 20000, gems: 5, xp: 50 },
    },

    // ===================================================================
    {
        level: 1,
        name: 'Savings & Banking Basics',
        tagline: 'Money that sits still still does something',
        narrator: 'benny',
        supporting: ['fin'],
        question: 'What does a savings account actually do for me?',
        concepts: ['Savings account', 'Interest rate', 'Compounding on a balance', 'Deposits and withdrawals'],
        objectives: [
            {
                id: 'l1_view_rate',
                label: 'Find your interest rate',
                hint: 'Benny will show you what the bank pays you for leaving money there.',
                kind: 'acknowledge',
                target: 'l1_rate',
            },
            {
                id: 'l1_deposit',
                label: 'Move money into savings',
                hint: 'Deposit at least 200 coins. Cash in your pocket earns nothing.',
                kind: 'action',
                check: 'savings_balance_at_least',
                threshold: 20000,
            },
            {
                id: 'l1_earn_interest',
                label: 'Earn your first interest',
                hint: 'Leave it there. Interest is credited as the days pass.',
                kind: 'state',
                check: 'has_earned_interest',
            },
            {
                id: 'l1_side_quest',
                label: 'Complete a side quest',
                hint: 'The Quests app just unlocked. Try one.',
                kind: 'state',
                check: 'side_quests_completed_at_least',
                threshold: 1,
            },
        ],
        unlocks: ['savings_interest', 'side_quests'],
        unlocksOverlays: [],
        unlocksPhoneApps: ['banking', 'news'],
        reward: { coins: 25000, gems: 5, xp: 75 },
    },

    // ===================================================================
    {
        level: 2,
        name: 'Fixed Deposits',
        tagline: 'Lock it away, get paid more — but you cannot have it back',
        narrator: 'benny',
        supporting: [],
        question: 'Why would I ever agree not to touch my own money?',
        concepts: ['Principal', 'Interest rate', 'Tenure', 'Maturity', 'Premature withdrawal', 'Penalty'],
        objectives: [
            {
                id: 'l2_view_fd_terms',
                label: 'Read the FD terms',
                hint: 'Benny explains what happens if you break one early.',
                kind: 'acknowledge',
                target: 'l2_terms',
            },
            {
                id: 'l2_open_fd',
                label: 'Open a fixed deposit',
                hint: 'Choose an amount and a tenure. This is your decision to make.',
                kind: 'action',
                check: 'has_open_fd',
            },
            {
                id: 'l2_projection',
                label: 'Check what it will be worth',
                hint: 'The maturity figure is on the deposit itself.',
                kind: 'acknowledge',
                target: 'l2_maturity',
            },
        ],
        unlocks: ['fixed_deposits'],
        unlocksOverlays: [],
        unlocksPhoneApps: [],
        reward: { coins: 30000, gems: 8, xp: 100 },
    },

    // ===================================================================
    {
        level: 3,
        name: 'Loans, Credit & EMIs',
        tagline: 'Borrowing buys you time, and time has a price',
        narrator: 'benny',
        supporting: ['rex'],
        question: 'What does borrowed money really cost me?',
        concepts: ['Loan principal', 'Interest rate', 'Tenure', 'EMI', 'Total repayment', 'Down payment', 'Credit cards', 'Affordability'],
        objectives: [
            {
                id: 'l3_view_offers',
                label: 'Compare the loan offers',
                hint: 'Same house, different tenures. Watch what happens to the total.',
                kind: 'visit',
                target: 'loans',
            },
            {
                id: 'l3_take_loan',
                label: 'Take a home loan',
                hint: 'Pick a down payment and a tenure you can actually service.',
                kind: 'action',
                check: 'has_active_loan',
            },
            {
                id: 'l3_buy_house',
                label: 'Buy your house',
                hint: 'Rex has the listings. The loan pays for it; you pay the loan.',
                kind: 'action',
                check: 'owns_primary_property',
            },
            {
                id: 'l3_pay_emi',
                label: 'Pay your first EMI',
                hint: 'It comes out automatically at the start of each in-game month.',
                kind: 'state',
                check: 'has_paid_emi',
            },
        ],
        unlocks: ['loans', 'credit_card', 'property_purchase'],
        unlocksOverlays: ['loans', 'properties', 'store', 'dealership'],
        unlocksPhoneApps: ['realestate'],
        reward: { coins: 40000, gems: 10, xp: 150 },
    },

    // ===================================================================
    {
        level: 4,
        name: 'Taxes & Rental Income',
        tagline: 'The black box opens',
        narrator: 'fin',
        supporting: ['rex'],
        question: 'Where did the rest of my salary go?',
        concepts: ['Taxable income', 'Tax slabs', 'Effective tax rate', 'Rental income', 'Tax on property income'],
        objectives: [
            {
                id: 'l4_view_tax',
                label: 'Open your tax breakdown',
                hint: 'Fin walks you through the slabs, one band at a time.',
                kind: 'visit',
                target: 'tax',
            },
            {
                id: 'l4_understand_slabs',
                label: 'Understand the slabs',
                hint: 'Only the money inside a band is taxed at that band\'s rate.',
                kind: 'acknowledge',
                target: 'l4_slabs',
            },
            {
                id: 'l4_second_property',
                label: 'Buy a second property',
                hint: 'Your primary home is where you live. This one is an asset.',
                kind: 'action',
                check: 'owns_secondary_property',
            },
            {
                id: 'l4_rent_out',
                label: 'Put it on rent',
                hint: 'Rex will find you a tenant. The rent is taxable too.',
                kind: 'action',
                check: 'has_rented_property',
            },
        ],
        unlocks: ['taxes', 'rental_income'],
        unlocksOverlays: ['tax'],
        unlocksPhoneApps: ['tax'],
        reward: { coins: 50000, gems: 10, xp: 200 },
    },

    // ===================================================================
    {
        level: 5,
        name: 'Investing Basics',
        tagline: 'Owning a slice of everything, before picking anything',
        narrator: 'milo',
        supporting: ['fin'],
        question: 'What kinds of things can I invest in?',
        concepts: ['Index funds', 'Mutual funds', 'Gold and silver', 'Oil and commodities', 'Capital gains tax'],
        objectives: [
            {
                id: 'l5_meet_milo',
                label: 'Meet Milo',
                hint: 'The market is a building, not a menu. Go and find him.',
                kind: 'visit',
                target: 'stock_market',
            },
            {
                id: 'l5_buy_index',
                label: 'Buy an index fund',
                hint: 'One purchase, hundreds of companies. Start here, not with a single stock.',
                kind: 'action',
                check: 'holds_fund',
            },
            {
                id: 'l5_buy_commodity',
                label: 'Buy a commodity',
                hint: 'Gold, silver or oil. They move differently from funds — that is the point.',
                kind: 'action',
                check: 'holds_commodity',
            },
            {
                id: 'l5_capital_gains',
                label: 'Learn about capital gains tax',
                hint: 'A profit only counts once you sell it — and then it is taxed.',
                kind: 'acknowledge',
                target: 'l5_cgt',
            },
        ],
        unlocks: ['index_funds', 'mutual_funds', 'commodities', 'capital_gains'],
        unlocksOverlays: ['stock_market', 'portfolio'],
        unlocksPhoneApps: ['stocks'],
        reward: { coins: 60000, gems: 12, xp: 250 },
    },

    // ===================================================================
    {
        level: 6,
        name: 'Equities, Debt & SIP',
        tagline: 'Different engines, different rides',
        narrator: 'milo',
        supporting: [],
        question: 'How do different investments behave, and how do I invest steadily?',
        concepts: ['Equities', 'Debt instruments', 'Risk and return', 'Investment horizon', 'SIP', 'Compounding'],
        objectives: [
            {
                id: 'l6_buy_equity',
                label: 'Buy an individual equity',
                hint: 'One company. All of its good days and all of its bad ones.',
                kind: 'action',
                check: 'holds_equity',
            },
            {
                id: 'l6_buy_debt',
                label: 'Buy a debt instrument',
                hint: 'Lower return, steadier line. Compare it against your equity.',
                kind: 'action',
                check: 'holds_debt',
            },
            {
                id: 'l6_sip_calculator',
                label: 'Use the SIP calculator',
                hint: 'Try the same monthly amount over 5 years and over 20.',
                kind: 'acknowledge',
                target: 'l6_sip_calc',
            },
            {
                id: 'l6_start_sip',
                label: 'Start a SIP',
                hint: 'A fixed amount, invested every month, without you deciding each time.',
                kind: 'action',
                check: 'has_active_sip',
            },
        ],
        unlocks: ['equities', 'debt_instruments', 'sip', 'sip_calculator'],
        unlocksOverlays: ['sip'],
        unlocksPhoneApps: [],
        reward: { coins: 75000, gems: 15, xp: 300 },
    },

    // ===================================================================
    {
        level: 7,
        name: 'Portfolio Management & Diversification',
        tagline: 'Everything you have learned, in one place',
        narrator: 'fin',
        supporting: ['milo'],
        question: 'How do I combine all of this into a sensible portfolio?',
        concepts: ['Portfolio management', 'Diversification', 'Asset allocation', 'Risk management', 'Rebalancing', 'Crypto as a high-risk asset'],
        objectives: [
            {
                id: 'l7_analytics',
                label: 'Open portfolio analytics',
                hint: 'Allocation, concentration, and what your portfolio is actually exposed to.',
                kind: 'visit',
                target: 'portfolio',
            },
            {
                id: 'l7_diversify',
                label: 'Hold four different asset classes',
                hint: 'Not four holdings — four kinds. That is what diversification means.',
                kind: 'state',
                check: 'distinct_categories_at_least',
                threshold: 4,
            },
            {
                id: 'l7_crypto_warning',
                label: 'Read the crypto risk warning',
                hint: 'Crypto is unlocked here precisely because it is the last thing you should touch.',
                kind: 'acknowledge',
                target: 'l7_crypto',
            },
            {
                id: 'l7_rebalance',
                label: 'Rebalance your portfolio',
                hint: 'Trim what has grown too large, top up what has not.',
                kind: 'state',
                check: 'top_holding_share_below',
                threshold: 50,
            },
        ],
        unlocks: ['portfolio_analytics', 'diversification', 'crypto'],
        unlocksOverlays: ['advisor'],
        unlocksPhoneApps: ['advisor'],
        reward: { coins: 100000, gems: 25, xp: 500 },
    },

    // ===================================================================
    // Terminal rank. Not a level the player works through — the reward for
    // finishing Level 7, and the state the game sits in afterwards.
    {
        level: 8,
        isTerminal: true,
        name: 'Graduated',
        tagline: 'Every level passed',
        narrator: 'fin',
        supporting: ['benny', 'milo', 'rex'],
        question: 'What do I do with all of it now?',
        concepts: [
            'Income, tax and the surplus underneath them',
            'Saving, and knowing what savings are for',
            'Borrowing, and what it costs to have something sooner',
            'Taxation as a system rather than a deduction',
            'Investing across asset classes, and why they differ',
            'A portfolio as a set of decisions that behave together',
        ],
        objectives: [],
        unlocks: [],
        unlocksOverlays: [],
        unlocksPhoneApps: [],
        reward: { coins: 0, gems: 0, xp: 0 },
    },
];

// ===========================================
// LOOKUPS
// ===========================================

export function getLevel(level: number): LevelDefinition {
    const found = LEVELS.find((l) => l.level === level);
    if (!found) {
        throw new Error(`No level definition for financeLevel ${level}`);
    }
    return found;
}

export function getObjective(objectiveId: string): { level: LevelDefinition; objective: Objective } | null {
    for (const level of LEVELS) {
        const objective = level.objectives.find((o) => o.id === objectiveId);
        if (objective) return { level, objective };
    }
    return null;
}

/** Every feature the player has access to at a given finance level. */
export function unlockedFeatures(financeLevel: number): FeatureId[] {
    return LEVELS.filter((l) => l.level <= financeLevel).flatMap((l) => l.unlocks);
}

export function hasFeature(financeLevel: number, feature: FeatureId): boolean {
    return unlockedFeatures(financeLevel).includes(feature);
}

/** The finance level at which a feature first becomes available. */
export const FEATURE_UNLOCKS: Record<FeatureId, number> = LEVELS.reduce((acc, level) => {
    for (const feature of level.unlocks) acc[feature] = level.level;
    return acc;
}, {} as Record<FeatureId, number>);

/** Overlays openable at a given level. Overlays not listed anywhere are always open. */
export function unlockedOverlays(financeLevel: number): string[] {
    return LEVELS.filter((l) => l.level <= financeLevel).flatMap((l) => l.unlocksOverlays);
}

/** Every overlay that is gated by *some* level. */
export const GATED_OVERLAYS: Record<string, number> = LEVELS.reduce((acc, level) => {
    for (const overlay of level.unlocksOverlays) {
        if (acc[overlay] === undefined) acc[overlay] = level.level;
    }
    return acc;
}, {} as Record<string, number>);

export function overlayRequiredLevel(overlayId: string): number {
    return GATED_OVERLAYS[overlayId] ?? 0;
}

/** Phone apps available at a given level, in unlock order. */
export function unlockedPhoneApps(financeLevel: number): string[] {
    return LEVELS.filter((l) => l.level <= financeLevel).flatMap((l) => l.unlocksPhoneApps);
}

export const PHONE_APP_UNLOCKS: Record<string, number> = LEVELS.reduce((acc, level) => {
    for (const app of level.unlocksPhoneApps) {
        if (acc[app] === undefined) acc[app] = level.level;
    }
    return acc;
}, {} as Record<string, number>);

// ===========================================
// ASSET ACCESS
// ===========================================

/**
 * Which asset categories the player may trade at each finance level.
 *
 * This deliberately overrides Asset.unlockLevel in the database: that column is
 * keyed to the XP level, which the player can raise just by playing, and it
 * would let someone reach crypto without ever meeting Milo. The curriculum
 * decides what you can buy.
 */
export const ASSET_CATEGORY_MIN_LEVEL: Record<string, number> = {
    fd: 2,
    index_fund: 5,
    mutual_fund: 5,
    commodity: 5,
    stock: 6,
    bond: 6,
    crypto: 7,
};

export function canTradeCategory(financeLevel: number, category: string): boolean {
    const required = ASSET_CATEGORY_MIN_LEVEL[category];
    if (required === undefined) return true;
    return financeLevel >= required;
}

/** Human-readable label for an asset category, used across the market UI. */
export const CATEGORY_LABELS: Record<string, string> = {
    fd: 'Fixed Deposit',
    index_fund: 'Index Fund',
    mutual_fund: 'Mutual Fund',
    commodity: 'Commodity',
    stock: 'Equity',
    bond: 'Debt',
    crypto: 'Crypto',
};
