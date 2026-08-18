/**
 * Seed Script: Create a dummy Level 5 account
 * 
 * Level XP thresholds (progressive):
 *   Level 2 =  100 XP
 *   Level 3 =  300 XP  (100 + 200)
 *   Level 4 =  600 XP  (100 + 200 + 300)
 *   Level 5 = 1000 XP  (100 + 200 + 300 + 400)
 * 
 * Monthly income at Level 5 = 50000 + (5-1)*25000 = 150000 (1500.00 coins)
 * 
 * Usage:
 *   cd packages/database
 *   npx ts-node -r dotenv/config prisma/seed-dummy-level5.ts dotenv_config_path=../../.env
 */

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const DUMMY_USER = {
    email: 'demo@fincraft.app',
    password: 'Demo1234!',
    displayName: 'DemoPlayer',
    role: 'child' as const,
    ageBracket: 'age_15_17' as const,
};

async function main() {
    console.log('🎮 Creating dummy Level 5 account...\n');

    // ── Check if user already exists ──────────────────────────────
    const existing = await prisma.user.findUnique({
        where: { email: DUMMY_USER.email },
    });

    if (existing) {
        console.log('⚠️  User already exists. Deleting old data and recreating...');
        // Clean up in dependency order
        await prisma.quizAttempt.deleteMany({ where: { userId: existing.id } });
        await prisma.occurredEvent.deleteMany({ where: { userId: existing.id } });
        await prisma.feedbackRequest.deleteMany({ where: { userId: existing.id } });
        await prisma.inventory.deleteMany({ where: { userId: existing.id } });
        await prisma.investment.deleteMany({ where: { userId: existing.id } });
        await prisma.transaction.deleteMany({ where: { userId: existing.id } });
        await prisma.gameState.deleteMany({ where: { userId: existing.id } });
        await prisma.user.delete({ where: { id: existing.id } });
    }

    // ── Create user ──────────────────────────────────────────────
    const passwordHash = await bcrypt.hash(DUMMY_USER.password, 10);

    const user = await prisma.user.create({
        data: {
            email: DUMMY_USER.email,
            passwordHash,
            displayName: DUMMY_USER.displayName,
            role: DUMMY_USER.role,
            ageBracket: DUMMY_USER.ageBracket,
            seed: `seed_demo_level5_${Date.now()}`,
            consentGiven: true,
            consentAt: new Date(),
            consentMethod: 'inperson',
            timezone: 'Asia/Kolkata',
        },
    });

    console.log(`✅ User created: ${user.id}`);

    // ── Create game state at Level 5 ─────────────────────────────
    // Level 5 requires 1000 XP
    // Monthly income at Level 5: 50000 + 4*25000 = 150000 (₹1500)
    // Give a nice cash balance to reflect an established player
    const level5Cash = 500000;       // 5000.00 coins
    const level5NetWorth = 850000;   // 8500.00 coins (cash + investments)
    const level5XP = 1050;           // Slightly above 1000 threshold
    const level5MonthlyIncome = 150000; // 1500.00 coins/month

    const gameState = await prisma.gameState.create({
        data: {
            userId: user.id,
            simTime: new Date(),
            cash: level5Cash,
            netWorth: level5NetWorth,
            monthlyIncome: level5MonthlyIncome,
            xp: level5XP,
            level: 5,
            hearts: 7,
            lastHeartsReset: new Date(),
            quizStreak: 3,
            activeDays: 25,
            lastActiveDate: new Date(),
        },
    });

    console.log(`✅ Game state created: Level ${gameState.level}, XP ${gameState.xp}`);

    // ── Add some investments ─────────────────────────────────────
    // Find some assets to invest in
    const assets = await prisma.asset.findMany({
        where: {
            category: { in: ['stock', 'commodity', 'bond'] },
            unlockLevel: { lte: 5 },
            isActive: true,
        },
        take: 4,
    });

    let investmentValue = 0;
    for (const asset of assets) {
        const qty = asset.category === 'stock' ? 5 : 2;
        const investment = await prisma.investment.create({
            data: {
                userId: user.id,
                assetId: asset.id,
                quantity: qty,
                avgPrice: asset.currentPrice,
            },
        });
        investmentValue += qty * asset.currentPrice;
        console.log(`  📈 Invested ${qty} units of ${asset.symbol} @ ${asset.currentPrice}`);
    }

    // ── Add transaction history ──────────────────────────────────
    const now = new Date();
    const transactions = [
        // Initial deposit
        { type: 'income' as const, amount: 100000, description: 'Starting cash', daysAgo: 30 },
        // Monthly incomes
        { type: 'income' as const, amount: 150000, description: 'Monthly salary (Level 5)', daysAgo: 25 },
        { type: 'income' as const, amount: 150000, description: 'Monthly salary (Level 5)', daysAgo: 18 },
        { type: 'income' as const, amount: 150000, description: 'Monthly salary (Level 5)', daysAgo: 11 },
        { type: 'income' as const, amount: 150000, description: 'Monthly salary (Level 5)', daysAgo: 4 },
        // Some expenses
        { type: 'expense' as const, amount: -25000, description: 'Groceries', daysAgo: 22 },
        { type: 'expense' as const, amount: -15000, description: 'Transport', daysAgo: 19 },
        { type: 'expense' as const, amount: -30000, description: 'Entertainment', daysAgo: 15 },
        { type: 'expense' as const, amount: -20000, description: 'Utilities', daysAgo: 8 },
        // Quiz rewards
        { type: 'quiz_reward' as const, amount: 2000, description: 'Quiz: Budgeting Basics', daysAgo: 28 },
        { type: 'quiz_reward' as const, amount: 2500, description: 'Quiz: Investment 101', daysAgo: 20 },
        { type: 'quiz_reward' as const, amount: 3000, description: 'Quiz: Stock Market', daysAgo: 12 },
        { type: 'quiz_reward' as const, amount: 2000, description: 'Quiz: Compound Interest', daysAgo: 5 },
        // Investment buys
        { type: 'invest_buy' as const, amount: -125000, description: 'Bought stocks', daysAgo: 24 },
        { type: 'invest_buy' as const, amount: -80000, description: 'Bought commodities', daysAgo: 16 },
        // A dividend
        { type: 'dividend' as const, amount: 5000, description: 'Quarterly dividend', daysAgo: 6 },
    ];

    let runningBalance = 0;
    // Sort by daysAgo descending (oldest first)
    transactions.sort((a, b) => b.daysAgo - a.daysAgo);

    for (const tx of transactions) {
        runningBalance += tx.amount;
        const timestamp = new Date(now.getTime() - tx.daysAgo * 24 * 60 * 60 * 1000);

        await prisma.transaction.create({
            data: {
                userId: user.id,
                timestamp,
                type: tx.type,
                amount: tx.amount,
                balanceAfter: runningBalance,
                description: tx.description,
            },
        });
    }

    console.log(`✅ Created ${transactions.length} transactions`);

    // ── Add some quiz attempts ───────────────────────────────────
    const quizzes = [
        { correct: 4, total: 4, reward: 2000, daysAgo: 28 },
        { correct: 3, total: 4, reward: 2500, daysAgo: 20 },
        { correct: 4, total: 4, reward: 3000, daysAgo: 12 },
        { correct: 3, total: 4, reward: 2000, daysAgo: 5 },
    ];

    for (const quiz of quizzes) {
        const completedAt = new Date(now.getTime() - quiz.daysAgo * 24 * 60 * 60 * 1000);
        await prisma.quizAttempt.create({
            data: {
                userId: user.id,
                questions: JSON.parse('["q1","q2","q3","q4"]'),
                answers: JSON.parse('["a1","a2","a3","a4"]'),
                correctAnswers: quiz.correct,
                totalQuestions: quiz.total,
                heartsLost: quiz.total - quiz.correct,
                rewardEarned: quiz.reward,
                completedAt,
            },
        });
    }

    console.log(`✅ Created ${quizzes.length} quiz attempts`);

    // ── Summary ──────────────────────────────────────────────────
    console.log('\n' + '═'.repeat(50));
    console.log('🎉 DUMMY LEVEL 5 ACCOUNT CREATED SUCCESSFULLY!');
    console.log('═'.repeat(50));
    console.log(`
  📧 Email:        ${DUMMY_USER.email}
  🔑 Password:     ${DUMMY_USER.password}
  👤 Display Name:  ${DUMMY_USER.displayName}
  🎮 Level:         5
  ⭐ XP:            ${level5XP}
  💰 Cash:          ${(level5Cash / 100).toFixed(2)} coins
  📊 Net Worth:     ${(level5NetWorth / 100).toFixed(2)} coins
  💵 Monthly Income: ${(level5MonthlyIncome / 100).toFixed(2)} coins/month
  📈 Investments:   ${assets.length} assets
  📝 Transactions:  ${transactions.length} entries
  🧠 Quizzes:       ${quizzes.length} completed
  🔥 Quiz Streak:   3 days
  📅 Active Days:   25
`);
}

main()
    .catch((e) => {
        console.error('❌ Seed failed:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
