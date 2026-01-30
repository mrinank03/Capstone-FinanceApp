// ===========================================
// GAME CONSTANTS
// ===========================================

export const GAME_CONFIG = {
    // Progression
    MAX_LEVEL: 10,
    HEARTS_PER_DAY: 7,
    QUIZ_QUESTIONS_PER_DAY: 4,

    // Compliance
    COPPA_AGE: 13,

    // Starting values (in coins - smallest unit)
    STARTING_CASH: 100000,           // 1000.00 coins
    STARTING_MONTHLY_INCOME: 30000,  // 300.00 coins

    // Level formula weights
    LEVEL_WEIGHTS: {
        NET_WORTH: 0.45,
        SAVINGS_RATE: 0.25,
        DIVERSIFICATION: 0.15,
        ENGAGEMENT: 0.15,
    },

    // Savings targets
    TARGET_SAVINGS_RATE: 0.30,       // 30% considered good
    TARGET_EMERGENCY_MONTHS: 3,

    // Quiz rewards
    QUIZ_BASE_REWARD: 500,           // 5.00 coins per correct answer
    QUIZ_STREAK_BONUS: 100,          // 1.00 coin per streak day
    QUIZ_RESEARCH_BOOST_MAX: 0.05,   // Max 5% stock research boost

    // Investment constraints
    MIN_INVESTMENT: 1000,            // 10.00 coins minimum
    MAX_FRACTIONAL_SHARES: 4,        // Decimal places for fractional shares
    FD_MIN_TERM_MONTHS: 1,
    FD_MAX_TERM_MONTHS: 60,

    // Emergency loan (anti-lockout)
    EMERGENCY_LOAN_MAX: 50000,       // 500.00 coins
    EMERGENCY_LOAN_PENALTY_RATE: 0.10, // 10% penalty

    // Sell during crash fee (anti-exploit)
    PANIC_SELL_THRESHOLD: 0.20,      // 20% drop in 7 days
    PANIC_SELL_FEE_RATE: 0.02,       // 2% fee
} as const;

// ===========================================
// FICTIONAL STOCKS
// ===========================================

export const STOCKS = [
    // High-growth tech (mostly up)
    {
        symbol: 'NOVA',
        name: 'NovaTech Industries',
        description: 'A leading technology company specializing in innovative software solutions and AI.',
        initialPrice: 25000,  // 250.00 coins
        drift: 0.12,          // 12% expected annual return
        volatility: 0.30,     // 30% annual volatility
        riskLevel: 'high' as const,
    },
    {
        symbol: 'BYTE',
        name: 'ByteForge Systems',
        description: 'Cloud computing and data center infrastructure company with strong growth.',
        initialPrice: 45000,  // 450.00 coins
        drift: 0.15,
        volatility: 0.35,
        riskLevel: 'high' as const,
    },
    {
        symbol: 'CRFT',
        name: 'CraftWorks Studios',
        description: 'Entertainment and gaming content creator with viral hits.',
        initialPrice: 22000,  // 220.00 coins
        drift: 0.14,
        volatility: 0.40,
        riskLevel: 'high' as const,
    },

    // Stable growth (medium risk, up)
    {
        symbol: 'AQUA',
        name: 'AquaDynamics Corp',
        description: 'Sustainable water technology and environmental solutions provider.',
        initialPrice: 15000,  // 150.00 coins
        drift: 0.08,
        volatility: 0.22,
        riskLevel: 'medium' as const,
    },
    {
        symbol: 'SOLR',
        name: 'SolarPeak Energy',
        description: 'Renewable energy company focused on solar power solutions.',
        initialPrice: 12000,  // 120.00 coins
        drift: 0.10,
        volatility: 0.28,
        riskLevel: 'medium' as const,
    },
    {
        symbol: 'MEDR',
        name: 'MedReach Healthcare',
        description: 'Healthcare technology and telemedicine services expanding globally.',
        initialPrice: 32000,  // 320.00 coins
        drift: 0.09,
        volatility: 0.20,
        riskLevel: 'medium' as const,
    },

    // Stable/slow growth (low risk)
    {
        symbol: 'GRNZ',
        name: 'GreenHorizon Foods',
        description: 'Organic food production and sustainable agriculture with steady demand.',
        initialPrice: 8000,   // 80.00 coins
        drift: 0.06,
        volatility: 0.18,
        riskLevel: 'low' as const,
    },
    {
        symbol: 'LOGX',
        name: 'LogiMax Shipping',
        description: 'Global logistics and supply chain management - stable industry leader.',
        initialPrice: 18000,  // 180.00 coins
        drift: 0.07,
        volatility: 0.15,
        riskLevel: 'low' as const,
    },
    {
        symbol: 'UTIL',
        name: 'UtilityFirst Services',
        description: 'Electric and water utilities provider - reliable and predictable returns.',
        initialPrice: 28000,  // 280.00 coins
        drift: 0.05,
        volatility: 0.12,
        riskLevel: 'low' as const,
    },

    // Declining stocks (negative drift - realistic market)
    {
        symbol: 'PRNT',
        name: 'PrintMedia Corp',
        description: 'Traditional print media company struggling with digital transition.',
        initialPrice: 16000,  // 160.00 coins
        drift: -0.08,         // -8% annual decline
        volatility: 0.25,
        riskLevel: 'high' as const,
    },
    {
        symbol: 'RETL',
        name: 'RetailMart Stores',
        description: 'Brick-and-mortar retail chain facing online competition.',
        initialPrice: 11000,  // 110.00 coins
        drift: -0.05,         // -5% annual decline
        volatility: 0.30,
        riskLevel: 'medium' as const,
    },

    // Volatile/uncertain (could go either way)
    {
        symbol: 'CRYP',
        name: 'CryptoVault Tech',
        description: 'Cryptocurrency and blockchain technology - highly volatile and speculative.',
        initialPrice: 35000,  // 350.00 coins
        drift: 0.03,          // Small positive but very volatile
        volatility: 0.60,     // Extreme volatility
        riskLevel: 'high' as const,
    },
    {
        symbol: 'BIOT',
        name: 'BioGenesis Labs',
        description: 'Biotech research company - high potential but risky clinical trials.',
        initialPrice: 19000,  // 190.00 coins
        drift: 0.02,
        volatility: 0.50,
        riskLevel: 'high' as const,
    },
    {
        symbol: 'TRVL',
        name: 'TravelWings Airlines',
        description: 'Airline company with seasonal fluctuations and market uncertainty.',
        initialPrice: 14000,  // 140.00 coins
        drift: -0.02,
        volatility: 0.35,
        riskLevel: 'medium' as const,
    },
    {
        symbol: 'AUTO',
        name: 'AutoDrive Motors',
        description: 'Traditional automaker transitioning to electric vehicles.',
        initialPrice: 24000,  // 240.00 coins
        drift: 0.01,
        volatility: 0.28,
        riskLevel: 'medium' as const,
    },
] as const;

// ===========================================
// FIXED DEPOSIT OPTIONS
// ===========================================

export const FD_OPTIONS = [
    {
        symbol: 'FD_3M',
        name: 'Short-Term Savings (3 Months)',
        termMonths: 3,
        apy: 0.04,  // 4% annual
        minAmount: 5000,
        riskLevel: 'low' as const,
    },
    {
        symbol: 'FD_6M',
        name: 'Standard Savings (6 Months)',
        termMonths: 6,
        apy: 0.05,  // 5% annual
        minAmount: 5000,
        riskLevel: 'low' as const,
    },
    {
        symbol: 'FD_12M',
        name: 'Growth Savings (12 Months)',
        termMonths: 12,
        apy: 0.065, // 6.5% annual
        minAmount: 10000,
        riskLevel: 'low' as const,
    },
    {
        symbol: 'FD_24M',
        name: 'Long-Term Growth (24 Months)',
        termMonths: 24,
        apy: 0.075, // 7.5% annual
        minAmount: 20000,
        riskLevel: 'low' as const,
    },
] as const;

// ===========================================
// RANDOM EVENTS
// ===========================================

export const EVENTS = [
    // Negative events
    {
        name: 'car_breakdown',
        description: '🚗 Oh no! Your car made a strange noise and won\'t start. The mechanic says it needs new parts to get back on the road safely.',
        monthlyProbability: 0.05,
        severity: 'moderate' as const,
        impactType: 'uniform' as const,
        impactMin: 5000,
        impactMax: 20000,
        isNegative: true,
        tags: ['expense', 'vehicle'],
    },
    {
        name: 'medical_expense',
        description: '🏥 You had an unexpected visit to the doctor. While you\'re feeling better now, there are medical bills that need to be paid.',
        monthlyProbability: 0.03,
        severity: 'moderate' as const,
        impactType: 'normal' as const,
        impactMean: 15000,
        impactStdDev: 5000,
        isNegative: true,
        tags: ['expense', 'health'],
    },
    {
        name: 'device_repair',
        description: '📱 Oops! Your phone screen cracked when you dropped it, or your laptop is running very slowly and needs repairs to work properly again.',
        monthlyProbability: 0.08,
        severity: 'minor' as const,
        impactType: 'uniform' as const,
        impactMin: 2000,
        impactMax: 8000,
        isNegative: true,
        tags: ['expense', 'tech'],
    },
    {
        name: 'scam_attempt',
        description: '😓 You fell for a deal that seemed too good to be true - and it was! A lesson learned about being careful with money decisions.',
        monthlyProbability: 0.01,
        severity: 'major' as const,
        impactType: 'percentage' as const,
        impactPercentage: 0.15, // 15% of risky assets
        isNegative: true,
        tags: ['loss', 'scam', 'lesson'],
    },
    {
        name: 'home_repair',
        description: '🏠 Something broke at home! The plumbing is leaking, a window cracked, or the heater stopped working. Time to call a repair person.',
        monthlyProbability: 0.04,
        severity: 'moderate' as const,
        impactType: 'uniform' as const,
        impactMin: 8000,
        impactMax: 25000,
        isNegative: true,
        tags: ['expense', 'home'],
    },

    // Positive events
    {
        name: 'bonus_received',
        description: '🎉 Great news! You did such amazing work that you received a surprise bonus! Your hard work is paying off.',
        monthlyProbability: 0.02,
        severity: 'moderate' as const,
        impactType: 'uniform' as const,
        impactMin: 10000,
        impactMax: 30000,
        isNegative: false,
        tags: ['income', 'bonus'],
    },
    {
        name: 'gift_money',
        description: '🎁 A family member remembered you! They sent a thoughtful gift of money for your birthday, a holiday, or just because they care.',
        monthlyProbability: 0.03,
        severity: 'minor' as const,
        impactType: 'uniform' as const,
        impactMin: 2000,
        impactMax: 10000,
        isNegative: false,
        tags: ['income', 'gift'],
    },
    {
        name: 'side_gig_success',
        description: '💼 Your side project is taking off! Whether it\'s selling crafts, tutoring, or freelancing, your extra effort earned you some nice coins.',
        monthlyProbability: 0.04,
        severity: 'minor' as const,
        impactType: 'uniform' as const,
        impactMin: 5000,
        impactMax: 15000,
        isNegative: false,
        tags: ['income', 'work'],
    },
    {
        name: 'market_opportunity',
        description: '📈 You spotted a great investment opportunity! Market conditions are favorable, and your smart research is about to pay off.',
        monthlyProbability: 0.02,
        severity: 'minor' as const,
        impactType: 'fixed' as const,
        impactMin: 0, // This affects investment returns, not direct cash
        isNegative: false,
        tags: ['investment', 'opportunity'],
    },
] as const;

// ===========================================
// SHOP ITEMS
// ===========================================

export const SHOP_ITEMS = [
    // Avatars
    { name: 'Basic Avatar', category: 'avatar', price: 0, xpReward: 0, minLevel: 1 },
    { name: 'Sporty Avatar', category: 'avatar', price: 5000, xpReward: 50, minLevel: 2 },
    { name: 'Tech Avatar', category: 'avatar', price: 10000, xpReward: 100, minLevel: 3 },
    { name: 'Explorer Avatar', category: 'avatar', price: 20000, xpReward: 150, minLevel: 5 },
    { name: 'Legendary Avatar', category: 'avatar', price: 50000, xpReward: 300, minLevel: 8 },

    // Accessories
    { name: 'Cool Sunglasses', category: 'accessory', price: 2000, xpReward: 20, minLevel: 1 },
    { name: 'Finance Hat', category: 'accessory', price: 3000, xpReward: 30, minLevel: 2 },
    { name: 'Golden Watch', category: 'accessory', price: 15000, xpReward: 100, minLevel: 4 },

    // Backgrounds
    { name: 'City Skyline', category: 'background', price: 8000, xpReward: 50, minLevel: 2 },
    { name: 'Mountain View', category: 'background', price: 8000, xpReward: 50, minLevel: 2 },
    { name: 'Space Station', category: 'background', price: 25000, xpReward: 150, minLevel: 6 },

    // Badges
    { name: 'Saver Badge', category: 'badge', price: 5000, xpReward: 75, minLevel: 3 },
    { name: 'Investor Badge', category: 'badge', price: 10000, xpReward: 100, minLevel: 4 },
    { name: 'Master Trader Badge', category: 'badge', price: 30000, xpReward: 200, minLevel: 7 },

    // Properties (unlock passive income)
    { name: 'Lemonade Stand', category: 'property', price: 25000, xpReward: 200, minLevel: 3, passiveIncome: 1000 },
    { name: 'Small Shop', category: 'property', price: 75000, xpReward: 400, minLevel: 5, passiveIncome: 3000 },
    { name: 'Rental Property', category: 'property', price: 200000, xpReward: 800, minLevel: 8, passiveIncome: 8000 },
] as const;
