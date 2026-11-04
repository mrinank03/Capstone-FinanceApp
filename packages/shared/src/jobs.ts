/**
 * Side jobs — the "Gigs" phone app.
 *
 * Each employer offers one short, repeatable job. Jobs are added level by level
 * and each level introduces exactly one new idea, so the difficulty climbs
 * gradually and the last jobs are still only a handful of simple choices:
 *
 *   L0  one action, no pressure      Cashier, Dog Walker
 *   L1  a timer                      Delivery Runner, Tutor
 *   L2  now vs. later                Café Counter, Express Delivery
 *   L3  plan ahead / borrow to earn  Gig Board, Bike Repair
 *   L4  costs of doing business      Property Helper, Event Photographer
 *   L5  prices that move             Drop Shipping, Café Pricing, Market Vendor
 *
 * The server generates every round from a seed it keeps, sends the client only
 * the public half, and re-scores the submission itself. The client never says
 * how well it did — only what the player picked — because the pay is real money
 * in the player's ledger.
 */

// ===========================================
// SEEDED RNG
// ===========================================

export type Rng = () => number;

function hashSeed(seed: string): number {
    let h = 1779033703 ^ seed.length;
    for (let i = 0; i < seed.length; i++) {
        h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
        h = (h << 13) | (h >>> 19);
    }
    return h >>> 0;
}

/** mulberry32 — small, fast and identical on client and server. */
export function createRng(seed: string): Rng {
    let a = hashSeed(seed);
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const int = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)];
function shuffle<T>(rng: Rng, list: readonly T[]): T[] {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}
/** `count` distinct items from `list`. */
const sample = <T>(rng: Rng, list: readonly T[], count: number) => shuffle(rng, list).slice(0, count);

/** Coins are integers: 100 = 1.00. Shown to the player as plain amounts. */
const fmt = (coins: number) => (coins / 100).toFixed(coins % 100 === 0 ? 0 : 2);

// ===========================================
// DEFINITIONS
// ===========================================

export type JobKind =
    | 'cashier'
    | 'dog_walker'
    | 'delivery'
    | 'tutor'
    | 'cafe'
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
        basePay: 1500,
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
        basePay: 1800,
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
        basePay: 2500,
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
        basePay: 2500,
        speedBonus: true,
        location: { buildingId: 'school', name: 'the School' },
    },

    // ---------------- Level 2: now vs. later ----------------
    {
        id: 'job_cafe',
        kind: 'cafe',
        employer: 'Bean There Café',
        title: 'Café Counter',
        icon: '☕',
        color: '#b45309',
        minLevel: 2,
        blurb: 'Serve now, or make it fresh for a bigger tip',
        brief: 'Walk to the Café to start. Build each order from the menu. Then choose: serve it now (normal tip) or make it fresh (bigger tip, but slower). Customers in a hurry leave no tip if you make them wait.',
        lesson: 'Waiting can pay more — but only when you can afford to wait. A fixed deposit works the same way.',
        timeLimit: 0,
        basePay: 3500,
        speedBonus: false,
        location: { buildingId: 'cafe', name: 'the Café' },
    },
    {
        id: 'job_express',
        kind: 'delivery',
        employer: 'QuickDrop Express',
        title: 'Express Courier',
        icon: '🚀',
        color: '#0ea5e9',
        minLevel: 2,
        blurb: '4 parcels, a tight clock, much better pay',
        brief: 'Like the standard run from the Depot, but four parcels and a much tighter clock. Finish in time and the express rate is paid. Run late and you get the standard rate — less than you planned on.',
        lesson: 'A bigger reward usually comes with a bigger commitment. Express pay only arrives if you keep your end of the deal.',
        timeLimit: 0,
        basePay: 4200,
        speedBonus: false,
        location: { buildingId: 'depot', name: 'the Depot' },
        inWorld: true,
    },

    // ---------------- Level 3: plan ahead, borrow to earn ----------------
    {
        id: 'job_gig_board',
        kind: 'gig_board',
        employer: 'GigHub',
        title: 'Weekly Gig Board',
        icon: '📋',
        color: '#ec4899',
        minLevel: 3,
        blurb: 'Choose which gigs fit your week',
        brief: 'You have a limited number of hours this week. Pick the gigs you will take. Take on more hours than you have and the last gigs are missed — no pay and a late fee.',
        lesson: 'Saying yes to everything is how you end up owing. Only commit to what you can actually deliver — the same rule applies to EMIs.',
        timeLimit: 0,
        basePay: 4500,
        speedBonus: false,
    },
    {
        id: 'job_bike_repair',
        kind: 'bike_repair',
        employer: 'Spoke & Chain',
        title: 'Bike Mechanic',
        icon: '🚲',
        color: '#14b8a6',
        minLevel: 3,
        blurb: 'Rent the right tool kit, fix the bikes',
        brief: 'Look at the bikes first, then rent a kit — the fee comes out of what you earn. The basic kit is cheaper but cannot fix brakes. Then pick the right fix for each bike.',
        lesson: 'Borrowing to earn only works if what you earn beats what you borrowed. Check before you sign.',
        timeLimit: 0,
        basePay: 4500,
        speedBonus: false,
    },

    // ---------------- Level 4: costs of doing business ----------------
    {
        id: 'job_property_helper',
        kind: 'property_helper',
        employer: 'CityNest Lettings',
        title: 'Property Assistant',
        icon: '🏠',
        color: '#a855f7',
        minLevel: 4,
        blurb: 'Collect rent and work out what the owner keeps',
        brief: 'Read this month’s rent sheet. Answer three questions: how much rent came in, what the agency fee is, and what the owner keeps after the repair and the fee.',
        lesson: 'Rent is not profit. Repairs, fees and empty months all come out before the owner sees a coin — and tax is worked out on what is left.',
        timeLimit: 0,
        basePay: 6000,
        speedBonus: false,
    },
    {
        id: 'job_photographer',
        kind: 'photographer',
        employer: 'SnapStudio Events',
        title: 'Event Photographer',
        icon: '📸',
        color: '#ef4444',
        minLevel: 4,
        blurb: 'Hand the client only your best shots',
        brief: 'You rented a camera for the day. The client pays for every good photo you deliver — and takes money off for every bad one. Pick the shots worth sending.',
        lesson: 'Profit = what you earn − what it cost you. The camera rental is paid whether the shots are good or not.',
        timeLimit: 0,
        basePay: 6000,
        speedBonus: false,
    },

    // ---------------- Level 5: prices that move ----------------
    {
        id: 'job_dropship',
        kind: 'dropship',
        employer: 'ShipIt Online',
        title: 'Drop-Shipping Store',
        icon: '🛍️',
        color: '#f97316',
        minLevel: 5,
        blurb: 'List the products that actually make money',
        brief: 'A supplier ships products straight to your buyers. Today’s supplier prices have moved. Profit per sale = your price − supplier cost − shipping. Pick the 2 products that make the most this week.',
        lesson: 'A high price is not the same as a high profit. When costs move, the best product can change overnight.',
        timeLimit: 0,
        basePay: 8000,
        speedBonus: false,
    },
    {
        id: 'job_cafe_pricing',
        kind: 'cafe_pricing',
        employer: 'Bean There Café',
        title: 'Café Manager',
        icon: '🥛',
        color: '#92400e',
        minLevel: 5,
        blurb: 'Milk price moved — set today’s cup price',
        brief: 'Each day the price of milk changes, so your cost per cup changes. Pick the cup price that makes the most profit. Higher prices mean fewer customers.',
        lesson: 'Prices move, and a business has to move with them. The best price is the one that earns the most in total — not the highest one.',
        timeLimit: 0,
        basePay: 8000,
        speedBonus: false,
    },
    {
        id: 'job_market_vendor',
        kind: 'market_vendor',
        employer: 'Sunday Market',
        title: 'Market Vendor',
        icon: '🥭',
        color: '#84cc16',
        minLevel: 5,
        blurb: 'Buy fruit in the morning, sell by evening',
        brief: 'Each day, spend your whole budget on one fruit. News moves the evening price: good news ≈ +60%, no news ≈ +20%, bad news ≈ −20%. Pick the fruit that makes the most.',
        lesson: 'News moves prices. You do not need to predict the future — just read what you are told and do the arithmetic.',
        timeLimit: 0,
        basePay: 8000,
        speedBonus: false,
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
/** Flat withholding on job pay — the payslip shows gross, tax and net. */
export const JOB_TAX_RATE = 0.1;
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

// ===========================================
// ROUNDS
// ===========================================

/** What the client sees. Never contains the answers. */
export type JobRound = Record<string, unknown>;

export interface GeneratedRound {
    round: JobRound;
    /** Server-only. */
    answer: Record<string, unknown>;
}

export interface ScoreResult {
    /** 0..1 — how close to the best possible shift. */
    fraction: number;
    /** Human-readable score, e.g. "4/5" or "92%". */
    scoreLabel: string;
    /** One line per item, shown on the payslip. */
    notes: string[];
}

type Answers = Record<string, unknown>;
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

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

export const CITY_SPOTS = [
    { id: 'your_house', label: 'outside Your House', col: 40, row: 19 },
    { id: 'cafe', label: 'the Café corner', col: 47, row: 19 },
    { id: 'office_plaza', label: 'Office Plaza', col: 19, row: 25 },
    { id: 'hospital', label: 'the Hospital', col: 12, row: 31 },
    { id: 'warehouse', label: 'Warehouse Row', col: 19, row: 37 },
    { id: 'maple', label: 'Maple House', col: 40, row: 37 },
    { id: 'oak', label: 'Oak House', col: 47, row: 37 },
    { id: 'depot', label: 'the Depot', col: 12, row: 37 },
    { id: 'pine', label: 'Pine House', col: 12, row: 43 },
    { id: 'school', label: 'the School gate', col: 19, row: 43 },
    { id: 'cedar', label: 'Cedar House', col: 26, row: 43 },
    { id: 'birch', label: 'Birch House', col: 33, row: 43 },
];

/** Kept for older imports. */
export const DOG_SPOTS = CITY_SPOTS;

/** World units per second while a dog is on the lead. Normal walking is 9.4. */
export const DOG_WALK_SPEED = 5;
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
const CITY_WALK_SPEED = 9.4;
const CITY_DRIVE_SPEED = 15.6;

type Spot = { col: number; row: number };
/** Roads run on a grid, so the road distance between two spots is close to Manhattan. */
const blocks = (a: Spot, b: Spot) => Math.abs(a.col - b.col) + Math.abs(a.row - b.row);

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
    const allowance = Math.round(express ? 10 + walkTime * 1.5 : 20 + walkTime * 2.5);
    return { round: { depot, stops, allowance, express }, answer: { best } };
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

// ---------------- Café counter ----------------

export const CAFE_MENU = [
    { id: 'latte', name: 'Latte', emoji: '☕' },
    { id: 'tea', name: 'Tea', emoji: '🍵' },
    { id: 'cocoa', name: 'Hot Cocoa', emoji: '🍫' },
    { id: 'muffin', name: 'Muffin', emoji: '🧁' },
    { id: 'croissant', name: 'Croissant', emoji: '🥐' },
    { id: 'cookie', name: 'Cookie', emoji: '🍪' },
];
const CAFE_CUSTOMERS = ['🧑', '👩', '👨‍💼', '👵', '🧑‍🎓', '👷'];

function genCafe(rng: Rng): GeneratedRound {
    const orders = Array.from({ length: 4 }, () => {
        const items = sample(rng, CAFE_MENU, 2).map((m) => m.id);
        const hurry = rng() < 0.45;
        return {
            customer: pick(rng, CAFE_CUSTOMERS),
            items,
            mood: hurry ? 'In a hurry — late for work' : pick(rng, ['Happy to wait', 'Reading a book', 'Meeting a friend']),
            hurry,
        };
    });
    return {
        round: { menu: CAFE_MENU, orders: orders.map(({ hurry: _h, ...o }) => o) },
        answer: { fresh: orders.map((o) => !o.hurry), items: orders.map((o) => o.items) },
    };
}

function scoreCafe(round: JobRound, answer: Answers, sub: Answers): ScoreResult {
    const wantItems = arr(answer.items) as string[][];
    const wantFresh = arr(answer.fresh) as boolean[];
    const got = arr(sub.orders) as { items?: unknown; fresh?: unknown }[];
    const orders = arr(round.orders) as { customer: string; mood: string }[];
    let points = 0;
    const notes = wantItems.map((items, i) => {
        const g = got[i] ?? {};
        const gi = arr(g.items).map(str).sort();
        const itemsOk = gi.length === items.length && [...items].sort().every((x, k) => x === gi[k]);
        const freshOk = g.fresh === wantFresh[i];
        points += (itemsOk ? 1 : 0) + (itemsOk && freshOk ? 1 : 0);
        const choice = wantFresh[i] ? 'make it fresh' : 'serve now';
        return `${itemsOk && freshOk ? '✓' : '✗'} ${orders[i].customer} ${orders[i].mood} → ${choice}${itemsOk ? '' : ' (wrong order)'}`;
    });
    const total = wantItems.length * 2;
    return { fraction: points / total, scoreLabel: `${points}/${total}`, notes };
}

// ---------------- Gig board ----------------

const GIGS = [
    { title: 'Babysitting', emoji: '🍼' },
    { title: 'Car wash', emoji: '🚗' },
    { title: 'Garden clean-up', emoji: '🌿' },
    { title: 'Flyer drop', emoji: '📄' },
    { title: 'Party helper', emoji: '🎈' },
    { title: 'Move boxes', emoji: '📦' },
    { title: 'Paint a fence', emoji: '🖌️' },
];
const GIG_LATE_FEE = 1000;

function genGigBoard(rng: Rng): GeneratedRound {
    const hoursAvailable = pick(rng, [8, 10, 12]);
    const gigs = sample(rng, GIGS, 4).map((g, i) => {
        const hours = int(rng, 2, 6);
        // Pay per hour varies, so the biggest gig is not automatically the best.
        const pay = hours * int(rng, 6, 14) * 100;
        return { id: `g${i}`, ...g, hours, pay, dueDay: int(rng, 1, 5) };
    });
    let best = 0;
    for (let mask = 0; mask < 1 << gigs.length; mask++) {
        let h = 0, p = 0;
        gigs.forEach((g, i) => { if (mask & (1 << i)) { h += g.hours; p += g.pay; } });
        if (h <= hoursAvailable) best = Math.max(best, p);
    }
    return { round: { hoursAvailable, gigs, lateFee: GIG_LATE_FEE }, answer: { best } };
}

/** Earnings from a set of picks: gigs are worked in due-day order until the hours run out. */
export function gigBoardOutcome(round: JobRound, picks: string[]) {
    const gigs = arr(round.gigs) as { id: string; title: string; hours: number; pay: number; dueDay: number }[];
    const chosen = gigs.filter((g) => picks.includes(g.id)).sort((a, b) => a.dueDay - b.dueDay || a.hours - b.hours);
    let left = num(round.hoursAvailable);
    let earned = 0;
    const done: string[] = [], missed: string[] = [];
    for (const g of chosen) {
        if (g.hours <= left) { left -= g.hours; earned += g.pay; done.push(g.title); }
        else { earned -= GIG_LATE_FEE; missed.push(g.title); }
    }
    return { earned, done, missed };
}

function scoreGigBoard(round: JobRound, answer: Answers, sub: Answers): ScoreResult {
    const picks = arr(sub.picks).map(str);
    const best = num(answer.best);
    const { earned, done, missed } = gigBoardOutcome(round, picks);
    const fraction = Math.max(0, earned) / best;
    const notes = [
        done.length ? `✓ Finished: ${done.join(', ')}` : '✗ No gigs finished.',
        ...(missed.length ? [`✗ Missed: ${missed.join(', ')} — ${fmt(GIG_LATE_FEE)} late fee each`] : []),
        `You earned ${fmt(earned)} of a possible ${fmt(best)}.`,
    ];
    return { fraction, scoreLabel: `${Math.round(fraction * 100)}%`, notes };
}

// ---------------- Bike repair ----------------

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
const BIKE_OWNERS = ['Ravi', 'Ella', 'Omar', 'Tara', 'Finn', 'Sana'];
const BIKE_PAY_PER_FIX = 1500;

function genBikeRepair(rng: Rng): GeneratedRound {
    const kits = [
        { id: 'basic', label: 'Basic kit', fee: 1000, fixes: ['patch', 'oil'] },
        { id: 'pro', label: 'Pro kit', fee: 2000, fixes: ['patch', 'oil', 'brakes'] },
    ];
    // Sometimes the pro kit is needed, sometimes it is a waste of money.
    const needBrakes = rng() < 0.5;
    const pool = BIKE_PROBLEMS.filter((p) => needBrakes || p.fix !== 'brakes');
    const problems = Array.from({ length: 3 }, (_, i) =>
        i === 0 && needBrakes ? pick(rng, BIKE_PROBLEMS.filter((p) => p.fix === 'brakes')) : pick(rng, pool),
    );
    const bikes = shuffle(rng, problems).map((p, i) => ({ owner: BIKE_OWNERS[i], symptom: p.symptom, fix: p.fix }));
    const netFor = (kit: (typeof kits)[number]) =>
        bikes.filter((b) => kit.fixes.includes(b.fix)).length * BIKE_PAY_PER_FIX - kit.fee;
    const best = Math.max(...kits.map(netFor));
    return {
        round: { kits, bikes: bikes.map(({ fix: _f, ...b }) => b), fixes: BIKE_FIXES, payPerFix: BIKE_PAY_PER_FIX },
        answer: { fixes: bikes.map((b) => b.fix), best },
    };
}

function scoreBikeRepair(round: JobRound, answer: Answers, sub: Answers): ScoreResult {
    const kits = arr(round.kits) as { id: string; label: string; fee: number; fixes: string[] }[];
    const kit = kits.find((k) => k.id === sub.kit);
    const want = arr(answer.fixes).map(str);
    const got = arr(sub.fixes).map(str);
    const bikes = arr(round.bikes) as { owner: string; symptom: string }[];
    const best = num(answer.best);
    if (!kit) return { fraction: 0, scoreLabel: '0%', notes: ['✗ No tool kit rented.'] };
    let fixed = 0;
    const notes = want.map((w, i) => {
        const label = BIKE_FIXES.find((f) => f.id === w)?.label ?? w;
        if (!kit.fixes.includes(w)) return `✗ ${bikes[i].owner}: needed "${label}" — your kit can't do that`;
        const ok = got[i] === w;
        if (ok) fixed++;
        return `${ok ? '✓' : '✗'} ${bikes[i].owner}: ${label}`;
    });
    const net = fixed * BIKE_PAY_PER_FIX - kit.fee;
    notes.push(`${fixed} × ${fmt(BIKE_PAY_PER_FIX)} − ${fmt(kit.fee)} kit = ${fmt(net)} (best possible ${fmt(best)})`);
    const fraction = Math.max(0, net) / best;
    return { fraction, scoreLabel: `${Math.round(fraction * 100)}%`, notes };
}

// ---------------- Property helper ----------------

const TENANTS = ['Mr. Lee', 'Ms. Patel', 'The Garcias', 'Mr. Okafor', 'Ms. Novak'];
const REPAIRS = [
    { what: 'Leaking tap', emoji: '🚰' },
    { what: 'Broken window', emoji: '🪟' },
    { what: 'New lock', emoji: '🔒' },
    { what: 'Boiler service', emoji: '🔥' },
];
const AGENCY_FEE_RATE = 0.1;

function optionsAround(rng: Rng, correct: number, step: number): number[] {
    const set = new Set([correct]);
    for (const d of shuffle(rng, [-2, -1, 1, 2])) {
        if (set.size >= 4) break;
        const v = correct + d * step;
        if (v > 0) set.add(v);
    }
    return shuffle(rng, [...set]);
}

function genPropertyHelper(rng: Rng): GeneratedRound {
    const tenants = sample(rng, TENANTS, 3).map((name, i) => {
        const rent = int(rng, 4, 9) * 1000;
        // One tenant pays only half this month.
        const paid = i === 0 ? rent / 2 : rent;
        return { unit: `Flat ${i + 1}`, name, rent, paid };
    });
    const shuffled = shuffle(rng, tenants);
    const collected = tenants.reduce((s, t) => s + t.paid, 0);
    const fee = Math.round(collected * AGENCY_FEE_RATE);
    const repair = { ...pick(rng, REPAIRS), cost: int(rng, 1, 4) * 500 };
    const net = collected - fee - repair.cost;
    const qs = [
        { text: 'How much rent actually came in?', correct: collected, step: 1000 },
        { text: `The agency takes ${AGENCY_FEE_RATE * 100}% of rent collected. What is the fee?`, correct: fee, step: 500 },
        { text: 'What does the owner keep after the fee and the repair?', correct: net, step: 500 },
    ].map((q) => {
        const options = optionsAround(rng, q.correct, q.step);
        return { text: q.text, options, correctIndex: options.indexOf(q.correct) };
    });
    return {
        round: { tenants: shuffled, repair, feeRate: AGENCY_FEE_RATE, questions: qs.map(({ correctIndex: _c, ...q }) => q) },
        answer: { correct: qs.map((q) => q.correctIndex), collected, fee, net },
    };
}

function scorePropertyHelper(round: JobRound, answer: Answers, sub: Answers): ScoreResult {
    const want = arr(answer.correct).map(num);
    const got = arr(sub.picks).map(num);
    const qs = arr(round.questions) as { text: string; options: number[] }[];
    let right = 0;
    const notes = want.map((w, i) => {
        const ok = got[i] === w;
        if (ok) right++;
        return `${ok ? '✓' : '✗'} ${qs[i].text} → ${fmt(qs[i].options[w])}`;
    });
    return { fraction: right / want.length, scoreLabel: `${right}/${want.length}`, notes };
}

// ---------------- Photographer ----------------

const GOOD_SHOTS = [
    { emoji: '😄', caption: 'Bride laughing, sharp focus' },
    { emoji: '🎂', caption: 'Cake cutting, well lit' },
    { emoji: '👨‍👩‍👧', caption: 'Family group, everyone looking' },
    { emoji: '💃', caption: 'First dance, crisp' },
    { emoji: '🥂', caption: 'Toast, bright and clear' },
    { emoji: '🌅', caption: 'Couple at sunset, in focus' },
];
const BAD_SHOTS = [
    { emoji: '😑', caption: 'Eyes closed' },
    { emoji: '🌫️', caption: 'Blurry, out of focus' },
    { emoji: '🌑', caption: 'Far too dark' },
    { emoji: '✋', caption: 'Thumb over the lens' },
    { emoji: '🙈', caption: 'Back of someone’s head' },
];
const PHOTO_PAY = 1200;
const PHOTO_PENALTY = 800;
const CAMERA_FEE = 2000;

function genPhotographer(rng: Rng): GeneratedRound {
    const goodCount = int(rng, 4, 5);
    const photos = shuffle(rng, [
        ...sample(rng, GOOD_SHOTS, goodCount).map((p) => ({ ...p, good: true })),
        ...sample(rng, BAD_SHOTS, 8 - goodCount).map((p) => ({ ...p, good: false })),
    ]).map((p, i) => ({ id: `p${i}`, ...p }));
    return {
        round: {
            photos: photos.map(({ good: _g, ...p }) => p),
            payPerPhoto: PHOTO_PAY,
            penaltyPerBad: PHOTO_PENALTY,
            cameraFee: CAMERA_FEE,
        },
        answer: { good: photos.filter((p) => p.good).map((p) => p.id) },
    };
}

function scorePhotographer(_round: JobRound, answer: Answers, sub: Answers): ScoreResult {
    const good = new Set(arr(answer.good).map(str));
    const picks = [...new Set(arr(sub.picks).map(str))];
    const goodPicked = picks.filter((p) => good.has(p)).length;
    const badPicked = picks.length - goodPicked;
    const net = goodPicked * PHOTO_PAY - badPicked * PHOTO_PENALTY - CAMERA_FEE;
    const best = good.size * PHOTO_PAY - CAMERA_FEE;
    const fraction = Math.max(0, net) / best;
    return {
        fraction,
        scoreLabel: `${Math.round(fraction * 100)}%`,
        notes: [
            `✓ ${goodPicked} good photo${goodPicked === 1 ? '' : 's'} × ${fmt(PHOTO_PAY)}`,
            ...(badPicked ? [`✗ ${badPicked} bad photo${badPicked === 1 ? '' : 's'} × −${fmt(PHOTO_PENALTY)}`] : []),
            ...(goodPicked < good.size ? [`✗ Missed ${good.size - goodPicked} good shot${good.size - goodPicked === 1 ? '' : 's'}`] : []),
            `− ${fmt(CAMERA_FEE)} camera rental = ${fmt(net)} profit (best ${fmt(best)})`,
        ],
    };
}

// ---------------- Drop shipping ----------------

const DROP_PRODUCTS = [
    { name: 'Phone case', emoji: '📱' },
    { name: 'Water bottle', emoji: '🧴' },
    { name: 'Headphones', emoji: '🎧' },
    { name: 'Desk lamp', emoji: '💡' },
    { name: 'Backpack', emoji: '🎒' },
    { name: 'Sneakers', emoji: '👟' },
    { name: 'Sunglasses', emoji: '🕶️' },
];
const DROP_PICKS = 2;

function dropProfit(p: { price: number; supplierCost: number; shipping: number; sales: number }) {
    return (p.price - p.supplierCost - p.shipping) * p.sales;
}

function genDropship(rng: Rng): GeneratedRound {
    const products = sample(rng, DROP_PRODUCTS, 5).map((p, i) => {
        const price = int(rng, 10, 40) * 100;
        const change = pick(rng, [-20, -10, 0, 0, 10, 30, 50]);
        const baseCost = Math.round((price * int(rng, 30, 60)) / 100 / 100) * 100;
        const supplierCost = Math.round((baseCost * (100 + change)) / 100 / 100) * 100;
        return {
            id: `d${i}`,
            ...p,
            price,
            supplierCost,
            costChange: change,
            shipping: pick(rng, [200, 300, 500]),
            sales: int(rng, 2, 6),
        };
    });
    const profits = products.map(dropProfit).sort((a, b) => b - a);
    const best = profits.slice(0, DROP_PICKS).reduce((s, p) => s + Math.max(0, p), 0);
    return { round: { products, pickCount: DROP_PICKS }, answer: { best } };
}

function scoreDropship(round: JobRound, answer: Answers, sub: Answers): ScoreResult {
    const products = arr(round.products) as ({ id: string; name: string } & Parameters<typeof dropProfit>[0])[];
    const picks = [...new Set(arr(sub.picks).map(str))].slice(0, DROP_PICKS);
    const best = num(answer.best);
    const chosen = products.filter((p) => picks.includes(p.id));
    const earned = chosen.reduce((s, p) => s + dropProfit(p), 0);
    const fraction = best > 0 ? Math.max(0, earned) / best : 1;
    return {
        fraction,
        scoreLabel: `${Math.round(fraction * 100)}%`,
        notes: [
            ...chosen.map((p) => `${dropProfit(p) > 0 ? '✓' : '✗'} ${p.name}: (${fmt(p.price)} − ${fmt(p.supplierCost)} − ${fmt(p.shipping)}) × ${p.sales} = ${fmt(dropProfit(p))}`),
            `Week profit ${fmt(earned)} — best possible ${fmt(best)}.`,
        ],
    };
}

// ---------------- Café pricing ----------------

function genCafePricing(rng: Rng): GeneratedRound {
    const days = ['Monday', 'Tuesday', 'Wednesday'].map((day) => {
        const milkCost = pick(rng, [50, 100, 150, 200, 250]);
        const otherCost = 100;
        const cost = milkCost + otherCost;
        const options = [300, 400, 500].map((price) => ({
            price,
            // Higher prices lose customers.
            customers: price === 300 ? int(rng, 36, 44) : price === 400 ? int(rng, 26, 32) : int(rng, 16, 22),
        }));
        const profits = options.map((o) => (o.price - cost) * o.customers);
        return { day, milkCost, otherCost, options, bestIndex: profits.indexOf(Math.max(...profits)) };
    });
    return {
        round: { days: days.map(({ bestIndex: _b, ...d }) => d) },
        answer: { best: days.map((d) => d.bestIndex) },
    };
}

function scoreCafePricing(round: JobRound, answer: Answers, sub: Answers): ScoreResult {
    const want = arr(answer.best).map(num);
    const got = arr(sub.picks).map(num);
    const days = arr(round.days) as { day: string; milkCost: number; otherCost: number; options: { price: number; customers: number }[] }[];
    let right = 0;
    const notes = want.map((w, i) => {
        const d = days[i];
        const cost = d.milkCost + d.otherCost;
        const o = d.options[w];
        const ok = got[i] === w;
        if (ok) right++;
        return `${ok ? '✓' : '✗'} ${d.day}: best was ${fmt(o.price)} → (${fmt(o.price)} − ${fmt(cost)}) × ${o.customers} = ${fmt((o.price - cost) * o.customers)}`;
    });
    return { fraction: right / want.length, scoreLabel: `${right}/${want.length}`, notes };
}

// ---------------- Market vendor ----------------

const FRUITS = [
    { name: 'Mangoes', emoji: '🥭' },
    { name: 'Apples', emoji: '🍎' },
    { name: 'Bananas', emoji: '🍌' },
    { name: 'Grapes', emoji: '🍇' },
    { name: 'Oranges', emoji: '🍊' },
    { name: 'Melons', emoji: '🍈' },
];
export const MARKET_NEWS_EFFECT: Record<'good' | 'none' | 'bad', number> = { good: 1.6, none: 1.2, bad: 0.8 };
const MARKET_HEADLINES = {
    good: ['Festival in town — everyone wants {f}', 'Health show says {f} are a superfood', 'Juice bar orders lots of {f}'],
    none: ['A normal day for {f}', 'Nothing new about {f}'],
    bad: ['Truckloads of {f} just arrived', 'Rain spoils the {f} stalls', 'Shoppers are tired of {f}'],
};
const MARKET_BUDGET = 6000;

function genMarketVendor(rng: Rng): GeneratedRound {
    const days = ['Day 1', 'Day 2', 'Day 3'].map((day) => {
        const moods: ('good' | 'none' | 'bad')[] = [0, 1, 2].map(() => pick(rng, ['good', 'none', 'bad'] as const));
        // Never a day where every choice loses money.
        if (!moods.some((m) => m !== 'bad')) moods[int(rng, 0, 2)] = 'good';
        const fruits = sample(rng, FRUITS, 3).map((f, i) => {
            const mood = moods[i];
            const buyPrice = pick(rng, [500, 1000, 1500, 2000]);
            return {
                id: `f${i}`,
                ...f,
                buyPrice,
                news: pick(rng, MARKET_HEADLINES[mood]).replace('{f}', f.name.toLowerCase()),
                mood,
            };
        });
        const profit = (f: (typeof fruits)[number]) => {
            const crates = Math.floor(MARKET_BUDGET / f.buyPrice);
            return crates * Math.round(f.buyPrice * MARKET_NEWS_EFFECT[f.mood]) - crates * f.buyPrice;
        };
        const profits = fruits.map(profit);
        return { day, fruits, profits, bestIndex: profits.indexOf(Math.max(...profits)) };
    });
    return {
        round: {
            budget: MARKET_BUDGET,
            days: days.map((d) => ({ day: d.day, fruits: d.fruits.map(({ mood: _m, ...f }) => f) })),
        },
        answer: {
            best: days.map((d) => d.bestIndex),
            profits: days.map((d) => d.profits),
            moods: days.map((d) => d.fruits.map((f) => f.mood)),
        },
    };
}

function scoreMarketVendor(round: JobRound, answer: Answers, sub: Answers): ScoreResult {
    const best = arr(answer.best).map(num);
    const profits = arr(answer.profits) as number[][];
    const got = arr(sub.picks).map(num);
    const days = arr(round.days) as { day: string; fruits: { name: string }[] }[];
    let earned = 0, bestTotal = 0;
    const notes = best.map((b, i) => {
        const g = got[i];
        const p = Number.isInteger(g) && profits[i][g] !== undefined ? profits[i][g] : 0;
        earned += p;
        bestTotal += profits[i][b];
        const ok = g === b;
        return `${ok ? '✓' : '✗'} ${days[i].day}: ${ok ? '' : `you made ${fmt(p)}, `}${days[i].fruits[b].name} made ${fmt(profits[i][b])}`;
    });
    const fraction = bestTotal > 0 ? Math.max(0, earned) / bestTotal : 1;
    notes.push(`Total ${fmt(earned)} of a possible ${fmt(bestTotal)}.`);
    return { fraction, scoreLabel: `${Math.round(fraction * 100)}%`, notes };
}

// ===========================================
// DISPATCH
// ===========================================

export function generateJobRound(job: JobDef, seed: string): GeneratedRound {
    const rng = createRng(`${job.id}:${seed}`);
    switch (job.kind) {
        case 'cashier': return genCashier(rng);
        case 'dog_walker': return genDogWalker(rng);
        case 'delivery': return genDelivery(rng, job.id === 'job_express');
        case 'tutor': return genTutor(rng);
        case 'cafe': return genCafe(rng);
        case 'gig_board': return genGigBoard(rng);
        case 'bike_repair': return genBikeRepair(rng);
        case 'property_helper': return genPropertyHelper(rng);
        case 'photographer': return genPhotographer(rng);
        case 'dropship': return genDropship(rng);
        case 'cafe_pricing': return genCafePricing(rng);
        case 'market_vendor': return genMarketVendor(rng);
    }
}

export function scoreJobRound(job: JobDef, seed: string, submission: Answers): ScoreResult {
    const { round, answer } = generateJobRound(job, seed);
    const scorers: Record<JobKind, (r: JobRound, a: Answers, s: Answers) => ScoreResult> = {
        cashier: scoreCashier,
        dog_walker: scoreDogWalker,
        delivery: scoreDelivery,
        tutor: scoreTutor,
        cafe: scoreCafe,
        gig_board: scoreGigBoard,
        bike_repair: scoreBikeRepair,
        property_helper: scorePropertyHelper,
        photographer: scorePhotographer,
        dropship: scoreDropship,
        cafe_pricing: scoreCafePricing,
        market_vendor: scoreMarketVendor,
    };
    const result = scorers[job.kind](round, answer, submission);
    return { ...result, fraction: Math.min(1, Math.max(0, Number.isFinite(result.fraction) ? result.fraction : 0)) };
}

export interface JobPayslip {
    tier: JobTier;
    gross: number;
    speedBonus: number;
    tax: number;
    net: number;
    late: boolean;
}

/**
 * Pay for a scored shift.
 * Express is the exception to "late halves the pay": run late there and the
 * standard delivery rate is paid instead of the express one.
 */
export function computeJobPay(job: JobDef, fraction: number, elapsedSec: number, round?: JobRound): JobPayslip {
    if (job.kind === 'dog_walker' && round) {
        // Paid by distance, not by medal: the bonus is extra cash for being on time.
        const done = fraction >= 1;
        const gross = done ? num(round.distance) * DOG_PAY_PER_METRE : 0;
        const late = done && elapsedSec > num(round.allowance);
        const speedBonus = done && !late ? Math.round(gross * DOG_ON_TIME_BONUS) : 0;
        const tax = Math.round((gross + speedBonus) * JOB_TAX_RATE);
        return { tier: done ? 'gold' : 'none', gross, speedBonus, tax, net: gross + speedBonus - tax, late };
    }
    const tier = tierFor(fraction);
    // In-city jobs carry their own clock on the round.
    const limit = round && Number.isFinite(num(round.allowance)) ? num(round.allowance) : job.timeLimit;
    const late = limit > 0 && elapsedSec > limit + JOB_TIME_GRACE_SEC;
    let base = job.basePay;
    if (late) base = job.id === 'job_express' ? JOB_BY_ID.job_delivery.basePay : Math.round(base / 2);
    const gross = Math.round(base * JOB_TIER_MULTIPLIER[tier]);
    const speedBonus =
        job.speedBonus && !late && tier !== 'none' && elapsedSec <= limit * (round?.allowance ? 0.6 : 0.5) ? Math.round(gross * 0.2) : 0;
    const tax = Math.round((gross + speedBonus) * JOB_TAX_RATE);
    return { tier, gross, speedBonus, tax, net: gross + speedBonus - tax, late };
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
    };
}
