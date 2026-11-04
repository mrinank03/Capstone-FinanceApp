import type { AgeBracket } from '@fincraft/shared';
import type { JsonSchema, PromptSpec, TokenBudget } from '../types';
import { TOKENS_PER_TOPIC } from '../types';
import { persona } from './persona';
import { ageScenarios, difficultyForLevel } from './context';
import { affordableCount } from './quiz';

const SCHEMA: JsonSchema = {
    type: 'object',
    properties: {
        topics: {
            type: 'array',
            items: {
                type: 'object',
                properties: {
                    title: { type: 'string', description: 'at most 50 characters' },
                    description: { type: 'string', description: 'at most 120 characters' },
                    category: { type: 'string', enum: ['basics', 'trading', 'investing', 'market', 'risk'] },
                    difficulty: { type: 'string', enum: ['beginner', 'intermediate', 'advanced'] },
                    unlockLevel: { type: 'integer' },
                    content: {
                        type: 'array',
                        items: {
                            type: 'object',
                            properties: {
                                type: { type: 'string', enum: ['text', 'example', 'tip', 'warning'] },
                                title: { type: 'string' },
                                content: { type: 'string' },
                            },
                            required: ['type', 'content'],
                        },
                    },
                },
                required: ['title', 'description', 'category', 'difficulty', 'unlockLevel', 'content'],
            },
        },
    },
    required: ['topics'],
};

export function learnPrompt(
    level: number,
    ageBracket: AgeBracket,
    category: string,
    count: number,
    budget: TokenBudget
): PromptSpec {
    const n = affordableCount(budget, count, TOKENS_PER_TOPIC);
    const minUnlock = Math.max(1, level - 1);
    const maxUnlock = level + 2;

    const spread = category === 'all'
        ? 'Spread topics across the categories basics, trading, investing, market and risk.'
        : `Use only the "${category}" category.`;

    const system = `${persona(ageBracket)}

FORMAT
Reply with one JSON object and nothing else. No markdown fences, no commentary.
Shape: {"topics":[{"title":string,"description":string,
"category":"basics|trading|investing|market|risk",
"difficulty":"beginner|intermediate|advanced","unlockLevel":integer,
"content":[{"type":"text|example|tip|warning","title":string,"content":string}]}]}`;

    const user = `CONTEXT
Age bracket: ${ageBracket}
Game level: ${level}
Target difficulty: ${difficultyForLevel(level)}
${spread}
${ageScenarios(ageBracket)}

TASK
Write ${n} learning topics for this player. Title at most 50 characters,
description at most 120. Give each topic 3 to 5 content sections, mixing text,
example and tip, and a warning only where something can actually go wrong.
Set unlockLevel between ${minUnlock} and ${maxUnlock}. Show a worked example in
coins wherever a number helps. Teach by walking through a situation, never by
opening with a definition.`;

    return {
        capability: 'learn',
        system,
        user,
        schema: SCHEMA,
        maxPromptTokens: budget.promptTokens,
        maxOutputTokens: Math.min(budget.outputTokens, n * TOKENS_PER_TOPIC),
        requestedCount: n,
    };
}
