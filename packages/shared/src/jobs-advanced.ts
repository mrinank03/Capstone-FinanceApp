/**
 * The step-based side jobs, L2 to L7.
 *
 * Unlike the L0/L1 jobs, which send the whole round up front and score it once,
 * these play out over several commits. Anything uncertain (tomorrow's price,
 * next month's bikes, the surprise gig) is generated from the seed but kept in
 * the server-only `answer` and only revealed by a step *after* the player has
 * committed to a choice — so the client never knows an outcome before it has
 * decided. Progress between steps lives on JobRun.progress, written only by the
 * server.
 *
 * Each job's level concept is the mechanic itself:
 *   L2 Gig Board        lock-in pays more, breaking it costs (FD logic)
 *   L3 Bike Mechanic    a real loan: EMI, tenure, interest, missed payments
 *   L4 Property         rent is not profit; tax on rent with the real slabs
 *   L4 Photographer     taxable income, marginal vs effective rate, deductions
 *   L5 Market Vendor    news shifts odds, not results; capital gains tax
 *   L6 Café Manager     steady buying (SIP) averages the cost; compounding
 *   L7 Drop-Shipping    spreading risk, and rebalancing after a shock
 *
 * Pay follows the result: each scorer returns `earned` in coins, and the
 * payslip pays that (capped at the job's basePay) rather than a flat rate.
 */

import { INCOME_TAX_SLABS, RENTAL_TAXABLE_SHARE } from './finance';
import {
    type Answers,
    type JobContext,
    type JobProgress,
    type JobRound,
    type GeneratedRound,
    type Rng,
    type ScoreResult,
    type StepOutcome,
    CITY_SPOTS,
    HOUSE_SPOT_IDS,
    JobStepError,
    arr,
    bool,
    fmt,
    int,
    num,
    optionsAround,
    pick,
    requireMath,
    sample,
    shuffle,
    str,
} from './jobs-core';

export type AdvancedKind =
    | 'gig_board'
    | 'bike_repair'
    | 'property_helper'
    | 'photographer'
    | 'market_vendor'
    | 'cafe_pricing'
    | 'dropship';

export interface AdvancedJob {
    generate(rng: Rng, ctx: JobContext): GeneratedRound;
    /** Absent for jobs that are submitted in one go (Property). */
    step?(round: JobRound, answer: Answers, progress: JobProgress, action: Answers, ctx: JobContext): StepOutcome;
    score(round: JobRound, answer: Answers, submission: Answers, ctx: JobContext): ScoreResult;
}

const round100 = (v: number) => Math.round(v / 100) * 100;
const round10 = (v: number) => Math.round(v / 10) * 10;
const nowOf = (ctx: JobContext) => ctx.now ?? Date.now();
const nonCitySpots = () => CITY_SPOTS.filter((s) => s.id !== 'depot');
const spotOf = (s: (typeof CITY_SPOTS)[number]) => ({ id: s.id, label: s.label, col: s.col, row: s.row });

/** Refuse a step that arrives faster than the thing it reports could be done. */
function requireGap(progress: JobProgress, ctx: JobContext, minMs: number, what: string) {
    const last = num(progress.lastAt);
    if (Number.isFinite(last) && nowOf(ctx) - last < minMs) {
        throw new JobStepError(`That was faster than ${what} can be done.`);
    }
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));

// =====================================================================
// L2 — WEEKLY GIG BOARD (phone to book, then the city)
// =====================================================================

const GIG_TYPES = [
    { title: 'Car wash', emoji: '🚗', target: '🫧', filler: '🚙', verb: 'Scrub off every soapy spot' },
    { title: 'Garden clean-up', emoji: '🌿', target: '🍂', filler: '🌱', verb: 'Rake up every leaf' },
    { title: 'Flyer drop', emoji: '📄', target: '📬', filler: '🏠', verb: 'Post a flyer in every letterbox' },
    { title: 'Party helper', emoji: '🎈', target: '🎈', filler: '🪑', verb: 'Hang up every balloon' },
    { title: 'Moving boxes', emoji: '📦', target: '📦', filler: '🛋️', verb: 'Carry out every box' },
    { title: 'Fence painting', emoji: '🖌️', target: '🟫', filler: '🟩', verb: 'Paint every bare plank' },
    { title: 'Babysitting', emoji: '🍼', target: '🧸', filler: '🛏️', verb: 'Tidy away every toy' },
];
const GIG_DAYS = ['Monday', 'Wednesday', 'Friday'];
/** A signed week contract pays this much extra on the whole week… */
export const GIG_CONTRACT_BONUS = 0.3;
/** …and breaking it costs this share of the week's value. */
export const GIG_BREAK_PENALTY = 0.3;
/** Seconds a gig's task takes at the very least, travel aside. */
const GIG_MIN_STEP_MS = 2500;

interface GigPublic {
    id: string;
    day: string;
    title: string;
    emoji: string;
    target: string;
    filler: string;
    verb: string;
    targets: number;
    spot: { id: string; label: string; col: number; row: number };
    pay: number;
}

function genGigBoard(rng: Rng): GeneratedRound {
    const spots = sample(rng, nonCitySpots(), 4);
    const types = sample(rng, GIG_TYPES, 4);
    const makeGig = (i: number, id: string, day: string, pay: number): GigPublic => ({
        id,
        day,
        title: types[i].title,
        emoji: types[i].emoji,
        target: types[i].target,
        filler: types[i].filler,
        verb: types[i].verb,
        targets: int(rng, 4, 6),
        spot: spotOf(spots[i]),
        pay,
    });
    const gigs = [0, 1, 2].map((i) => makeGig(i, `g${i}`, GIG_DAYS[i], int(rng, 10, 15) * 700));
    const total = gigs.reduce((s, g) => s + g.pay, 0);

    // The week is quiet or busy; the forecast is right 4 times in 5. A busy
    // week throws up a last-minute gig worth breaking a contract for.
    const weekType = rng() < 0.5 ? 'quiet' : 'busy';
    const forecast = rng() < 0.8 ? weekType : weekType === 'quiet' ? 'busy' : 'quiet';
    const extra = weekType === 'quiet' ? total * rng() * 0.12 : total * (0.5 + rng() * 0.5);
    const offer = makeGig(3, 'offer', 'Friday', round100(gigs[2].pay + extra));
    offer.title = `${offer.title} (last-minute)`;

    return {
        round: {
            gigs,
            forecast,
            contractValue: total,
            contractBonus: Math.round(total * GIG_CONTRACT_BONUS),
            breakPenalty: Math.round(total * GIG_BREAK_PENALTY),
        },
        answer: { weekType, offer },
    };
}

interface GigProgress {
    plan?: 'flex' | 'contract';
    done: string[];
    offerRevealed: boolean;
    offerAccepted: boolean | null;
    lastAt?: number;
}

const gigProgress = (p: JobProgress): GigProgress => ({
    plan: p.plan === 'flex' || p.plan === 'contract' ? p.plan : undefined,
    done: arr(p.done).map(str),
    offerRevealed: p.offerRevealed === true,
    offerAccepted: bool(p.offerAccepted),
    lastAt: num(p.lastAt),
});

/** The next gig the player must work, or null if a decision is pending or the week is over. */
export function nextGig(p: GigProgress): string | null {
    if (!p.done.includes('g0')) return 'g0';
    if (!p.done.includes('g1')) return 'g1';
    if (p.done.includes('g2') || p.done.includes('offer')) return null;
    if (p.offerAccepted === null) return null;
    return p.offerAccepted ? 'offer' : 'g2';
}

const gigWeekOver = (p: GigProgress) => p.done.includes('g2') || p.done.includes('offer');

function stepGigBoard(round: JobRound, answer: Answers, progress: JobProgress, action: Answers, ctx: JobContext): StepOutcome {
    const p = gigProgress(progress);
    const type = str(action.type);

    if (type === 'plan') {
        if (p.plan) throw new JobStepError('This week is already booked.');
        const plan = str(action.plan);
        if (plan !== 'flex' && plan !== 'contract') throw new JobStepError('Pick flexible gigs or the week contract.');
        return {
            progress: { plan, done: [], offerRevealed: false, offerAccepted: null, lastAt: nowOf(ctx) },
            reveal: { plan },
            done: false,
        };
    }
    if (!p.plan) throw new JobStepError('Book the week first.');

    if (type === 'gig') {
        const id = str(action.id);
        const expected = nextGig(p);
        if (!expected || id !== expected) throw new JobStepError('That is not your next gig.');
        requireGap(progress, ctx, GIG_MIN_STEP_MS, 'that gig');
        const done = [...p.done, id];
        const reveal: Record<string, unknown> = { worked: id };
        let offerRevealed = p.offerRevealed;
        // The surprise only exists once Wednesday is done.
        if (id === 'g1') {
            offerRevealed = true;
            reveal.offer = answer.offer;
        }
        const next: GigProgress = { ...p, done, offerRevealed, lastAt: nowOf(ctx) };
        return { progress: { ...next }, reveal, done: gigWeekOver(next) };
    }

    if (type === 'offer') {
        if (!p.offerRevealed || p.offerAccepted !== null) throw new JobStepError('There is no offer to answer.');
        const accept = bool(action.accept);
        if (accept === null) throw new JobStepError('Take the offer or turn it down.');
        return { progress: { ...p, offerAccepted: accept }, reveal: { accepted: accept }, done: false };
    }

    throw new JobStepError('Unknown step.');
}

function scoreGigBoard(round: JobRound, answer: Answers, _sub: Answers, ctx: JobContext): ScoreResult {
    const p = gigProgress(ctx.progress ?? {});
    const gigs = arr(round.gigs) as GigPublic[];
    const offer = answer.offer as GigPublic;
    const total = num(round.contractValue);
    const bonus = num(round.contractBonus);
    const penaltyIfBroken = num(round.breakPenalty);
    if (!p.plan) return { fraction: 0, scoreLabel: '0%', notes: ['✗ No week was booked.'], earned: 0 };
    if (!ctx.abandoned && !gigWeekOver(p)) throw new JobStepError('The week is not finished yet.');

    const payOf = (id: string) => (id === 'offer' ? offer.pay : gigs.find((g) => g.id === id)?.pay ?? 0);
    const worked = p.done.reduce((s, id) => s + payOf(id), 0);
    const contract = p.plan === 'contract';
    const keptAll = ['g0', 'g1', 'g2'].every((id) => p.done.includes(id));
    const broke = contract && !keptAll;

    const earned = contract && !broke ? worked + bonus : worked;
    const penalty = broke ? penaltyIfBroken : 0;
    const best = Math.max(total + bonus, total - gigs[2].pay + Math.max(gigs[2].pay, offer.pay));
    const net = earned - penalty;

    const notes = [
        contract
            ? `You signed the week contract: +${fmt(bonus)} if all three gigs are done, −${fmt(penaltyIfBroken)} if you break it.`
            : 'You worked flexible gigs: paid as you go, free to change plans.',
        ...p.done.map((id) => {
            const g = id === 'offer' ? offer : gigs.find((x) => x.id === id)!;
            return `✓ ${g.day}: ${g.title} +${fmt(g.pay)}`;
        }),
    ];
    if (p.offerRevealed) {
        notes.push(p.offerAccepted
            ? `You took the last-minute ${offer.title.replace(' (last-minute)', '')} for ${fmt(offer.pay)}${contract ? ' — which broke the contract' : ''}.`
            : `You turned down a last-minute gig worth ${fmt(offer.pay)}.`);
    }
    if (contract && !broke) notes.push(`✓ Contract kept: +${fmt(bonus)} bonus.`);
    if (broke) notes.push(`✗ Contract broken: −${fmt(penaltyIfBroken)} penalty.`);
    notes.push(`The forecast said ${str(round.forecast)}; the week was ${str(answer.weekType)}. Best possible: ${fmt(best)}.`);

    return {
        fraction: clamp01(net / best),
        scoreLabel: `${Math.round(clamp01(net / best) * 100)}%`,
        notes,
        earned,
        penalty,
    };
}

// =====================================================================
// L3 — BIKE MECHANIC (the workshop): a real loan
// =====================================================================

export const BIKE_FIXES = [
    { id: 'patch', label: 'Patch the tyre', emoji: '🩹' },
    { id: 'oil', label: 'Oil the chain', emoji: '🛢️' },
    { id: 'brakes', label: 'Adjust the brakes', emoji: '🛑' },
];
const BIKE_PROBLEMS = [
    { fix: 'patch', symptom: 'Tyre is flat and hissing' },
    { fix: 'patch', symptom: 'Wheel feels soft and bumpy' },
    { fix: 'oil', symptom: 'Chain squeaks on every turn' },
    { fix: 'oil', symptom: 'Chain is rusty and skips' },
    { fix: 'brakes', symptom: 'Takes ages to stop' },
    { fix: 'brakes', symptom: 'Brake lever goes all the way down' },
];
const BIKE_OWNERS = ['Ravi', 'Ella', 'Omar', 'Tara', 'Finn', 'Sana', 'Dev', 'Lina', 'Kai', 'Asha', 'Nils', 'Rhea'];
export const WORKSHOP_MONTHS = 4;
const BIKES_PER_MONTH = 3;
export const BIKE_PAY_PER_FIX = 5600;
export const MISSED_EMI_FEE = 2100;
/** Equipment finance: dear, like most small-business credit. */
export const WORKSHOP_LOAN_RATE = 0.3;
const WORKSHOP_TENURES = [2, 4];
const WORKSHOP_LOANS = [
    { id: 'basic', label: 'Basic tool kit', amount: 21000, fixes: ['patch', 'oil'] },
    { id: 'pro', label: 'Pro tool kit', amount: 42000, fixes: ['patch', 'oil', 'brakes'] },
];

interface WorkshopLoan {
    id: string;
    label: string;
    amount: number;
    fixes: string[];
    tenures: { months: number; emi: number; total: number; interest: number }[];
}

function genBikeRepair(rng: Rng, ctx: JobContext): GeneratedRound {
    const math = requireMath(ctx);
    // Some neighbourhoods wear out brakes; the hint about last season is right 4 times in 5.
    const brakeHeavy = rng() < 0.5;
    const hintSaysBrakes = rng() < 0.8 ? brakeHeavy : !brakeHeavy;
    const brakeChance = brakeHeavy ? 0.65 : 0.1;
    const owners = shuffle(rng, BIKE_OWNERS);
    const brakes = BIKE_PROBLEMS.filter((p) => p.fix === 'brakes');
    const other = BIKE_PROBLEMS.filter((p) => p.fix !== 'brakes');
    const bikes = Array.from({ length: WORKSHOP_MONTHS }, (_, m) =>
        Array.from({ length: BIKES_PER_MONTH }, (_, i) => {
            const problem = rng() < brakeChance ? pick(rng, brakes) : pick(rng, other);
            return { owner: owners[m * BIKES_PER_MONTH + i], symptom: problem.symptom, fix: problem.fix };
        }),
    );
    const loans: WorkshopLoan[] = WORKSHOP_LOANS.map((l) => ({
        ...l,
        tenures: WORKSHOP_TENURES.map((months) => {
            const emi = math.calculateEMI(l.amount, WORKSHOP_LOAN_RATE, months);
            return { months, emi, total: emi * months, interest: emi * months - l.amount };
        }),
    }));
    return {
        round: {
            months: WORKSHOP_MONTHS,
            bikesPerMonth: BIKES_PER_MONTH,
            payPerFix: BIKE_PAY_PER_FIX,
            missedFee: MISSED_EMI_FEE,
            annualRate: WORKSHOP_LOAN_RATE,
            loans,
            hint: hintSaysBrakes
                ? 'Last season the shop saw lots of brake jobs.'
                : 'Last season was mostly punctures and rusty chains.',
            fixes: BIKE_FIXES,
        },
        answer: { bikes },
    };
}

type BikeAnswer = { owner: string; symptom: string; fix: string };

export interface WorkshopMonth {
    month: number;
    correct: number;
    earnings: number;
    due: number;
    paid: number;
    missed: boolean;
    cash: number;
    arrears: number;
}

/** Runs the shop's books month by month. Pure, so steps and the final score agree. */
export function runWorkshop(round: JobRound, answer: Answers, loanId: string, tenure: number, fixesByMonth: string[][]) {
    const loan = (arr(round.loans) as WorkshopLoan[]).find((l) => l.id === loanId)!;
    const plan = loan.tenures.find((t) => t.months === tenure)!;
    const bikes = arr(answer.bikes) as BikeAnswer[][];
    let cash = 0, arrears = 0, fees = 0, repaid = 0;
    const months: WorkshopMonth[] = [];
    fixesByMonth.forEach((fixes, m) => {
        const correct = bikes[m].filter((b, i) => loan.fixes.includes(b.fix) && fixes[i] === b.fix).length;
        const earnings = correct * BIKE_PAY_PER_FIX;
        cash += earnings;
        const due = (m < plan.months ? plan.emi : 0) + arrears;
        const paid = Math.min(cash, due);
        cash -= paid;
        repaid += paid;
        arrears = due - paid;
        const missed = arrears > 0;
        if (missed) {
            arrears += MISSED_EMI_FEE;
            fees += MISSED_EMI_FEE;
        }
        months.push({ month: m + 1, correct, earnings, due, paid, missed, cash, arrears });
    });
    // Instalments not yet due when the shift ends are still owed.
    const notYetDue = plan.emi * Math.max(0, plan.months - fixesByMonth.length);
    return { loan, plan, cash, arrears, fees, repaid, months, net: cash - arrears - notYetDue };
}

function bestWorkshop(round: JobRound, answer: Answers): number {
    const bikes = arr(answer.bikes) as BikeAnswer[][];
    const perfect = bikes.map((month) => month.map((b) => b.fix));
    let best = -Infinity;
    for (const l of WORKSHOP_LOANS) {
        for (const t of WORKSHOP_TENURES) best = Math.max(best, runWorkshop(round, answer, l.id, t, perfect).net);
    }
    return best;
}

const publicBikes = (answer: Answers, m: number) =>
    ((arr(answer.bikes) as BikeAnswer[][])[m] ?? []).map(({ owner, symptom }) => ({ owner, symptom }));

function stepBikeRepair(round: JobRound, answer: Answers, progress: JobProgress, action: Answers, ctx: JobContext): StepOutcome {
    const type = str(action.type);
    const fixesSoFar = arr(progress.fixes).map((f) => arr(f).map(str));

    if (type === 'loan') {
        if (progress.loan) throw new JobStepError('The loan is already signed.');
        const loanId = str(action.loan);
        const tenure = num(action.tenure);
        const loan = (arr(round.loans) as WorkshopLoan[]).find((l) => l.id === loanId);
        const plan = loan?.tenures.find((t) => t.months === tenure);
        if (!loan || !plan) throw new JobStepError('Pick one of the loan offers.');
        return {
            progress: { loan: loanId, tenure, fixes: [], lastAt: nowOf(ctx) },
            reveal: { plan, month: 1, bikes: publicBikes(answer, 0) },
            done: false,
        };
    }

    if (type === 'month') {
        if (!progress.loan) throw new JobStepError('Sign for the tool kit first.');
        const m = fixesSoFar.length;
        if (m >= WORKSHOP_MONTHS) throw new JobStepError('The season is over.');
        const fixes = arr(action.fixes).map(str);
        if (fixes.length !== BIKES_PER_MONTH) throw new JobStepError('Choose a fix for every bike (or skip one you cannot fix).');
        requireGap(progress, ctx, 3000, 'a month of repairs');
        const all = [...fixesSoFar, fixes];
        const run = runWorkshop(round, answer, str(progress.loan), num(progress.tenure), all);
        const result = run.months[m];
        const bikes = (arr(answer.bikes) as BikeAnswer[][])[m];
        const done = m + 1 === WORKSHOP_MONTHS;
        return {
            progress: { ...progress, fixes: all, lastAt: nowOf(ctx) },
            reveal: {
                result,
                needed: bikes.map((b) => b.fix),
                nextBikes: done ? null : publicBikes(answer, m + 1),
            },
            done,
        };
    }
    throw new JobStepError('Unknown step.');
}

function scoreBikeRepair(round: JobRound, answer: Answers, _sub: Answers, ctx: JobContext): ScoreResult {
    const p = ctx.progress ?? {};
    if (!p.loan) return { fraction: 0, scoreLabel: '0%', notes: ['✗ No loan was signed, so the shop never opened.'], earned: 0 };
    const fixes = arr(p.fixes).map((f) => arr(f).map(str));
    if (!ctx.abandoned && fixes.length < WORKSHOP_MONTHS) throw new JobStepError('The season is not over yet.');
    const run = runWorkshop(round, answer, str(p.loan), num(p.tenure), fixes);
    const best = bestWorkshop(round, answer);
    const notes = [
        `Borrowed ${fmt(run.loan.amount)} for the ${run.loan.label.toLowerCase()} over ${run.plan.months} months at ${Math.round(WORKSHOP_LOAN_RATE * 100)}% a year.`,
        `EMI ${fmt(run.plan.emi)} a month · total to repay ${fmt(run.plan.total)} (${fmt(run.plan.interest)} interest).`,
        ...run.months.map((m) =>
            `${m.missed ? '✗' : '✓'} Month ${m.month}: ${m.correct} fixed, +${fmt(m.earnings)}, paid ${fmt(m.paid)} of ${fmt(m.due)} due${m.missed ? ` — missed, ${fmt(MISSED_EMI_FEE)} fee` : ''}`),
        ...(run.fees ? [`Late fees cost ${fmt(run.fees)}.`] : []),
        `Shop profit after repaying the loan: ${fmt(run.net)} (best possible ${fmt(best)}).`,
    ];
    const net = run.net;
    return {
        fraction: clamp01(net / best),
        scoreLabel: `${Math.round(clamp01(net / best) * 100)}%`,
        notes,
        earned: Math.max(0, net),
        // Debt the shop could not clear is the player's to pay.
        penalty: net < 0 ? -net : 0,
    };
}

// =====================================================================
// L4 — PROPERTY ASSISTANT (the city, then the statement)
// =====================================================================

const TENANT_NAMES = ['Mr. Lee', 'Ms. Patel', 'The Garcias', 'Mr. Okafor', 'Ms. Novak', 'The Rossis'];
const REPAIRS = [
    { what: 'Leaking tap', emoji: '🚰' },
    { what: 'Broken window', emoji: '🪟' },
    { what: 'New lock', emoji: '🔒' },
    { what: 'Boiler service', emoji: '🔥' },
];
export const AGENCY_FEE_RATE = 0.1;
/** Paid for each tenant visited. */
export const PROPERTY_VISIT_PAY = 7000;

function genPropertyHelper(rng: Rng, ctx: JobContext): GeneratedRound {
    const math = requireMath(ctx);
    const houses = sample(rng, CITY_SPOTS.filter((s) => HOUSE_SPOT_IDS.includes(s.id)), 3);
    const names = sample(rng, TENANT_NAMES, 3);
    const situations = shuffle(rng, ['repair', 'short', 'empty'] as const);
    const tenants = houses.map((h, i) => {
        const rent = int(rng, 15, 25) * 7000;
        const situation = situations[i];
        const paid = situation === 'empty' ? 0 : situation === 'short' ? rent - int(rng, 3, 8) * 7000 : rent;
        const repair = situation === 'repair' ? { ...pick(rng, REPAIRS), cost: int(rng, 2, 6) * 3500 } : null;
        return {
            id: `t${i}`,
            name: situation === 'empty' ? 'Empty flat' : names[i],
            spot: spotOf(h),
            rent,
            paid,
            situation,
            repair,
        };
    });
    const collected = tenants.reduce((s, t) => s + t.paid, 0);
    const repairCost = tenants.reduce((s, t) => s + (t.repair?.cost ?? 0), 0);
    const fee = Math.round(collected * AGENCY_FEE_RATE);
    const keeps = collected - repairCost - fee;

    // The owner's job puts them in a band; a year of this rent pushes part of it higher.
    const salary = int(rng, 55, 68) * 70000;
    const annualTaxable = Math.round(keeps * 12 * RENTAL_TAXABLE_SHARE);
    const before = math.computeIncomeTax(salary);
    const after = math.computeIncomeTax(salary + annualTaxable);
    const taxOnRent = after.totalTax - before.totalTax;
    const taxStep = Math.max(500, round100(taxOnRent / 4));

    const qs = [
        { text: 'How much rent actually came in this month?', correct: collected, step: 1000 },
        { text: `What does the owner keep this month, after the repair and the ${AGENCY_FEE_RATE * 100}% agency fee?`, correct: keeps, step: 500 },
        {
            text: `The owner earns ${fmt(salary)} a year from their job. A year of this rent adds ${fmt(annualTaxable)} of taxable income (${Math.round(RENTAL_TAXABLE_SHARE * 100)}% of it — the rest is allowed for upkeep). How much extra income tax is that?`,
            correct: taxOnRent,
            step: taxStep,
        },
    ].map((q) => {
        const options = optionsAround(rng, q.correct, q.step);
        return { text: q.text, options, correctIndex: options.indexOf(q.correct) };
    });

    return {
        round: {
            tenants,
            feeRate: AGENCY_FEE_RATE,
            visitPay: PROPERTY_VISIT_PAY,
            ownerSalary: salary,
            taxableShare: RENTAL_TAXABLE_SHARE,
            slabs: INCOME_TAX_SLABS,
            questions: qs.map(({ correctIndex: _c, ...q }) => q),
        },
        answer: {
            correct: qs.map((q) => q.correctIndex),
            collected,
            keeps,
            fee,
            taxOnRent,
            marginalRate: after.marginalRate,
            effectiveBefore: before.effectiveRate,
            effectiveAfter: after.effectiveRate,
        },
    };
}

function scorePropertyHelper(round: JobRound, answer: Answers, sub: Answers): ScoreResult {
    const tenants = arr(round.tenants) as { id: string; name: string }[];
    const visited = [...new Set(arr(sub.visited).map(str))].filter((id) => tenants.some((t) => t.id === id));
    const want = arr(answer.correct).map(num);
    const got = arr(sub.picks).map(num);
    const qs = arr(round.questions) as { text: string; options: number[] }[];
    let right = 0;
    const labels = ['Rent collected', 'Owner keeps', 'Extra tax on a year of rent'];
    const notes = want.map((w, i) => {
        const ok = got[i] === w;
        if (ok) right++;
        return `${ok ? '✓' : '✗'} ${labels[i]}: ${fmt(qs[i].options[w])}`;
    });
    const fee = num(answer.fee);
    notes.push(`The rent pushes part of the owner's income into the ${Math.round(num(answer.marginalRate) * 100)}% band — but only that part. Their overall rate goes from ${(num(answer.effectiveBefore) * 100).toFixed(1)}% to ${(num(answer.effectiveAfter) * 100).toFixed(1)}%.`);
    const visitPay = visited.length * PROPERTY_VISIT_PAY;
    const statementPay = Math.round((fee * right) / want.length);
    notes.push(`Paid ${fmt(PROPERTY_VISIT_PAY)} per visit, plus the agency fee (${fmt(fee)}) for each correct line of the statement.`);
    const earned = visitPay + statementPay;
    const best = tenants.length * PROPERTY_VISIT_PAY + fee;
    return { fraction: clamp01(earned / best), scoreLabel: `${right}/${want.length}`, notes, earned };
}

// =====================================================================
// L4 — EVENT PHOTOGRAPHER (the city): taxable income and slabs
// =====================================================================

const PHOTO_EVENTS = [
    { title: 'Wedding', emoji: '💍', subject: '👰' },
    { title: 'Birthday party', emoji: '🎂', subject: '🥳' },
    { title: 'Shop opening', emoji: '✂️', subject: '🧑‍💼' },
    { title: 'Football match', emoji: '⚽', subject: '⛹️' },
    { title: 'Graduation', emoji: '🎓', subject: '🧑‍🎓' },
];
export const PHOTO_SHOTS_PER_EVENT = 3;
/** A shot this sharp or better is one the client will pay for. */
export const PHOTO_GOOD_QUALITY = 0.8;
export const PHOTO_PAY_GOOD = 3500;
export const PHOTO_PENALTY_BAD = 2800;
const PHOTO_TAX_BONUS = 2100;
/** Longest a single shoot can claim to have lasted, in ms. */
const PHOTO_MAX_SHOOT_MS = 20000;

/**
 * Sharpness of a shot taken `t` ms into the shoot. The subject sways side to
 * side; dead centre is perfectly sharp. The client animates the same curve.
 */
export function photoQuality(periodMs: number, phaseMs: number, t: number): number {
    return 1 - Math.abs(Math.sin((2 * Math.PI * (t + phaseMs)) / periodMs));
}

function genPhotographer(rng: Rng, ctx: JobContext): GeneratedRound {
    const math = requireMath(ctx);
    const spots = sample(rng, nonCitySpots(), 3);
    const kinds = sample(rng, PHOTO_EVENTS, 3);
    const events = kinds.map((k, i) => ({
        id: `e${i}`,
        ...k,
        spot: spotOf(spots[i]),
        periodMs: int(rng, 1500, 2400),
        phaseMs: int(rng, 0, 2000),
    }));

    // The photographer's year so far sits just under a slab line.
    const incomeSoFar = 4900000 - int(rng, 2, 12) * 700;
    const pay = int(rng, 20, 35) * 700;
    const rental = int(rng, 8, 40) * 700;
    const taxable = Math.max(0, pay - rental);
    const before = math.computeIncomeTax(incomeSoFar);
    const after = math.computeIncomeTax(incomeSoFar + taxable);
    const extraTax = after.totalTax - before.totalTax;
    const gain = pay - rental - extraTax;
    const step = Math.max(20, round10(extraTax / 3) || 20);
    const options = shuffle(rng, [...new Set([extraTax, extraTax + step, extraTax + 2 * step, Math.max(0, extraTax - step)])]);

    return {
        round: {
            events,
            shotsPerEvent: PHOTO_SHOTS_PER_EVENT,
            goodQuality: PHOTO_GOOD_QUALITY,
            payGood: PHOTO_PAY_GOOD,
            penaltyBad: PHOTO_PENALTY_BAD,
            taxBonus: PHOTO_TAX_BONUS,
            booking: {
                incomeSoFar,
                pay,
                rental,
                slabs: INCOME_TAX_SLABS,
                taxOptions: options,
            },
        },
        answer: {
            taxCorrect: options.indexOf(extraTax),
            extraTax,
            gain,
            marginalBefore: before.marginalRate,
            marginalAfter: after.marginalRate,
            effectiveAfter: after.effectiveRate,
        },
    };
}

type PhotoEvent = { id: string; title: string; periodMs: number; phaseMs: number };

function stepPhotographer(round: JobRound, _answer: Answers, progress: JobProgress, action: Answers, ctx: JobContext): StepOutcome {
    if (str(action.type) !== 'shoot') throw new JobStepError('Unknown step.');
    const events = arr(round.events) as PhotoEvent[];
    const ev = events.find((e) => e.id === str(action.event));
    if (!ev) throw new JobStepError('No such event.');
    const shots = (progress.shots ?? {}) as Record<string, number[]>;
    if (shots[ev.id]) throw new JobStepError('You already shot this event.');
    const times = arr(action.times).map(num);
    const valid =
        times.length === PHOTO_SHOTS_PER_EVENT &&
        times.every((t, i) => Number.isFinite(t) && t >= 0 && t <= PHOTO_MAX_SHOOT_MS && (i === 0 || t > times[i - 1]));
    if (!valid) throw new JobStepError('Take three shots.');
    // The last shot cannot have been taken later than the time that has passed.
    requireGap(progress, ctx, Math.max(1500, times[times.length - 1] - 500), 'that shoot');
    const qualities = times.map((t) => Math.round(photoQuality(ev.periodMs, ev.phaseMs, t) * 100) / 100);
    const next = { ...shots, [ev.id]: qualities };
    return {
        progress: { ...progress, shots: next, lastAt: nowOf(ctx) },
        reveal: { event: ev.id, qualities },
        done: events.every((e) => next[e.id]),
    };
}

function scorePhotographer(round: JobRound, answer: Answers, sub: Answers, ctx: JobContext): ScoreResult {
    const events = arr(round.events) as (PhotoEvent & { title: string })[];
    const shots = ((ctx.progress ?? {}).shots ?? {}) as Record<string, number[]>;
    if (!ctx.abandoned && !events.every((e) => shots[e.id])) throw new JobStepError('Shoot every event first.');
    const booking = round.booking as { incomeSoFar: number; pay: number; rental: number; taxOptions: number[] };

    const deliver = new Set(arr(sub.deliver).map(str));
    let good = 0, bad = 0;
    for (const e of events) {
        (shots[e.id] ?? []).forEach((q, k) => {
            if (!deliver.has(`${e.id}-${k}`)) return;
            if (q >= PHOTO_GOOD_QUALITY) good++;
            else bad++;
        });
    }
    const take = sub.takeBooking === true;
    const taxRight = num(sub.taxPick) === num(answer.taxCorrect);
    const gain = num(answer.gain);
    const extraTax = num(answer.extraTax);

    const earned = good * PHOTO_PAY_GOOD - bad * PHOTO_PENALTY_BAD + (take ? gain : 0) + (taxRight ? PHOTO_TAX_BONUS : 0);
    const best = events.length * PHOTO_SHOTS_PER_EVENT * PHOTO_PAY_GOOD + Math.max(0, gain) + PHOTO_TAX_BONUS;

    const taxableExtra = Math.max(0, booking.pay - booking.rental);
    const notes = [
        `✓ ${good} sharp photo${good === 1 ? '' : 's'} delivered × ${fmt(PHOTO_PAY_GOOD)}`,
        ...(bad ? [`✗ ${bad} blurry photo${bad === 1 ? '' : 's'} delivered × −${fmt(PHOTO_PENALTY_BAD)}`] : []),
        `Extra booking: ${fmt(booking.pay)} pay − ${fmt(booking.rental)} camera rental = ${fmt(taxableExtra)} taxable (the rental is deductible).`,
        `Extra tax: ${fmt(extraTax)} — only the part above ${fmt(700000)} pays ${Math.round(num(answer.marginalAfter) * 100)}%. Overall rate stays ${(num(answer.effectiveAfter) * 100).toFixed(1)}%.`,
        take
            ? `${gain > 0 ? '✓' : '✗'} You took the booking: ${fmt(gain)} after rental and tax.`
            : `${gain > 0 ? '✗' : '✓'} You turned it down${gain > 0 ? ` — it would have left you ${fmt(gain)} better off` : ''}.`,
        `${taxRight ? '✓' : '✗'} Extra tax worked out ${taxRight ? 'right' : 'wrong'}${taxRight ? ` (+${fmt(PHOTO_TAX_BONUS)})` : ''}.`,
    ];
    return {
        fraction: clamp01(earned / best),
        scoreLabel: `${Math.round(clamp01(earned / best) * 100)}%`,
        notes,
        earned: Math.max(0, earned),
    };
}

// =====================================================================
// L5 — MARKET VENDOR (the market): odds, not results; capital gains
// =====================================================================

const MARKET_GOODS = [
    { id: 'wheat', name: 'Wheat', emoji: '🌾' },
    { id: 'onions', name: 'Onions', emoji: '🧅' },
    { id: 'coffee', name: 'Coffee beans', emoji: '☕' },
    { id: 'cotton', name: 'Cotton', emoji: '🧶' },
    { id: 'silver', name: 'Silver', emoji: '🥈' },
];
export const MARKET_DAYS = 3;
export const MARKET_BUDGET = 210000;
/** Profit that counts as a top day's trading (Gold), in coins. */
const MARKET_TARGET = Math.round(MARKET_BUDGET * 0.12);
type Mood = 'good' | 'none' | 'bad';
/**
 * How news shifts the odds. Good news makes a rise likely, never certain.
 * Expected moves: good ≈ +4%, none ≈ +0.5%, bad ≈ −6%.
 */
export const MARKET_ODDS: Record<Mood, { pUp: number; up: number; down: number }> = {
    good: { pUp: 0.65, up: 0.12, down: -0.1 },
    none: { pUp: 0.5, up: 0.08, down: -0.07 },
    bad: { pUp: 0.35, up: 0.06, down: -0.12 },
};
const MARKET_HEADLINES: Record<Mood, string[]> = {
    good: ['Big buyers are asking for {g}', 'Poor harvest elsewhere — {g} in demand', 'Exporters are buying up {g}'],
    none: ['A quiet day for {g}', 'No news about {g}'],
    bad: ['A glut of {g} has arrived', 'Shoppers are cutting back on {g}', 'Warehouses are full of {g}'],
};

function genMarketVendor(rng: Rng): GeneratedRound {
    const goods = sample(rng, MARKET_GOODS, 3);
    const start = goods.map(() => int(rng, 20, 60) * 100);
    const headlines: { mood: Mood; text: string }[][] = [];
    const evenings: number[][] = [];
    const ups: boolean[][] = [];
    let morning = start;
    for (let d = 0; d < MARKET_DAYS; d++) {
        const day = goods.map((g) => {
            const mood = pick(rng, ['good', 'none', 'bad'] as const);
            return { mood, text: pick(rng, MARKET_HEADLINES[mood]).replace('{g}', g.name.toLowerCase()) };
        });
        const up = day.map((h) => rng() < MARKET_ODDS[h.mood].pUp);
        const evening = morning.map((p, i) => round10(p * (1 + (up[i] ? MARKET_ODDS[day[i].mood].up : MARKET_ODDS[day[i].mood].down))));
        headlines.push(day);
        evenings.push(evening);
        ups.push(up);
        morning = evening;
    }
    return {
        round: { budget: MARKET_BUDGET, days: MARKET_DAYS, goods, startPrices: start, headlines, odds: MARKET_ODDS },
        answer: { evenings, ups },
    };
}

interface Holding { crates: number; cost: number }
interface MarketProgress {
    day: number;
    stage: 'morning' | 'evening';
    cash: number;
    holdings: Record<string, Holding>;
    taxPaid: number;
    log: string[];
    lastAt?: number;
}

const marketProgress = (p: JobProgress): MarketProgress => ({
    day: Number.isInteger(p.day) ? (p.day as number) : 0,
    stage: p.stage === 'evening' ? 'evening' : 'morning',
    cash: Number.isFinite(p.cash) ? (p.cash as number) : MARKET_BUDGET,
    holdings: (p.holdings as Record<string, Holding>) ?? {},
    taxPaid: num(p.taxPaid) || 0,
    log: arr(p.log).map(str),
    lastAt: num(p.lastAt),
});

function marketMorningPrices(round: JobRound, answer: Answers, day: number): number[] {
    return day === 0 ? (arr(round.startPrices) as number[]) : (arr(answer.evenings) as number[][])[day - 1];
}

function sellHolding(math: ReturnType<typeof requireMath>, p: MarketProgress, id: string, price: number, name: string) {
    const h = p.holdings[id];
    if (!h || h.crates <= 0) return;
    const proceeds = h.crates * price;
    const cg = math.computeCapitalGains(proceeds, h.cost, 1);
    p.cash += proceeds - cg.tax;
    p.taxPaid += cg.tax;
    p.log.push(`Sold ${h.crates} × ${name} for ${fmt(proceeds)} (${cg.gain >= 0 ? 'gain' : 'loss'} ${fmt(cg.gain)}${cg.tax ? `, tax ${fmt(cg.tax)}` : ''})`);
    delete p.holdings[id];
}

function stepMarketVendor(round: JobRound, answer: Answers, progress: JobProgress, action: Answers, ctx: JobContext): StepOutcome {
    const math = requireMath(ctx);
    const p = marketProgress(progress);
    const goods = arr(round.goods) as { id: string; name: string }[];
    const type = str(action.type);
    if (p.day >= MARKET_DAYS) throw new JobStepError('The market is closed.');

    if (type === 'buy') {
        if (p.stage !== 'morning') throw new JobStepError('Sell or hold first.');
        requireGap(progress, ctx, 1500, 'a morning of buying');
        const prices = marketMorningPrices(round, answer, p.day);
        const buys = (action.buys ?? {}) as Record<string, unknown>;
        let cost = 0;
        const plan: [number, number][] = [];
        goods.forEach((g, i) => {
            const crates = num(buys[g.id]) || 0;
            if (!Number.isInteger(crates) || crates < 0) throw new JobStepError('Crates must be whole numbers.');
            if (crates > 0) plan.push([i, crates]);
            cost += crates * prices[i];
        });
        if (cost > p.cash) throw new JobStepError('You cannot afford that many crates.');
        for (const [i, crates] of plan) {
            const h = p.holdings[goods[i].id] ?? { crates: 0, cost: 0 };
            p.holdings[goods[i].id] = { crates: h.crates + crates, cost: h.cost + crates * prices[i] };
            p.log.push(`Day ${p.day + 1}: bought ${crates} × ${goods[i].name} at ${fmt(prices[i])}`);
        }
        p.cash -= cost;
        p.stage = 'evening';
        p.lastAt = nowOf(ctx);
        const evening = (arr(answer.evenings) as number[][])[p.day];
        return { progress: { ...p }, reveal: { day: p.day, evening, cash: p.cash, holdings: p.holdings }, done: false };
    }

    if (type === 'sell') {
        if (p.stage !== 'evening') throw new JobStepError('Buy (or skip buying) first.');
        const evening = (arr(answer.evenings) as number[][])[p.day];
        const sell = new Set(arr(action.sell).map(str));
        const lastDay = p.day === MARKET_DAYS - 1;
        goods.forEach((g, i) => {
            // On the last evening everything still held is sold.
            if (sell.has(g.id) || lastDay) sellHolding(math, p, g.id, evening[i], g.name);
        });
        p.day += 1;
        p.stage = 'morning';
        p.lastAt = nowOf(ctx);
        const done = p.day >= MARKET_DAYS;
        return {
            progress: { ...p },
            reveal: { cash: p.cash, holdings: p.holdings, taxPaid: p.taxPaid, morning: done ? null : evening },
            done,
        };
    }
    throw new JobStepError('Unknown step.');
}

function scoreMarketVendor(round: JobRound, answer: Answers, _sub: Answers, ctx: JobContext): ScoreResult {
    const p = marketProgress(ctx.progress ?? {});
    if (!ctx.abandoned && p.day < MARKET_DAYS) throw new JobStepError('The market is still open.');
    // Quitting: anything still held is valued at the last price you saw, untaxed.
    let value = p.cash;
    if (p.day < MARKET_DAYS) {
        const goods = arr(round.goods) as { id: string }[];
        const prices = p.stage === 'evening' ? (arr(answer.evenings) as number[][])[p.day] : marketMorningPrices(round, answer, p.day);
        goods.forEach((g, i) => { value += (p.holdings[g.id]?.crates ?? 0) * prices[i]; });
    }
    const profit = value - MARKET_BUDGET;
    return {
        fraction: clamp01(profit / MARKET_TARGET),
        scoreLabel: `${profit >= 0 ? '+' : ''}${fmt(profit)}`,
        notes: [
            ...p.log,
            ...(p.taxPaid ? [`Capital gains tax paid: ${fmt(p.taxPaid)} (${15}% of each profitable sale).`] : []),
            `Started with ${fmt(MARKET_BUDGET)}, finished with ${fmt(value)}: ${profit >= 0 ? 'profit' : 'loss'} ${fmt(profit)}.`,
            `Good news only made a rise likely — it never promised one.`,
        ],
        earned: Math.max(0, profit),
    };
}

// =====================================================================
// L6 — CAFÉ MANAGER (the Café): steady buying and compounding
// =====================================================================

export const CAFE_MONTHS = 6;
/** Kilos of beans the café gets through each month. */
export const CAFE_NEED_KG = 10;
/** The fixed monthly amount — the café's SIP. */
export const CAFE_SIP = 35000;
/** Interest on the bean fund each month. */
export const CAFE_FUND_RATE = 0.005;
/** The store room holds this much; you cannot buy past it. */
export const CAFE_STORAGE_KG = 25;
/** Running out means buying at the corner shop at a mark-up. */
export const CAFE_EMERGENCY_MARKUP = 0.5;
const CAFE_START_STOCK = 15;
const CAFE_BASE_PAY = 24500;
/** Saving this much against the plain plan counts as a top shift. */
const CAFE_TARGET_SAVING = 2100;
type CafeChoice = 'sip' | 'need' | 'wait' | 'stock';
const CAFE_CHOICES: CafeChoice[] = ['sip', 'need', 'wait', 'stock'];

function genCafePricing(rng: Rng): GeneratedRound {
    const prices: number[] = [int(rng, 40, 60) * 10];
    for (let m = 1; m < CAFE_MONTHS; m++) {
        const next = round10(prices[m - 1] * (1 + (rng() * 0.36 - 0.18)));
        prices.push(Math.min(900, Math.max(250, next)));
    }
    return {
        round: {
            months: CAFE_MONTHS,
            needKg: CAFE_NEED_KG,
            sip: CAFE_SIP,
            deposit: CAFE_SIP,
            fundRate: CAFE_FUND_RATE,
            emergencyMarkup: CAFE_EMERGENCY_MARKUP,
            startStock: CAFE_START_STOCK,
            storageKg: CAFE_STORAGE_KG,
            firstPrice: prices[0],
        },
        answer: { prices },
    };
}

export interface CafeMonth {
    month: number;
    price: number;
    choice: CafeChoice;
    interest: number;
    spent: number;
    kgBought: number;
    emergencyKg: number;
    emergencyCost: number;
    fund: number;
    stock: number;
}

/** Runs the café's bean fund month by month. Pure, so steps and score agree. */
export function runCafe(prices: number[], choices: CafeChoice[]) {
    let fund = 0, stock = CAFE_START_STOCK, spentTotal = 0, emergencyTotal = 0, interestTotal = 0, kgTotal = 0;
    const months: CafeMonth[] = [];
    choices.forEach((choice, m) => {
        const price = prices[m];
        // Compounding: last month's balance earns interest before the deposit.
        // The café covers a shortfall from takings, so the fund can dip below
        // zero, and then the interest works against it.
        const interest = Math.round(fund * CAFE_FUND_RATE);
        fund += interest + CAFE_SIP;
        interestTotal += interest;
        const want = choice === 'sip' ? CAFE_SIP : choice === 'stock' ? CAFE_SIP * 2 : choice === 'need' ? Math.max(0, CAFE_NEED_KG - stock) * price : 0;
        // The store room caps how much you can hold.
        const room = Math.max(0, CAFE_STORAGE_KG - stock) * price;
        const spent = Math.round(Math.min(want, room));
        const kgBought = Math.round((spent / price) * 10) / 10;
        fund -= spent;
        spentTotal += spent;
        kgTotal += kgBought;
        stock = Math.round((stock + kgBought) * 10) / 10;
        let emergencyKg = 0, emergencyCost = 0;
        if (stock < CAFE_NEED_KG) {
            emergencyKg = Math.round((CAFE_NEED_KG - stock) * 10) / 10;
            emergencyCost = Math.round(emergencyKg * price * (1 + CAFE_EMERGENCY_MARKUP));
            emergencyTotal += emergencyCost;
            stock = 0;
        } else {
            stock = Math.round((stock - CAFE_NEED_KG) * 10) / 10;
        }
        months.push({ month: m + 1, price, choice, interest, spent, kgBought, emergencyKg, emergencyCost, fund, stock });
    });
    const lastPrice = prices[Math.max(0, choices.length - 1)];
    // Beans left over are sold back to the supplier at the last price.
    const leftoverValue = Math.round(stock * lastPrice);
    // What the beans the café used actually cost, net of the fund's interest.
    const beanCost = spentTotal + emergencyTotal - leftoverValue - interestTotal;
    return { months, fund, stock, spentTotal, kgTotal, emergencyTotal, interestTotal, leftoverValue, beanCost };
}

/** The plain plan: each month, buy exactly what is needed. The yardstick. */
function cafeBenchmark(prices: number[], months: number) {
    return runCafe(prices, Array.from({ length: months }, () => 'need' as CafeChoice)).beanCost;
}

function stepCafePricing(round: JobRound, answer: Answers, progress: JobProgress, action: Answers, ctx: JobContext): StepOutcome {
    if (str(action.type) !== 'month') throw new JobStepError('Unknown step.');
    const choice = str(action.choice) as CafeChoice;
    if (!CAFE_CHOICES.includes(choice)) throw new JobStepError('Pick how to buy this month.');
    const choices = arr(progress.choices).map(str) as CafeChoice[];
    if (choices.length >= CAFE_MONTHS) throw new JobStepError('The six months are up.');
    requireGap(progress, ctx, 1200, 'a month');
    const prices = arr(answer.prices) as number[];
    const all = [...choices, choice];
    const run = runCafe(prices, all);
    const done = all.length === CAFE_MONTHS;
    return {
        progress: { choices: all, lastAt: nowOf(ctx) },
        reveal: { result: run.months[all.length - 1], nextPrice: done ? null : prices[all.length] },
        done,
    };
}

function scoreCafePricing(round: JobRound, answer: Answers, _sub: Answers, ctx: JobContext): ScoreResult {
    const choices = arr((ctx.progress ?? {}).choices).map(str) as CafeChoice[];
    if (!choices.length) return { fraction: 0, scoreLabel: '0%', notes: ['✗ No beans were bought.'], earned: 0 };
    if (!ctx.abandoned && choices.length < CAFE_MONTHS) throw new JobStepError('The six months are not over yet.');
    const prices = arr(answer.prices) as number[];
    const run = runCafe(prices, choices);
    const benchmark = cafeBenchmark(prices, choices.length);
    const saved = benchmark - run.beanCost;
    const earned = CAFE_BASE_PAY + saved;
    const avgPrice = prices.slice(0, choices.length).reduce((s, p) => s + p, 0) / choices.length;
    const avgPaid = run.kgTotal > 0 ? run.spentTotal / run.kgTotal : 0;
    const label: Record<CafeChoice, string> = { sip: 'fixed amount', need: 'just what we need', wait: 'waited', stock: 'stocked up' };
    return {
        fraction: clamp01(earned / (CAFE_BASE_PAY + CAFE_TARGET_SAVING)),
        scoreLabel: `${saved >= 0 ? 'saved' : 'lost'} ${fmt(Math.abs(saved))}`,
        notes: [
            ...run.months.map((m) =>
                `${m.emergencyKg ? '✗' : '✓'} Month ${m.month} at ${fmt(m.price)}/kg: ${label[m.choice]}${m.spent ? `, ${m.kgBought} kg for ${fmt(m.spent)}` : ''}${m.emergencyKg ? ` — ran out, ${m.emergencyKg} kg at the mark-up (${fmt(m.emergencyCost)})` : ''}`),
            ...(run.kgTotal > 0 ? [`You paid ${fmt(Math.round(avgPaid))}/kg on average; the average price was ${fmt(Math.round(avgPrice))}/kg.`] : []),
            `The bean fund earned ${fmt(run.interestTotal)} interest, compounding at ${CAFE_FUND_RATE * 100}% a month.`,
            `Beans cost the café ${fmt(run.beanCost)}, against ${fmt(benchmark)} for buying just what was needed: ${saved >= 0 ? 'saved' : 'lost'} ${fmt(Math.abs(saved))}.`,
            'Your pay is a base plus whatever you saved (or minus what you lost).',
        ],
        earned: Math.max(0, earned),
    };
}

// =====================================================================
// L7 — DROP-SHIPPING STORE (the phone): spreading risk, rebalancing
// =====================================================================

const DROP_LINES = [
    { name: 'Phone cases', emoji: '📱' },
    { name: 'Water bottles', emoji: '🧴' },
    { name: 'Headphones', emoji: '🎧' },
    { name: 'Desk lamps', emoji: '💡' },
    { name: 'Backpacks', emoji: '🎒' },
    { name: 'Sneakers', emoji: '👟' },
];
export const DROP_SLOTS = 12;
export const DROP_LISTING_FEE = 150;
const DROP_WEEKS = 2;
const DROP_SHOCK_DEMAND = 1;

function genDropship(rng: Rng): GeneratedRound {
    const lines = sample(rng, DROP_LINES, 4).map((l, i) => ({
        id: `l${i}`,
        ...l,
        margin: int(rng, 3, 9) * 100,
        demand: int(rng, 3, 6),
    }));
    // The trending line (best margin) is the most exposed: half of all shocks hit it.
    const trending = lines.reduce((b, l) => (l.margin > b.margin ? l : b), lines[0]);
    const others = lines.filter((l) => l.id !== trending.id);
    const shocked = rng() < 0.5 ? trending : pick(rng, others);
    const shockKind = pick(rng, ['A supplier strike', 'A shipping delay', 'A bad review went viral']);
    const continues = rng() < 0.6;
    return {
        round: { lines, slots: DROP_SLOTS, listingFee: DROP_LISTING_FEE, weeks: DROP_WEEKS, trending: trending.id },
        answer: { shocked: shocked.id, shockKind, continues },
    };
}

type DropLine = { id: string; name: string; emoji: string; margin: number; demand: number };

function dropDemand(answer: Answers, line: DropLine, week: number): number {
    if (line.id !== str(answer.shocked)) return line.demand;
    if (week === 0) return DROP_SHOCK_DEMAND;
    return answer.continues === true ? DROP_SHOCK_DEMAND : line.demand;
}

function dropWeek(lines: DropLine[], answer: Answers, week: number, alloc: Record<string, number>) {
    return lines.map((l) => {
        const stocked = alloc[l.id] ?? 0;
        const demand = dropDemand(answer, l, week);
        const sold = Math.min(stocked, demand);
        return { id: l.id, stocked, demand, sold, profit: sold * l.margin - stocked * DROP_LISTING_FEE };
    });
}

/** Best possible week knowing the real demand: fill by margin, up to demand. */
function dropBestWeek(lines: DropLine[], answer: Answers, week: number): number {
    let slots = DROP_SLOTS, total = 0;
    for (const l of [...lines].sort((a, b) => b.margin - a.margin)) {
        if (l.margin <= DROP_LISTING_FEE) continue;
        const n = Math.min(slots, dropDemand(answer, l, week));
        total += n * (l.margin - DROP_LISTING_FEE);
        slots -= n;
    }
    return total;
}

function parseAlloc(lines: DropLine[], raw: unknown): Record<string, number> {
    const src = (raw ?? {}) as Record<string, unknown>;
    const alloc: Record<string, number> = {};
    let total = 0;
    for (const l of lines) {
        const n = num(src[l.id]) || 0;
        if (!Number.isInteger(n) || n < 0) throw new JobStepError('Stock must be whole numbers.');
        alloc[l.id] = n;
        total += n;
    }
    if (total > DROP_SLOTS) throw new JobStepError(`You only have ${DROP_SLOTS} listing slots.`);
    if (total === 0) throw new JobStepError('List at least one item.');
    return alloc;
}

function stepDropship(round: JobRound, answer: Answers, progress: JobProgress, action: Answers, ctx: JobContext): StepOutcome {
    if (str(action.type) !== 'week') throw new JobStepError('Unknown step.');
    const lines = arr(round.lines) as DropLine[];
    const weeks = arr(progress.allocs) as Record<string, number>[];
    if (weeks.length >= DROP_WEEKS) throw new JobStepError('The store has closed its books.');
    requireGap(progress, ctx, 1500, 'a week of trading');
    const alloc = parseAlloc(lines, action.alloc);
    const week = weeks.length;
    const results = dropWeek(lines, answer, week, alloc);
    const shocked = lines.find((l) => l.id === str(answer.shocked))!;
    const reveal: Record<string, unknown> = { week, results };
    if (week === 0) {
        reveal.shock = { line: shocked.id, text: `${str(answer.shockKind)} hit ${shocked.name.toLowerCase()} — only ${DROP_SHOCK_DEMAND} sold.` };
        reveal.news = answer.continues === true
            ? `It is not over: ${shocked.name.toLowerCase()} will stay slow next week.`
            : `Good news: ${shocked.name.toLowerCase()} are back to normal next week.`;
    }
    const all = [...weeks, alloc];
    return { progress: { allocs: all, lastAt: nowOf(ctx) }, reveal, done: all.length === DROP_WEEKS };
}

function scoreDropship(round: JobRound, answer: Answers, _sub: Answers, ctx: JobContext): ScoreResult {
    const lines = arr(round.lines) as DropLine[];
    const allocs = arr((ctx.progress ?? {}).allocs) as Record<string, number>[];
    if (!allocs.length) return { fraction: 0, scoreLabel: '0%', notes: ['✗ Nothing was listed.'], earned: 0 };
    if (!ctx.abandoned && allocs.length < DROP_WEEKS) throw new JobStepError('Finish both weeks first.');
    let earned = 0, best = 0;
    const notes: string[] = [];
    allocs.forEach((alloc, w) => {
        const res = dropWeek(lines, answer, w, alloc);
        const profit = res.reduce((s, r) => s + r.profit, 0);
        earned += profit;
        best += dropBestWeek(lines, answer, w);
        const used = res.filter((r) => r.stocked > 0).length;
        notes.push(`Week ${w + 1}: ${used} line${used === 1 ? '' : 's'} stocked, profit ${fmt(profit)}`);
        for (const r of res) {
            if (!r.stocked) continue;
            const l = lines.find((x) => x.id === r.id)!;
            notes.push(`${r.sold === r.stocked ? '✓' : '✗'} ${l.emoji} ${l.name}: ${r.sold}/${r.stocked} sold, ${fmt(r.profit)}`);
        }
    });
    const shocked = lines.find((l) => l.id === str(answer.shocked))!;
    notes.push(`${str(answer.shockKind)} hit ${shocked.name.toLowerCase()}${shocked.id === str(round.trending) ? ' — the trending line' : ''}. A store spread over several lines only loses one slice.`);
    return { fraction: clamp01(earned / best), scoreLabel: `${Math.round(clamp01(earned / best) * 100)}%`, notes, earned: Math.max(0, earned) };
}

// =====================================================================
// REGISTRY
// =====================================================================

export const ADVANCED_JOBS: Record<AdvancedKind, AdvancedJob> = {
    gig_board: { generate: genGigBoard, step: stepGigBoard, score: scoreGigBoard },
    bike_repair: { generate: genBikeRepair, step: stepBikeRepair, score: scoreBikeRepair },
    property_helper: { generate: genPropertyHelper, score: scorePropertyHelper },
    photographer: { generate: genPhotographer, step: stepPhotographer, score: scorePhotographer },
    market_vendor: { generate: genMarketVendor, step: stepMarketVendor, score: scoreMarketVendor },
    cafe_pricing: { generate: genCafePricing, step: stepCafePricing, score: scoreCafePricing },
    dropship: { generate: genDropship, step: stepDropship, score: scoreDropship },
};

export const isAdvancedKind = (kind: string): kind is AdvancedKind => kind in ADVANCED_JOBS;
