import type { AgeBracket } from '@fincraft/shared';
import type { JsonSchema, PromptSpec, TokenBudget } from '../types';
import { TOKENS_PER_QUESTION } from '../types';

/**
 * The quiz keeps its own persona, scenarios and difficulty rather than sharing
 * prompts/persona.ts and prompts/context.ts with learn and feedback.
 *
 * Two reasons, both about the player rather than the code. The shared register
 * pitched the youngest bracket at a nine-year-old -- pocket money, toys, "very
 * short sentences" -- and this app is for 12 and up, so the youngest quiz
 * bracket is a twelve-year-old doing odd jobs, not a small child. And the
 * shared persona tells the model the game runs on "fictional coins", which is
 * true of the ledger and wrong for a quiz: a question that reasons in coins
 * teaches nothing transferable, so quiz money is dollars.
 */

/** Register per bracket. The floor is twelve; nothing here talks down. */
const QUIZ_REGISTER: Record<AgeBracket, string> = {
    '8-11': 'Write for a 12-year-old: plain sentences, concrete numbers, define a term the first time you use it.',
    '12-14': 'Write for a 12-year-old: plain sentences, concrete numbers, define a term the first time you use it.',
    '15-17': 'Write for a 16-year-old with a part-time job: direct, real trade-offs, standard money vocabulary.',
    '18+': 'Write for a young adult managing their own money: direct, precise, full finance vocabulary, no hand-holding.',
};

/** Situations a question can be built from. All are things a teenager meets. */
const QUIZ_SCENARIOS: Record<AgeBracket, string> = {
    '8-11': 'Use odd jobs and part-time work, a phone bill, saving for something that costs a few hundred dollars, and splitting money between spending and saving.',
    '12-14': 'Use odd jobs and part-time work, a phone bill, saving for something that costs a few hundred dollars, and splitting money between spending and saving.',
    '15-17': 'Use a first job, a bank account, saving for a car or tuition, and the first real trade-offs between spending now and investing.',
    '18+': 'Use salary and rent, credit cards, loans and EMIs, index funds and SIPs, tax on income and on gains.',
};

const QUIZ_DIFFICULTY: Record<AgeBracket, string> = {
    '8-11': 'medium',
    '12-14': 'medium',
    '15-17': 'medium, with at least one hard',
    '18+': 'medium to hard',
};

const SCHEMA: JsonSchema = {
    type: 'object',
    properties: {
        questions: {
            type: 'array',
            items: {
                type: 'object',
                properties: {
                    question: { type: 'string' },
                    options: { type: 'array', items: { type: 'string' }, description: 'exactly 4, all different' },
                    correctIndex: { type: 'integer', description: '0 to 3' },
                    explanation: { type: 'string' },
                    category: { type: 'string', enum: ['budgeting', 'saving', 'investing', 'spending'] },
                    difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
                },
                required: ['question', 'options', 'correctIndex', 'explanation', 'category', 'difficulty'],
            },
        },
    },
    required: ['questions'],
};

/** How many items this output budget affords, never zero, never more than asked. */
export function affordableCount(budget: TokenBudget, requested: number, perItem: number): number {
    const affordable = Math.floor(budget.outputTokens / perItem);
    return Math.max(1, Math.min(requested, affordable));
}

export function quizPrompt(
    ageBracket: AgeBracket,
    count: number,
    categories: string[],
    budget: TokenBudget
): PromptSpec {
    const n = affordableCount(budget, count, TOKENS_PER_QUESTION);
    const register = QUIZ_REGISTER[ageBracket] ?? QUIZ_REGISTER['15-17'];

    const system = `PERSONA
You write quiz questions for FinCraft, a money-management game.
${register}
Educator, never adviser: nothing needing a licence, no real securities or brands, no slang.
Never write down to the player: no toys, pocket money, allowance or cartoon framing.
Amounts in dollars ($250, $1,200) and realistic. Never coins, gems, points or credits.

FORMAT
Reply with one JSON object and nothing else. No markdown fences, no commentary.
Shape: {"questions":[{"question":string,"options":[string,string,string,string],
"correctIndex":0-3,"explanation":string,"category":"budgeting|saving|investing|spending",
"difficulty":"easy|medium|hard"}]}
Exactly 4 options per question, all different, exactly one correct.`;

    const user = `CONTEXT
Age bracket: ${ageBracket}
Topics: ${categories.join(', ')}
${QUIZ_SCENARIOS[ageBracket] ?? QUIZ_SCENARIOS['15-17']}

DIFFICULTY
Target ${QUIZ_DIFFICULTY[ageBracket] ?? QUIZ_DIFFICULTY['15-17']}; never all easy. Medium is choosing
between two defensible options, hard is acting where the obvious answer is wrong. A bare definition is
too easy -- ask what it means in practice.

TASK
Write ${n} multiple-choice questions from the scenarios above. Every wrong option is a real
misconception someone could hold, not filler. The explanation says why the right answer is right, why
the tempting wrong one is wrong, and why it matters outside the game.`;

    return {
        capability: 'quiz',
        system,
        user,
        schema: SCHEMA,
        maxPromptTokens: budget.promptTokens,
        maxOutputTokens: Math.min(budget.outputTokens, n * TOKENS_PER_QUESTION + 100),
        requestedCount: n,
    };
}
