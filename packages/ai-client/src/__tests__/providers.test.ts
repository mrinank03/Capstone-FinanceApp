import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ProviderError } from '../policy';
import { BUDGETS } from '../types';
import { quizPrompt } from '../prompts/quiz';

const generateContent = vi.fn();
let capturedModelParams: any;

vi.mock('@google/generative-ai', () => ({
    GoogleGenerativeAI: class {
        constructor(public key: string) {}
        getGenerativeModel(params: unknown) {
            capturedModelParams = params;
            return { generateContent };
        }
    },
    HarmCategory: {
        HARM_CATEGORY_HARASSMENT: 'HARM_CATEGORY_HARASSMENT',
        HARM_CATEGORY_HATE_SPEECH: 'HARM_CATEGORY_HATE_SPEECH',
        HARM_CATEGORY_SEXUALLY_EXPLICIT: 'HARM_CATEGORY_SEXUALLY_EXPLICIT',
        HARM_CATEGORY_DANGEROUS_CONTENT: 'HARM_CATEGORY_DANGEROUS_CONTENT',
    },
    HarmBlockThreshold: { BLOCK_MEDIUM_AND_ABOVE: 'BLOCK_MEDIUM_AND_ABOVE' },
}));

// Imported after the mock is registered.
const { GeminiProvider } = await import('../providers/gemini');

const spec = quizPrompt('12-14', 3, ['saving'], BUDGETS.quiz);

describe('GeminiProvider', () => {
    beforeEach(() => {
        generateContent.mockReset();
        capturedModelParams = undefined;
    });

    it('reports not configured when no key is present', () => {
        expect(new GeminiProvider({ apiKey: '' }).isConfigured()).toBe(false);
    });

    it('does not throw at construction time when the key is missing', () => {
        expect(() => new GeminiProvider({ apiKey: '' })).not.toThrow();
    });

    it('declares the free-tier limits from the spec', () => {
        const p = new GeminiProvider({ apiKey: 'k' });
        expect(p.limits.rpm).toBe(5);
        expect(p.limits.rpd).toBe(20);
    });

    it('keeps all four HarmCategory safety settings', async () => {
        generateContent.mockResolvedValue({
            response: { text: () => '{"questions":[]}', usageMetadata: undefined },
        });
        await new GeminiProvider({ apiKey: 'k' }).complete(spec);
        expect(capturedModelParams.safetySettings).toHaveLength(4);
    });

    it('sends the schema as a structured-output constraint', async () => {
        generateContent.mockResolvedValue({
            response: { text: () => '{"questions":[]}', usageMetadata: undefined },
        });
        await new GeminiProvider({ apiKey: 'k' }).complete(spec);
        expect(capturedModelParams.generationConfig.responseMimeType).toBe('application/json');
        expect(capturedModelParams.generationConfig.responseSchema).toEqual(spec.schema);
        expect(capturedModelParams.generationConfig.maxOutputTokens).toBe(spec.maxOutputTokens);
    });

    it('returns the text and the reported usage', async () => {
        generateContent.mockResolvedValue({
            response: {
                text: () => '{"questions":[]}',
                usageMetadata: { promptTokenCount: 700, candidatesTokenCount: 250 },
            },
        });
        const result = await new GeminiProvider({ apiKey: 'k' }).complete(spec);
        expect(result.text).toBe('{"questions":[]}');
        expect(result.usage).toEqual({ promptTokens: 700, outputTokens: 250 });
    });

    it('throws not_configured rather than calling out with no key', async () => {
        const p = new GeminiProvider({ apiKey: '' });
        await expect(p.complete(spec)).rejects.toMatchObject({ outcome: 'not_configured' });
        expect(generateContent).not.toHaveBeenCalled();
    });

    it('maps a 429 status to outcome rate_limited', async () => {
        generateContent.mockRejectedValue(Object.assign(new Error('quota'), { status: 429 }));
        await expect(new GeminiProvider({ apiKey: 'k' }).complete(spec))
            .rejects.toMatchObject({ outcome: 'rate_limited' });
    });

    it('maps a 429 reported only in the message text', async () => {
        generateContent.mockRejectedValue(new Error('[429 Too Many Requests] quota exceeded'));
        await expect(new GeminiProvider({ apiKey: 'k' }).complete(spec))
            .rejects.toMatchObject({ outcome: 'rate_limited' });
    });

    it('maps anything else to transport', async () => {
        generateContent.mockRejectedValue(new Error('socket hang up'));
        await expect(new GeminiProvider({ apiKey: 'k' }).complete(spec))
            .rejects.toMatchObject({ outcome: 'transport' });
    });

    it('throws blocked when the safety filter returns no text', async () => {
        generateContent.mockResolvedValue({
            response: { text: () => '', usageMetadata: undefined },
        });
        await expect(new GeminiProvider({ apiKey: 'k' }).complete(spec))
            .rejects.toMatchObject({ outcome: 'blocked' });
    });

    it('calls exactly once and never retries', async () => {
        generateContent.mockRejectedValue(new Error('boom'));
        await expect(new GeminiProvider({ apiKey: 'k' }).complete(spec))
            .rejects.toBeInstanceOf(ProviderError);
        expect(generateContent).toHaveBeenCalledTimes(1);
    });

    it('times out instead of hanging', async () => {
        generateContent.mockImplementation(() => new Promise(() => {}));
        await expect(new GeminiProvider({ apiKey: 'k' }).complete(spec, { timeoutMs: 20 }))
            .rejects.toMatchObject({ outcome: 'timeout' });
    });
});
