/**
 * Achievement catalogue.
 *
 * These reward the behaviours a finance game is actually trying to teach, which
 * are mostly about restraint: holding through a dip, keeping a buffer, letting a
 * deposit run to term. A "reach 10,000 coins" badge rewards time played; these
 * reward a decision.
 *
 * The catalogue lives in code rather than the database because each entry is a
 * rule, not a row — there is nothing to seed and nothing to keep in sync. Only
 * the fact that a player earned one is persisted (UnlockedAchievement).
 */

export type AchievementTier = 'bronze' | 'silver' | 'gold';

export interface Achievement {
    id: string;
    name: string;
    /** Shown before it is earned — tells the player what to aim for. */
    hint: string;
    /** Shown once earned — says why it mattered. */
    lesson: string;
    tier: AchievementTier;
    gems: number;
}

/** Facts about a player, gathered by the API, that the rules below run against. */
export interface AchievementContext {
    level: number;
    quizStreak: number;
    cash: number;
    netWorth: number;
    /** Distinct stock assets currently held. */
    distinctStocks: number;
    /** Fixed deposits that reached maturity without being broken early. */
    maturedFDs: number;
    /** Times the player sold at a loss during a market crash. */
    panicSells: number;
    /** Total stock buy transactions. */
    stockBuys: number;
    /** Random events survived without the balance going negative. */
    eventsWeathered: number;
}

type Rule = (c: AchievementContext) => boolean;

export const ACHIEVEMENTS: (Achievement & { rule: Rule })[] = [
    {
        id: 'first-trade',
        name: 'First Trade',
        hint: 'Buy your first share.',
        lesson: 'Owning a piece of a company is how you grow money instead of just storing it.',
        tier: 'bronze',
        gems: 10,
        rule: (c) => c.stockBuys >= 1,
    },
    {
        id: 'diversified',
        name: 'Diversified',
        hint: 'Hold shares in three different companies at once.',
        lesson: 'Spreading money across companies means one bad result cannot sink you.',
        tier: 'silver',
        gems: 25,
        rule: (c) => c.distinctStocks >= 3,
    },
    {
        id: 'patient-investor',
        name: 'Patient Investor',
        hint: 'Get through a market crash without selling at a loss.',
        lesson: 'Prices recover. Selling in a panic turns a paper dip into a real loss.',
        tier: 'gold',
        gems: 50,
        rule: (c) => c.eventsWeathered >= 1 && c.panicSells === 0,
    },
    {
        id: 'emergency-fund',
        name: 'Emergency Fund',
        hint: 'Keep three months of income in cash.',
        lesson: 'A cash buffer means an unexpected bill does not force you to sell.',
        tier: 'silver',
        gems: 25,
        rule: (c) => c.cash >= 630000,
    },
    {
        id: 'compound-believer',
        name: 'Compound Believer',
        hint: 'Let a fixed deposit run all the way to maturity.',
        lesson: 'Interest compounds only if you leave it alone. Breaking early costs you the growth.',
        tier: 'gold',
        gems: 50,
        rule: (c) => c.maturedFDs >= 1,
    },
    {
        id: 'quiz-streak-7',
        name: 'Straight Week',
        hint: 'Answer correctly seven days in a row.',
        lesson: 'Money sense is a habit, and habits are built by showing up.',
        tier: 'silver',
        gems: 25,
        rule: (c) => c.quizStreak >= 7,
    },
    {
        id: 'first-hundred-k',
        name: 'Six Figures',
        hint: 'Reach a net worth of 14,000 coins.',
        lesson: 'Steady contributions plus time do most of the work. Nothing dramatic required.',
        tier: 'gold',
        gems: 50,
        rule: (c) => c.netWorth >= 1400000,
    },
];

/** Ids of every achievement the context now satisfies. */
export function evaluateAchievements(ctx: AchievementContext): string[] {
    return ACHIEVEMENTS.filter((a) => a.rule(ctx)).map((a) => a.id);
}

/** Catalogue entry lookup, without the rule function. */
export function getAchievement(id: string): Achievement | undefined {
    const found = ACHIEVEMENTS.find((a) => a.id === id);
    if (!found) return undefined;
    const { rule: _rule, ...meta } = found;
    return meta;
}
