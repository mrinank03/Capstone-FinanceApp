/**
 * Database Seed Script
 * Populates initial assets and event definitions
 */

import { PrismaClient } from '@prisma/client';
import { STOCKS, GOLD_ASSETS, CRYPTO_ASSETS, BOND_ASSETS, MUTUAL_FUND_ASSETS, FD_OPTIONS, EVENTS } from '@fincraft/shared';

const prisma = new PrismaClient();

async function main() {
    console.log('🌱 Starting database seed...');

    // Clear existing assets (optional - comment out if you want to keep existing data)
    console.log('🗑️  Clearing existing assets...');
    await prisma.candleData.deleteMany({});
    await prisma.priceHistory.deleteMany({});
    await prisma.investment.deleteMany({});
    await prisma.asset.deleteMany({});
    
    // Seed Stocks
    console.log('📈 Seeding stocks...');
    for (const stock of STOCKS) {
        await prisma.asset.create({
            data: {
                symbol: stock.symbol,
                name: stock.name,
                description: stock.description,
                category: stock.category,
                currentPrice: stock.initialPrice,
                drift: stock.drift,
                volatility: stock.volatility,
                riskLevel: stock.riskLevel,
                unlockLevel: stock.unlockLevel,
                isActive: true,
            },
        });
        console.log(`  ✓ ${stock.symbol} - ${stock.name}`);
    }

    // Seed Gold & Commodities
    console.log('🥇 Seeding gold and commodities...');
    for (const gold of GOLD_ASSETS) {
        await prisma.asset.create({
            data: {
                symbol: gold.symbol,
                name: gold.name,
                description: gold.description,
                category: gold.category,
                currentPrice: gold.initialPrice,
                drift: gold.drift,
                volatility: gold.volatility,
                riskLevel: gold.riskLevel,
                unlockLevel: gold.unlockLevel,
                isActive: true,
            },
        });
        console.log(`  ✓ ${gold.symbol} - ${gold.name}`);
    }

    // Seed Cryptocurrencies
    console.log('🪙 Seeding cryptocurrencies...');
    for (const crypto of CRYPTO_ASSETS) {
        await prisma.asset.create({
            data: {
                symbol: crypto.symbol,
                name: crypto.name,
                description: crypto.description,
                category: crypto.category,
                currentPrice: crypto.initialPrice,
                drift: crypto.drift,
                volatility: crypto.volatility,
                riskLevel: crypto.riskLevel,
                unlockLevel: crypto.unlockLevel,
                isActive: true,
            },
        });
        console.log(`  ✓ ${crypto.symbol} - ${crypto.name}`);
    }

    // Seed Bonds
    console.log('📜 Seeding bonds...');
    for (const bond of BOND_ASSETS) {
        await prisma.asset.create({
            data: {
                symbol: bond.symbol,
                name: bond.name,
                description: bond.description,
                category: bond.category,
                currentPrice: bond.initialPrice,
                drift: bond.drift,
                volatility: bond.volatility,
                riskLevel: bond.riskLevel,
                unlockLevel: bond.unlockLevel,
                isActive: true,
            },
        });
        console.log(`  ✓ ${bond.symbol} - ${bond.name}`);
    }

    // Seed Mutual Funds
    console.log('💼 Seeding mutual funds...');
    for (const fund of MUTUAL_FUND_ASSETS) {
        await prisma.asset.create({
            data: {
                symbol: fund.symbol,
                name: fund.name,
                description: fund.description,
                category: fund.category,
                currentPrice: fund.initialPrice,
                drift: fund.drift,
                volatility: fund.volatility,
                riskLevel: fund.riskLevel,
                unlockLevel: fund.unlockLevel,
                managementFee: fund.managementFee,
                isActive: true,
            },
        });
        console.log(`  ✓ ${fund.symbol} - ${fund.name}`);
    }

    // Seed Fixed Deposits
    console.log('🏦 Seeding fixed deposits...');
    for (const fd of FD_OPTIONS) {
        await prisma.asset.create({
            data: {
                symbol: fd.symbol,
                name: fd.name,
                category: 'fd',
                currentPrice: 0, // FDs don't have a price
                apy: fd.apy,
                minTerm: fd.termMonths,
                riskLevel: fd.riskLevel,
                unlockLevel: 1, // FDs available from start
                isActive: true,
            },
        });
        console.log(`  ✓ ${fd.symbol} - ${fd.name}`);
    }

    // Seed Event Definitions
    console.log('🎲 Seeding event definitions...');
    // Don't delete existing events if they have occurrences
    const existingEventsCount = await prisma.eventDefinition.count();
    if (existingEventsCount === 0) {
        for (const event of EVENTS) {
            await prisma.eventDefinition.create({
                data: {
                    name: event.name,
                    description: event.description,
                    monthlyProbability: event.monthlyProbability,
                    severity: event.severity,
                    impactType: event.impactType,
                    impactMin: 'impactMin' in event ? event.impactMin : undefined,
                    impactMax: 'impactMax' in event ? event.impactMax : undefined,
                    impactMean: 'impactMean' in event ? event.impactMean : undefined,
                    impactStdDev: 'impactStdDev' in event ? event.impactStdDev : undefined,
                    impactPercentage: 'impactPercentage' in event ? event.impactPercentage : undefined,
                    isNegative: event.isNegative,
                    tags: [...event.tags],
                },
            });
            console.log(`  ✓ ${event.name}`);
        }
    } else {
        console.log(`  ℹ️  Skipping events (${existingEventsCount} already exist)`);
    }

    // Create initial price history for all tradeable assets
    console.log('📊 Creating initial price history...');
    const assets = await prisma.asset.findMany({
        where: {
            category: { in: ['stock', 'commodity', 'crypto', 'bond', 'mutual_fund'] }
        }
    });

    const now = new Date();
    for (const asset of assets) {
        await prisma.priceHistory.create({
            data: {
                assetId: asset.id,
                price: asset.currentPrice,
                timestamp: now,
            },
        });
    }
    console.log(`  ✓ Created history for ${assets.length} assets`);

    console.log('✅ Database seed completed successfully!');
    console.log(`
📊 Summary:
   - ${STOCKS.length} stocks
   - ${GOLD_ASSETS.length} commodities
   - ${CRYPTO_ASSETS.length} cryptocurrencies
   - ${BOND_ASSETS.length} bonds
   - ${MUTUAL_FUND_ASSETS.length} mutual funds
   - ${FD_OPTIONS.length} fixed deposits
   - ${EVENTS.length} event definitions
   - Total: ${STOCKS.length + GOLD_ASSETS.length + CRYPTO_ASSETS.length + BOND_ASSETS.length + MUTUAL_FUND_ASSETS.length + FD_OPTIONS.length} assets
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
