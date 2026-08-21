import { describe, it, expect } from 'vitest';
import {
    extractJson,
    containsBlockedText,
    isValidFeedback,
    isValidQuestion,
    isValidLearnTopic,
    ProviderError,
} from '../policy';

const goodFeedback = {
    financial_health_score: 72,
    summary_sentence: 'Solid month.',
    wins: ['Saved 20%'],
    blunders: [],
    actions: ['Open an FD'],
    pro_tip: 'Diversify.',
};

describe('extractJson', () => {
    it('parses bare JSON', () => {
        expect(extractJson<{ a: number }>('{"a":1}')).toEqual({ a: 1 });
    });

    it('strips a ```json fence', () => {
        expect(extractJson<{ a: number }>('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    });

    it('strips a bare ``` fence', () => {
        expect(extractJson<{ a: number }>('```\n{"a":1}\n```')).toEqual({ a: 1 });
    });

    it('finds the object when the model wraps it in prose', () => {
        const text = 'Sure! Here you go:\n{"a":1}\nHope that helps.';
        expect(extractJson<{ a: number }>(text)).toEqual({ a: 1 });
    });

    it('finds a top-level array', () => {
        expect(extractJson<number[]>('noise [1,2,3] noise')).toEqual([1, 2, 3]);
    });

    it('throws ProviderError with outcome parse_error on garbage', () => {
        try {
            extractJson('not json at all');
            throw new Error('should have thrown');
        } catch (e) {
            expect(e).toBeInstanceOf(ProviderError);
            expect((e as ProviderError).outcome).toBe('parse_error');
        }
    });

    it('throws parse_error on a truncated object rather than returning partial data', () => {
        try {
            extractJson('{"questions":[{"question":"a"');
            throw new Error('should have thrown');
        } catch (e) {
            expect((e as ProviderError).outcome).toBe('parse_error');
        }
    });
});

describe('containsBlockedText', () => {
    it.each(['gambling', 'casino', 'lottery', 'stupid', 'idiot'])(
        'blocks %s',
        (term) => {
            expect(containsBlockedText(`This is ${term} advice`)).toBe(true);
        }
    );

    it('is case-insensitive', () => {
        expect(containsBlockedText('Go to the CASINO')).toBe(true);
    });

    it('allows ordinary finance copy', () => {
        expect(containsBlockedText('Save 20% and open a fixed deposit')).toBe(false);
    });

    it('does not fire on a blocked term inside a longer word', () => {
        expect(containsBlockedText('skillet betterment')).toBe(false);
    });
});

describe('isValidFeedback', () => {
    it('accepts a well-formed object', () => {
        expect(isValidFeedback(goodFeedback)).toBe(true);
    });

    it('rejects a score above 100', () => {
        expect(isValidFeedback({ ...goodFeedback, financial_health_score: 101 })).toBe(false);
    });

    it('rejects a summary over 120 chars', () => {
        expect(isValidFeedback({ ...goodFeedback, summary_sentence: 'x'.repeat(121) })).toBe(false);
    });

    it('rejects the INSUFFICIENT_CONTEXT escape hatch', () => {
        expect(isValidFeedback({ error: 'INSUFFICIENT_CONTEXT', reason: 'no data' })).toBe(false);
    });

    it('rejects null', () => {
        expect(isValidFeedback(null)).toBe(false);
    });
});

describe('isValidQuestion', () => {
    const q = {
        question: 'What is saving?',
        options: ['a', 'b', 'c', 'd'],
        correctIndex: 2,
        explanation: 'Because.',
        category: 'saving',
        difficulty: 'easy',
    };

    it('accepts four options and an in-range index', () => {
        expect(isValidQuestion(q)).toBe(true);
    });

    it('rejects three options', () => {
        expect(isValidQuestion({ ...q, options: ['a', 'b', 'c'] })).toBe(false);
    });

    it('rejects correctIndex out of range', () => {
        expect(isValidQuestion({ ...q, correctIndex: 4 })).toBe(false);
    });

    it('rejects duplicate options, which make the question unanswerable', () => {
        expect(isValidQuestion({ ...q, options: ['a', 'a', 'c', 'd'] })).toBe(false);
    });
});

describe('isValidLearnTopic', () => {
    const t = {
        title: 'Compound interest',
        description: 'Money that makes money.',
        category: 'basics',
        difficulty: 'beginner',
        unlockLevel: 2,
        content: [{ type: 'text', content: 'body' }],
    };

    it('accepts a well-formed topic', () => {
        expect(isValidLearnTopic(t)).toBe(true);
    });

    it('rejects an unknown category', () => {
        expect(isValidLearnTopic({ ...t, category: 'crypto' })).toBe(false);
    });

    it('rejects empty content', () => {
        expect(isValidLearnTopic({ ...t, content: [] })).toBe(false);
    });

    it('rejects a content section with an unknown type', () => {
        expect(isValidLearnTopic({ ...t, content: [{ type: 'meme', content: 'x' }] })).toBe(false);
    });
});
