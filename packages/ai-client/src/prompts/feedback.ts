import type { SanitizedContext } from '@fincraft/shared';
import type { JsonSchema, PromptSpec, TokenBudget } from '../types';
import { estimateTokens } from '../types';
import { persona } from './persona';
import { playerContext } from './context';

const SCHEMA: JsonSchema = {
    type: 'object',
    properties: {
        financial_health_score: { type: 'integer', description: '0 to 100' },
        summary_sentence: { type: 'string', description: 'at most 120 characters' },
        wins: { type: 'array', items: { type: 'string' }, description: 'up to 3, each at most 60 characters' },
        blunders: { type: 'array', items: { type: 'string' }, description: 'up to 3, each at most 60 characters' },
        actions: { type: 'array', items: { type: 'string' }, description: '1 to 3, each at most 120 characters' },
        pro_tip: { type: 'string', description: 'at most 80 characters' },
    },
    required: ['financial_health_score', 'summary_sentence', 'wins', 'blunders', 'actions', 'pro_tip'],
};

export function feedbackPrompt(context: SanitizedContext, budget: TokenBudget): PromptSpec {
    const system = `${persona(context.ageBracket)}

FORMAT
Reply with one JSON object and nothing else. No markdown fences, no commentary.
Keys: financial_health_score (integer 0-100), summary_sentence (<=120 chars),
wins (array, <=3 strings of <=60 chars), blunders (array, <=3 strings of <=60 chars),
actions (array, 1-3 strings of <=120 chars), pro_tip (string, <=80 chars).`;

    // Shrink the holdings list until the rendered context fits the budget. Six
    // is plenty for a real player; the loop exists so a pathological portfolio
    // degrades instead of blowing the ceiling.
    let body = playerContext(context);
    for (let maxHoldings = 6; maxHoldings >= 1; maxHoldings--) {
        body = playerContext(context, maxHoldings);
        if (estimateTokens(system + body) <= budget.promptTokens - 120) break;
    }

    const user = `${body}

TASK
Score this player's financial health and explain it in their register.
Name what they did well, what cost them, and what to do next. Every action must
be something they can do inside the game this month, with a number in it where
one applies. Never invent facts that are not in the context above.`;

    return {
        capability: 'feedback',
        system,
        user,
        schema: SCHEMA,
        maxPromptTokens: budget.promptTokens,
        maxOutputTokens: budget.outputTokens,
        requestedCount: 1,
    };
}
