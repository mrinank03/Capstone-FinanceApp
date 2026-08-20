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
    STARTING_MONTHLY_INCOME: 50000,  // 500.00 coins (Level 1)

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
// MACRO-ECONOMIC EVENTS (Affect entire market)
// ===========================================

export const MACRO_EVENTS = [
    // Bull Market Conditions
    {
        name: 'economic_boom',
        description: '📈 Economic Boom! The economy is thriving with strong growth, low unemployment, and high consumer confidence. Stock markets are rallying!',
        monthlyProbability: 0.015,
        severity: 'major' as const,
        durationMonths: 6,
        marketImpact: 'bull' as const,
        driftModifier: 0.15,      // +15% boost to all stock drifts
        volatilityModifier: -0.05, // Slightly lower volatility
        affectedCategories: ['stock', 'mutual_fund'] as const,
        isPositive: true,
    },
    {
        name: 'tech_innovation',
        description: '💡 Technology Breakthrough! Major innovations are driving tech sector growth and investor optimism.',
        monthlyProbability: 0.02,
        severity: 'moderate' as const,
        durationMonths: 3,
        marketImpact: 'sector_bull' as const,
        driftModifier: 0.20,
        affectedSymbols: ['NOVA', 'BYTE', 'CRFT', 'CRYP', 'ETHX', 'COINX'],
        isPositive: true,
    },
    
    // Bear Market Conditions
    {
        name: 'market_correction',
        description: '📉 Market Correction: After a long bull run, the market is correcting. Prices are dropping 10-20% as investors take profits.',
        monthlyProbability: 0.02,
        severity: 'moderate' as const,
        durationMonths: 2,
        marketImpact: 'bear' as const,
        driftModifier: -0.15,     // -15% penalty to drifts
        volatilityModifier: 0.10,  // Higher volatility
        affectedCategories: ['stock', 'mutual_fund'] as const,
        isPositive: false,
    },
    {
        name: 'recession',
        description: '🔴 Economic Recession: The economy is contracting with rising unemployment and falling consumer spending. Markets are in a downturn.',
        monthlyProbability: 0.008,
        severity: 'catastrophic' as const,
        durationMonths: 12,
        marketImpact: 'bear' as const,
        driftModifier: -0.25,     // -25% penalty
        volatilityModifier: 0.20,  // Much higher volatility
        affectedCategories: ['stock', 'mutual_fund', 'crypto'] as const,
        isPositive: false,
    },
    {
        name: 'interest_rate_hike',
        description: '💸 Central Bank Raises Interest Rates: To combat inflation, interest rates are going up. Borrowing costs increase, stocks may struggle.',
        monthlyProbability: 0.025,
        severity: 'moderate' as const,
        durationMonths: 4,
        marketImpact: 'neutral' as const,
        driftModifier: -0.08,
        volatilityModifier: 0.05,
        affectedCategories: ['stock'] as const,
        bondBoost: 0.015,         // Bonds become more attractive
        isPositive: false,
    },
    {
        name: 'interest_rate_cut',
        description: '📊 Central Bank Cuts Interest Rates: To stimulate the economy, rates are lowered. Cheaper borrowing should boost stocks!',
        monthlyProbability: 0.02,
        severity: 'moderate' as const,
        durationMonths: 4,
        marketImpact: 'bull' as const,
        driftModifier: 0.10,
        affectedCategories: ['stock', 'mutual_fund'] as const,
        bondPenalty: -0.01,       // Bonds less attractive
        isPositive: true,
    },
    
    // Commodity-Specific Events
    {
        name: 'inflation_surge',
        description: '💰 Inflation Surge! Prices for goods and services are rising rapidly. Gold and commodities are becoming safe havens.',
        monthlyProbability: 0.015,
        severity: 'major' as const,
        durationMonths: 6,
        marketImpact: 'neutral' as const,
        driftModifier: -0.05,
        affectedCategories: ['stock'] as const,
        commodityBoost: 0.20,      // +20% to gold/commodities
        isPositive: false,
    },
    {
        name: 'gold_rally',
        description: '🥇 Gold Rally! Uncertainty and currency concerns are driving investors to gold as a safe store of value.',
        monthlyProbability: 0.018,
        severity: 'moderate' as const,
        durationMonths: 3,
        marketImpact: 'neutral' as const,
        driftModifier: 0.25,
        affectedCategories: ['commodity'] as const,
        isPositive: true,
    },
    
    // Crypto-Specific Events
    {
        name: 'crypto_regulation',
        description: '⚖️ Cryptocurrency Regulation Announced: New government regulations create uncertainty in the crypto market. Volatility increases!',
        monthlyProbability: 0.02,
        severity: 'major' as const,
        durationMonths: 2,
        marketImpact: 'bear' as const,
        driftModifier: -0.20,
        volatilityModifier: 0.30,   // Massive volatility spike
        affectedCategories: ['crypto'] as const,
        isPositive: false,
    },
    {
        name: 'crypto_adoption',
        description: '🚀 Major Crypto Adoption! Large institutions and companies are embracing cryptocurrency. Prices are soaring!',
        monthlyProbability: 0.015,
        severity: 'major' as const,
        durationMonths: 4,
        marketImpact: 'bull' as const,
        driftModifier: 0.40,       // Huge boost to crypto
        affectedCategories: ['crypto'] as const,
        isPositive: true,
    },
] as const;

// ===========================================
// MARKET SENTIMENT THRESHOLDS
// ===========================================

export const MARKET_SENTIMENT = {
    STRONG_BULL: { threshold: 0.15, label: 'Strong Bull Market 🚀', color: '#10b981' },
    BULL: { threshold: 0.08, label: 'Bull Market 📈', color: '#22c55e' },
    NEUTRAL: { threshold: -0.08, label: 'Neutral Market ↔️', color: '#6b7280' },
    BEAR: { threshold: -0.15, label: 'Bear Market 📉', color: '#ef4444' },
    STRONG_BEAR: { threshold: -Infinity, label: 'Strong Bear Market 🔴', color: '#dc2626' },
} as const;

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

    // Properties (unlock passive income). Every tier is priced at roughly a
    // 25-month payback, so a bigger property is a bigger commitment rather than a
    // better deal -- the choice is about whether you can afford to tie the money
    // up, which is the lesson worth teaching.
    { name: 'Lemonade Stand', category: 'property', price: 25000, xpReward: 200, minLevel: 3, passiveIncome: 1000 },
    { name: 'Small Shop', category: 'property', price: 75000, xpReward: 400, minLevel: 5, passiveIncome: 3000 },
    { name: 'Rental Property', category: 'property', price: 200000, xpReward: 800, minLevel: 8, passiveIncome: 8000 },
    { name: 'Duplex House', category: 'property', price: 500000, xpReward: 1200, minLevel: 9, passiveIncome: 20000 },
    { name: 'Apartment Block', category: 'property', price: 1200000, xpReward: 2000, minLevel: 10, passiveIncome: 48000 },
    { name: 'Office Tower', category: 'property', price: 3000000, xpReward: 3500, minLevel: 10, passiveIncome: 120000 },

    // ---- Gem-priced premium stock ------------------------------------------
    // Gems come from achievements and quiz streaks rather than the market, so
    // these are rewards for learning that coins cannot simply buy.
    { name: 'Golden Aura', category: 'accessory', price: 60, currency: 'gems', xpReward: 0, minLevel: 1 },
    { name: 'Diamond Crown', category: 'accessory', price: 120, currency: 'gems', xpReward: 0, minLevel: 3 },
    { name: 'Neon Skyline', category: 'background', price: 80, currency: 'gems', xpReward: 0, minLevel: 2 },
    { name: 'Founder Badge', category: 'badge', price: 100, currency: 'gems', xpReward: 0, minLevel: 1 },
    { name: 'Beachfront Villa', category: 'property', price: 350, currency: 'gems', xpReward: 500, minLevel: 7, passiveIncome: 30000 },
    { name: 'Skyline Penthouse', category: 'property', price: 600, currency: 'gems', xpReward: 900, minLevel: 9, passiveIncome: 60000 },
] as const;
// ===========================================
// LEARNING CENTER CONTENT
// ===========================================

export const LEARNING_MODULES = [
    {
        id: 'basics-buying-selling',
        title: 'Buying and Selling Basics',
        description: 'Learn the fundamentals of buying and selling stocks and other investments.',
        category: 'basics' as const,
        difficulty: 'beginner' as const,
        unlockLevel: 1,
        content: [
            {
                type: 'text' as const,
                title: 'What is Buying?',
                content: 'When you buy a stock, you\'re purchasing a small piece of ownership in a company. You become a shareholder! The price you pay is determined by what other people are willing to sell for at that moment.',
            },
            {
                type: 'example' as const,
                content: 'If NovaTech (NOVA) costs 250 coins per share and you buy 4 shares, you\'ll pay 1,000 coins total. If the price goes up to 300 coins, your investment is now worth 1,200 coins!',
            },
            {
                type: 'text' as const,
                title: 'What is Selling?',
                content: 'Selling means exchanging your stocks back for cash. You might sell to take profits when prices are high, or to cut losses when prices are falling. The difference between your buy price and sell price determines your profit or loss.',
            },
            {
                type: 'tip' as const,
                content: '💡 Tip: Don\'t panic sell during small dips! Successful investors think long-term and avoid emotional decisions.',
            },
            {
                type: 'warning' as const,
                content: '⚠️ Warning: If you sell during a market crash (panic selling), you may have to pay extra fees!',
            },
        ],
    },
    {
        id: 'investing-long-short-term',
        title: 'Long-Term vs Short-Term Investing',
        description: 'Understand different investment time horizons and strategies.',
        category: 'investing' as const,
        difficulty: 'beginner' as const,
        unlockLevel: 1,
        content: [
            {
                type: 'text' as const,
                title: 'Long-Term Investing',
                content: 'Long-term investing means holding investments for years, not days or months. This strategy lets you ride out market ups and downs and benefit from compound growth over time. Think of it like planting a tree - it takes time to grow!',
            },
            {
                type: 'example' as const,
                content: 'Buying utility stocks (UTIL) or bonds and holding them for 2+ years is long-term investing. Even if prices dip temporarily, historically markets trend upward over long periods.',
            },
            {
                type: 'text' as const,
                title: 'Short-Term Trading',
                content: 'Short-term trading involves buying and selling within days, weeks, or months to profit from price movements. This is riskier and requires more attention, but can generate quick profits if done carefully.',
            },
            {
                type: 'example' as const,
                content: 'Buying BYTE stock at 450 coins and selling it 2 weeks later at 480 coins for a quick 6.7% profit is short-term trading.',
            },
            {
                type: 'tip' as const,
                content: '💡 Tip: Most successful investors use a mix of both strategies! Long-term holdings provide stability, while short-term trades can boost returns.',
            },
        ],
    },
    {
        id: 'trading-day-swing-position',
        title: 'Types of Trading Strategies',
        description: 'Learn about day trading, swing trading, and position trading.',
        category: 'trading' as const,
        difficulty: 'intermediate' as const,
        unlockLevel: 3,
        content: [
            {
                type: 'text' as const,
                title: 'Day Trading',
                content: 'Day trading means buying and selling the same stock within a single trading day. Day traders try to profit from small price movements and never hold positions overnight. This requires constant attention and quick decisions!',
            },
            {
                type: 'warning' as const,
                content: '⚠️ Warning: Day trading is very risky and not recommended for beginners. You can lose money quickly if the market moves against you!',
            },
            {
                type: 'text' as const,
                title: 'Swing Trading',
                content: 'Swing trading involves holding stocks for several days to weeks to profit from expected price "swings." You\'re trying to catch upward trends and sell before they reverse. This gives you more time to make decisions than day trading.',
            },
            {
                type: 'example' as const,
                content: 'You notice SOLR has been climbing and expect it to continue for another week. You buy on Monday and sell on Friday after a 8% gain. That\'s swing trading!',
            },
            {
                type: 'text' as const,
                title: 'Position Trading',
                content: 'Position trading is a longer-term approach where you hold stocks for weeks to months based on overall trends. You\'re less concerned with daily fluctuations and more focused on the bigger picture.',
            },
            {
                type: 'tip' as const,
                content: '💡 Tip: Start with position trading or long-term investing before attempting day trading or swing trading!',
            },
        ],
    },
    {
        id: 'market-bull-bear',
        title: 'Bull Markets and Bear Markets',
        description: 'Understand what bull and bear markets are and how to navigate them.',
        category: 'market' as const,
        difficulty: 'beginner' as const,
        unlockLevel: 2,
        content: [
            {
                type: 'text' as const,
                title: 'What is a Bull Market?',
                content: 'A bull market is when stock prices are rising overall and investor confidence is high. The term comes from how a bull attacks - thrusting its horns upward! During bull markets, it\'s generally easier to make money as most stocks are going up.',
            },
            {
                type: 'example' as const,
                content: 'During an economic boom, stock prices might rise 10-20% across the board. Companies are doing well, people are spending money, and optimism is high. This is a bull market! 📈',
            },
            {
                type: 'text' as const,
                title: 'What is a Bear Market?',
                content: 'A bear market is when stock prices are falling overall and pessimism dominates. Bears swipe downward with their claws, hence the name. During bear markets, most stocks lose value and it\'s harder to make profits.',
            },
            {
                type: 'example' as const,
                content: 'During a recession, stocks might drop 20% or more. Companies struggle, unemployment rises, and fear spreads. This is a bear market! 📉',
            },
            {
                type: 'tip' as const,
                content: '💡 Tip: Bull markets don\'t last forever, and neither do bear markets. The key is to stay calm and stick to your strategy!',
            },
            {
                type: 'text' as const,
                title: 'Market Corrections',
                content: 'A market correction is a temporary price drop of 10-20% during a bull market. It\'s like the market taking a breather after climbing too fast. Corrections are normal and healthy!',
            },
        ],
    },
    {
        id: 'assets-stocks-bonds-commodities',
        title: 'Types of Assets: Stocks, Bonds, and More',
        description: 'Learn about different asset classes and their characteristics.',
        category: 'investing' as const,
        difficulty: 'intermediate' as const,
        unlockLevel: 2,
        content: [
            {
                type: 'text' as const,
                title: 'Stocks',
                content: 'Stocks represent ownership in companies. When you buy stock, you own a piece of that company and benefit when it succeeds. Stocks can grow significantly but are also more volatile (prices move up and down more).',
            },
            {
                type: 'text' as const,
                title: 'Bonds',
                content: 'Bonds are like loans you give to governments or companies. They pay you interest regularly and return your money at the end. Bonds are safer than stocks but typically offer lower returns.',
            },
            {
                type: 'text' as const,
                title: 'Commodities (Gold, Silver)',
                content: 'Commodities are physical goods like gold, silver, or oil. Gold is often called a "safe haven" because people buy it during uncertain times. Commodities can protect against inflation but don\'t generate income like stocks or bonds.',
            },
            {
                type: 'text' as const,
                title: 'Cryptocurrency',
                content: 'Cryptocurrencies are digital currencies that use blockchain technology. They\'re extremely volatile - prices can swing wildly! Only invest what you can afford to lose.',
            },
            {
                type: 'text' as const,
                title: 'Mutual Funds',
                content: 'Mutual funds pool money from many investors to buy a diversified mix of stocks, bonds, or other assets. They\'re professionally managed and offer instant diversification, but charge management fees.',
            },
            {
                type: 'tip' as const,
                content: '💡 Tip: Diversification means spreading your money across different asset types. Don\'t put all your eggs in one basket!',
            },
        ],
    },
    {
        id: 'risk-management',
        title: 'Understanding and Managing Risk',
        description: 'Learn how to assess and manage investment risk.',
        category: 'risk' as const,
        difficulty: 'intermediate' as const,
        unlockLevel: 3,
        content: [
            {
                type: 'text' as const,
                title: 'What is Investment Risk?',
                content: 'Risk is the chance that your investment could lose value. Higher risk investments can make (or lose) more money, while lower risk investments are more stable but grow slower. Understanding your risk tolerance is crucial!',
            },
            {
                type: 'text' as const,
                title: 'Risk Levels',
                content: 'Low Risk: Bonds, utilities, gold - stable but slower growth\nMedium Risk: Established company stocks - balanced risk/reward\nHigh Risk: Tech startups, crypto - can soar or crash',
            },
            {
                type: 'text' as const,
                title: 'Volatility',
                content: 'Volatility measures how much a price swings up and down. High volatility means big price swings (risky but exciting!). Low volatility means steady, predictable prices (boring but safe!).',
            },
            {
                type: 'example' as const,
                content: 'Crypto (COINX) might swing 20% in a day (high volatility). Utility stocks (UTIL) might only move 1-2% (low volatility).',
            },
            {
                type: 'tip' as const,
                content: '💡 Tip: Young investors can usually afford more risk because they have time to recover from losses. Adjust your risk based on your goals and timeline!',
            },
            {
                type: 'warning' as const,
                content: '⚠️ Warning: Never invest money you can\'t afford to lose! Keep an emergency fund in cash before investing.',
            },
        ],
    },
    {
        id: 'market-indicators',
        title: 'Reading Market Indicators',
        description: 'Learn how to interpret market trends and indicators.',
        category: 'market' as const,
        difficulty: 'advanced' as const,
        unlockLevel: 5,
        content: [
            {
                type: 'text' as const,
                title: 'Price Trends',
                content: 'Trends show the general direction prices are moving. An uptrend means higher highs and higher lows. A downtrend means lower highs and lower lows. Sideways means no clear direction.',
            },
            {
                type: 'text' as const,
                title: 'Support and Resistance',
                content: 'Support is a price level where stocks tend to stop falling (buyers step in). Resistance is where stocks tend to stop rising (sellers take profits). These act like floors and ceilings!',
            },
            {
                type: 'text' as const,
                title: 'Volume',
                content: 'Volume shows how many shares are being traded. High volume confirms trends - if prices rise on high volume, the uptrend is strong. Low volume movements may not last.',
            },
            {
                type: 'tip' as const,
                content: '💡 Tip: Combine multiple indicators for better decisions. Don\'t rely on just one signal!',
            },
        ],
    },
] as const;

// Trading concept definitions
export const TRADING_CONCEPTS = {
    bull_market: {
        title: 'Bull Market',
        definition: 'A market condition where prices are rising or expected to rise, characterized by optimism and investor confidence.',
        relatedTerms: ['uptrend', 'market rally', 'economic growth'],
    },
    bear_market: {
        title: 'Bear Market',
        definition: 'A market condition where prices fall 20% or more from recent highs, characterized by pessimism and falling investor confidence.',
        relatedTerms: ['downtrend', 'recession', 'market correction'],
    },
    volatility: {
        title: 'Volatility',
        definition: 'A measure of how much and how quickly prices move up and down. High volatility means big price swings; low volatility means stable prices.',
        relatedTerms: ['risk', 'price fluctuation', 'standard deviation'],
    },
    diversification: {
        title: 'Diversification',
        definition: 'Spreading investments across different assets, sectors, or asset classes to reduce risk. "Don\'t put all your eggs in one basket."',
        relatedTerms: ['portfolio allocation', 'risk management', 'asset allocation'],
    },
    dividend: {
        title: 'Dividend',
        definition: 'A portion of a company\'s profits paid out to shareholders, usually quarterly. Provides passive income from your investments.',
        relatedTerms: ['passive income', 'dividend yield', 'shareholder'],
    },
    market_cap: {
        title: 'Market Capitalization',
        definition: 'The total value of a company\'s outstanding shares (share price × number of shares). Used to classify companies as small-cap, mid-cap, or large-cap.',
        relatedTerms: ['company size', 'valuation', 'large-cap'],
    },
} as const;