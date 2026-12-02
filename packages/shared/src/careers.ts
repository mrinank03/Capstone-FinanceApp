/**
 * Careers: the player's main job, which pays the monthly salary.
 *
 * Separate from gigs (jobs.ts), which are side income played on the phone.
 * A career is not played. Once per in-game month the player clicks Work at the
 * Job Centre and the month's salary is credited, with income tax taken on the
 * payslip.
 *
 * Two new jobs open at each finance level (0-7). Jobs from earlier levels stay
 * open, so the listings grow and the player can switch to any open job at any
 * time. The jobs differ in salary, hours, commute and perks, so they can be
 * compared. These are illustrative: the perks are flavour and do not change
 * the simulation.
 *
 * Amounts are in coins x100, like every other amount (280000 = 2,800.00).
 */

export interface CareerJob {
    id: string;
    /** Finance level at which this job appears in the listings. */
    level: number;
    title: string;
    employer: string;
    icon: string;
    color: string;
    /** Gross monthly salary. */
    salary: number;
    hoursPerWeek: number;
    commuteMin: number;
    perk: string;
    blurb: string;
}

export const CAREER_JOBS: CareerJob[] = [
    // ---- Level 0 ----
    { id: 'career_cashier', level: 0, title: 'Cashier', employer: 'Corner Mart', icon: '🛒', color: '#22c55e', salary: 280000, hoursPerWeek: 36, commuteMin: 10, perk: '10% staff discount', blurb: 'Run the till and keep the queue moving.' },
    { id: 'career_handyman', level: 0, title: 'Handyman', employer: 'HomeFix Services', icon: '🔨', color: '#a16207', salary: 350000, hoursPerWeek: 40, commuteMin: 15, perk: 'Free tools', blurb: 'Fix what is broken in homes across the city.' },

    // ---- Level 1 ----
    { id: 'career_receptionist', level: 1, title: 'Receptionist', employer: 'Grand Harbour Hotel', icon: '🛎️', color: '#0ea5e9', salary: 380000, hoursPerWeek: 35, commuteMin: 20, perk: 'Free meals', blurb: 'The first face guests see.' },
    { id: 'career_auto_mechanic', level: 1, title: 'Automotive Mechanic', employer: 'Metro Auto Works', icon: '🔧', color: '#64748b', salary: 450000, hoursPerWeek: 40, commuteMin: 15, perk: 'Free tool kit', blurb: 'Keep the city\'s cars on the road.' },

    // ---- Level 2 ----
    { id: 'career_admin_assistant', level: 2, title: 'Administrative Assistant', employer: 'Harbour Holdings', icon: '📋', color: '#8b5cf6', salary: 450000, hoursPerWeek: 40, commuteMin: 15, perk: 'Paid annual leave', blurb: 'Keep the office organised and running.' },
    { id: 'career_junior_accountant', level: 2, title: 'Junior Accountant', employer: 'Ledger & Co.', icon: '📒', color: '#7c3aed', salary: 550000, hoursPerWeek: 40, commuteMin: 20, perk: 'Paid study leave', blurb: 'Keep the books of small businesses.' },

    // ---- Level 3 ----
    { id: 'career_operations_analyst', level: 3, title: 'Operations Analyst', employer: 'City Logistics Group', icon: '📊', color: '#f97316', salary: 650000, hoursPerWeek: 40, commuteMin: 20, perk: 'Performance bonus', blurb: 'Find what slows the deliveries down.' },
    { id: 'career_financial_analyst', level: 3, title: 'Financial Analyst', employer: 'Northstar Investments', icon: '📈', color: '#10b981', salary: 750000, hoursPerWeek: 45, commuteMin: 25, perk: 'Annual bonus', blurb: 'Read the numbers behind the companies.' },

    // ---- Level 4 ----
    { id: 'career_senior_ops_analyst', level: 4, title: 'Senior Operations Analyst', employer: 'Global Solutions Inc.', icon: '📊', color: '#14b8a6', salary: 900000, hoursPerWeek: 40, commuteMin: 20, perk: 'Flexible working', blurb: 'Lead the projects that fix the bottlenecks.' },
    { id: 'career_finance_associate', level: 4, title: 'Finance Associate', employer: 'Northstar Investments', icon: '💼', color: '#0284c7', salary: 1000000, hoursPerWeek: 45, commuteMin: 25, perk: 'Professional development', blurb: 'Help run the funds people invest in.' },

    // ---- Level 5 ----
    { id: 'career_senior_associate', level: 5, title: 'Senior Associate', employer: 'Sterling Capital', icon: '💼', color: '#a855f7', salary: 1250000, hoursPerWeek: 45, commuteMin: 25, perk: 'Stock options', blurb: 'Own the deals, not just the spreadsheets.' },
    { id: 'career_finance_manager', level: 5, title: 'Finance Manager', employer: 'Harbour Holdings', icon: '🏦', color: '#1d4ed8', salary: 1400000, hoursPerWeek: 45, commuteMin: 25, perk: 'Health insurance', blurb: 'Budgets, forecasts and the board meeting.' },

    // ---- Level 6 ----
    { id: 'career_director_ops', level: 6, title: 'Director of Operations', employer: 'Global Solutions Inc.', icon: '🏢', color: '#ca8a04', salary: 1700000, hoursPerWeek: 45, commuteMin: 30, perk: 'Company car', blurb: 'Run the whole operation, not one team.' },
    { id: 'career_managing_director', level: 6, title: 'Managing Director', employer: 'Sterling Capital', icon: '📈', color: '#059669', salary: 2500000, hoursPerWeek: 50, commuteMin: 30, perk: 'Executive bonus', blurb: 'The firm\'s results are your results.' },

    // ---- Level 7 ----
    { id: 'career_cfo', level: 7, title: 'Chief Financial Officer (CFO)', employer: 'Harbour Holdings', icon: '💰', color: '#b45309', salary: 3200000, hoursPerWeek: 50, commuteMin: 30, perk: 'Equity + executive benefits', blurb: 'Every number in the company answers to you.' },
    { id: 'career_ceo', level: 7, title: 'Chief Executive Officer (CEO)', employer: 'Your Own Company', icon: '👑', color: '#db2777', salary: 4000000, hoursPerWeek: 55, commuteMin: 0, perk: 'Company ownership', blurb: 'Your company, your call, your risk.' },
];

/**
 * Job ids from the previous listings, mapped to the job in the same level and
 * slot, so a player saved on an old job (or with a switch pending to one) lands
 * on its replacement instead of silently falling back to the default.
 */
const LEGACY_CAREER_IDS: Record<string, string> = {
    career_shop_assistant: 'career_cashier',
    career_barista: 'career_handyman',
    career_bank_teller: 'career_receptionist',
    career_bookkeeper: 'career_admin_assistant',
    career_dispatch_lead: 'career_junior_accountant',
    career_mechanic: 'career_operations_analyst',
    career_car_sales: 'career_financial_analyst',
    career_tax_assistant: 'career_senior_ops_analyst',
    career_letting_agent: 'career_finance_associate',
    career_market_analyst: 'career_senior_associate',
    career_finance_teacher: 'career_finance_manager',
    career_fund_associate: 'career_director_ops',
    career_ops_manager: 'career_managing_director',
    career_founder: 'career_ceo',
};

export const CAREER_BY_ID: Record<string, CareerJob> = Object.fromEntries([
    ...CAREER_JOBS.map((j) => [j.id, j] as const),
    ...Object.entries(LEGACY_CAREER_IDS).map(([old, now]) => [old, CAREER_JOBS.find((j) => j.id === now)!] as const),
]);

/** Every new player starts here. Its salary matches GAME_CONFIG.STARTING_MONTHLY_INCOME. */
export const DEFAULT_CAREER_ID = 'career_cashier';

/** The player's current job: the saved one, or the default. */
export function careerFor(careerJobId: string | null | undefined): CareerJob {
    return (careerJobId && CAREER_BY_ID[careerJobId]) || CAREER_BY_ID[DEFAULT_CAREER_ID];
}

/** Jobs open at this finance level: every job from this level and the ones below. */
export function careersAt(financeLevel: number): CareerJob[] {
    return CAREER_JOBS.filter((j) => j.level <= financeLevel);
}
