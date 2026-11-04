/**
 * Groq provider -- tier 2.
 *
 * OpenAI-wire chat completions, which is one POST. Node 20 has global fetch, so
 * this adds no dependency; pulling in an SDK to build one JSON body would be
 * weight for nothing, and this is the same file a proxy would later target.
 *
 * The binding limit is 8000 tokens per minute. The 131k context window is
 * irrelevant -- throughput runs out first, which is why the prompt budgets in
 * types.ts are sized against the per-minute slice rather than the window.
 */

import { ProviderError } from '../policy';
import type {
    CompleteOptions,
    CompleteResult,
    PromptSpec,
    Provider,
    ProviderLimits,
} from '../types';
import { withTimeout } from './gemini';

const DEFAULT_BASE_URL = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_TIMEOUT_MS = 20_000;

export class GroqProvider implements Provider {
    readonly name = 'groq';

    /** Generous on requests, tight on throughput. rpd is deliberately absent. */
    readonly limits: ProviderLimits = { rpm: 30, tpm: 8000 };

    readonly supportsJsonSchema = true;

    private readonly apiKey: string;
    private readonly modelName: string;
    private readonly baseUrl: string;

    constructor(config: { apiKey?: string; modelName?: string; baseUrl?: string } = {}) {
        this.apiKey = config.apiKey ?? process.env.GROQ_API_KEY ?? '';
        this.modelName = config.modelName ?? process.env.GROQ_MODEL ?? 'openai/gpt-oss-120b';
        this.baseUrl = config.baseUrl ?? process.env.GROQ_BASE_URL ?? DEFAULT_BASE_URL;
    }

    isConfigured(): boolean {
        return this.apiKey.length > 0;
    }

    async complete(spec: PromptSpec, opts: CompleteOptions = {}): Promise<CompleteResult> {
        if (!this.isConfigured()) {
            throw new ProviderError('not_configured', 'GROQ_API_KEY is not set');
        }

        const body = {
            model: this.modelName,
            messages: [
                { role: 'system', content: spec.system },
                { role: 'user', content: spec.user },
            ],
            // max_tokens is deprecated on this API in favour of
            // max_completion_tokens.
            max_completion_tokens: spec.maxOutputTokens,
            temperature: 0.7,
            // gpt-oss reasons before it answers and defaults to 'medium'. Those
            // reasoning tokens are billed as completion tokens, so they come out
            // of both the 8000/min slice and this request's own output ceiling --
            // a long think can leave too little room to finish the JSON. These
            // are short, schema-shaped generations; they do not need the think.
            reasoning_effort: 'low',
            // Reasoning must be parsed or hidden for JSON mode. Hidden keeps
            // message.content pure JSON instead of prose wrapped around it,
            // which is the failure extractJson exists to survive.
            reasoning_format: 'hidden',
            response_format: {
                type: 'json_schema',
                json_schema: {
                    name: spec.capability,
                    // strict mode is deliberately not requested. It demands every
                    // property in `required` and additionalProperties:false on
                    // every object, which Gemini's responseSchema rejects, and one
                    // schema has to serve both providers. The validators in
                    // policy.ts are what actually guarantee the shape.
                    schema: spec.schema,
                },
            },
        };

        let response: Response;
        try {
            response = await withTimeout(
                fetch(this.baseUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${this.apiKey}`,
                    },
                    body: JSON.stringify(body),
                }),
                opts.timeoutMs ?? DEFAULT_TIMEOUT_MS,
                'groq'
            );
        } catch (error) {
            if (error instanceof ProviderError) throw error;
            throw new ProviderError('transport', `groq failed: ${String(error)}`);
        }

        if (response.status === 429) {
            const retryAfter = response.headers.get('retry-after');
            throw new ProviderError(
                'rate_limited',
                'groq rate limited',
                retryAfter ? Number(retryAfter) * 1000 : undefined
            );
        }

        if (!response.ok) {
            throw new ProviderError('transport', `groq returned HTTP ${response.status}`);
        }

        const payload = (await response.json()) as {
            choices?: { message?: { content?: string } }[];
            usage?: { prompt_tokens?: number; completion_tokens?: number };
        };

        const text = payload.choices?.[0]?.message?.content ?? '';
        if (text.trim().length === 0) {
            throw new ProviderError('blocked', 'groq returned empty content');
        }

        return {
            text,
            usage: payload.usage
                ? {
                    promptTokens: payload.usage.prompt_tokens ?? 0,
                    outputTokens: payload.usage.completion_tokens ?? 0,
                }
                : undefined,
        };
    }
}
