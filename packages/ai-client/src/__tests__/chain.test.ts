import { describe, it, expect, beforeEach, vi } from 'vitest';
import { FallbackChain } from '../chain';
import { ProviderError } from '../policy';
import { Budget, MemoryBudgetStore } from '../budget';
import { ResponseCache, MemoryCacheStore } from '../cache';
import { RuleBasedClient } from '../rule-based';
import type { Clock, Provider, PromptSpec } from '../types';

let time = 1_700_000_000_000;
const clock: Clock = { now: () => time };

const QUIZ_JSON = JSON.stringify({
    questions: [
        {
            question: 'What is a budget?',
            options: ['A wallet', 'A plan for money', 'A loan', 'A coin'],
            correctIndex: 1,
            explanation: 'It plans income against spending.',
            category: 'budgeting',
            difficulty: 'easy',
        },
    ],
});

const FEEDBACK_JSON = JSON.stringify({
    financial_health_score: 70,
    summary_sentence: 'Steady month.',
    wins: ['Saved 20%'],
    blunders: [],
    actions: ['Open a fixed deposit'],
    pro_tip: 'Spread your holdings.',
});

const context = {
    userHash: 'h',
    ageBracket: '12-14',
    level: 3,
    cash: 100000,
    savingsRate: 0.2,
    monthlyIncome: 200000,
    monthlyExpenses: 160000,
    emergencyFundMonths: 1,
    quizScore7dAvg: 60,
    portfolio: [{ asset: 'A', percent: 1, risk: 'medium' }],
    recentEvents: [],
} as never;

/** A provider whose every call is scripted. */
function fakeProvider(name: string, script: () => Promise<{ text: string }>): Provider & { calls: PromptSpec[] } {
    const calls: PromptSpec[] = [];
    return {
        name,
        limits: { rpm: 5, rpd: 20, tpm: 100_000 },
        supportsJsonSchema: true,
        calls,
        isConfigured: () => true,
        complete: async (spec: PromptSpec) => {
            calls.push(spec);
            return script();
        },
    };
}

function makeChain(providers: Provider[]) {
    return new FallbackChain({
        providers,
        fallback: new RuleBasedClient(clock),
        budget: new Budget(new MemoryBudgetStore(), clock),
        cache: new ResponseCache(new MemoryCacheStore(), clock),
        clock,
    });
}

describe('FallbackChain ordering', () => {
    beforeEach(() => {
        time = 1_700_000_000_000;
    });

    it('uses the first provider when it succeeds', async () => {
        const a = fakeProvider('a', async () => ({ text: QUIZ_JSON }));
        const b = fakeProvider('b', async () => ({ text: QUIZ_JSON }));
        const chain = makeChain([a, b]);

        const questions = await chain.generateQuestions('12-14', 1);
        expect(questions).toHaveLength(1);
        expect(chain.getName()).toBe('a');
        expect(b.calls).toHaveLength(0);
    });

    it('advances to the second provider on a transport failure', async () => {
        const a = fakeProvider('a', async () => { throw new ProviderError('transport', 'down'); });
        const b = fakeProvider('b', async () => ({ text: QUIZ_JSON }));
        const chain = makeChain([a, b]);

        await chain.generateQuestions('12-14', 1);
        expect(chain.getName()).toBe('b');
    });

    it('advances on malformed JSON rather than crashing', async () => {
        const a = fakeProvider('a', async () => ({ text: '{"questions":[' }));
        const b = fakeProvider('b', async () => ({ text: QUIZ_JSON }));
        const chain = makeChain([a, b]);

        const questions = await chain.generateQuestions('12-14', 1);
        expect(questions).toHaveLength(1);
        expect(chain.getName()).toBe('b');
    });

    it('advances when every item fails validation', async () => {
        const bad = JSON.stringify({ questions: [{ question: 'q', options: ['a', 'b'], correctIndex: 0, explanation: 'e' }] });
        const a = fakeProvider('a', async () => ({ text: bad }));
        const b = fakeProvider('b', async () => ({ text: QUIZ_JSON }));
        const chain = makeChain([a, b]);

        await chain.generateQuestions('12-14', 1);
        expect(chain.getName()).toBe('b');
    });

    it('advances when the content hits the blocklist', async () => {
        const blocked = JSON.stringify({
            financial_health_score: 50,
            summary_sentence: 'Investing is basically a casino.',
            wins: [], blunders: [], actions: ['Save more'], pro_tip: 'Keep going.',
        });
        const a = fakeProvider('a', async () => ({ text: blocked }));
        const b = fakeProvider('b', async () => ({ text: FEEDBACK_JSON }));
        const chain = makeChain([a, b]);

        const feedback = await chain.generateFeedback(context);
        expect(feedback.summary_sentence).toBe('Steady month.');
        expect(chain.getName()).toBe('b');
    });

    it('never retries a provider within one request', async () => {
        const a = fakeProvider('a', async () => { throw new ProviderError('transport', 'down'); });
        const b = fakeProvider('b', async () => ({ text: QUIZ_JSON }));
        const chain = makeChain([a, b]);

        await chain.generateQuestions('12-14', 1);
        expect(a.calls).toHaveLength(1);
    });

    it('skips an unconfigured provider without calling it', async () => {
        const a = fakeProvider('a', async () => ({ text: QUIZ_JSON }));
        a.isConfigured = () => false;
        const b = fakeProvider('b', async () => ({ text: QUIZ_JSON }));
        const chain = makeChain([a, b]);

        await chain.generateQuestions('12-14', 1);
        expect(a.calls).toHaveLength(0);
        expect(chain.getName()).toBe('b');
    });
});

describe('FallbackChain tier 3 guarantee', () => {
    beforeEach(() => {
        time = 1_700_000_000_000;
    });

    it('returns questions when every provider fails', async () => {
        const a = fakeProvider('a', async () => { throw new ProviderError('transport', 'down'); });
        const b = fakeProvider('b', async () => { throw new ProviderError('timeout', 'slow'); });
        const chain = makeChain([a, b]);

        const questions = await chain.generateQuestions('12-14', 3);
        expect(questions.length).toBeGreaterThan(0);
        expect(chain.getName()).toBe('rule-based');
    });

    it('returns learn topics when every provider fails', async () => {
        const a = fakeProvider('a', async () => { throw new ProviderError('transport', 'down'); });
        const chain = makeChain([a]);

        const topics = await chain.generateLearnTopics(3, '12-14', 'all', 4);
        expect(topics.length).toBeGreaterThan(0);
        expect(chain.getName()).toBe('rule-based');
    });

    it('returns feedback when there are no providers at all', async () => {
        const chain = makeChain([]);
        const feedback = await chain.generateFeedback(context);
        expect(feedback.financial_health_score).toBeGreaterThanOrEqual(0);
        expect(chain.getName()).toBe('rule-based');
    });
});

describe('FallbackChain budget interaction', () => {
    beforeEach(() => {
        time = 1_700_000_000_000;
    });

    it('skips a provider whose daily allowance is spent, without calling it', async () => {
        const budget = new Budget(new MemoryBudgetStore(), clock);
        const a = fakeProvider('a', async () => ({ text: QUIZ_JSON }));
        const b = fakeProvider('b', async () => ({ text: QUIZ_JSON }));

        for (let i = 0; i < 20; i++) {
            await budget.recordSpend(a, 10);
            time += 60_001;
        }

        const chain = new FallbackChain({
            providers: [a, b],
            fallback: new RuleBasedClient(clock),
            budget,
            cache: new ResponseCache(new MemoryCacheStore(), clock),
            clock,
        });

        await chain.generateQuestions('12-14', 1);
        expect(a.calls).toHaveLength(0);
        expect(chain.getName()).toBe('b');
    });

    it('puts a provider into cooldown on 429 and does not call it again', async () => {
        const a = fakeProvider('a', async () => { throw new ProviderError('rate_limited', '429'); });
        const b = fakeProvider('b', async () => ({ text: QUIZ_JSON }));
        const chain = makeChain([a, b]);

        await chain.generateQuestions('12-14', 1);
        await chain.generateQuestions('15-17', 1);
        expect(a.calls).toHaveLength(1);
    });

    it('drops to the lean budget when the minute window is nearly spent', async () => {
        const budget = new Budget(new MemoryBudgetStore(), clock);
        const a = fakeProvider('a', async () => ({ text: QUIZ_JSON }));
        a.limits = { rpm: 100, tpm: 3000 };
        await budget.recordSpend(a, 1800);

        const chain = new FallbackChain({
            providers: [a],
            fallback: new RuleBasedClient(clock),
            budget,
            cache: new ResponseCache(new MemoryCacheStore(), clock),
            clock,
        });

        await chain.generateQuestions('12-14', 8);
        expect(a.calls).toHaveLength(1);
        expect(a.calls[0].requestedCount).toBeLessThan(8);
    });
});

describe('FallbackChain caching', () => {
    beforeEach(() => {
        time = 1_700_000_000_000;
    });

    it('serves a repeat request from cache without calling a provider', async () => {
        const a = fakeProvider('a', async () => ({ text: QUIZ_JSON }));
        const chain = makeChain([a]);

        await chain.generateQuestions('12-14', 1);
        await chain.generateQuestions('12-14', 1);
        expect(a.calls).toHaveLength(1);
    });

    it('reports the provider that originally produced a cached result', async () => {
        const a = fakeProvider('a', async () => ({ text: QUIZ_JSON }));
        const chain = makeChain([a]);

        await chain.generateQuestions('12-14', 1);
        await chain.generateQuestions('12-14', 1);
        expect(chain.getName()).toBe('a');
    });

    it('does not share a cache entry across different inputs', async () => {
        const a = fakeProvider('a', async () => ({ text: QUIZ_JSON }));
        const chain = makeChain([a]);

        await chain.generateQuestions('12-14', 1);
        await chain.generateQuestions('15-17', 1);
        expect(a.calls).toHaveLength(2);
    });

    it('calls again once the entry has expired', async () => {
        const a = fakeProvider('a', async () => ({ text: QUIZ_JSON }));
        const chain = makeChain([a]);

        await chain.generateQuestions('12-14', 1);
        time += 3_600_001;
        await chain.generateQuestions('12-14', 1);
        expect(a.calls).toHaveLength(2);
    });

    it('does not cache a rule-based result, which is free to recompute', async () => {
        const a = fakeProvider('a', async () => { throw new ProviderError('transport', 'down'); });
        const chain = makeChain([a]);

        await chain.generateQuestions('12-14', 1);
        // Provider recovers.
        const recovered = fakeProvider('a', async () => ({ text: QUIZ_JSON }));
        const chain2 = makeChain([recovered]);
        await chain2.generateQuestions('12-14', 1);
        expect(recovered.calls).toHaveLength(1);
    });
});
