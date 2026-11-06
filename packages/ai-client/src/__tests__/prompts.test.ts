import { describe, it, expect } from 'vitest';
import type { SanitizedContext } from '@fincraft/shared';
import { feedbackPrompt } from '../prompts/feedback';
import { quizPrompt } from '../prompts/quiz';
import { learnPrompt } from '../prompts/learn';
import { BUDGETS, LEAN_BUDGETS, estimateTokens, specEstimatedTokens } from '../types';

const context: SanitizedContext = {
    userHash: 'abc123',
    ageBracket: '12-14',
    level: 4,
    cash: 250000,
    savingsRate: 0.22,
    monthlyIncome: 500000,
    monthlyExpenses: 390000,
    emergencyFundMonths: 1.4,
    quizScore7dAvg: 71,
    portfolio: [
        { asset: 'TCS', percent: 0.4, risk: 'medium' },
        { asset: 'GOLD', percent: 0.35, risk: 'low' },
        { asset: 'NIFTY', percent: 0.25, risk: 'medium' },
    ],
    recentEvents: [{ type: 'medical', cost: 12000 }],
} as unknown as SanitizedContext;

describe('feedbackPrompt', () => {
    const spec = feedbackPrompt(context, BUDGETS.feedback);

    it('is tagged with its capability', () => {
        expect(spec.capability).toBe('feedback');
    });

    it('fits its declared prompt ceiling', () => {
        expect(estimateTokens(spec.system + spec.user)).toBeLessThanOrEqual(spec.maxPromptTokens);
    });

    it('fits inside Groq 8000 tokens/min with room for a second call', () => {
        expect(specEstimatedTokens(spec)).toBeLessThan(4000);
    });

    it('carries the four PCTF block labels', () => {
        const all = spec.system + spec.user;
        for (const block of ['PERSONA', 'CONTEXT', 'TASK', 'FORMAT']) {
            expect(all).toContain(block);
        }
    });

    it('never emits the userHash, which is the one identifier in the context', () => {
        expect(spec.system + spec.user).not.toContain('abc123');
    });

    it('adapts the persona to the age bracket', () => {
        const teen = feedbackPrompt({ ...context, ageBracket: '18+' } as SanitizedContext, BUDGETS.feedback);
        expect(teen.system).not.toBe(spec.system);
    });

    it('caps a huge portfolio so the prompt cannot grow without bound', () => {
        const fat = {
            ...context,
            portfolio: Array.from({ length: 40 }, (_, i) => ({
                asset: `ASSET_${i}`, percent: 0.025, risk: 'medium' as const,
            })),
        } as unknown as SanitizedContext;
        const fatSpec = feedbackPrompt(fat, BUDGETS.feedback);
        expect(estimateTokens(fatSpec.system + fatSpec.user)).toBeLessThanOrEqual(fatSpec.maxPromptTokens);
    });
});

describe('quizPrompt', () => {
    it('asks for the requested count under a normal budget', () => {
        const spec = quizPrompt('12-14', 3, ['saving', 'budgeting'], BUDGETS.quiz);
        expect(spec.requestedCount).toBe(3);
        expect(spec.user).toContain('3');
    });

    it('lowers the count under a lean budget instead of truncating the schema', () => {
        const lean = quizPrompt('12-14', 8, ['saving'], LEAN_BUDGETS.quiz);
        expect(lean.requestedCount).toBeLessThan(8);
        expect(lean.requestedCount).toBeGreaterThanOrEqual(1);
        expect(lean.schema).toEqual(quizPrompt('12-14', 8, ['saving'], BUDGETS.quiz).schema);
    });

    it('never asks for zero items', () => {
        const starved = quizPrompt('12-14', 5, ['saving'], { promptTokens: 400, outputTokens: 50 });
        expect(starved.requestedCount).toBe(1);
    });

    it('sizes maxOutputTokens to the count it actually asked for', () => {
        const spec = quizPrompt('12-14', 3, ['saving'], BUDGETS.quiz);
        expect(spec.maxOutputTokens).toBeLessThanOrEqual(BUDGETS.quiz.outputTokens);
        expect(spec.maxOutputTokens).toBeGreaterThanOrEqual(spec.requestedCount * 200);
    });

    it('states the difficulty guidance exactly once', () => {
        const spec = quizPrompt('15-17', 3, ['investing'], BUDGETS.quiz);
        const hits = (spec.system + spec.user).match(/DIFFICULTY/g) ?? [];
        expect(hits.length).toBe(1);
    });

    it('varies the age scenarios by bracket', () => {
        const young = quizPrompt('8-11', 3, ['saving'], BUDGETS.quiz);
        const adult = quizPrompt('18+', 3, ['saving'], BUDGETS.quiz);
        expect(young.user).not.toBe(adult.user);
        expect(young.user).toContain('part-time work');
        expect(adult.user).toContain('credit cards');
    });

    it('never frames a question for a child, at any bracket', () => {
        // The app is for 12 and up. The shared persona pitched the youngest
        // bracket at a nine-year-old; the quiz deliberately does not use it.
        for (const bracket of ['8-11', '12-14', '15-17', '18+'] as const) {
            const spec = quizPrompt(bracket, 3, ['saving'], BUDGETS.quiz);
            const text = (spec.system + spec.user).toLowerCase();
            expect(text).not.toMatch(/9-year-old|13-year-old|\btoy\b/);
            expect(text).toContain('never write down to the player');
        }
    });

    it('asks for dollars and forbids in-game currency words', () => {
        // The ledger runs on coins; a question that reasons in coins teaches
        // nothing the player can use outside the game.
        const spec = quizPrompt('15-17', 3, ['saving'], BUDGETS.quiz);
        expect(spec.system).toContain('Amounts in dollars');
        expect(spec.system).toMatch(/Never coins, gems, points or credits/);
    });

    it('fits its declared ceilings', () => {
        const spec = quizPrompt('12-14', 3, ['saving', 'budgeting', 'investing'], BUDGETS.quiz);
        expect(estimateTokens(spec.system + spec.user)).toBeLessThanOrEqual(spec.maxPromptTokens);
        expect(specEstimatedTokens(spec)).toBeLessThan(4000);
    });
});

describe('learnPrompt', () => {
    it('asks for four topics under a normal budget', () => {
        const spec = learnPrompt(4, '12-14', 'all', 4, BUDGETS.learn);
        expect(spec.requestedCount).toBe(4);
    });

    it('drops four topics to two under a lean budget', () => {
        const lean = learnPrompt(4, '12-14', 'all', 4, LEAN_BUDGETS.learn);
        expect(lean.requestedCount).toBe(2);
    });

    it('keeps the full schema under a lean budget', () => {
        const normal = learnPrompt(4, '12-14', 'all', 4, BUDGETS.learn);
        const lean = learnPrompt(4, '12-14', 'all', 4, LEAN_BUDGETS.learn);
        expect(lean.schema).toEqual(normal.schema);
    });

    it('narrows to a single category when one is given', () => {
        const spec = learnPrompt(4, '12-14', 'risk', 4, BUDGETS.learn);
        expect(spec.user).toContain('risk');
        expect(spec.user).not.toContain('Spread topics across');
    });

    it('derives the unlockLevel window from the player level', () => {
        const spec = learnPrompt(6, '15-17', 'all', 4, BUDGETS.learn);
        expect(spec.user).toContain('5');
        expect(spec.user).toContain('8');
    });

    it('fits its declared ceilings', () => {
        const spec = learnPrompt(4, '12-14', 'all', 4, BUDGETS.learn);
        expect(estimateTokens(spec.system + spec.user)).toBeLessThanOrEqual(spec.maxPromptTokens);
        expect(specEstimatedTokens(spec)).toBeLessThan(4000);
    });
});
