/**
 * The chain: gemini -> groq -> rule-based.
 *
 * Implements the three public interfaces so the routes never learn that more
 * than one provider exists. Cache first, budget before each attempt, zero
 * retries, and a tier 3 that cannot throw -- which is what makes "the chain
 * always returns something" a guarantee rather than a hope.
 */

import type { SanitizedContext, StructuredFeedback, AgeBracket } from '@fincraft/shared';
import type {
    AIClientConfig,
    FeedbackGenerator,
    GeneratedLearnTopic,
    GeneratedQuizQuestion,
    LearnGenerator,
    QuizGenerator,
} from './interface';
import type { Capability, Clock, PromptSpec, Provider, TokenBudget } from './types';
import { BUDGETS, LEAN_BUDGETS, specEstimatedTokens, systemClock } from './types';
import {
    ProviderError,
    containsBlockedText,
    extractJson,
    isValidFeedback,
    isValidLearnTopic,
    isValidQuestion,
} from './policy';
import { Budget, PrismaBudgetStore } from './budget';
import { PrismaCacheStore, ResponseCache, TTL, cacheKey } from './cache';
import { RuleBasedClient } from './rule-based';
import { GeminiProvider } from './providers/gemini';
import { GroqProvider } from './providers/groq';
import { feedbackPrompt } from './prompts/feedback';
import { quizPrompt } from './prompts/quiz';
import { learnPrompt } from './prompts/learn';

export interface ChainOptions {
    providers?: Provider[];
    fallback?: RuleBasedClient;
    budget?: Budget;
    cache?: ResponseCache;
    clock?: Clock;
    timeoutMs?: number;
}

/** One attempt's record. Logged, not persisted -- FeedbackRequest is the audit trail. */
interface Attempt {
    provider: string;
    capability: Capability;
    latencyMs: number;
    tokens: number;
    outcome: string;
    cacheHit: boolean;
    /** Present only on a failed attempt. The chain swallows the error itself. */
    detail?: string;
}

interface RunSpec<T> {
    capability: Capability;
    key: string;
    ttlMs: number;
    build: (budget: TokenBudget) => PromptSpec;
    parse: (text: string, spec: PromptSpec) => T;
    fallback: () => Promise<T>;
}

export class FallbackChain implements FeedbackGenerator, QuizGenerator, LearnGenerator {
    private readonly providers: Provider[];
    private readonly fallbackClient: RuleBasedClient;
    private readonly budget: Budget;
    private readonly cache: ResponseCache;
    private readonly clock: Clock;
    private readonly timeoutMs?: number;

    /**
     * The provider that produced the most recent result. Routes call getName()
     * after generating, and each route builds a fresh chain per request, so
     * there is no cross-request bleed.
     */
    private lastProvider = 'rule-based';

    constructor(opts: ChainOptions = {}) {
        this.providers = opts.providers ?? [];
        this.fallbackClient = opts.fallback ?? new RuleBasedClient();
        this.budget = opts.budget ?? new Budget(new PrismaBudgetStore());
        this.cache = opts.cache ?? new ResponseCache(new PrismaCacheStore());
        this.clock = opts.clock ?? systemClock;
        this.timeoutMs = opts.timeoutMs;
    }

    getName(): string {
        return this.lastProvider;
    }

    async generateFeedback(context: SanitizedContext): Promise<StructuredFeedback> {
        return this.run<StructuredFeedback>({
            capability: 'feedback',
            // userHash is deliberately part of the key and never part of the
            // prompt: two players with identical numbers still get their own
            // entry, but the model is never told who they are.
            key: cacheKey('feedback', {
                user: context.userHash,
                level: context.level,
                savingsRate: Math.round(context.savingsRate * 100),
                emergency: Math.round(context.emergencyFundMonths * 10),
                quiz: context.quizScore7dAvg,
                portfolio: context.portfolio.map((p) => `${p.asset}:${Math.round(p.percent * 100)}`),
            }),
            ttlMs: TTL.feedback,
            build: (budget) => feedbackPrompt(context, budget),
            parse: (text) => {
                const parsed = extractJson<StructuredFeedback>(text);
                if (!isValidFeedback(parsed)) {
                    throw new ProviderError('schema_invalid', 'feedback failed validation');
                }
                const allText = [
                    parsed.summary_sentence,
                    parsed.pro_tip,
                    ...parsed.wins,
                    ...parsed.blunders,
                    ...parsed.actions,
                ].join(' ');
                if (containsBlockedText(allText)) {
                    throw new ProviderError('blocked', 'feedback hit the blocklist');
                }
                return parsed;
            },
            fallback: () => this.fallbackClient.generateFeedback(context),
        });
    }

    async generateQuestions(
        ageBracket: AgeBracket,
        count = 3,
        categories: string[] = ['budgeting', 'saving', 'investing']
    ): Promise<GeneratedQuizQuestion[]> {
        return this.run<GeneratedQuizQuestion[]>({
            capability: 'quiz',
            // Deliberately not keyed by user: a quiz for a 12-14 player is the
            // same quiz for every 12-14 player, and at twenty requests a day
            // one generation serving many players is the whole point.
            key: cacheKey('quiz', { ageBracket, count, categories: [...categories].sort() }),
            ttlMs: TTL.quiz,
            build: (budget) => quizPrompt(ageBracket, count, categories, budget),
            parse: (text) => {
                const parsed = extractJson<{ questions: unknown[] }>(text);
                if (!Array.isArray(parsed.questions)) {
                    throw new ProviderError('schema_invalid', 'quiz response had no questions array');
                }

                const questions = parsed.questions
                    .filter(isValidQuestion)
                    .filter((q) => !containsBlockedText([q.question, ...q.options, q.explanation].join(' ')))
                    .map((q, i) => ({ ...q, id: `q_${this.clock.now()}_${i}` }));

                if (questions.length === 0) {
                    throw new ProviderError('schema_invalid', 'no question survived validation');
                }
                return questions;
            },
            fallback: () => this.fallbackClient.generateQuestions(ageBracket, count, categories),
        });
    }

    async generateLearnTopics(
        level: number,
        ageBracket: AgeBracket,
        category = 'all',
        count = 4
    ): Promise<GeneratedLearnTopic[]> {
        return this.run<GeneratedLearnTopic[]>({
            capability: 'learn',
            key: cacheKey('learn', { level, ageBracket, category, count }),
            ttlMs: TTL.learn,
            build: (budget) => learnPrompt(level, ageBracket, category, count, budget),
            parse: (text) => {
                const parsed = extractJson<{ topics: unknown[] }>(text);
                if (!Array.isArray(parsed.topics)) {
                    throw new ProviderError('schema_invalid', 'learn response had no topics array');
                }

                const topics = parsed.topics
                    .filter(isValidLearnTopic)
                    .filter((t) => !containsBlockedText([t.title, t.description, ...t.content.map((c) => c.content)].join(' ')))
                    .map((t, i) => ({ ...t, id: `ai_${this.clock.now()}_${i}` }));

                if (topics.length === 0) {
                    throw new ProviderError('schema_invalid', 'no topic survived validation');
                }
                return topics;
            },
            fallback: () => this.fallbackClient.generateLearnTopics(level, ageBracket, category, count),
        });
    }

    /**
     * Cache, then each provider in order, then tier 3.
     *
     * Every exit path sets lastProvider, so getName() reports what actually
     * produced the content -- including 'rule-based' when both providers are
     * down. An honest generatedBy is worth more than a flattering one.
     */
    private async run<T>(runSpec: RunSpec<T>): Promise<T> {
        const cached = await this.cache.get<T>(runSpec.key);
        if (cached) {
            this.lastProvider = cached.provider;
            this.log({
                provider: cached.provider,
                capability: runSpec.capability,
                latencyMs: 0,
                tokens: 0,
                outcome: 'ok',
                cacheHit: true,
            });
            return cached.payload;
        }

        for (const provider of this.providers) {
            if (!provider.isConfigured()) {
                this.log({ provider: provider.name, capability: runSpec.capability, latencyMs: 0, tokens: 0, outcome: 'not_configured', cacheHit: false });
                continue;
            }

            const spec = await this.affordableSpec(provider, runSpec);
            if (!spec) {
                this.log({ provider: provider.name, capability: runSpec.capability, latencyMs: 0, tokens: 0, outcome: 'budget_exhausted', cacheHit: false });
                continue;
            }

            const estimate = specEstimatedTokens(spec);
            const startedAt = this.clock.now();

            try {
                const result = await provider.complete(spec, { timeoutMs: this.timeoutMs });

                // Reconcile against what the provider actually reported; the
                // estimate stands in when a provider reports nothing.
                const spent = result.usage
                    ? result.usage.promptTokens + result.usage.outputTokens
                    : estimate;
                await this.budget.recordSpend(provider, spent);

                const parsed = runSpec.parse(result.text, spec);

                await this.cache.set(runSpec.key, runSpec.capability, parsed, provider.name, runSpec.ttlMs);
                this.lastProvider = provider.name;
                this.log({ provider: provider.name, capability: runSpec.capability, latencyMs: this.clock.now() - startedAt, tokens: spent, outcome: 'ok', cacheHit: false });
                return parsed;
            } catch (error) {
                const outcome = error instanceof ProviderError ? error.outcome : 'transport';

                if (error instanceof ProviderError && error.outcome === 'rate_limited') {
                    await this.budget.recordRateLimit(provider, error.retryAfterMs);
                }

                // The error is swallowed here -- the next tier answers -- so the
                // log line is the only trace of why a provider dropped out. An
                // outcome alone cannot tell 'model overloaded' from 'bad schema'.
                this.log({
                    provider: provider.name,
                    capability: runSpec.capability,
                    latencyMs: this.clock.now() - startedAt,
                    tokens: 0,
                    outcome,
                    cacheHit: false,
                    detail: error instanceof Error ? error.message : String(error),
                });
                // Fall through to the next provider. Never retry this one.
            }
        }

        // Tier 3. Not cached: it is deterministic and free, and caching it would
        // keep serving the floor after the providers recovered.
        this.lastProvider = 'rule-based';
        this.log({ provider: 'rule-based', capability: runSpec.capability, latencyMs: 0, tokens: 0, outcome: 'ok', cacheHit: false });
        return runSpec.fallback();
    }

    /**
     * The largest spec this provider can currently afford, or null.
     *
     * The lean budget exists so a partly-spent minute window produces fewer
     * items rather than nothing at all.
     */
    private async affordableSpec<T>(provider: Provider, runSpec: RunSpec<T>): Promise<PromptSpec | null> {
        const full = runSpec.build(BUDGETS[runSpec.capability]);
        if (await this.budget.canSpend(provider, specEstimatedTokens(full))) return full;

        const lean = runSpec.build(LEAN_BUDGETS[runSpec.capability]);
        if (await this.budget.canSpend(provider, specEstimatedTokens(lean))) return lean;

        return null;
    }

    private log(attempt: Attempt): void {
        console.info(
            `[ai-client] ${attempt.capability} via ${attempt.provider} ` +
            `outcome=${attempt.outcome} cache=${attempt.cacheHit} ` +
            `tokens=${attempt.tokens} latency=${attempt.latencyMs}ms` +
            (attempt.detail ? ` detail=${attempt.detail.slice(0, 200)}` : '')
        );
    }
}

/**
 * Build the chain. The provider order is the whole configuration; adding a
 * third tier is one entry in this array.
 */
export function createChain(config: AIClientConfig = {}): FallbackChain {
    return new FallbackChain({
        providers: [
            new GeminiProvider({ apiKey: config.apiKey, modelName: config.modelName }),
            new GroqProvider({}),
        ],
        timeoutMs: config.timeoutMs,
    });
}

// The three factory names the routes already import. They keep their names and
// now return a chain, so no route handler signature changes.

export function createFeedbackGenerator(config?: AIClientConfig): FeedbackGenerator {
    return createChain(config);
}

export function createQuizGenerator(config?: AIClientConfig): QuizGenerator {
    return createChain(config);
}

export function createLearnGenerator(config?: AIClientConfig): LearnGenerator {
    return createChain(config);
}
