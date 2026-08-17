// ===========================================
// COMMON TYPES
// ===========================================

export type UserRole = 'child' | 'parent';

/**
 * FinCraft targets 13–18 ("students"). The 8–11 bracket was removed with the
 * audience decision in docs/story-mode-design.md §16.1: rent, EMIs, layoffs,
 * credit-card interest and real scam losses are not 8-year-old material, and a
 * softened parallel track would have made both versions worse.
 */
export type AgeBracket = '12-14' | '15-17' | '18+';

export type RiskLevel = 'low' | 'medium' | 'high';

export type EventSeverity = 'minor' | 'moderate' | 'major' | 'catastrophic';

export type AssetCategory = 'stock' | 'fd' | 'commodity' | 'crypto' | 'bond' | 'mutual_fund';

export type MarketSentiment = 'strong_bull' | 'bull' | 'neutral' | 'bear' | 'strong_bear';

export type TradeType = 'day_trade' | 'swing_trade' | 'position_trade' | 'long_term';

// ===========================================
// API REQUEST/RESPONSE TYPES
// ===========================================

export interface RegisterRequest {
    email: string;
    password: string;
    displayName: string;
    role: UserRole;
    ageBracket: AgeBracket;
    parentEmail?: string;
    timezone?: string;
}

export interface LoginRequest {
    email: string;
    password: string;
}

export interface AuthResponse {
    success: boolean;
    user?: {
        id: string;
        email: string;
        displayName: string;
        role: UserRole;
        ageBracket: AgeBracket;
        consentGiven: boolean;
    };
    error?: string;
}

export interface ParentConsentRequest {
    parentId: string;
    childId: string;
    consent: boolean;
}

// ===========================================
// GAME STATE TYPES
// ===========================================

export interface GameStateResponse {
    simTime: string;
    cash: number;
    netWorth: number;
    monthlyIncome: number;
    xp: number;
    level: number;
    hearts: number;
    quizStreak: number;
    activeDays: number;
}

export interface PortfolioHolding {
    assetId: string;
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
    // Mutual fund specific
    managementFee?: number;
}

export interface PortfolioResponse {
    holdings: PortfolioHolding[];
    totalStockValue: number;
    totalFDValue: number;
    totalValue: number;
    diversificationScore: number;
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

export interface TransactionRequest {
    type: TransactionType;
    amount: number;
    description?: string;
    meta?: Record<string, unknown>;
}

export interface TransactionResponse {
    id: string;
    type: TransactionType;
    amount: number;
    balanceAfter: number;
    timestamp: string;
    description?: string;
}

// ===========================================
// INVESTMENT TYPES
// ===========================================

export interface BuyStockRequest {
    assetId: string;
    amount?: number;    // Buy by amount (coins)
    quantity?: number;  // Buy by quantity
}

export interface SellStockRequest {
    assetId: string;
    quantity: number;
}

export interface OpenFDRequest {
    fdType: string;    // e.g., 'FD_6M'
    amount: number;
}

export interface InvestmentResponse {
    success: boolean;
    investment?: PortfolioHolding;
    transaction?: TransactionResponse;
    error?: string;
}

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

export interface PriceHistoryResponse {
    assetId: string;
    symbol: string;
    data: {
        date: string;
        price: number;
    }[];
    candles?: CandleData[];
}

export interface AssetInfo {
    id: string;
    symbol: string;
    name: string;
    description?: string;
    category: AssetCategory;
    currentPrice: number;
    drift: number;
    volatility: number;
    riskLevel: RiskLevel;
    unlockLevel: number;
    isLocked: boolean;
    apy?: number;
    managementFee?: number;
}

export interface MarketOverview {
    sentiment: MarketSentiment;
    sentimentLabel: string;
    sentimentColor: string;
    avgDrift: number;
    activeEvents: ActiveMacroEventInfo[];
    topGainers: { symbol: string; changePercent: number }[];
    topLosers: { symbol: string; changePercent: number }[];
}

export interface ActiveMacroEventInfo {
    eventName: string;
    description: string;
    startDate: string;
    endDate: string;
    marketImpact: string;
    affectedCategories: string[];
    daysRemaining: number;
}

// ===========================================
// QUIZ TYPES
// ===========================================

export interface QuizQuestion {
    id: string;
    question: string;
    options: string[];
    difficulty: 'easy' | 'medium' | 'hard';
    category: string;
}

export interface QuizGenerateResponse {
    questions: QuizQuestion[];
    heartsRemaining: number;
}

export interface QuizAnswerRequest {
    answers: {
        questionId: string;
        selectedOption: number;
    }[];
}

export interface QuizAnswerResponse {
    correctCount: number;
    totalQuestions: number;
    heartsLost: number;
    heartsRemaining: number;
    rewardEarned: number;
    results: {
        questionId: string;
        isCorrect: boolean;
        correctAnswer: number;
    }[];
}

// ===========================================
// SHOP TYPES
// ===========================================

export interface ShopItemResponse {
    id: string;
    name: string;
    description: string;
    price: number;
    category: string;
    xpReward: number;
    minLevel: number;
    passiveIncome?: number;
    imageUrl?: string;
    isOwned: boolean;
    canPurchase: boolean;
}

export interface PurchaseRequest {
    itemId: string;
}

export interface PurchaseResponse {
    success: boolean;
    item?: ShopItemResponse;
    transaction?: TransactionResponse;
    xpGained: number;
    newLevel?: number;
    error?: string;
}

// ===========================================
// EVENT TYPES
// ===========================================

export interface GameEvent {
    id: string;
    name: string;
    description: string;
    severity: EventSeverity;
    impact: number;
    isNegative: boolean;
    occurredAt: string;
}

// ===========================================
// EDUCATION / LEARNING CENTER
// ===========================================

export interface LearningModule {
    id: string;
    title: string;
    description: string;
    category: 'basics' | 'trading' | 'investing' | 'market' | 'risk';
    difficulty: 'beginner' | 'intermediate' | 'advanced';
    unlockLevel: number;
    isLocked: boolean;
    content: LearningContent[];
    completionReward?: number;
}

export interface LearningContent {
    type: 'text' | 'example' | 'tip' | 'warning' | 'quiz';
    title?: string;
    content: string;
    examples?: string[];
}

export interface TradingConcept {
    id: string;
    title: string;
    definition: string;
    examples: string[];
    relatedConcepts: string[];
}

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

export interface FeedbackResponse extends StructuredFeedback {
    metricBreakdown: {
        savingsRate: number;
        diversificationScore: number;
        debtRatio: number;
        quizPerformance: number;
    };
    generatedBy: 'gemini' | 'rule-based';
    cachedAt?: string;
}

// ===========================================
// UTILITY TYPES
// ===========================================

export interface ApiError {
    success: false;
    error: string;
    code?: string;
    details?: Record<string, unknown>;
}

export interface ApiSuccess<T> {
    success: true;
    data: T;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

// ===========================================
// SIMULATION TYPES
// ===========================================

export interface TickResult {
    daysProcessed: number;
    eventsGenerated: GameEvent[];
    interestAccrued: number;
    dividendsReceived: number;
    priceChanges: {
        symbol: string;
        oldPrice: number;
        newPrice: number;
        changePercent: number;
    }[];
}
