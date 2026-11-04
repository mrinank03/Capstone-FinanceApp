/**
 * The C of PCTF: what the model is told about this player.
 *
 * Age scenarios were duplicated between the quiz and learn prompt builders in
 * the old client. One copy.
 */

import type { AgeBracket, SanitizedContext } from '@fincraft/shared';

const SCENARIOS: Record<AgeBracket, string> = {
    '8-11': 'Draw scenarios from allowance, chores, saving for a toy, and spending at school. Cover needs vs wants, saving vs spending, earning.',
    '12-14': 'Draw scenarios from birthday money, small jobs, saving for electronics or clothes. Cover budgeting, comparing prices, simple interest.',
    '15-17': 'Draw scenarios from a first job, saving for college or a bike, and managing larger sums. Cover bank accounts, opportunity cost, investing basics.',
    '18+': 'Draw scenarios from rent, a first salary, and loans. Cover credit, compound interest, diversification, and retirement basics.',
};

const DIFFICULTY: Record<AgeBracket, string> = {
    '8-11': 'easy',
    '12-14': 'easy to medium',
    '15-17': 'medium',
    '18+': 'medium to hard',
};

export function ageScenarios(ageBracket: AgeBracket): string {
    return SCENARIOS[ageBracket] ?? SCENARIOS['12-14'];
}

export function difficultyForAge(ageBracket: AgeBracket): string {
    return DIFFICULTY[ageBracket] ?? DIFFICULTY['12-14'];
}

/** Difficulty band for a learn topic, from the player's curriculum position. */
export function difficultyForLevel(level: number): 'beginner' | 'intermediate' | 'advanced' {
    if (level <= 3) return 'beginner';
    if (level <= 7) return 'intermediate';
    return 'advanced';
}

/** Coins are integers where 100 == 1.00. Prompts talk in whole coins. */
function coins(value: number): number {
    return Math.round(value / 100);
}

/**
 * Render only the fields the model can actually use, in a compact form.
 *
 * The old prompt inlined `JSON.stringify(context)`, which shipped userHash to
 * the model and let a 40-holding portfolio push the prompt past any budget.
 * Holdings are ranked and capped at six; the rest collapse into one line.
 */
export function playerContext(context: SanitizedContext, maxHoldings = 6): string {
    const sorted = [...context.portfolio].sort((a, b) => b.percent - a.percent);
    const shown = sorted.slice(0, maxHoldings);
    const rest = sorted.slice(maxHoldings);

    const holdings = shown.length === 0
        ? '  (nothing invested yet)'
        : shown
            .map((p) => `  ${p.asset}: ${Math.round(p.percent * 100)}% (${p.risk} risk)`)
            .join('\n');

    const tail = rest.length > 0
        ? `\n  plus ${rest.length} smaller holdings totalling ${Math.round(rest.reduce((s, p) => s + p.percent, 0) * 100)}%`
        : '';

    return `CONTEXT
Age bracket: ${context.ageBracket}
Game level: ${context.level}
Cash: ${coins(context.cash)} coins
Monthly income: ${coins(context.monthlyIncome)} coins
Monthly expenses: ${coins(context.monthlyExpenses)} coins
Savings rate: ${Math.round(context.savingsRate * 100)}%
Emergency fund: ${context.emergencyFundMonths.toFixed(1)} months of expenses
Quiz average (7 days): ${context.quizScore7dAvg}%
Recent setbacks: ${context.recentEvents.length}
Portfolio:
${holdings}${tail}
${ageScenarios(context.ageBracket)}`;
}
