// ===========================================
// COMMON TYPES
// ===========================================

export type AgeBracket = '8-11' | '12-14' | '15-17' | '18+';

export type RiskLevel = 'low' | 'medium' | 'high';

export type EventSeverity = 'minor' | 'moderate' | 'major' | 'catastrophic';

export type AssetCategory = 'stock' | 'fd' | 'commodity' | 'crypto' | 'bond' | 'mutual_fund' | 'index_fund';

// ===========================================
// API REQUEST/RESPONSE TYPES
// ===========================================

// ===========================================
// GAME STATE TYPES
// ===========================================

export interface PortfolioHolding {
    assetId: string;
    /** Needed to act on a specific position, e.g. closing one fixed deposit. */
    investmentId?: string;
    symbol: string;
    name: string;
    category: AssetCategory;
    quantity: number;
    avgPrice: number;
    currentPrice: number;
    currentValue: number;
    profitLoss: number;
    profitLossPercent: number;
    riskLevel: RiskLevel;
    unlockLevel?: number;
    isLocked?: boolean;
    // FD specific
    principal?: number;
    maturityDate?: string;
    apy?: number;
    isMatured?: boolean;
    /** In-game date the deposit was opened. */
    startDate?: string;
    termMonths?: number;
    /** Amount originally put in; principal is the compounded value. */
    deposited?: number;
    interestEarned?: number;
    /** What breaking it now would pay, after the early-break penalty. */
    earlyBreakPayout?: number;
    earlyBreakPenalty?: number;
    // Mutual fund specific
    managementFee?: number;
}

export interface PortfolioResponse {
    holdings: PortfolioHolding[];
    totalStockValue: number;
    totalFDValue: number;
    totalValue: number;
    diversificationScore: number;
    /** Value held in each asset category, for the allocation view at Level 7. */
    byCategory?: { category: AssetCategory; value: number; share: number }[];
}

// ===========================================
// TRANSACTION TYPES
// ===========================================

export type TransactionType =
    | 'income'
    | 'expense'
    | 'invest_buy'
    | 'invest_sell'
    | 'dividend'
    | 'interest'
    | 'fd_deposit'
    | 'fd_withdraw'
    | 'fd_maturity'
    | 'shop_purchase'
    | 'event_cost'
    | 'event_reward'
    | 'loan'
    | 'loan_repay'
    | 'fee'
    | 'refund'
    | 'quiz_reward';

// ===========================================
// INVESTMENT TYPES
// ===========================================

// ===========================================
// MARKET DATA & CHARTS
// ===========================================

export interface CandleData {
    timestamp: string;
    open: number;
    high: number;
    low: number;
    close: number;
    volume?: number;
}

// ===========================================
// QUIZ TYPES
// ===========================================

// ===========================================
// SHOP TYPES
// ===========================================

// ===========================================
// EVENT TYPES
// ===========================================

// ===========================================
// EDUCATION / LEARNING CENTER
// ===========================================

// ===========================================
// FEEDBACK / AI TYPES
// ===========================================

export interface SanitizedContext {
    userHash: string;
    ageBracket: AgeBracket;
    netWorth: number;
    cash: number;
    monthlyIncome: number;
    monthlyExpenses: number;
    savingsRate: number;
    emergencyFundMonths: number;
    portfolio: {
        asset: string;
        percent: number;
        risk: RiskLevel;
    }[];
    recentEvents: {
        type: string;
        cost?: number;
        reward?: number;
    }[];
    quizScore7dAvg: number;
    level: number;
    seed: string;
}

export interface StructuredFeedback {
    financial_health_score: number;  // 0-100
    summary_sentence: string;        // <= 120 chars
    wins: string[];                  // max 3, each <= 60 chars
    blunders: string[];              // max 3, each <= 60 chars
    actions: string[];               // 1-3 items, each <= 120 chars
    pro_tip: string;                 // <= 80 chars
}

// ===========================================
// UTILITY TYPES
// ===========================================

// ===========================================
// SIMULATION TYPES
// ===========================================

