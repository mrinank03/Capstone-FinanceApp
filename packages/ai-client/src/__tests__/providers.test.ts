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
        // 2.5 spends thinking tokens out of maxOutputTokens, which truncates
        // the JSON and surfaces as parse_error. Off.
        expect(capturedModelParams.generationConfig.thinkingConfig).toEqual({ thinkingBudget: 0 });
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

const { GroqProvider } = await import('../providers/groq');

function mockFetch(status: number, body: unknown, headers: Record<string, string> = {}) {
    return vi.fn().mockResolvedValue({
        ok: status >= 200 && status < 300,
        status,
        headers: { get: (k: string) => headers[k.toLowerCase()] ?? null },
        json: async () => body,
    });
}

const okBody = {
    choices: [{ message: { content: '{"questions":[]}' } }],
    usage: { prompt_tokens: 640, completion_tokens: 310 },
};

describe('GroqProvider', () => {
    beforeEach(() => {
        vi.unstubAllGlobals();
    });

    it('declares the 8000 tokens/min throughput limit', () => {
        expect(new GroqProvider({ apiKey: 'k' }).limits.tpm).toBe(8000);
    });

    it('has no daily request limit', () => {
        expect(new GroqProvider({ apiKey: 'k' }).limits.rpd).toBeUndefined();
    });

    it('is not configured without a key and does not call out', async () => {
        const fetchMock = mockFetch(200, okBody);
        vi.stubGlobal('fetch', fetchMock);
        const p = new GroqProvider({ apiKey: '' });
        expect(p.isConfigured()).toBe(false);
        await expect(p.complete(spec)).rejects.toMatchObject({ outcome: 'not_configured' });
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('posts system and user as separate roles with a json_schema response format', async () => {
        const fetchMock = mockFetch(200, okBody);
        vi.stubGlobal('fetch', fetchMock);
        await new GroqProvider({ apiKey: 'k' }).complete(spec);

        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
        expect(init.headers.Authorization).toBe('Bearer k');

        const sent = JSON.parse(init.body);
        expect(sent.model).toBe('openai/gpt-oss-120b');
        expect(sent.messages[0]).toEqual({ role: 'system', content: spec.system });
        expect(sent.messages[1]).toEqual({ role: 'user', content: spec.user });
        expect(sent.max_completion_tokens).toBe(spec.maxOutputTokens);
        expect(sent.max_tokens).toBeUndefined();
        expect(sent.reasoning_effort).toBe('low');
        expect(sent.reasoning_format).toBe('hidden');
        expect(sent.response_format.type).toBe('json_schema');
        expect(sent.response_format.json_schema.schema).toEqual(spec.schema);
    });

    it('returns the content and maps snake_case usage', async () => {
        vi.stubGlobal('fetch', mockFetch(200, okBody));
        const result = await new GroqProvider({ apiKey: 'k' }).complete(spec);
        expect(result.text).toBe('{"questions":[]}');
        expect(result.usage).toEqual({ promptTokens: 640, outputTokens: 310 });
    });

    it('maps 429 to rate_limited and reads retry-after', async () => {
        vi.stubGlobal('fetch', mockFetch(429, { error: 'slow down' }, { 'retry-after': '30' }));
        try {
            await new GroqProvider({ apiKey: 'k' }).complete(spec);
            throw new Error('should have thrown');
        } catch (e) {
            expect((e as ProviderError).outcome).toBe('rate_limited');
            expect((e as ProviderError).retryAfterMs).toBe(30_000);
        }
    });

    it('maps 500 to transport', async () => {
        vi.stubGlobal('fetch', mockFetch(500, { error: 'boom' }));
        await expect(new GroqProvider({ apiKey: 'k' }).complete(spec))
            .rejects.toMatchObject({ outcome: 'transport' });
    });

    it('maps a network throw to transport', async () => {
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ECONNREFUSED')));
        await expect(new GroqProvider({ apiKey: 'k' }).complete(spec))
            .rejects.toMatchObject({ outcome: 'transport' });
    });

    it('throws blocked when the choice carries no content', async () => {
        vi.stubGlobal('fetch', mockFetch(200, { choices: [{ message: { content: '' } }] }));
        await expect(new GroqProvider({ apiKey: 'k' }).complete(spec))
            .rejects.toMatchObject({ outcome: 'blocked' });
    });

    it('calls fetch exactly once and never retries', async () => {
        const fetchMock = mockFetch(500, { error: 'boom' });
        vi.stubGlobal('fetch', fetchMock);
        await expect(new GroqProvider({ apiKey: 'k' }).complete(spec))
            .rejects.toBeInstanceOf(ProviderError);
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });
});
