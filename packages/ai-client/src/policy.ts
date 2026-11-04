/**
 * Provider-neutral output policy.
 *
 * Everything here used to live inside GeminiClient. None of it is about Gemini:
 * a second provider needs the same blocklist and the same validators, and the
 * chain needs one error type it can switch on to decide whether a provider
 * should go into cooldown or simply be stepped over.
 */

import type { StructuredFeedback } from '@fincraft/shared';
import type { GeneratedQuizQuestion, GeneratedLearnTopic } from './interface';

/** Why an attempt ended. Recorded per attempt for observability. */
export type Outcome =
    | 'ok'
    | 'parse_error'
    | 'schema_invalid'
    | 'blocked'
    | 'rate_limited'
    | 'timeout'
    | 'transport'
    | 'not_configured'
    | 'budget_exhausted';

/**
 * A provider tries once and throws this. `outcome` is the only thing the chain
 * branches on -- `rate_limited` puts the provider into cooldown, everything
 * else just advances to the next tier.
 */
export class ProviderError extends Error {
    constructor(
        public readonly outcome: Outcome,
        message: string,
        public readonly retryAfterMs?: number
    ) {
        super(message);
        this.name = 'ProviderError';
    }
}

/**
 * Content safety filter for outputs. Unchanged from the original list.
 */
export const BLOCKED_TERMS = [
    'kill', 'die', 'hate', 'stupid', 'idiot', 'dumb',
    'gambling', 'bet', 'casino', 'lottery',
];

/**
 * Whole-word match. The original used `includes`, which fired on 'bet' inside
 * 'betterment' and 'die' inside 'audience' -- a false positive costs a real
 * generation, because the chain treats a blocklist hit as a failure.
 */
export function containsBlockedText(text: string): boolean {
    const lower = text.toLowerCase();
    return BLOCKED_TERMS.some((term) =>
        new RegExp(`\\b${term}\\b`).test(lower)
    );
}

/**
 * Pull a JSON value out of model output.
 *
 * Strips markdown fences, then falls back to slicing from the first brace or
 * bracket to its matching close. Structured output makes this rare, but a model
 * that ignores the format directive should cost one tier, not a crash.
 */
export function extractJson<T>(text: string): T {
    const candidates = [stripFences(text), sliceBalanced(text)];

    for (const candidate of candidates) {
        if (!candidate) continue;
        try {
            return JSON.parse(candidate) as T;
        } catch {
            // try the next candidate
        }
    }

    throw new ProviderError(
        'parse_error',
        `No parseable JSON in response (${text.length} chars)`
    );
}

function stripFences(text: string): string {
    let cleaned = text.trim();
    if (cleaned.startsWith('```json')) {
        cleaned = cleaned.slice(7);
    } else if (cleaned.startsWith('```')) {
        cleaned = cleaned.slice(3);
    }
    if (cleaned.endsWith('```')) {
        cleaned = cleaned.slice(0, -3);
    }
    return cleaned.trim();
}

/**
 * Slice from the first `{` or `[` to the brace that closes it, ignoring braces
 * inside string literals. Returns '' when nothing balances.
 */
function sliceBalanced(text: string): string {
    const startObj = text.indexOf('{');
    const startArr = text.indexOf('[');
    const candidates = [startObj, startArr].filter((i) => i >= 0);
    if (candidates.length === 0) return '';

    const start = Math.min(...candidates);
    const open = text[start];
    const close = open === '{' ? '}' : ']';

    let depth = 0;
    let inString = false;
    let escaped = false;

    for (let i = start; i < text.length; i++) {
        const ch = text[i];

        if (escaped) {
            escaped = false;
            continue;
        }
        if (ch === '\\') {
            escaped = true;
            continue;
        }
        if (ch === '"') {
            inString = !inString;
            continue;
        }
        if (inString) continue;

        if (ch === open) depth++;
        else if (ch === close) {
            depth--;
            if (depth === 0) return text.slice(start, i + 1);
        }
    }

    return '';
}

export function isValidFeedback(obj: unknown): obj is StructuredFeedback {
    if (!obj || typeof obj !== 'object') return false;
    const f = obj as Record<string, unknown>;

    return (
        typeof f.financial_health_score === 'number' &&
        f.financial_health_score >= 0 &&
        f.financial_health_score <= 100 &&
        typeof f.summary_sentence === 'string' &&
        f.summary_sentence.length > 0 &&
        f.summary_sentence.length <= 120 &&
        Array.isArray(f.wins) &&
        Array.isArray(f.blunders) &&
        Array.isArray(f.actions) &&
        typeof f.pro_tip === 'string'
    );
}

export function isValidQuestion(obj: unknown): obj is GeneratedQuizQuestion {
    if (!obj || typeof obj !== 'object') return false;
    const q = obj as Record<string, unknown>;

    if (
        typeof q.question !== 'string' ||
        !Array.isArray(q.options) ||
        q.options.length !== 4 ||
        !q.options.every((o) => typeof o === 'string' && o.length > 0) ||
        typeof q.correctIndex !== 'number' ||
        q.correctIndex < 0 ||
        q.correctIndex > 3 ||
        typeof q.explanation !== 'string'
    ) {
        return false;
    }

    // Duplicate options make the question unanswerable: two identical choices
    // mean a correct answer the player can pick and still be marked wrong.
    const unique = new Set(q.options as string[]);
    return unique.size === 4;
}

const LEARN_CATEGORIES = ['basics', 'trading', 'investing', 'market', 'risk'];
const LEARN_DIFFICULTIES = ['beginner', 'intermediate', 'advanced'];
const CONTENT_TYPES = ['text', 'example', 'tip', 'warning'];

export function isValidLearnTopic(obj: unknown): obj is GeneratedLearnTopic {
    if (!obj || typeof obj !== 'object') return false;
    const t = obj as Record<string, unknown>;

    if (
        typeof t.title !== 'string' ||
        typeof t.description !== 'string' ||
        typeof t.category !== 'string' ||
        !LEARN_CATEGORIES.includes(t.category) ||
        typeof t.difficulty !== 'string' ||
        !LEARN_DIFFICULTIES.includes(t.difficulty) ||
        typeof t.unlockLevel !== 'number' ||
        !Array.isArray(t.content) ||
        t.content.length === 0
    ) {
        return false;
    }

    return t.content.every((section) => {
        if (!section || typeof section !== 'object') return false;
        const s = section as Record<string, unknown>;
        return (
            typeof s.type === 'string' &&
            CONTENT_TYPES.includes(s.type) &&
            typeof s.content === 'string' &&
            s.content.length > 0
        );
    });
}
