/**
 * FinCraft background worker.
 *
 * Advances simulated time and runs everything that happens to a player without
 * them pressing anything: wages, tax, fixed expenses, savings interest, EMIs,
 * SIP instalments, rent, deposit maturity and random events.
 *
 * ---------------------------------------------------------------------------
 * Time
 * ---------------------------------------------------------------------------
 * The unit is the in-game **month**. One passes every SIM_MINUTES_PER_MONTH real
 * minutes while the player is online, which at the default of 5 makes an in-game
 * day ten real seconds. That value must match REAL_MINUTES_PER_MONTH in
 * apps/web/src/game/clock.ts, which is what the HUD countdown is derived from —
 * change one and change both, or the countdown the player watches drifts away
 * from the moment rent, EMIs and interest actually move.
 *
 * Ticks are aligned to wall-clock boundaries rather than to worker start time.
 * A plain setInterval from boot would be offset by however long the worker took
 * to come up, and the HUD counts down to the wall-clock boundaries.
 *
 * While a player is away, time still passes but twelve times more slowly — one
 * in-game day per REAL_MINUTES_PER_DAY_OFFLINE real minutes — and only up to
 * MAX_OFFLINE_DAYS in total. Without that cap someone returning after a weekend
 * would find a financial life transformed by events they never saw, which is
 * neither fun nor educational. The leftover fraction of a day is carried on
 * GameState.dayFraction so nothing is lost between ticks.
 */

import dotenv from 'dotenv';
import path from 'path';

// Load .env from project root
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
import { prisma, Prisma, TransactionType } from '@fincraft/database';
import {
    GAME_CONFIG,
    dailySavingsInterest,
    CREDIT_CARD_APR,
    SIP_DEBIT_DAY,
    PROPERTY_BY_ID,
    CAREER_BY_ID,
    DAYS_PER_MONTH,
    REAL_MINUTES_PER_MONTH_ONLINE,
    OFFLINE_SLOWDOWN,
    ONLINE_THRESHOLD_MS,
    MAX_OFFLINE_DAYS,
    calendarMonthKey,
    PRICE_HISTORY_LIMIT,
    monthlyFixedExpenses,
    taxYearOf,
    taxYearLabel,
    careerFor,
    calendarMonthName,
} from '@fincraft/shared';
import {
    createRNG,
    gbmStep,
    calculateMonthlyInterest,
    generateEvents,
    splitPayment,
    computeTaxReturn,
    monthlyTaxDeduction,
} from '@fincraft/simulation';

// parseFloat rather than parseInt: a month is the configured unit and someone
// may well want 2.5 minutes of it.
const SIM_MINUTES_PER_MONTH = parseFloat(
    process.env.SIM_MINUTES_PER_MONTH || String(REAL_MINUTES_PER_MONTH_ONLINE)
);

const MONTH_INTERVAL_MS = SIM_MINUTES_PER_MONTH * 60 * 1000;

/** One tick advances one in-game day. At a five-minute month that is ten seconds. */
const TICK_INTERVAL_MS = MONTH_INTERVAL_MS / DAYS_PER_MONTH;

/** In-game days credited per tick while the player is away. */
const OFFLINE_DAYS_PER_TICK = 1 / OFFLINE_SLOWDOWN;

/**
 * Most in-game days processed for one player in a single tick.
 *
 * Only reachable if the worker was down and a backlog built up. Bounding it
 * keeps one stalled player from blocking every other player's tick.
 */
const MAX_DAYS_PER_TICK = 5;

console.log('🚀 FinCraft Worker starting...');
console.log(`⏱️  ${SIM_MINUTES_PER_MONTH} real minute(s) per in-game month online — a day is ${(TICK_INTERVAL_MS / 1000).toFixed(1)}s`);
console.log(`😴 offline runs ${OFFLINE_SLOWDOWN}x slower, capped at ${MAX_OFFLINE_DAYS} in-game days`);

// ===========================================
// LEDGER HELPER
// ===========================================

/**
 * A day's worth of money movement, applied in one go.
 *
 * Collecting entries and writing them together means every Transaction row
 * carries a balanceAfter that matches the order things actually happened in,
 * which a series of independent increments cannot guarantee.
 */
interface LedgerEntry {
    type: TransactionType;
    amount: number;
    description: string;
    assetId?: string;
    investmentId?: string;
    eventId?: string;
    /**
     * Identifies an entry whose fate the caller needs to know — an EMI that was
     * short, a SIP instalment that could not be funded. Looked up in the result's
     * `applied` map afterwards.
     */
    ref?: string;
}

interface LedgerResult {
    cash: number;
    /** ref -> amount actually moved. A short debit appears with a smaller magnitude. */
    applied: Map<string, number>;
}

async function applyLedger(
    userId: string,
    startingCash: number,
    entries: LedgerEntry[],
    at: Date
): Promise<LedgerResult> {
    let cash = startingCash;
    const rows: Prisma.TransactionCreateManyInput[] = [];
    const applied = new Map<string, number>();

    for (const entry of entries) {
        if (entry.amount === 0) continue;
        // Debits are floored at the available balance rather than pushed negative:
        // the game has no overdraft, and a short payment is recorded against the
        // loan or plan that went unpaid.
        const moved = entry.amount < 0 ? -Math.min(Math.abs(entry.amount), cash) : entry.amount;
        if (entry.ref) applied.set(entry.ref, moved);
        if (moved === 0) continue;

        cash += moved;
        rows.push({
            userId,
            type: entry.type,
            amount: moved,
            balanceAfter: cash,
            description: entry.description,
            assetId: entry.assetId,
            investmentId: entry.investmentId,
            eventId: entry.eventId,
            timestamp: at,
        });
    }

    if (rows.length > 0) {
        await prisma.transaction.createMany({ data: rows });
    }

    return { cash, applied };
}

// ===========================================
// MARKET
// ===========================================

/**
 * Advance every tradeable asset one step.
 *
 * This runs once per tick for the whole market, not once per player. It used to
 * run inside the per-user loop, which meant the market moved N times per tick
 * with N players and every extra player made prices more volatile for everyone.
 */
async function stepMarket(simTime: Date): Promise<void> {
    const assets = await prisma.asset.findMany({
        where: {
            category: { in: ['stock', 'commodity', 'crypto', 'bond', 'mutual_fund', 'index_fund'] },
            isActive: true,
        },
    });

    const rng = createRNG('market', simTime.toISOString());

    for (const asset of assets) {
        const newPrice = gbmStep(asset.currentPrice, asset.drift, asset.volatility, rng.randomNormal(0, 1));

        await prisma.asset.update({ where: { id: asset.id }, data: { currentPrice: newPrice } });
        await prisma.priceHistory.create({
            data: { assetId: asset.id, price: newPrice, timestamp: simTime },
        });
    }

    await prunePriceHistory(assets.map((a) => a.id));
}

/**
 * Keep PriceHistory bounded.
 *
 * At a ten-second in-game day the market steps 8,640 times per asset per real
 * day. Left alone the collection grows by roughly a third of a million rows a
 * day for a 34-asset market, which is a real problem rather than a theoretical
 * one — and no chart reads further back than PRICE_HISTORY_LIMIT anyway.
 *
 * Pruning is amortised: doing it on every tick would cost more than the writes
 * it is cleaning up, so each asset is trimmed roughly once per in-game month.
 */
let ticksSincePrune = 0;

async function prunePriceHistory(assetIds: string[]): Promise<void> {
    ticksSincePrune += 1;
    if (ticksSincePrune < DAYS_PER_MONTH) return;
    ticksSincePrune = 0;

    for (const assetId of assetIds) {
        const total = await prisma.priceHistory.count({ where: { assetId } });
        if (total <= PRICE_HISTORY_LIMIT) continue;

        // Find the cutoff by skipping past the rows worth keeping, then delete
        // everything older in one go.
        const cutoff = await prisma.priceHistory.findMany({
            where: { assetId },
            orderBy: { timestamp: 'desc' },
            skip: PRICE_HISTORY_LIMIT,
            take: 1,
            select: { timestamp: true },
        });
        if (cutoff.length === 0) continue;

        await prisma.priceHistory.deleteMany({
            where: { assetId, timestamp: { lte: cutoff[0].timestamp } },
        });
    }
}

// ===========================================
// ONE IN-GAME DAY FOR ONE PLAYER
// ===========================================

// ===========================================
// INCOME TAX RETURN
// ===========================================

/**
 * File the year's income tax return when the financial year turns.
 *
 * The financial year runs 1 April - 31 March. On the first day processed in a
 * new year, the previous year's totals (salary and its TDS, interest, gig pay,
 * rent, capital gains) are run through computeTaxReturn and the result is
 * stored as a TaxReturn dated 31 March. A balance due is taken from cash, then
 * savings, and anything still unpaid becomes taxDue, collected from the next
 * salary. A refund is credited to cash. taxNoticeId makes the phone show it.
 *
 * The year's totals are reset by subtracting exactly what was read, so income
 * the API credits in between is kept for the new year rather than lost.
 */
async function fileTaxReturnIfDue(userId: string, simTime: Date): Promise<void> {
    const state = await prisma.gameState.findUnique({ where: { userId } });
    if (!state) return;
    const year = taxYearOf(simTime);
    if (state.taxYear === year) return;
    if (state.taxYear === -1) {
        // First day under the tax rules: start the year, nothing to file.
        await prisma.gameState.update({ where: { userId }, data: { taxYear: year } });
        return;
    }

    const fyYear = state.taxYear;
    const result = computeTaxReturn({
        salary: state.fySalary,
        savingsInterest: state.fySavingsInterest,
        fdInterest: state.fyFdInterest,
        gigIncome: state.fyGigIncome,
        rentIncome: state.fyRentIncome,
        stcg: state.fyStcg,
        ltcg: state.fyLtcg,
        tdsPaid: state.fyTds,
    });

    let paidFromCash = 0;
    let paidFromSavings = 0;
    let outstanding = 0;
    let refund = 0;
    if (result.balance > 0) {
        paidFromCash = Math.min(Math.max(0, state.cash), result.balance);
        paidFromSavings = Math.min(Math.max(0, state.savings), result.balance - paidFromCash);
        outstanding = result.balance - paidFromCash - paidFromSavings;
    } else if (result.balance < 0) {
        refund = -result.balance;
    }
    const status = result.balance > 0 ? (outstanding > 0 ? 'outstanding' : 'paid') : result.balance < 0 ? 'refunded' : 'nil';
    const label = taxYearLabel(fyYear);
    const filedAt = new Date(Date.UTC(fyYear + 1, 2, 31, simTime.getUTCHours(), simTime.getUTCMinutes()));
    const ackNo = `ITR-${fyYear}-${userId.slice(-6).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

    let taxReturn;
    try {
        taxReturn = await prisma.taxReturn.create({
            data: {
                userId,
                taxYear: fyYear,
                label,
                ackNo,
                filedAt,
                totalIncome: result.income.total,
                incomeTax: result.incomeTax.totalTax,
                stcgTax: result.capitalGains.stcgTax,
                ltcgTax: result.capitalGains.ltcgTax,
                totalTax: result.totalTax,
                tdsPaid: result.tdsPaid,
                balance: result.balance,
                paidFromCash,
                paidFromSavings,
                outstanding,
                status,
                details: { ...result, gains: state.fyGains ?? [] } as any,
            },
        });
    } catch {
        // Already filed for this year (unique userId + taxYear): just move on.
        await prisma.gameState.update({ where: { userId }, data: { taxYear: year } });
        return;
    }

    const cashChange = refund - paidFromCash;
    await prisma.gameState.update({
        where: { userId },
        data: {
            taxYear: year,
            cash: cashChange !== 0 ? { increment: cashChange } : undefined,
            savings: paidFromSavings > 0 ? { decrement: paidFromSavings } : undefined,
            taxDue: outstanding > 0 ? { increment: outstanding } : undefined,
            taxNoticeId: taxReturn.id,
            fySalary: { decrement: state.fySalary },
            fyTds: { decrement: state.fyTds },
            fySavingsInterest: { decrement: state.fySavingsInterest },
            fyFdInterest: { decrement: state.fyFdInterest },
            fyGigIncome: { decrement: state.fyGigIncome },
            fyRentIncome: { decrement: state.fyRentIncome },
            fyStcg: { decrement: state.fyStcg },
            fyLtcg: { decrement: state.fyLtcg },
            fyGains: [],
            taxPaidThisYear: 0,
            capitalGainsYTD: 0,
            rentalIncomeYTD: 0,
        },
    });

    if (paidFromCash > 0 || refund > 0) {
        await prisma.transaction.create({
            data: {
                userId,
                type: refund > 0 ? 'refund' : 'tax',
                amount: refund > 0 ? refund : -paidFromCash,
                balanceAfter: state.cash + cashChange,
                description: refund > 0 ? `Income tax refund — ${label}` : `Income tax return — ${label}`,
                timestamp: filedAt,
            },
        });
    }
}

async function processDay(userId: string, simTime: Date): Promise<void> {
    await fileTaxReturnIfDue(userId, simTime);
    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { gameState: true },
    });
    if (!user?.gameState) return;

    const state = user.gameState;
    const isMonthStart = simTime.getUTCDate() === 1;
    const entries: LedgerEntry[] = [];

    const [properties, loans, sips] = await Promise.all([
        prisma.property.findMany({ where: { userId } }),
        prisma.loan.findMany({ where: { userId, isClosed: false } }),
        prisma.sipPlan.findMany({ where: { userId, isActive: true } }),
    ]);

    const ownsHome = properties.some((p) => p.isPrimary);
    const rentedProperties = properties.filter((p) => p.isRented);

    // ---- Fixed expenses ----
    //
    // Salary is NOT paid here: the player collects it at the Job Centre, with
    // income tax taken off the payslip. Rent, interest and gig pay are credited
    // in full and taxed in the yearly return (fileTaxReturnIfDue), so there is
    // no daily tax any more.
    // Fixed expenses leave daily at a thirtieth of the monthly figure.

    const monthlyExpenses = monthlyFixedExpenses(ownsHome);
    const dailyExpenses = Math.round(monthlyExpenses / 30);
    if (dailyExpenses > 0) {
        entries.push({ type: 'expense', amount: -dailyExpenses, description: 'Fixed expenses' });
    }

    // ---- Savings interest ----
    //
    // Credited to the savings balance rather than to cash: the Level 1 lesson is
    // that money in a pocket earns nothing, and moving the interest into the
    // pocket would quietly undermine it.
    //
    // The exact daily figure is fractional; whole coins are credited and the
    // remainder carried, so 3.5% is what the balance actually earns over a year.
    const accrued = dailySavingsInterest(state.savings) + (state.savings > 0 ? state.savingsInterestCarry : 0);
    const savingsInterest = Math.floor(accrued);
    const savingsInterestCarry = state.savings > 0 ? accrued - savingsInterest : 0;

    // ---- Monthly items ----
    let interestPaidByLoan = new Map<string, { interest: number; principal: number }>();
    let rentReceived = 0;
    let cardInterest = 0;

    // ---- Salary: credited automatically on the 1st ----
    //
    // The whole month's salary lands on the 1st, with income tax taken off at
    // source (TDS) like a real payslip. A job switched to last month starts
    // today, so it is promoted first and this month is paid at the new rate.
    // salaryPaidMonth guards against paying a month twice.
    let salaryPaid: { monthKey: number; gross: number; tax: number } | null = null;
    let taxRecovered = 0;
    const monthKey = calendarMonthKey(simTime);
    if (isMonthStart && state.salaryPaidMonth !== monthKey) {
        let jobId = state.careerJobId;
        const pending = state.pendingCareerJobId ? CAREER_BY_ID[state.pendingCareerJobId] : undefined;
        if (pending && state.pendingCareerMonth !== null && monthKey >= state.pendingCareerMonth) {
            await prisma.gameState.updateMany({
                where: { userId, pendingCareerJobId: pending.id },
                data: { careerJobId: pending.id, monthlyIncome: pending.salary, pendingCareerJobId: null, pendingCareerMonth: null },
            });
            jobId = pending.id;
        }
        const job = careerFor(jobId);
        const tax = monthlyTaxDeduction(job.salary * 12);
        const month = calendarMonthName(monthKey);
        // First in the day's ledger, so the day's bills are paid out of it.
        const salaryEntries: LedgerEntry[] = [{ type: 'income', amount: job.salary, description: `Salary — ${job.title}, ${month}` }];
        if (tax > 0) salaryEntries.push({ type: 'tax', amount: -tax, description: `Income tax on salary — ${month}` });
        // Tax an earlier return left unpaid comes out of this salary.
        if (state.taxDue > 0) {
            salaryEntries.push({ type: 'tax', amount: -Math.min(state.taxDue, job.salary - tax), description: 'Unpaid income tax from last year\'s return', ref: 'taxdue' });
        }
        entries.unshift(...salaryEntries);
        salaryPaid = { monthKey, gross: job.salary, tax };
    }

    if (isMonthStart) {
        // Rent. Taxable, which is why the tax figure above already includes it.
        for (const property of rentedProperties) {
            rentReceived += property.monthlyRent;
            entries.push({
                type: 'rent_income',
                amount: property.monthlyRent,
                description: `Rent from ${property.name}`,
            });
        }

        // EMIs. A payment the player cannot cover is recorded as missed rather
        // than silently skipped — defaulting has to be visible to mean anything.
        for (const loan of loans) {
            const split = splitPayment(loan.outstanding, loan.annualRate, loan.emi);
            interestPaidByLoan.set(loan.id, { interest: split.interest, principal: split.principal });
            entries.push({
                type: 'emi',
                amount: -split.payment,
                description: `EMI — ${loan.kind} loan`,
                ref: `emi:${loan.id}`,
            });
        }

        // Credit card interest on any carried balance.
        if (state.creditCardBalance > 0) {
            cardInterest = Math.round((state.creditCardBalance * CREDIT_CARD_APR) / 12);
        }

        // Property appreciation.
        for (const property of properties) {
            const listing = PROPERTY_BY_ID[property.listingId];
            if (!listing) continue;
            const growth = Math.round((property.currentValue * listing.appreciation) / 12);
            if (growth !== 0) {
                await prisma.property.update({
                    where: { id: property.id },
                    data: {
                        currentValue: { increment: growth },
                        rentCollected: property.isRented ? { increment: property.monthlyRent } : undefined,
                    },
                });
            }
        }
    }

    // ---- SIP instalments ----
    if (simTime.getUTCDate() === SIP_DEBIT_DAY && sips.length > 0) {
        for (const plan of sips) {
            const asset = await prisma.asset.findUnique({ where: { id: plan.assetId } });
            if (!asset || asset.currentPrice <= 0) continue;
            entries.push({
                type: 'sip',
                amount: -plan.amount,
                description: `SIP — ${asset.symbol}`,
                assetId: asset.id,
                ref: `sip:${plan.id}`,
            });
        }
    }

    // ---- Random events ----
    const rng = createRNG(user.seed, simTime.toISOString());
    const events = generateEvents(
        rng,
        { probabilityMultiplier: 1 / 30 },
        {
            emergencyFundMonths: (state.cash + state.savings) / Math.max(1, state.monthlyIncome),
            recentCatastrophicCount: 0,
            riskyAssetValue: 0,
        }
    );

    const eventRecords: { definitionId: string; impact: number }[] = [];
    for (const event of events) {
        const definition = await prisma.eventDefinition.findFirst({ where: { name: event.name } });
        if (!definition) {
            console.warn(`[worker] No EventDefinition for "${event.name}". Skipping.`);
            continue;
        }
        eventRecords.push({ definitionId: definition.id, impact: event.impact });
        entries.push({
            type: event.isNegative ? 'event_cost' : 'event_reward',
            amount: event.impact,
            description: event.description,
            eventId: definition.id,
        });
    }

    // ---- Fixed deposits ----
    //
    // Interest compounds into the deposit on the 1st, once for each month served
    // and never past the term, so the figure quoted at opening is what is paid.
    // Maturity is checked daily: a deposit opened on 15 Jan for six months pays
    // out on 15 Jul, the date the Bank showed, not on the next 1st.
    const fds = await prisma.investment.findMany({
        where: { userId, asset: { category: 'fd' }, principal: { gt: 0 }, isMatured: false },
        include: { asset: true },
    });
    for (const fd of fds) {
        if (!fd.principal) continue;
        let value = fd.principal;
        const monthsIn = calendarMonthKey(simTime) - calendarMonthKey(fd.startDate ?? fd.createdAt);
        if (isMonthStart && fd.asset.apy && monthsIn >= 1 && monthsIn <= (fd.termMonths ?? 0)) {
            value += calculateMonthlyInterest(value, fd.asset.apy);
        }
        if (fd.maturityDate && simTime >= fd.maturityDate) {
            await prisma.investment.update({ where: { id: fd.id }, data: { isMatured: true, principal: 0 } });
            // The interest is income for the year's tax return.
            const deposited = fd.avgPrice > 0 ? fd.avgPrice : value;
            if (value > deposited) {
                await prisma.gameState.update({ where: { userId }, data: { fyFdInterest: { increment: value - deposited } } });
            }
            entries.push({
                type: 'fd_maturity',
                amount: value,
                description: `${fd.asset.name} matured`,
                assetId: fd.assetId,
                investmentId: fd.id,
            });
        } else if (value !== fd.principal) {
            await prisma.investment.update({ where: { id: fd.id }, data: { principal: value } });
        }
    }

    // ---- Write everything ----
    const { cash: finalCash, applied } = await applyLedger(userId, state.cash, entries, simTime);
    taxRecovered = Math.abs(applied.get('taxdue') ?? 0);

    for (const record of eventRecords) {
        await prisma.occurredEvent.create({
            data: { userId, definitionId: record.definitionId, impact: record.impact, occurredAt: simTime },
        });
    }

    // Loans: apply the split that was actually charged, and mark anything the
    // player could not cover as missed.
    if (isMonthStart) {
        for (const loan of loans) {
            const split = interestPaidByLoan.get(loan.id);
            if (!split) continue;

            // A part payment is not a payment: the instalment either cleared in
            // full or the month counts as missed, which is what makes the
            // affordability check at Level 3 mean something.
            const charged = Math.abs(applied.get(`emi:${loan.id}`) ?? 0);
            const paidInFull = charged >= split.interest + split.principal;

            if (!paidInFull) {
                await prisma.loan.update({
                    where: { id: loan.id },
                    data: { missedPayments: { increment: 1 } },
                });
                continue;
            }

            const remaining = loan.outstanding - split.principal;
            await prisma.loan.update({
                where: { id: loan.id },
                data: {
                    outstanding: Math.max(0, remaining),
                    interestPaid: { increment: split.interest },
                    monthsPaid: { increment: 1 },
                    isClosed: remaining <= 0,
                    closedAt: remaining <= 0 ? new Date() : null,
                },
            });
        }
    }

    // SIPs: convert each debited instalment into units.
    if (simTime.getUTCDate() === SIP_DEBIT_DAY) {
        for (const plan of sips) {
            const asset = await prisma.asset.findUnique({ where: { id: plan.assetId } });
            if (!asset || asset.currentPrice <= 0) continue;

            // Units are only bought if the full instalment was actually debited.
            const debited = Math.abs(applied.get(`sip:${plan.id}`) ?? 0);
            if (debited < plan.amount) {
                await prisma.sipPlan.update({ where: { id: plan.id }, data: { missed: { increment: 1 } } });
                continue;
            }

            const quantity = parseFloat((plan.amount / asset.currentPrice).toFixed(4));
            const existing = await prisma.investment.findUnique({
                where: { userId_assetId: { userId, assetId: asset.id } },
            });

            if (existing) {
                const newQuantity = existing.quantity + quantity;
                const newAvg = Math.round((existing.quantity * existing.avgPrice + plan.amount) / newQuantity);
                await prisma.investment.update({
                    where: { id: existing.id },
                    data: { quantity: newQuantity, avgPrice: newAvg },
                });
            } else {
                await prisma.investment.create({
                    data: {
                        userId,
                        assetId: asset.id,
                        quantity,
                        avgPrice: asset.currentPrice,
                        firstBoughtAt: simTime,
                    },
                });
            }

            await prisma.sipPlan.update({
                where: { id: plan.id },
                data: { instalments: { increment: 1 }, totalInvested: { increment: plan.amount } },
            });
        }
    }

    // ---- Game state ----
    const xpLevel = levelForXP(state.xp);

    // Cash is written as the day's net change, not as an absolute figure. `state`
    // was read at the top of this function, and the API may have moved cash since
    // (a deposit, a purchase); overwriting with finalCash would undo that move
    // while its ledger row and its savings credit stayed — money from nowhere.
    const cashDelta = finalCash - state.cash;

    await prisma.gameState.update({
        where: { userId },
        data: {
            cash: cashDelta !== 0 ? { increment: cashDelta } : undefined,
            savings: savingsInterest > 0 ? { increment: savingsInterest } : undefined,
            interestEarned: savingsInterest > 0 ? { increment: savingsInterest } : undefined,
            savingsInterestCarry,
            creditCardBalance: cardInterest > 0 ? { increment: cardInterest } : undefined,
            creditCardInterest: cardInterest > 0 ? { increment: cardInterest } : undefined,
            // Income for the year's tax return.
            fySavingsInterest: savingsInterest > 0 ? { increment: savingsInterest } : undefined,
            ...(salaryPaid
                ? {
                      salaryPaidMonth: salaryPaid.monthKey,
                      monthlyIncome: salaryPaid.gross,
                      fySalary: { increment: salaryPaid.gross },
                      fyTds: { increment: salaryPaid.tax },
                      taxPaidThisYear: { increment: salaryPaid.tax },
                  }
                : {}),
            taxDue: taxRecovered > 0 ? { decrement: taxRecovered } : undefined,
            fyRentIncome: rentReceived > 0 ? { increment: rentReceived } : undefined,
            rentalIncomeYTD: rentReceived > 0 ? { increment: rentReceived } : undefined,
            monthlyExpenses,
            simTime,
            simDay: { increment: 1 },
            level: xpLevel !== state.level ? xpLevel : undefined,
        },
    });

    // A job switched to last month starts today if the calendar month has
    // turned. The condition on the pending id keeps a switch made since `state`
    // was read.
    const pendingJob = state.pendingCareerJobId ? CAREER_BY_ID[state.pendingCareerJobId] : undefined;
    if (pendingJob && state.pendingCareerMonth !== null && calendarMonthKey(simTime) >= state.pendingCareerMonth) {
        await prisma.gameState.updateMany({
            where: { userId, pendingCareerJobId: pendingJob.id },
            data: { careerJobId: pendingJob.id, monthlyIncome: pendingJob.salary, pendingCareerJobId: null, pendingCareerMonth: null },
        });
    }

    // Hearts reset on the real calendar day, not the in-game one: they are a
    // daily-play mechanic, and at a one-minute in-game day they would otherwise
    // refill every minute.
    const now = new Date();
    if (now.toDateString() !== state.lastHeartsReset.toDateString()) {
        await prisma.gameState.update({
            where: { userId },
            data: { hearts: GAME_CONFIG.HEARTS_PER_DAY, lastHeartsReset: now },
        });
    }
}

/** Progressive XP thresholds: L2=100, L3=300, L4=600, L5=1000, and so on. */
function levelForXP(xp: number): number {
    let level = 1;
    let cumulative = 0;
    for (let candidate = 2; candidate <= GAME_CONFIG.MAX_LEVEL; candidate++) {
        cumulative += (candidate - 1) * 100;
        if (xp >= cumulative) level = candidate;
        else break;
    }
    return level;
}

// ===========================================
// TICK
// ===========================================

/**
 * Decide how much in-game time a player has earned this tick, and spend it.
 *
 * The fractional remainder is stored rather than dropped, so ten offline ticks
 * add up to exactly one in-game day instead of ten rounded-down zeroes.
 */
async function advanceUser(userId: string): Promise<void> {
    const state = await prisma.gameState.findUnique({ where: { userId } });
    if (!state) return;
    // The game clock does not start until the first-run tutorial is finished:
    // pay, bills and interest moving while someone is still learning to walk
    // would be noise. Nothing accrues meanwhile, dayFraction included.
    if (!state.tutorialDoneAt) return;

    const now = Date.now();
    const sinceSeen = now - state.lastSeenAt.getTime();
    const online = sinceSeen <= ONLINE_THRESHOLD_MS;

    let earned: number;
    if (online) {
        earned = 1;
    } else {
        // Time away stops counting once the cap is reached, so a player gone for
        // a weekend returns to a recognisable financial position.
        const offlineDayMs = TICK_INTERVAL_MS * OFFLINE_SLOWDOWN;
        const daysAway = sinceSeen / offlineDayMs;
        earned = daysAway > MAX_OFFLINE_DAYS ? 0 : OFFLINE_DAYS_PER_TICK;
    }

    const total = state.dayFraction + earned;
    const wholeDays = Math.min(Math.floor(total), MAX_DAYS_PER_TICK);
    const remainder = total - Math.floor(total);

    if (wholeDays <= 0) {
        if (remainder !== state.dayFraction) {
            await prisma.gameState.update({ where: { userId }, data: { dayFraction: remainder } });
        }
        return;
    }

    await prisma.gameState.update({ where: { userId }, data: { dayFraction: remainder } });

    for (let day = 0; day < wholeDays; day++) {
        const current = await prisma.gameState.findUnique({ where: { userId }, select: { simTime: true } });
        if (!current) return;
        const next = new Date(current.simTime);
        next.setUTCDate(next.getUTCDate() + 1);
        await processDay(userId, next);
    }
}

async function runTick(): Promise<void> {
    const startedAt = Date.now();

    try {
        await stepMarket(new Date());

        const users = await prisma.user.findMany({
            where: { role: 'child', consentGiven: true, gameState: { isNot: null } },
            select: { id: true },
        });

        for (const user of users) {
            try {
                await advanceUser(user.id);
            } catch (error) {
                console.error(`Error advancing user ${user.id}:`, error);
            }
        }

        console.log(`⏰ Tick done — ${users.length} player(s) in ${Date.now() - startedAt}ms`);
    } catch (error) {
        console.error('Failed to run tick:', error);
    }
}

async function main(): Promise<void> {
    console.log('🔄 Worker initialized');

    await runTick();

    const msToBoundary = TICK_INTERVAL_MS - (Date.now() % TICK_INTERVAL_MS);
    setTimeout(() => {
        runTick().catch(console.error);
        setInterval(runTick, TICK_INTERVAL_MS);
    }, msToBoundary);

    console.log(`📅 Ticking every ${(TICK_INTERVAL_MS / 1000).toFixed(1)}s (one in-game day), aligned to wall clock`);
    console.log(`⏭️  First aligned tick in ${(msToBoundary / 1000).toFixed(1)}s`);
}

process.on('SIGTERM', async () => {
    console.log('Shutting down worker...');
    await prisma.$disconnect();
    process.exit(0);
});

main().catch(console.error);
