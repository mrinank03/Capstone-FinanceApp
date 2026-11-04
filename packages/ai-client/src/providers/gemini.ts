/**
 * Gemini provider.
 *
 * Stays on the native @google/generative-ai SDK rather than moving to the
 * OpenAI wire, because HarmCategory / HarmBlockThreshold have no equivalent
 * there and this product is aimed at children.
 *
 * Tries once. Throws a typed ProviderError. Knows nothing about the chain.
 */

import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';
import { ProviderError } from '../policy';
import type {
    CompleteOptions,
    CompleteResult,
    PromptSpec,
    Provider,
    ProviderLimits,
} from '../types';

const DEFAULT_TIMEOUT_MS = 20_000;

/**
 * Reject with a typed timeout instead of hanging. A request that never settles
 * would hold the whole chain open and, on Gemini, still count against the
 * twenty daily requests.
 */
export function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
    let timer: ReturnType<typeof setTimeout>;
    const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(
            () => reject(new ProviderError('timeout', `${label} timed out after ${ms}ms`)),
            ms
        );
    });
    return Promise.race([p, timeout]).finally(() => clearTimeout(timer)) as Promise<T>;
}

export function isRateLimit(error: unknown): boolean {
    const status = (error as { status?: number })?.status;
    if (status === 429) return true;
    const message = error instanceof Error ? error.message : String(error);
    return /\b429\b|rate limit|quota|RESOURCE_EXHAUSTED/i.test(message);
}

export class GeminiProvider implements Provider {
    readonly name = 'gemini';

    /**
     * Free tier, from the spec. rpd 20 is the constraint the whole design bends
     * around: one player opening Advisor, Quiz and Learn spends three of them.
     */
    readonly limits: ProviderLimits = { rpm: 5, rpd: 20, tpm: 250_000 };

    readonly supportsJsonSchema = true;

    private readonly apiKey: string;
    private readonly modelName: string;

    constructor(config: { apiKey?: string; modelName?: string } = {}) {
        // Never throws on a missing key. The chain skips an unconfigured
        // provider exactly as it skips an exhausted one.
        this.apiKey = config.apiKey ?? process.env.GEMINI_API_KEY ?? '';
        this.modelName = config.modelName ?? 'gemini-2.5-flash';
    }

    isConfigured(): boolean {
        return this.apiKey.length > 0;
    }

    async complete(spec: PromptSpec, opts: CompleteOptions = {}): Promise<CompleteResult> {
        if (!this.isConfigured()) {
            throw new ProviderError('not_configured', 'GEMINI_API_KEY is not set');
        }

        const genAI = new GoogleGenerativeAI(this.apiKey);
        const model = genAI.getGenerativeModel({
            model: this.modelName,
            safetySettings: [
                { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
                { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
                { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
                { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
            ],
            generationConfig: {
                // A real constraint, not a polite request inside the prompt.
                // This is what removes the 'Unexpected token ]' failure class
                // at its source instead of patching the parser.
                responseMimeType: 'application/json',
                responseSchema: spec.schema as never,
                maxOutputTokens: spec.maxOutputTokens,
                temperature: 0.7,
                // gemini-2.5-* think before they answer, and the thinking is
                // spent out of maxOutputTokens. Observed live: a 1200-token
                // ceiling produced 38 tokens of visible output and a JSON
                // object cut off mid-string, which reached the chain as
                // parse_error -- the exact failure class this rework exists to
                // remove. Thinking buys nothing on a schema-constrained
                // generation this small, so it is switched off.
                //
                // Cast because @google/generative-ai 0.21 predates the field.
                // It is passed through to the v1beta request untouched.
                thinkingConfig: { thinkingBudget: 0 },
            } as never,
        });

        let response;
        try {
            const result = await withTimeout(
                model.generateContent(`${spec.system}\n\n${spec.user}`),
                opts.timeoutMs ?? DEFAULT_TIMEOUT_MS,
                'gemini'
            );
            response = result.response;
        } catch (error) {
            if (error instanceof ProviderError) throw error;
            if (isRateLimit(error)) {
                throw new ProviderError('rate_limited', `gemini rate limited: ${String(error)}`);
            }
            throw new ProviderError('transport', `gemini failed: ${String(error)}`);
        }

        const text = response.text();
        if (!text || text.trim().length === 0) {
            // The safety filter returning nothing looks like success to the SDK.
            throw new ProviderError('blocked', 'gemini returned empty text');
        }

        const usage = response.usageMetadata;

        return {
            text,
            usage: usage
                ? {
                    promptTokens: usage.promptTokenCount ?? 0,
                    outputTokens: usage.candidatesTokenCount ?? 0,
                }
                : undefined,
        };
    }
}
