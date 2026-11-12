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
 * Amounts are in coins x100, like every other amount (50000 = 500.00).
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
    { id: 'career_shop_assistant', level: 0, title: 'Shop Assistant', employer: 'Corner Mart', icon: '🛒', color: '#22c55e', salary: 50000, hoursPerWeek: 36, commuteMin: 10, perk: '10% staff discount', blurb: 'Stock shelves and run the till.' },
    { id: 'career_barista', level: 0, title: 'Barista', employer: 'Bean There Café', icon: '☕', color: '#a16207', salary: 45000, hoursPerWeek: 30, commuteMin: 5, perk: 'Free coffee, flexible shifts', blurb: 'Fewer hours, a bit less pay.' },

    // ---- Level 1 ----
    { id: 'career_bank_teller', level: 1, title: 'Bank Teller', employer: 'City Bank', icon: '🏦', color: '#3b82f6', salary: 62000, hoursPerWeek: 38, commuteMin: 15, perk: 'Lower loan rates for staff', blurb: 'Deposits, withdrawals and a lot of counting.' },
    { id: 'career_receptionist', level: 1, title: 'Hotel Receptionist', employer: 'Grand Harbour Hotel', icon: '🛎️', color: '#0ea5e9', salary: 58000, hoursPerWeek: 35, commuteMin: 20, perk: 'Meal on every shift', blurb: 'The first face guests see.' },

    // ---- Level 2 ----
    { id: 'career_bookkeeper', level: 2, title: 'Junior Bookkeeper', employer: 'Ledger & Co.', icon: '📒', color: '#8b5cf6', salary: 75000, hoursPerWeek: 40, commuteMin: 15, perk: 'Paid study leave', blurb: 'Keep the books of small businesses.' },
    { id: 'career_dispatch_lead', level: 2, title: 'Dispatch Team Lead', employer: 'Swift Depot', icon: '🚚', color: '#f97316', salary: 72000, hoursPerWeek: 42, commuteMin: 10, perk: 'Overtime paid at 1.5x', blurb: 'Plan the routes, run the drivers.' },

    // ---- Level 3 ----
    { id: 'career_mechanic', level: 3, title: 'Mechanic', employer: 'Spoke & Sprocket Workshop', icon: '🔧', color: '#64748b', salary: 85000, hoursPerWeek: 40, commuteMin: 10, perk: 'Free tool kit', blurb: 'Fix bikes, cars and anything with a chain.' },
    { id: 'career_car_sales', level: 3, title: 'Sales Associate', employer: 'Harbour Motors', icon: '🚗', color: '#ef4444', salary: 90000, hoursPerWeek: 45, commuteMin: 25, perk: 'Company car', blurb: 'Long hours on the showroom floor.' },

    // ---- Level 4 ----
    { id: 'career_tax_assistant', level: 4, title: 'Tax Assistant', employer: 'Clearview Accountants', icon: '🧾', color: '#14b8a6', salary: 105000, hoursPerWeek: 40, commuteMin: 20, perk: 'Busy-season bonus', blurb: 'Prepare returns, find the deductions.' },
    { id: 'career_letting_agent', level: 4, title: 'Letting Agent', employer: 'Keystone Properties', icon: '🏠', color: '#f43f5e', salary: 110000, hoursPerWeek: 44, commuteMin: 15, perk: 'Phone allowance', blurb: 'Find tenants, keep landlords happy.' },

    // ---- Level 5 ----
    { id: 'career_market_analyst', level: 5, title: 'Market Analyst', employer: 'City Stock Exchange', icon: '📈', color: '#10b981', salary: 130000, hoursPerWeek: 45, commuteMin: 25, perk: 'Annual bonus', blurb: 'Read the news, read the charts.' },
    { id: 'career_finance_teacher', level: 5, title: 'Finance Teacher', employer: 'Harbour High School', icon: '🎓', color: '#a855f7', salary: 120000, hoursPerWeek: 35, commuteMin: 10, perk: 'Long holidays', blurb: 'Teach the next lot what you learned.' },

    // ---- Level 6 ----
    { id: 'career_fund_associate', level: 6, title: 'Fund Associate', employer: 'Northstar Investments', icon: '💼', color: '#0284c7', salary: 155000, hoursPerWeek: 48, commuteMin: 30, perk: 'Pension contributions', blurb: 'Help run the funds people SIP into.' },
    { id: 'career_ops_manager', level: 6, title: 'Operations Manager', employer: 'Bean There Café Group', icon: '🏢', color: '#ca8a04', salary: 145000, hoursPerWeek: 42, commuteMin: 15, perk: 'Profit share', blurb: 'Run five cafés instead of one till.' },

    // ---- Level 7 ----
    { id: 'career_finance_manager', level: 7, title: 'Finance Manager', employer: 'Harbour Holdings', icon: '🏦', color: '#1d4ed8', salary: 200000, hoursPerWeek: 45, commuteMin: 25, perk: 'Health cover', blurb: 'Budgets, forecasts and the board meeting.' },
    { id: 'career_founder', level: 7, title: 'Startup Founder', employer: 'Your own company', icon: '🚀', color: '#db2777', salary: 180000, hoursPerWeek: 55, commuteMin: 0, perk: 'Equity in the company', blurb: 'Pay yourself less now, own more later.' },
];

export const CAREER_BY_ID: Record<string, CareerJob> = Object.fromEntries(CAREER_JOBS.map((j) => [j.id, j]));

/** Every new player starts here. Its salary matches GAME_CONFIG.STARTING_MONTHLY_INCOME. */
export const DEFAULT_CAREER_ID = 'career_shop_assistant';

/** The player's current job: the saved one, or the default. */
export function careerFor(careerJobId: string | null | undefined): CareerJob {
    return (careerJobId && CAREER_BY_ID[careerJobId]) || CAREER_BY_ID[DEFAULT_CAREER_ID];
}

/** Jobs open at this finance level: every job from this level and the ones below. */
export function careersAt(financeLevel: number): CareerJob[] {
    return CAREER_JOBS.filter((j) => j.level <= financeLevel);
}
