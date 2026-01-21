// ===========================================
// COMMON TYPES
// ===========================================

export type UserRole = 'child' | 'parent';

export type AgeBracket = '8-11' | '12-14' | '15-17' | '18+';

export type RiskLevel = 'low' | 'medium' | 'high';

export type EventSeverity = 'minor' | 'moderate' | 'major' | 'catastrophic';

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
    category: 'stock' | 'fd';
    quantity: number;
    avgPrice: number;
    currentPrice: number;
    currentValue: number;
    profitLoss: number;
    profitLossPercent: number;
    riskLevel: RiskLevel;
    // FD specific
    principal?: number;
    maturityDate?: string;
    apy?: number;
    isMatured?: boolean;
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
