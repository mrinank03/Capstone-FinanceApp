/**
 * Shared vocabulary for the provider chain.
 *
 * A PromptSpec is what a prompt builder returns and a provider consumes. It is
 * deliberately transport-neutral: `system`/`user` map onto Gemini's single
 * prompt string just as well as onto OpenAI-wire message roles, and `schema` is
 * a JSON-Schema subset that both Gemini's responseSchema and Groq's
 * response_format accept unchanged.
 */

export type Capability = 'feedback' | 'quiz' | 'learn';

/**
 * The JSON Schema subset both providers accept. Deliberately narrow:
 * Gemini's responseSchema rejects `additionalProperties`, so it is not here.
 */
export interface JsonSchema {
    type: 'object' | 'array' | 'string' | 'integer' | 'number' | 'boolean';
    description?: string;
    properties?: Record<string, JsonSchema>;
    items?: JsonSchema;
    required?: string[];
    enum?: string[];
}

/** The token slice a builder must fit its output into. */
export interface TokenBudget {
    promptTokens: number;
    outputTokens: number;
}

export interface PromptSpec {
    capability: Capability;
    /** Persona + Format. */
    system: string;
    /** Context + Task. */
    user: string;
    schema: JsonSchema;
    maxPromptTokens: number;
    maxOutputTokens: number;
    /** How many items the builder actually asked for, after lean-budget reduction. */
    requestedCount: number;
}

export interface ProviderLimits {
    rpm: number;
    /** Requests per day. Only Gemini has one, and at 20 it is the binding constraint. */
    rpd?: number;
    tpm: number;
}

export interface TokenUsage {
    promptTokens: number;
    outputTokens: number;
}

export interface CompleteResult {
    text: string;
    usage?: TokenUsage;
}

export interface CompleteOptions {
    timeoutMs?: number;
}

/**
 * A provider tries once and throws. It does not know the chain exists, which is
 * what keeps "add a provider" down to one file plus one array entry.
 */
export interface Provider {
    name: string;
    limits: ProviderLimits;
    supportsJsonSchema: boolean;
    /** False when the API key is absent. The chain skips it exactly like an exhausted one. */
    isConfigured(): boolean;
    complete(spec: PromptSpec, opts?: CompleteOptions): Promise<CompleteResult>;
}

/** Injected so budget rollover can be tested without waiting a minute. */
export interface Clock {
    now(): number;
}

export const systemClock: Clock = { now: () => Date.now() };

/** The spec's estimate: four characters to a token. */
export function estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
}

/** Pre-call spend estimate: prompt characters plus the output ceiling. */
export function specEstimatedTokens(spec: PromptSpec): number {
    return estimateTokens(spec.system + spec.user) + spec.maxOutputTokens;
}

/**
 * Normal budgets. Every one sums under Groq's 8000 tokens/min so a single
 * request can never exhaust the throughput limit on its own.
 */
export const BUDGETS: Record<Capability, TokenBudget> = {
    feedback: { promptTokens: 1200, outputTokens: 400 },
    quiz: { promptTokens: 1200, outputTokens: 1600 },
    learn: { promptTokens: 1000, outputTokens: 2400 },
};

/**
 * What the chain falls back to when the minute bucket is partly spent. Halving
 * the output budget halves the item count, which is the whole point: fewer
 * valid items beats a truncated schema.
 */
export const LEAN_BUDGETS: Record<Capability, TokenBudget> = {
    feedback: { promptTokens: 700, outputTokens: 300 },
    quiz: { promptTokens: 700, outputTokens: 800 },
    learn: { promptTokens: 600, outputTokens: 1200 },
};

/** Output cost of one generated item, used to derive the count a budget affords. */
export const TOKENS_PER_QUESTION = 200;
export const TOKENS_PER_TOPIC = 600;
