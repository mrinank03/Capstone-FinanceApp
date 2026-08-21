import type { AgeBracket } from '@fincraft/shared';
import type { JsonSchema, PromptSpec, TokenBudget } from '../types';
import { TOKENS_PER_QUESTION } from '../types';
import { persona } from './persona';
import { ageScenarios, difficultyForAge } from './context';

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

    const system = `${persona(ageBracket)}

FORMAT
Reply with one JSON object and nothing else. No markdown fences, no commentary.
Shape: {"questions":[{"question":string,"options":[string,string,string,string],
"correctIndex":0-3,"explanation":string,"category":"budgeting|saving|investing|spending",
"difficulty":"easy|medium|hard"}]}
Exactly 4 options per question, all different, exactly one correct.`;

    const user = `CONTEXT
Age bracket: ${ageBracket}
Topics: ${categories.join(', ')}
${ageScenarios(ageBracket)}

DIFFICULTY
Target ${difficultyForAge(ageBracket)}. Mix easier and harder questions; do not make them all easy.
Easy means a definition, medium means choosing between two options, hard means deciding what to do in a situation.

TASK
Write ${n} multiple-choice questions from the scenarios above. Each wrong option
must be something a player could plausibly believe, not filler. The explanation
says why the right answer is right and why it matters.`;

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
