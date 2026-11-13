/**
 * Side jobs — the "Gigs" phone app.
 *
 * Each employer offers one short, repeatable job. Jobs are added level by level
 * and each level introduces exactly one new idea, so the difficulty climbs
 * gradually and the last jobs are still only a handful of simple choices:
 *
 *   L0  one action, no pressure      Cashier, Dog Walker
 *   L1  a timer                      Delivery Runner, Tutor
 *   L2  commitments (FD logic)       Express Courier, Gig Board
 *   L3  borrowing (a real loan)      Bike Mechanic
 *   L4  tax and rental income        Property Assistant, Event Photographer
 *   L5  odds, not certainties        Market Vendor
 *   L6  buying steadily (SIP)        Café Manager
 *   L7  spreading risk               Drop-Shipping Store
 *
 * L2 and up are step-based (see jobs-advanced.ts): outcomes are revealed only
 * after the player commits, and pay follows what the shift actually earned.
 *
 * The server generates every round from a seed it keeps, sends the client only
 * the public half, and re-scores the submission itself. The client never says
 * how well it did — only what the player picked — because the pay is real money
 * in the player's ledger.
 */

import {
    type Answers,
    type GeneratedRound,
    type JobContext,
    type JobRound,
    type Rng,
    type ScoreResult,
    type Spot,
    type StepOutcome,
    CITY_SPOTS,
    JobStepError,
    arr,
    blocks,
    createRng,
    fmt,
    int,
    num,
    pick,
    sample,
    shuffle,
    str,
} from './jobs-core';
import { ADVANCED_JOBS, isAdvancedKind } from './jobs-advanced';

export * from './jobs-core';
export * from './jobs-advanced';

// ===========================================
// DEFINITIONS
// ===========================================

export type JobKind =
    | 'cashier'
    | 'dog_walker'
    | 'delivery'
    | 'tutor'
    | 'gig_board'
    | 'bike_repair'
    | 'property_helper'
    | 'photographer'
    | 'dropship'
    | 'cafe_pricing'
    | 'market_vendor';

export interface JobDef {
    id: string;
    kind: JobKind;
    /** The employer as it appears in the app. */
    employer: string;
    title: string;
    icon: string;
    color: string;
    minLevel: number;
    /** One line on the listing. */
    blurb: string;
    /** What the job is and how to do it well, shown before starting. */
    brief: string;
    /** The money idea this job is really about, shown on the payslip. */
    lesson: string;
    /** Seconds allowed. 0 means untimed. */
    timeLimit: number;
    /** Gross pay for a perfect (Gold) shift, in coins. */
    basePay: number;
    /** Timed jobs pay a bonus for finishing in under half the time. */
    speedBonus: boolean;
    /**
     * A building the player has to walk to before the shift starts. The game
     * then opens full screen there instead of on the phone.
     */
    location?: { buildingId: string; name: string };
    /** Played out in the 3D city rather than on a screen (the dog walk). */
    inWorld?: boolean;
    /**
     * Played over several server steps (POST /runs/:id/step), with results
     * revealed only after each commit. Never resumed: a fresh run each time.
     */
    stepped?: boolean;
}

export const JOBS: JobDef[] = [
    // ---------------- Level 0: one action, no pressure ----------------
    {
        id: 'job_cashier',
        kind: 'cashier',
        employer: 'Bean There Café',
        title: 'Café Cashier',
        icon: '🧾',
        color: '#22c55e',
        minLevel: 0,
        blurb: 'Work the till — give customers the right change',
        brief: 'Walk to the Café to start. Each customer buys one thing and pays with a note. Tap coins and notes to build their change, then hand it over. Change = what they paid − the price.',
        lesson: 'Every shift you work is gross pay. A slice goes to tax before it reaches you — the number you can actually spend is the net.',
        timeLimit: 0,
        basePay: 10500,
        speedBonus: false,
        location: { buildingId: 'cafe', name: 'the Café' },
    },
    {
        id: 'job_dog_walker',
        kind: 'dog_walker',
        employer: 'Paws & Co.',
        title: 'Dog Walker',
        icon: '🐕',
        color: '#f59e0b',
        minLevel: 0,
        blurb: 'Pick up a dog, walk it, drop it off',
        brief: 'Collect the dog from its owner, walk it the full distance on foot (dogs walk slower than you), then drop it off at the meeting point. Longer walks pay more, and finishing in time earns an on-time bonus.',
        lesson: 'Some jobs pay by the task, some by the distance or the hour. Knowing how you are paid tells you how to earn more.',
        timeLimit: 0,
        basePay: 12600,
        speedBonus: false,
        inWorld: true,
    },

    // ---------------- Level 1: a timer ----------------
    {
        id: 'job_delivery',
        kind: 'delivery',
        employer: 'QuickDrop',
        title: 'Delivery Runner',
        icon: '📦',
        color: '#3b82f6',
        minLevel: 1,
        blurb: 'Collect 3 parcels at the Depot, deliver them around the city',
        brief: 'Walk to the Depot to collect your parcels — the clock starts there. All three addresses then appear on your screen: deliver them in any order you like. The shorter your route, the more you are paid, and a fast run earns a tip. Walk or drive.',
        lesson: 'Working smarter beats working longer. The same three parcels pay more when you plan the route first.',
        timeLimit: 0,
        basePay: 17500,
        speedBonus: true,
        location: { buildingId: 'depot', name: 'the Depot' },
        inWorld: true,
    },
    {
        id: 'job_tutor',
        kind: 'tutor',
        employer: 'BrightMinds Tutoring',
        title: 'Maths Tutor',
        icon: '📚',
        color: '#8b5cf6',
        minLevel: 1,
        blurb: 'Tutor students at the School',
        brief: 'Walk to the School to start the session. Five students, five money-maths questions — pick the right answer for each before the bell. Quick, correct answers earn a tip.',
        lesson: 'Skills are income. The more you know, the more people will pay you for an hour of your time.',
        timeLimit: 60,
        basePay: 17500,
        speedBonus: true,
        location: { buildingId: 'school', name: 'the School' },
    },

    // ---------------- Level 2: commitments ----------------
    {
        id: 'job_express',
        kind: 'delivery',
        employer: 'QuickDrop Express',
        title: 'Express Courier',
        icon: '🚀',
        color: '#0ea5e9',
        minLevel: 2,
        blurb: 'Sign a delivery contract: more time, or more pay',
        brief: 'Walk to the Depot and pick a contract for 4 parcels: Relaxed (long clock, lower pay), Standard, or Rush (tight clock, top pay). The clock starts when you sign. Late means only the plain delivery rate, and quitting after signing costs a penalty.',
        lesson: 'Committing for longer or harder earns a better rate — like a fixed deposit. Break the deal and you pay for it.',
        timeLimit: 0,
        basePay: 39200,
        speedBonus: false,
        location: { buildingId: 'depot', name: 'the Depot' },
        inWorld: true,
        stepped: true,
    },
    {
        id: 'job_gig_board',
        kind: 'gig_board',
        employer: 'GigHub',
        title: 'Weekly Gig Board',
        icon: '📋',
        color: '#ec4899',
        minLevel: 2,
        blurb: 'Book a week of gigs: flexible, or a contract with a bonus',
        brief: 'Book three gigs on the phone, then work them around the city. Flexible gigs pay as you go. A week contract pays a 30% bonus if you finish all three, but breaking it costs a penalty. Check the forecast: busy weeks bring last-minute offers.',
        lesson: 'Locking money (or time) in earns more, and breaking the lock costs. That is how a fixed deposit works.',
        timeLimit: 0,
        basePay: 42000,
        speedBonus: false,
        inWorld: true,
        stepped: true,
    },

    // ---------------- Level 3: borrowing ----------------
    {
        id: 'job_bike_repair',
        kind: 'bike_repair',
        employer: 'Spoke & Chain',
        title: 'Bike Mechanic',
        icon: '🚲',
        color: '#14b8a6',
        minLevel: 3,
        blurb: 'Borrow for tools, then earn enough to cover the EMI',
        brief: 'Walk to the Bike Workshop. Take a loan for a tool kit (basic or pro, 2 or 4 months), then run four months of repairs. Each month the EMI leaves your takings. Miss one and a late fee is added.',
        lesson: 'A loan only pays off if what it earns beats what it costs. A shorter tenure costs less interest but squeezes every month.',
        timeLimit: 0,
        basePay: 45500,
        speedBonus: false,
        location: { buildingId: 'workshop', name: 'the Bike Workshop' },
        stepped: true,
    },

    // ---------------- Level 4: tax and rental income ----------------
    {
        id: 'job_property_helper',
        kind: 'property_helper',
        employer: 'CityNest Lettings',
        title: 'Property Assistant',
        icon: '🏠',
        color: '#a855f7',
        minLevel: 4,
        blurb: 'Collect rent door to door, then do the owner’s statement',
        brief: 'Visit three tenants around the city to collect this month’s rent: one pays short, one flat is empty, one needs a repair. Then work out the owner’s statement, including the tax a year of this rent adds.',
        lesson: 'Rent is not profit. Empty months, repairs and fees come off first, and tax is charged on what is left, at the owner’s top rate.',
        timeLimit: 0,
        basePay: 42000,
        speedBonus: false,
        inWorld: true,
    },
    {
        id: 'job_photographer',
        kind: 'photographer',
        employer: 'SnapStudio Events',
        title: 'Event Photographer',
        icon: '📸',
        color: '#ef4444',
        minLevel: 4,
        blurb: 'Shoot three events, deliver the sharp ones, weigh an extra booking',
        brief: 'Go to three events in the city and press the shutter when the subject is centred. Deliver only sharp shots. Then decide on an extra booking that tips you into a higher tax slab, with the camera rental as a deductible expense.',
        lesson: 'A higher slab only taxes the money above the line. Extra income is still worth it, and expenses come off before tax.',
        timeLimit: 0,
        basePay: 42000,
        speedBonus: false,
        inWorld: true,
        stepped: true,
    },

    // ---------------- Level 5: odds, not certainties ----------------
    {
        id: 'job_market_vendor',
        kind: 'market_vendor',
        employer: 'Sunday Market',
        title: 'Market Vendor',
        icon: '🥭',
        color: '#84cc16',
        minLevel: 5,
        blurb: 'Trade commodities for three days on the news',
        brief: 'Walk to the Sunday Market. Each morning, read the headlines and buy crates. Each evening the prices are revealed: sell or hold. Good news makes a rise likely, not certain. Profit on each sale is taxed at 15%.',
        lesson: 'News shifts the odds, not the result. Spreading your money means one bad call cannot sink the day.',
        timeLimit: 0,
        basePay: 56000,
        speedBonus: false,
        location: { buildingId: 'market', name: 'the Sunday Market' },
        stepped: true,
    },

    // ---------------- Level 6: buying steadily ----------------
    {
        id: 'job_cafe_pricing',
        kind: 'cafe_pricing',
        employer: 'Bean There Café',
        title: 'Café Manager',
        icon: '☕',
        color: '#92400e',
        minLevel: 6,
        blurb: 'Buy the café’s coffee beans for six months',
        brief: 'Walk to the Café. For six months the bean price moves and you cannot see next month. Each month: spend a fixed amount (SIP), buy just what you need, wait for a dip, or stock up (the store room holds 25 kg). Run out and you buy at a 50% mark-up. Money left in the bean fund earns interest each month.',
        lesson: 'Buying steadily beats trying to time the dip. A fixed amount each month buys more when prices are low, so your average cost per kilo lands at or below the average price.',
        timeLimit: 0,
        basePay: 35000,
        speedBonus: false,
        location: { buildingId: 'cafe', name: 'the Café' },
        stepped: true,
    },

    // ---------------- Level 7: spreading risk ----------------
    {
        id: 'job_dropship',
        kind: 'dropship',
        employer: 'ShipIt Online',
        title: 'Drop-Shipping Store',
        icon: '🛍️',
        color: '#f97316',
        minLevel: 7,
        blurb: 'Stock four product lines for two weeks — and survive a shock',
        brief: 'Split 12 listing slots across four product lines. Each slot costs a fee and each sale earns its margin. A shock will hit one line in week one. Then rebalance for week two.',
        lesson: 'Spreading across lines means one shock costs a slice, not the store. When news changes, rebalance.',
        timeLimit: 0,
        basePay: 63000,
        speedBonus: false,
        stepped: true,
    },
];

export const JOB_BY_ID: Record<string, JobDef> = JOBS.reduce((acc, j) => {
    acc[j.id] = j;
    return acc;
}, {} as Record<string, JobDef>);

/** Only the jobs the player has unlocked — locked employers are not shown at all. */
export function jobsAt(financeLevel: number): JobDef[] {
    return JOBS.filter((j) => j.minLevel <= financeLevel);
}

/** The next level at which new employers appear, if any. */
export function nextJobUnlockLevel(financeLevel: number): number | null {
    const next = JOBS.filter((j) => j.minLevel > financeLevel).map((j) => j.minLevel);
    return next.length ? Math.min(...next) : null;
}

// ===========================================
// ECONOMY
// ===========================================

/** Shifts the player can work per in-game month, across all jobs. */
export const JOB_SHIFTS_PER_MONTH = 5;
/** Gig pay is credited in full; it is taxed as income in the 31 March tax return. */
export const JOB_TAX_RATE = 0;
/** Grace period on timed jobs before a submission counts as late. */
export const JOB_TIME_GRACE_SEC = 3;
/** An unfinished shift expires after this long and can no longer be submitted. */
export const JOB_RUN_EXPIRY_SEC = 15 * 60;

export type JobTier = 'gold' | 'silver' | 'bronze' | 'none';

export const JOB_TIER_MULTIPLIER: Record<JobTier, number> = {
    gold: 1,
    silver: 0.7,
    bronze: 0.4,
    none: 0,
};

export function tierFor(fraction: number): JobTier {
    if (fraction >= 0.9) return 'gold';
    if (fraction >= 0.6) return 'silver';
    if (fraction >= 0.3) return 'bronze';
    return 'none';
}

// ---------------- Cashier ----------------

const SHOP_ITEMS = [
    { item: 'Latte', emoji: '☕' },
    { item: 'Muffin', emoji: '🧁' },
    { item: 'Sandwich', emoji: '🥪' },
    { item: 'Smoothie', emoji: '🥤' },
    { item: 'Whole cake', emoji: '🎂' },
    { item: 'Bagel', emoji: '🥯' },
    { item: 'Box of cookies', emoji: '🍪' },
    { item: 'Pot of tea', emoji: '🫖' },
];

function genCashier(rng: Rng): GeneratedRound {
    const customers = sample(rng, SHOP_ITEMS, 5).map((it) => {
        const paid = pick(rng, [500, 1000, 2000]);
        // Prices in steps of 0.50 so the change is easy to count in your head.
        const price = int(rng, 1, paid / 50 - 1) * 50;
        return { ...it, price, paid };
    });
    return {
        round: { customers, denominations: [50, 100, 200, 500, 1000] },
        answer: { change: customers.map((c) => c.paid - c.price) },
    };
}

function scoreCashier(round: JobRound, answer: Answers, sub: Answers): ScoreResult {
    const want = arr(answer.change).map(num);
    const got = arr(sub.change).map(num);
    const customers = arr(round.customers) as { item: string; price: number; paid: number }[];
    let right = 0;
    const notes = want.map((w, i) => {
        const ok = got[i] === w;
        if (ok) right++;
        const c = customers[i];
        return `${ok ? '✓' : '✗'} ${c.item}: ${fmt(c.paid)} − ${fmt(c.price)} = ${fmt(w)}${ok ? '' : ` (you gave ${Number.isNaN(got[i]) ? 'nothing' : fmt(got[i])})`}`;
    });
    return { fraction: right / want.length, scoreLabel: `${right}/${want.length}`, notes };
}

// ---------------- Dog walker (in the 3D city) ----------------

/**
 * Pick-up and drop-off points. Grid tiles on the road network (the player can
 * only walk on roads), each beside a building so it reads as a real address.
 * Coordinates include the city margin, i.e. they are BUILDING_CONFIG tiles.
 */
const DOG_NAMES = ['Biscuit', 'Luna', 'Max', 'Pepper', 'Rocky', 'Daisy', 'Bruno', 'Coco', 'Milo', 'Rosie'];
const DOG_EMOJI = ['🐕', '🐩', '🐶', '🦮', '🐕‍🦺'];
const DOG_BREEDS = ['Beagle', 'Labrador', 'Poodle', 'Corgi', 'Husky', 'Dachshund', 'Spaniel'];

/** World units per second while a dog is on the lead. Normal walking is 5. */
export const DOG_WALK_SPEED = 3.5;
/** Walk pay per metre (world unit) of the required distance, in coins. */
export const DOG_PAY_PER_METRE = 15;
/** Extra cash, as a share of the walk pay, for finishing inside the allowance. */
export const DOG_ON_TIME_BONUS = 0.3;

function genDogWalker(rng: Rng): GeneratedRound {
    const [pickup, dropoff] = sample(rng, CITY_SPOTS, 2);
    const distance = int(rng, 6, 12) * 10;
    // Enough time to reach the pick-up from anywhere in the city, walk the dog
    // at its own pace with plenty of slack, and reach the drop-off.
    const allowance = Math.round(60 + (distance / DOG_WALK_SPEED) * 2);
    const name = pick(rng, DOG_NAMES);
    return {
        round: {
            dog: { name, emoji: pick(rng, DOG_EMOJI), breed: pick(rng, DOG_BREEDS) },
            pickup,
            dropoff,
            distance,
            allowance,
            walkSpeed: DOG_WALK_SPEED,
            payPerMetre: DOG_PAY_PER_METRE,
        },
        answer: {},
    };
}

function scoreDogWalker(round: JobRound, _answer: Answers, sub: Answers): ScoreResult {
    const distance = num(round.distance);
    const walked = num(sub.walked);
    const dog = round.dog as { name: string };
    const dropoff = round.dropoff as { label: string };
    if (!(walked >= distance)) {
        return { fraction: 0, scoreLabel: 'unfinished', notes: [`✗ ${dog.name} still needed ${Math.max(0, Math.round(distance - (walked || 0)))} m more.`] };
    }
    return {
        fraction: 1,
        scoreLabel: `${distance} m`,
        notes: [`✓ Walked ${dog.name} ${distance} m and dropped them at ${dropoff.label}.`],
    };
}

/**
 * The fastest a real walk could have been: the required distance at the dog's
 * pace. A submission quicker than this did not walk the dog.
 */
export function dogWalkMinSeconds(round: JobRound): number {
    return num(round.distance) / (num(round.walkSpeed) * 1.15);
}

// ---------------- Delivery (standard + express, in the 3D city) ----------------

const PARCELS = ['📦', '🎁', '✉️', '🛍️', '💐', '🍕'];
/** Matches the player's on-foot and driving speeds in the 3D city. */
const CITY_WALK_SPEED = 5;
const CITY_DRIVE_SPEED = 11;


function routeLength(depot: Spot, stops: Spot[], order: number[]): number {
    let at = depot;
    let total = 0;
    for (const i of order) {
        total += blocks(at, stops[i]);
        at = stops[i];
    }
    return total;
}

function permutations(n: number): number[][] {
    if (n === 1) return [[0]];
    const out: number[][] = [];
    for (const p of permutations(n - 1)) {
        for (let i = 0; i <= p.length; i++) out.push([...p.slice(0, i), n - 1, ...p.slice(i)]);
    }
    return out;
}

function genDelivery(rng: Rng, express: boolean): GeneratedRound {
    const depot = CITY_SPOTS.find((s) => s.id === 'depot')!;
    const stopCount = express ? 4 : 3;
    // Re-pick until the run is a real trip across town, not three doors in a row.
    const minRoute = express ? 70 : 50;
    let stops: (typeof CITY_SPOTS[number] & { emoji: string })[] = [];
    let best = 0;
    for (let tries = 0; tries < 30 && best < minRoute; tries++) {
        stops = sample(rng, CITY_SPOTS.filter((s) => s.id !== depot.id), stopCount).map((s) => ({
            ...s,
            emoji: pick(rng, PARCELS),
        }));
        best = Math.min(...permutations(stopCount).map((o) => routeLength(depot, stops, o)));
    }
    // Seconds from leaving the Depot: the best route on foot with slack for
    // corners and detours. Express is tight enough that walking it is a squeeze.
    const walkTime = best / CITY_WALK_SPEED;
    if (!express) {
        const allowance = Math.round(20 + walkTime * 2.5);
        return { round: { depot, stops, allowance, express }, answer: { best } };
    }
    // Express: three contracts, like deposit terms. More time pays less; a
    // tight clock pays most. Rush is a squeeze on foot and easier by car.
    const contracts = [
        { id: 'relaxed', label: 'Relaxed', allowance: Math.round(20 + walkTime * 2.6), pay: EXPRESS_PAY.relaxed },
        { id: 'standard', label: 'Standard', allowance: Math.round(12 + walkTime * 1.8), pay: EXPRESS_PAY.standard },
        { id: 'rush', label: 'Rush', allowance: Math.round(6 + walkTime * 1.2), pay: EXPRESS_PAY.rush },
    ];
    return {
        round: {
            depot,
            stops,
            allowance: contracts[1].allowance,
            express,
            contracts,
            latePay: EXPRESS_LATE_PAY,
            breakPenalty: EXPRESS_BREAK_PENALTY,
        },
        answer: { best },
    };
}

/** Express contract pay, in coins. */
export const EXPRESS_PAY = { relaxed: 21000, standard: 29400, rush: 39200 } as const;
/** Paid instead of the contract rate when an Express run is late. */
export const EXPRESS_LATE_PAY = 17500;
/** Charged for quitting an Express run after signing a contract. */
export const EXPRESS_BREAK_PENALTY = 4200;

type ExpressContract = { id: string; label: string; allowance: number; pay: number };

function stepExpress(round: JobRound, _answer: Answers, progress: Record<string, unknown>, action: Answers, ctx: JobContext): StepOutcome {
    if (str(action.type) !== 'contract') throw new JobStepError('Unknown step.');
    if (progress.contract) throw new JobStepError('You already signed a contract.');
    const contract = (arr(round.contracts) as ExpressContract[]).find((c) => c.id === str(action.id));
    if (!contract) throw new JobStepError('Pick one of the contracts.');
    // The clock starts at signing, so the walk to the Depot does not count.
    return { progress: { contract: contract.id, clockAt: ctx.now ?? Date.now() }, reveal: { contract }, done: false };
}

/** Express: the contract's rate if on time, the plain rate if late, a penalty if quit. */
function scoreExpress(round: JobRound, answer: Answers, sub: Answers, ctx: JobContext): ScoreResult {
    const progress = ctx.progress ?? {};
    const contract = (arr(round.contracts) as ExpressContract[]).find((c) => c.id === str(progress.contract));
    if (!contract) {
        if (ctx.abandoned) return { fraction: 0, scoreLabel: '0%', notes: ['You left before signing a contract.'], earned: 0 };
        throw new JobStepError('Sign a contract first.');
    }
    if (ctx.abandoned) {
        return {
            fraction: 0,
            scoreLabel: 'broken',
            notes: [`✗ You quit after signing the ${contract.label} contract: −${fmt(EXPRESS_BREAK_PENALTY)} penalty.`],
            earned: 0,
            penalty: EXPRESS_BREAK_PENALTY,
        };
    }
    const route = scoreDelivery(round, answer, sub);
    if (route.fraction === 0) return { ...route, earned: 0 };
    const elapsed = ctx.elapsedSec ?? Infinity;
    const late = elapsed > contract.allowance + JOB_TIME_GRACE_SEC;
    return {
        fraction: late ? route.fraction * 0.4 : route.fraction,
        scoreLabel: late ? 'late' : `${contract.label} · on time`,
        notes: [
            `${contract.label} contract: ${contract.allowance}s for ${fmt(contract.pay)}. You took ${Math.round(elapsed)}s.`,
            late
                ? `✗ Late, so only the plain delivery rate of ${fmt(EXPRESS_LATE_PAY)} was paid.`
                : `✓ On time: the full ${fmt(contract.pay)}.`,
            ...route.notes,
        ],
        earned: late ? EXPRESS_LATE_PAY : contract.pay,
        late,
    };
}

/** The fastest anyone could drive this route — anything quicker did not drive it. */
export function deliveryMinSeconds(round: JobRound, order: number[]): number {
    const stops = arr(round.stops) as Spot[];
    const valid = order.every((i) => Number.isInteger(i) && i >= 0 && i < stops.length);
    if (!valid) return 0;
    return routeLength(round.depot as Spot, stops, order) / (CITY_DRIVE_SPEED * 1.25);
}

function scoreDelivery(round: JobRound, answer: Answers, sub: Answers): ScoreResult {
    const stops = arr(round.stops) as (Spot & { label: string })[];
    const depot = round.depot as Spot;
    const order = arr(sub.order).map(num);
    const valid =
        order.length === stops.length &&
        new Set(order).size === stops.length &&
        order.every((i) => Number.isInteger(i) && i >= 0 && i < stops.length);
    const best = num(answer.best);
    if (!valid) {
        return { fraction: 0, scoreLabel: '0%', notes: ['✗ Not every parcel was delivered.'] };
    }
    const yours = routeLength(depot, stops, order);
    const fraction = best / yours;
    return {
        fraction,
        scoreLabel: `${Math.round(fraction * 100)}% route`,
        notes: [
            `Your route: Depot → ${order.map((i) => stops[i].label).join(' → ')}`,
            `About ${yours} m of road — the shortest possible was ${best} m.`,
            yours === best ? '✓ Perfect route!' : `✗ ${yours - best} m longer than the best order.`,
        ],
    };
}

// ---------------- Tutor ----------------

const STUDENTS = ['Aarav', 'Zoe', 'Kabir', 'Mia', 'Ishaan', 'Leah', 'Arjun', 'Noor', 'Sam', 'Priya'];

interface TutorQuestion { text: string; correct: number; wrong: number[] }

const TUTOR_TEMPLATES: ((rng: Rng) => TutorQuestion)[] = [
    (rng) => {
        const a = int(rng, 3, 9) * 10, b = int(rng, 2, 5);
        return { text: `A t-shirt costs ${a}. How much for ${b} t-shirts?`, correct: a * b, wrong: [a * b + 10, a * b - 10, a + b] };
    },
    (rng) => {
        const price = int(rng, 2, 9) * 100, pct = pick(rng, [10, 20, 25, 50]);
        const off = (price * pct) / 100;
        return { text: `A game costs ${price} with ${pct}% off. What is the sale price?`, correct: price - off, wrong: [off, price - pct, price + off] };
    },
    (rng) => {
        const people = pick(rng, [2, 3, 4, 5]), each = int(rng, 4, 15) * 10;
        const bill = people * each;
        return { text: `${people} friends split a ${bill} bill equally. How much does each pay?`, correct: each, wrong: [each + 10, bill - each, each * 2] };
    },
    (rng) => {
        const save = int(rng, 2, 8) * 10, weeks = int(rng, 4, 10);
        return { text: `Saving ${save} every week, how much is saved after ${weeks} weeks?`, correct: save * weeks, wrong: [save + weeks, save * (weeks - 1), save * weeks + save] };
    },
    (rng) => {
        const amt = int(rng, 1, 9) * 100, pct = pick(rng, [5, 10]);
        const interest = (amt * pct) / 100;
        return { text: `${amt} earns ${pct}% interest in a year. How much interest is that?`, correct: interest, wrong: [pct, interest * 2, amt + interest] };
    },
    (rng) => {
        const have = int(rng, 20, 50) * 10, spend = int(rng, 5, 15) * 10;
        return { text: `You have ${have} and spend ${spend}. How much is left?`, correct: have - spend, wrong: [have + spend, have - spend - 10, spend] };
    },
    (rng) => {
        const hourly = int(rng, 5, 12) * 10, hours = int(rng, 3, 8);
        return { text: `A job pays ${hourly} an hour. What do ${hours} hours pay?`, correct: hourly * hours, wrong: [hourly + hours, hourly * (hours + 1), hourly * hours - hourly] };
    },
];

function genTutor(rng: Rng): GeneratedRound {
    const students = sample(rng, STUDENTS, 5);
    const templates = sample(rng, TUTOR_TEMPLATES, 5);
    const questions = templates.map((t, i) => {
        const q = t(rng);
        const options = shuffle(rng, [...new Set([q.correct, ...q.wrong.filter((w) => w !== q.correct && w > 0)])].slice(0, 4));
        return { student: students[i], text: q.text, options, correctIndex: options.indexOf(q.correct) };
    });
    return {
        round: { questions: questions.map(({ correctIndex: _c, ...q }) => q) },
        answer: { correct: questions.map((q) => q.correctIndex) },
    };
}

function scoreTutor(round: JobRound, answer: Answers, sub: Answers): ScoreResult {
    const want = arr(answer.correct).map(num);
    const got = arr(sub.picks).map(num);
    const qs = arr(round.questions) as { student: string; text: string; options: number[] }[];
    let right = 0;
    const notes = want.map((w, i) => {
        const ok = got[i] === w;
        if (ok) right++;
        return `${ok ? '✓' : '✗'} ${qs[i].student}: answer ${qs[i].options[w]}`;
    });
    return { fraction: right / want.length, scoreLabel: `${right}/${want.length}`, notes };
}

// ===========================================
// DISPATCH
// ===========================================

/**
 * Generate a round. `ctx.math` (the real finance maths) is required by the
 * jobs that calculate loans and tax; the API always passes it.
 */
export function generateJobRound(job: JobDef, seed: string, ctx: JobContext = {}): GeneratedRound {
    const rng = createRng(`${job.id}:${seed}`);
    switch (job.kind) {
        case 'cashier': return genCashier(rng);
        case 'dog_walker': return genDogWalker(rng);
        case 'delivery': return genDelivery(rng, job.id === 'job_express');
        case 'tutor': return genTutor(rng);
        default:
            if (isAdvancedKind(job.kind)) return ADVANCED_JOBS[job.kind].generate(rng, ctx);
            throw new Error(`No generator for ${job.kind}`);
    }
}

/** Apply one step to a stepped job. Throws JobStepError on a step it refuses. */
export function stepJobRound(job: JobDef, seed: string, action: Answers, ctx: JobContext = {}): StepOutcome {
    const { round, answer } = generateJobRound(job, seed, ctx);
    const progress = ctx.progress ?? {};
    if (job.id === 'job_express') return stepExpress(round, answer, progress, action, ctx);
    const adv = isAdvancedKind(job.kind) ? ADVANCED_JOBS[job.kind] : null;
    if (!adv?.step) throw new JobStepError('This job has no steps.');
    return adv.step(round, answer, progress, action, ctx);
}

export function scoreJobRound(job: JobDef, seed: string, submission: Answers, ctx: JobContext = {}): ScoreResult {
    const { round, answer } = generateJobRound(job, seed, ctx);
    let result: ScoreResult;
    if (job.id === 'job_express') {
        result = scoreExpress(round, answer, submission, ctx);
    } else if (isAdvancedKind(job.kind)) {
        result = ADVANCED_JOBS[job.kind].score(round, answer, submission, ctx);
    } else if (ctx.abandoned) {
        result = { fraction: 0, scoreLabel: 'quit', notes: ['You left before finishing.'] };
    } else {
        const scorers: Record<string, (r: JobRound, a: Answers, s: Answers) => ScoreResult> = {
            cashier: scoreCashier,
            dog_walker: scoreDogWalker,
            delivery: scoreDelivery,
            tutor: scoreTutor,
        };
        result = scorers[job.kind](round, answer, submission);
    }
    return { ...result, fraction: Math.min(1, Math.max(0, Number.isFinite(result.fraction) ? result.fraction : 0)) };
}

export interface JobPayslip {
    tier: JobTier;
    gross: number;
    speedBonus: number;
    tax: number;
    /** Contract penalty or unpaid debt, charged on top of tax. */
    penalty: number;
    net: number;
    late: boolean;
}

/**
 * Pay for a scored shift.
 *
 * L2+ jobs report what they `earned`; that is paid, capped at the job's
 * basePay, and any `penalty` comes off as well. L0/L1 jobs pay a flat base
 * times the medal, with the dog walk paid by distance.
 */
export function computeJobPay(job: JobDef, fraction: number, elapsedSec: number, round?: JobRound, result?: ScoreResult): JobPayslip {
    if (result && result.earned !== undefined) {
        const gross = Math.min(job.basePay, Math.max(0, Math.round(result.earned)));
        const tax = Math.round(gross * JOB_TAX_RATE);
        const penalty = Math.max(0, Math.round(result.penalty ?? 0));
        return { tier: tierFor(fraction), gross, speedBonus: 0, tax, penalty, net: gross - tax - penalty, late: Boolean(result.late) };
    }
    if (job.kind === 'dog_walker' && round) {
        // Paid by distance, not by medal: the bonus is extra cash for being on time.
        const done = fraction >= 1;
        const gross = done ? num(round.distance) * DOG_PAY_PER_METRE : 0;
        const late = done && elapsedSec > num(round.allowance);
        const speedBonus = done && !late ? Math.round(gross * DOG_ON_TIME_BONUS) : 0;
        const tax = Math.round((gross + speedBonus) * JOB_TAX_RATE);
        return { tier: done ? 'gold' : 'none', gross, speedBonus, tax, penalty: 0, net: gross + speedBonus - tax, late };
    }
    const tier = tierFor(fraction);
    // In-city jobs carry their own clock on the round.
    const limit = round && Number.isFinite(num(round.allowance)) ? num(round.allowance) : job.timeLimit;
    const late = limit > 0 && elapsedSec > limit + JOB_TIME_GRACE_SEC;
    const base = late ? Math.round(job.basePay / 2) : job.basePay;
    const gross = Math.round(base * JOB_TIER_MULTIPLIER[tier]);
    const speedBonus =
        job.speedBonus && !late && tier !== 'none' && elapsedSec <= limit * (round?.allowance ? 0.6 : 0.5) ? Math.round(gross * 0.2) : 0;
    const tax = Math.round((gross + speedBonus) * JOB_TAX_RATE);
    return { tier, gross, speedBonus, tax, penalty: 0, net: gross + speedBonus - tax, late };
}

/**
 * The fastest a job could honestly have been finished, for jobs the client
 * reports from the city. A submission quicker than this is refused.
 */
export function jobMinSeconds(job: JobDef, round: JobRound, submission: Answers): number {
    if (job.kind === 'dog_walker') return dogWalkMinSeconds(round);
    if (job.kind === 'delivery') {
        const order = arr(submission.order).map(Number);
        return deliveryMinSeconds(round, order);
    }
    // Three tenant visits across town, plus a statement to read.
    if (job.kind === 'property_helper') return 15;
    return 0;
}

/** The listing as the client sees it. */
export function publicJob(job: JobDef) {
    return {
        id: job.id,
        kind: job.kind,
        employer: job.employer,
        title: job.title,
        icon: job.icon,
        color: job.color,
        minLevel: job.minLevel,
        blurb: job.blurb,
        brief: job.brief,
        lesson: job.lesson,
        timeLimit: job.timeLimit,
        basePay: job.basePay,
        location: job.location ?? null,
        inWorld: job.inWorld ?? false,
        stepped: job.stepped ?? false,
    };
}
