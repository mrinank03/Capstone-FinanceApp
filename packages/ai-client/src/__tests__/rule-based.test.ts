import { describe, it, expect } from 'vitest';
import { RuleBasedClient } from '../rule-based';
import { isValidQuestion, isValidLearnTopic, isValidFeedback } from '../policy';
import type { Clock } from '../types';

const fixedClock: Clock = { now: () => 1_700_000_000_000 };
const client = new RuleBasedClient(fixedClock);

describe('RuleBasedClient quiz', () => {
    it('returns exactly the requested count', async () => {
        const qs = await client.generateQuestions('12-14', 3);
        expect(qs).toHaveLength(3);
    });

    it('returns questions that pass the shared validator', async () => {
        const qs = await client.generateQuestions('12-14', 3);
        expect(qs.every(isValidQuestion)).toBe(true);
    });

    it('gives every question a unique id', async () => {
        const qs = await client.generateQuestions('12-14', 3);
        expect(new Set(qs.map((q) => q.id)).size).toBe(3);
    });

    it('never returns the same question twice in one set', async () => {
        const qs = await client.generateQuestions('12-14', 4);
        expect(new Set(qs.map((q) => q.question)).size).toBe(4);
    });

    it('varies the questions by age bracket', async () => {
        const young = await client.generateQuestions('8-11', 3);
        const adult = await client.generateQuestions('18+', 3);
        expect(young.map((q) => q.question)).not.toEqual(adult.map((q) => q.question));
    });

    it('is deterministic for a fixed clock', async () => {
        const a = await client.generateQuestions('12-14', 3);
        const b = await client.generateQuestions('12-14', 3);
        expect(a.map((q) => q.question)).toEqual(b.map((q) => q.question));
    });

    it('rotates the set as the day changes, so a daily quiz is not identical', async () => {
        const dayTwo = new RuleBasedClient({ now: () => 1_700_000_000_000 + 86_400_000 });
        const a = await client.generateQuestions('12-14', 3);
        const b = await dayTwo.generateQuestions('12-14', 3);
        expect(a.map((q) => q.question)).not.toEqual(b.map((q) => q.question));
    });

    it('still returns something when more are asked for than the bank holds', async () => {
        const qs = await client.generateQuestions('12-14', 99);
        expect(qs.length).toBeGreaterThan(0);
        expect(new Set(qs.map((q) => q.question)).size).toBe(qs.length);
    });

    it('never throws on a nonsense age bracket', async () => {
        const qs = await client.generateQuestions('nonsense' as never, 2);
        expect(qs).toHaveLength(2);
    });
});

describe('RuleBasedClient learn', () => {
    it('returns the requested count', async () => {
        const topics = await client.generateLearnTopics(3, '12-14', 'all', 4);
        expect(topics).toHaveLength(4);
    });

    it('returns topics that pass the shared validator', async () => {
        const topics = await client.generateLearnTopics(3, '12-14', 'all', 4);
        expect(topics.every(isValidLearnTopic)).toBe(true);
    });

    it('filters to a single category when one is given', async () => {
        const topics = await client.generateLearnTopics(3, '12-14', 'risk', 4);
        expect(topics.every((t) => t.category === 'risk')).toBe(true);
    });

    it('never returns empty even for a category with few topics', async () => {
        const topics = await client.generateLearnTopics(1, '8-11', 'trading', 4);
        expect(topics.length).toBeGreaterThan(0);
    });

    it('prefers topics the player can actually open', async () => {
        const topics = await client.generateLearnTopics(1, '8-11', 'all', 3);
        expect(topics.every((t) => t.unlockLevel <= 3)).toBe(true);
    });

    it('gives every topic a unique id', async () => {
        const topics = await client.generateLearnTopics(3, '12-14', 'all', 4);
        expect(new Set(topics.map((t) => t.id)).size).toBe(4);
    });
});

describe('RuleBasedClient feedback still works', () => {
    it('produces valid feedback with an empty portfolio', async () => {
        const feedback = await client.generateFeedback({
            userHash: 'h',
            ageBracket: '12-14',
            level: 1,
            cash: 100000,
            savingsRate: 0,
            monthlyIncome: 100000,
            monthlyExpenses: 100000,
            emergencyFundMonths: 0,
            quizScore7dAvg: 0,
            portfolio: [],
            recentEvents: [],
        } as never);
        expect(isValidFeedback(feedback)).toBe(true);
    });
});
