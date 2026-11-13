// ===========================================
// GAME CONSTANTS
// ===========================================

/** Paid once, the first time the first-run tutorial is finished. Replays pay nothing. */
export const TUTORIAL_REWARD = { gems: 10, xp: 50 } as const;

/** Upper bound on GameState.tutorialStep; the client's step list must stay under it. */
export const TUTORIAL_MAX_STEP = 50;

export const GAME_CONFIG = {
    // Progression
    MAX_LEVEL: 10,
    HEARTS_PER_DAY: 7,
    QUIZ_QUESTIONS_PER_DAY: 4,

    // Compliance
    COPPA_AGE: 13,

    // Starting values (in coins - smallest unit)
    STARTING_CASH: 700000,           // 7,000.00
    STARTING_MONTHLY_INCOME: 280000, // 2,800.00: the Cashier's salary (DEFAULT_CAREER_ID)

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
    QUIZ_BASE_REWARD: 3500,          // 35.00 per correct answer (old daily quiz; unused)
    QUIZ_STREAK_BONUS: 700,          // 7.00 per streak day (unused)
    QUIZ_RESEARCH_BOOST_MAX: 0.05,   // Max 5% stock research boost

    // Investment constraints
    MIN_INVESTMENT: 7000,            // 70.00 minimum
    MAX_FRACTIONAL_SHARES: 4,        // Decimal places for fractional shares
    FD_MIN_TERM_MONTHS: 1,
    FD_MAX_TERM_MONTHS: 60,

    // Emergency loan (anti-lockout)
    EMERGENCY_LOAN_MAX: 350000,      // 3,500.00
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
        category: 'stock' as const,
        unlockLevel: 1,       // Available from start
    },
    {
        symbol: 'BYTE',
        name: 'ByteForge Systems',
        description: 'Cloud computing and data center infrastructure company with strong growth.',
        initialPrice: 45000,  // 450.00 coins
        drift: 0.15,
        volatility: 0.35,
        riskLevel: 'high' as const,
        category: 'stock' as const,
        unlockLevel: 1,
    },
    {
        symbol: 'CRFT',
        name: 'CraftWorks Studios',
        description: 'Entertainment and gaming content creator with viral hits.',
        initialPrice: 22000,  // 220.00 coins
        drift: 0.14,
        volatility: 0.40,
        riskLevel: 'high' as const,
        category: 'stock' as const,
        unlockLevel: 2,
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
        category: 'stock' as const,
        unlockLevel: 1,
    },
    {
        symbol: 'SOLR',
        name: 'SolarPeak Energy',
        description: 'Renewable energy company focused on solar power solutions.',
        initialPrice: 12000,  // 120.00 coins
        drift: 0.10,
        volatility: 0.28,
        riskLevel: 'medium' as const,
        category: 'stock' as const,
        unlockLevel: 2,
    },
    {
        symbol: 'MEDR',
        name: 'MedReach Healthcare',
        description: 'Healthcare technology and telemedicine services expanding globally.',
        initialPrice: 32000,  // 320.00 coins
        drift: 0.09,
        volatility: 0.20,
        riskLevel: 'medium' as const,
        category: 'stock' as const,
        unlockLevel: 1,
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
        category: 'stock' as const,
        unlockLevel: 1,
    },
    {
        symbol: 'LOGX',
        name: 'LogiMax Shipping',
        description: 'Global logistics and supply chain management - stable industry leader.',
        initialPrice: 18000,  // 180.00 coins
        drift: 0.07,
        volatility: 0.15,
        riskLevel: 'low' as const,
        category: 'stock' as const,
        unlockLevel: 1,
    },
    {
        symbol: 'UTIL',
        name: 'UtilityFirst Services',
        description: 'Electric and water utilities provider - reliable and predictable returns.',
        initialPrice: 28000,  // 280.00 coins
        drift: 0.05,
        volatility: 0.12,
        riskLevel: 'low' as const,
        category: 'stock' as const,
        unlockLevel: 1,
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
        category: 'stock' as const,
        unlockLevel: 3,
    },
    {
        symbol: 'RETL',
        name: 'RetailMart Stores',
        description: 'Brick-and-mortar retail chain facing online competition.',
        initialPrice: 11000,  // 110.00 coins
        drift: -0.05,         // -5% annual decline
        volatility: 0.30,
        riskLevel: 'medium' as const,
        category: 'stock' as const,
        unlockLevel: 2,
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
        category: 'stock' as const,
        unlockLevel: 4,
    },
    {
        symbol: 'BIOT',
        name: 'BioGenesis Labs',
        description: 'Biotech research company - high potential but risky clinical trials.',
        initialPrice: 19000,  // 190.00 coins
        drift: 0.02,
        volatility: 0.50,
        riskLevel: 'high' as const,
        category: 'stock' as const,
        unlockLevel: 3,
    },
    {
        symbol: 'TRVL',
        name: 'TravelWings Airlines',
        description: 'Airline company with seasonal fluctuations and market uncertainty.',
        initialPrice: 14000,  // 140.00 coins
        drift: -0.02,
        volatility: 0.35,
        riskLevel: 'medium' as const,
        category: 'stock' as const,
        unlockLevel: 2,
    },
    {
        symbol: 'AUTO',
        name: 'AutoDrive Motors',
        description: 'Traditional automaker transitioning to electric vehicles.',
        initialPrice: 24000,  // 240.00 coins
        drift: 0.01,
        volatility: 0.28,
        riskLevel: 'medium' as const,
        category: 'stock' as const,
        unlockLevel: 2,
    },
] as const;

// ===========================================
// GOLD & PRECIOUS METALS
// ===========================================

export const GOLD_ASSETS = [
    {
        symbol: 'OIL',
        name: 'Crude Oil',
        initialPrice: 7800,
        drift: 0.03,
        volatility: 0.34,
        riskLevel: 'high' as const,
        description: 'Moves on events nobody can forecast. Produces no profit of its own.',
    },
    {
        symbol: 'GOLD',
        name: 'Physical Gold',
        description: 'Pure gold bullion - a traditional store of value and hedge against inflation.',
        initialPrice: 180000,  // 1800.00 coins per unit
        drift: 0.04,           // 4% expected annual return
        volatility: 0.15,      // 15% volatility - lower than stocks
        riskLevel: 'low' as const,
        category: 'commodity' as const,
        unlockLevel: 3,
    },
    {
        symbol: 'GLDM',
        name: 'Gold Mining Corp',
        description: 'Gold mining company stocks - higher risk/reward than physical gold.',
        initialPrice: 42000,   // 420.00 coins
        drift: 0.07,
        volatility: 0.30,
        riskLevel: 'medium' as const,
        category: 'commodity' as const,
        unlockLevel: 4,
    },
    {
        symbol: 'SLVR',
        name: 'Silver Reserves',
        description: 'Silver commodity - industrial and investment metal with higher volatility.',
        initialPrice: 22000,   // 220.00 coins per unit
        drift: 0.05,
        volatility: 0.25,
        riskLevel: 'medium' as const,
        category: 'commodity' as const,
        unlockLevel: 5,
    },
] as const;

// ===========================================
// CRYPTOCURRENCY (Fictional)
// ===========================================

export const CRYPTO_ASSETS = [
    {
        symbol: 'COINX',
        name: 'CoinX Digital',
        description: 'Leading digital currency with high volatility - potential for big gains or losses.',
        initialPrice: 58000,   // 580.00 coins
        drift: 0.08,           // 8% expected but highly volatile
        volatility: 0.70,      // 70% volatility - very risky!
        riskLevel: 'high' as const,
        category: 'crypto' as const,
        unlockLevel: 5,
    },
    {
        symbol: 'ETHX',
        name: 'EtherX Network',
        description: 'Smart contract platform cryptocurrency - volatile but innovative technology.',
        initialPrice: 35000,   // 350.00 coins
        drift: 0.10,
        volatility: 0.75,      // Even more volatile
        riskLevel: 'high' as const,
        category: 'crypto' as const,
        unlockLevel: 6,
    },
    {
        symbol: 'STBLC',
        name: 'StableCoin Plus',
        description: 'A more stable digital currency pegged to real assets - lower risk crypto option.',
        initialPrice: 10000,   // 100.00 coins
        drift: 0.03,
        volatility: 0.10,      // Much lower volatility
        riskLevel: 'low' as const,
        category: 'crypto' as const,
        unlockLevel: 4,
    },
] as const;

// ===========================================
// BONDS & FIXED INCOME
// ===========================================

export const BOND_ASSETS = [
    {
        symbol: 'GOVB',
        name: 'Government Bonds',
        description: 'Safe government-backed bonds with guaranteed returns - perfect for capital preservation.',
        initialPrice: 100000,  // 1000.00 coins per bond
        drift: 0.03,           // 3% return
        volatility: 0.05,      // Very low volatility
        riskLevel: 'low' as const,
        category: 'bond' as const,
        unlockLevel: 2,
    },
    {
        symbol: 'CORPB',
        name: 'Corporate Bonds',
        description: 'Bonds issued by corporations - higher returns than government bonds with slightly more risk.',
        initialPrice: 95000,   // 950.00 coins per bond
        drift: 0.05,
        volatility: 0.10,
        riskLevel: 'low' as const,
        category: 'bond' as const,
        unlockLevel: 3,
    },
] as const;

// ===========================================
// MUTUAL FUNDS
// ===========================================

export const MUTUAL_FUND_ASSETS = [
    {
        symbol: 'BALMF',
        name: 'Balanced Growth Fund',
        description: 'Diversified fund with mix of stocks and bonds - balanced risk and return.',
        initialPrice: 50000,   // 500.00 coins per unit
        drift: 0.08,
        volatility: 0.18,
        riskLevel: 'medium' as const,
        category: 'mutual_fund' as const,
        unlockLevel: 4,
        managementFee: 0.015,  // 1.5% annual fee
    },
    {
        symbol: 'TECHMF',
        name: 'Tech Sector Fund',
        description: 'Fund focused on technology stocks - higher growth potential with more risk.',
        initialPrice: 65000,   // 650.00 coins per unit
        drift: 0.12,
        volatility: 0.28,
        riskLevel: 'high' as const,
        category: 'mutual_fund' as const,
        unlockLevel: 5,
        managementFee: 0.020,  // 2% annual fee
    },
    {
        symbol: 'INCMF',
        name: 'Income Generation Fund',
        description: 'Conservative fund focused on dividend-paying stocks and bonds for steady income.',
        initialPrice: 40000,   // 400.00 coins per unit
        drift: 0.06,
        volatility: 0.12,
        riskLevel: 'low' as const,
        category: 'mutual_fund' as const,
        unlockLevel: 3,
        managementFee: 0.012,  // 1.2% annual fee
    },
] as const;

// ===========================================
// FIXED DEPOSIT OPTIONS
// ===========================================

// ===========================================
// INDEX FUNDS (Level 5 — the first thing a player should buy)
// ===========================================

// An index fund is one purchase spread across a whole market, so its drift sits
// near the market average and its volatility well below any single company in
// STOCKS. That contrast is the Level 5 lesson, and it only lands if the numbers
// actually reflect it.
export const INDEX_FUND_ASSETS = [
    {
        symbol: 'CITY500',
        name: 'City 500 Index Fund',
        initialPrice: 12000,
        drift: 0.09,
        volatility: 0.15,
        riskLevel: 'medium' as const,
        managementFee: 0.001,
        description: 'Every large company in the city, in one holding. Boring by design.',
    },
    {
        symbol: 'GLOBIX',
        name: 'Global Index Fund',
        initialPrice: 9500,
        drift: 0.08,
        volatility: 0.14,
        riskLevel: 'medium' as const,
        managementFee: 0.0015,
        description: 'Spread across many markets, so no single economy decides your year.',
    },
    {
        symbol: 'SMLCAP',
        name: 'Small Company Index',
        initialPrice: 6800,
        drift: 0.11,
        volatility: 0.24,
        riskLevel: 'high' as const,
        managementFee: 0.002,
        description: 'Smaller companies. More room to grow, and a much bumpier ride.',
    },
] as const;

export const FD_OPTIONS = [
    {
        symbol: 'FD_3M',
        name: 'Short-Term Savings (3 Months)',
        termMonths: 3,
        apy: 0.04,  // 4% annual
        minAmount: 35000,
        riskLevel: 'low' as const,
    },
    {
        symbol: 'FD_6M',
        name: 'Standard Savings (6 Months)',
        termMonths: 6,
        apy: 0.05,  // 5% annual
        minAmount: 35000,
        riskLevel: 'low' as const,
    },
    {
        symbol: 'FD_12M',
        name: 'Growth Savings (12 Months)',
        termMonths: 12,
        apy: 0.065, // 6.5% annual
        minAmount: 70000,
        riskLevel: 'low' as const,
    },
    {
        symbol: 'FD_24M',
        name: 'Long-Term Growth (24 Months)',
        termMonths: 24,
        apy: 0.075, // 7.5% annual
        minAmount: 140000,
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
        impactMin: 35000,
        impactMax: 140000,
        isNegative: true,
        tags: ['expense', 'vehicle'],
    },
    {
        name: 'medical_expense',
        description: '🏥 You had an unexpected visit to the doctor. While you\'re feeling better now, there are medical bills that need to be paid.',
        monthlyProbability: 0.03,
        severity: 'moderate' as const,
        impactType: 'normal' as const,
        impactMean: 105000,
        impactStdDev: 35000,
        isNegative: true,
        tags: ['expense', 'health'],
    },
    {
        name: 'device_repair',
        description: '📱 Oops! Your phone screen cracked when you dropped it, or your laptop is running very slowly and needs repairs to work properly again.',
        monthlyProbability: 0.08,
        severity: 'minor' as const,
        impactType: 'uniform' as const,
        impactMin: 14000,
        impactMax: 56000,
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
        impactMin: 56000,
        impactMax: 175000,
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
        impactMin: 70000,
        impactMax: 210000,
        isNegative: false,
        tags: ['income', 'bonus'],
    },
    {
        name: 'gift_money',
        description: '🎁 A family member remembered you! They sent a thoughtful gift of money for your birthday, a holiday, or just because they care.',
        monthlyProbability: 0.03,
        severity: 'minor' as const,
        impactType: 'uniform' as const,
        impactMin: 14000,
        impactMax: 70000,
        isNegative: false,
        tags: ['income', 'gift'],
    },
    {
        name: 'side_gig_success',
        description: '💼 Your side project is taking off! Whether it\'s selling crafts, tutoring, or freelancing, your extra effort earned you some nice coins.',
        monthlyProbability: 0.04,
        severity: 'minor' as const,
        impactType: 'uniform' as const,
        impactMin: 35000,
        impactMax: 105000,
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
// MACRO-ECONOMIC EVENTS (Affect entire market)
// ===========================================

// ===========================================
// MARKET SENTIMENT THRESHOLDS
// ===========================================

// ===========================================
// SHOP ITEMS
// ===========================================

export const SHOP_ITEMS = [
    // Avatars
    { name: 'Basic Avatar', category: 'avatar', price: 0, xpReward: 0, minLevel: 1 },
    { name: 'Sporty Avatar', category: 'avatar', price: 35000, xpReward: 50, minLevel: 2 },
    { name: 'Tech Avatar', category: 'avatar', price: 70000, xpReward: 100, minLevel: 3 },
    { name: 'Explorer Avatar', category: 'avatar', price: 140000, xpReward: 150, minLevel: 5 },
    { name: 'Legendary Avatar', category: 'avatar', price: 350000, xpReward: 300, minLevel: 8 },

    // Accessories
    { name: 'Cool Sunglasses', category: 'accessory', price: 14000, xpReward: 20, minLevel: 1 },
    { name: 'Finance Hat', category: 'accessory', price: 21000, xpReward: 30, minLevel: 2 },
    { name: 'Golden Watch', category: 'accessory', price: 105000, xpReward: 100, minLevel: 4 },

    // Backgrounds
    { name: 'City Skyline', category: 'background', price: 56000, xpReward: 50, minLevel: 2 },
    { name: 'Mountain View', category: 'background', price: 56000, xpReward: 50, minLevel: 2 },
    { name: 'Space Station', category: 'background', price: 175000, xpReward: 150, minLevel: 6 },

    // Badges
    { name: 'Saver Badge', category: 'badge', price: 35000, xpReward: 75, minLevel: 3 },
    { name: 'Investor Badge', category: 'badge', price: 70000, xpReward: 100, minLevel: 4 },
    { name: 'Master Trader Badge', category: 'badge', price: 210000, xpReward: 200, minLevel: 7 },

    // Properties (unlock passive income). Every tier is priced at roughly a
    // 25-month payback, so a bigger property is a bigger commitment rather than a
    // better deal -- the choice is about whether you can afford to tie the money
    // up, which is the lesson worth teaching.
    { name: 'Lemonade Stand', category: 'property', price: 175000, xpReward: 200, minLevel: 3, passiveIncome: 7000 },
    { name: 'Small Shop', category: 'property', price: 525000, xpReward: 400, minLevel: 5, passiveIncome: 21000 },
    { name: 'Rental Property', category: 'property', price: 1400000, xpReward: 800, minLevel: 8, passiveIncome: 56000 },
    { name: 'Duplex House', category: 'property', price: 3500000, xpReward: 1200, minLevel: 9, passiveIncome: 140000 },
    { name: 'Apartment Block', category: 'property', price: 8400000, xpReward: 2000, minLevel: 10, passiveIncome: 336000 },
    { name: 'Office Tower', category: 'property', price: 21000000, xpReward: 3500, minLevel: 10, passiveIncome: 840000 },

    // ---- Gem-priced premium stock ------------------------------------------
    // Gems come from achievements and quiz streaks rather than the market, so
    // these are rewards for learning that coins cannot simply buy.
    { name: 'Golden Aura', category: 'accessory', price: 60, currency: 'gems', xpReward: 0, minLevel: 1 },
    { name: 'Diamond Crown', category: 'accessory', price: 120, currency: 'gems', xpReward: 0, minLevel: 3 },
    { name: 'Neon Skyline', category: 'background', price: 80, currency: 'gems', xpReward: 0, minLevel: 2 },
    { name: 'Founder Badge', category: 'badge', price: 100, currency: 'gems', xpReward: 0, minLevel: 1 },
    { name: 'Beachfront Villa', category: 'property', price: 350, currency: 'gems', xpReward: 500, minLevel: 7, passiveIncome: 210000 },
    { name: 'Skyline Penthouse', category: 'property', price: 600, currency: 'gems', xpReward: 900, minLevel: 9, passiveIncome: 420000 },
] as const;
// ===========================================
// LEARNING CENTER CONTENT
// ===========================================

