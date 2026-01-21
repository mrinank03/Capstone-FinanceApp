/**
 * Gemini Client for AI Feedback and Quiz Generation
 * 
 * Uses Google's Generative AI SDK for natural language feedback.
 * Falls back to rule-based engine on failure.
 */

import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';
import type { SanitizedContext, StructuredFeedback, AgeBracket } from '@fincraft/shared';
import type { FeedbackGenerator, QuizGenerator, GeneratedQuizQuestion, AIClientConfig } from './interface';
import { RuleBasedClient } from './rule-based';

/**
 * Content safety filter for outputs
 */
const BLOCKED_TERMS = [
    'kill', 'die', 'hate', 'stupid', 'idiot', 'dumb',
    'gambling', 'bet', 'casino', 'lottery',
];

/**
 * Gemini-based feedback generator
 */
export class GeminiClient implements FeedbackGenerator, QuizGenerator {
    private genAI: GoogleGenerativeAI;
    private model: ReturnType<GoogleGenerativeAI['getGenerativeModel']>;
    private fallbackClient: RuleBasedClient;
    private config: AIClientConfig;

    constructor(config: AIClientConfig = {}) {
        const apiKey = config.apiKey || process.env.GEMINI_API_KEY;

        if (!apiKey) {
            throw new Error('GEMINI_API_KEY is required');
        }

        this.config = config;
        this.genAI = new GoogleGenerativeAI(apiKey);
        this.model = this.genAI.getGenerativeModel({
            model: config.modelName || 'gemini-1.5-flash',
            safetySettings: [
                {
                    category: HarmCategory.HARM_CATEGORY_HARASSMENT,
                    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
                },
                {
                    category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
                    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
                },
                {
                    category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
                    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
                },
                {
                    category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
                    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
                },
            ],
        });

        this.fallbackClient = new RuleBasedClient();
    }

    getName(): string {
        return 'gemini';
    }

    /**
     * Generate feedback using Gemini
     */
    async generateFeedback(context: SanitizedContext): Promise<StructuredFeedback> {
        try {
            const prompt = this.buildFeedbackPrompt(context);

            const result = await this.model.generateContent(prompt);
            const response = result.response;
            const text = response.text();

            // Parse JSON from response
            const parsed = this.parseJsonResponse<StructuredFeedback>(text);

            // Validate structure
            if (!this.isValidFeedback(parsed)) {
                console.warn('Invalid Gemini response structure, using fallback');
                return this.fallbackClient.generateFeedback(context);
            }

            // Content safety check
            if (this.containsBlockedContent(parsed)) {
                console.warn('Blocked content detected in response, using fallback');
                return this.fallbackClient.generateFeedback(context);
            }

            return parsed;
        } catch (error) {
            console.error('Gemini feedback error:', error);
            return this.fallbackClient.generateFeedback(context);
        }
    }

    /**
     * Generate quiz questions using Gemini
     */
    async generateQuestions(
        ageBracket: AgeBracket,
        count: number = 3,
        categories: string[] = ['budgeting', 'saving', 'investing']
    ): Promise<GeneratedQuizQuestion[]> {
        try {
            const prompt = this.buildQuizPrompt(ageBracket, count, categories);

            const result = await this.model.generateContent(prompt);
            const response = result.response;
            const text = response.text();

            const parsed = this.parseJsonResponse<{ questions: GeneratedQuizQuestion[] }>(text);

            if (!parsed.questions || !Array.isArray(parsed.questions)) {
                console.warn('Invalid quiz response, returning empty');
                return [];
            }

            // Validate and sanitize each question
            return parsed.questions
                .filter(q => this.isValidQuestion(q))
                .map((q, i) => ({
                    ...q,
                    id: `q_${Date.now()}_${i}`,
                }));
        } catch (error) {
            console.error('Gemini quiz generation error:', error);
            return [];
        }
    }

    /**
     * Build the feedback prompt per spec
     */
    private buildFeedbackPrompt(context: SanitizedContext): string {
        const systemPrompt = `You are an educational assistant that provides short, kid-friendly, actionable financial feedback for children. Output must be strictly valid JSON matching the schema below. Use playful, encouraging tone but avoid slang. Do not include any personal identifiers.

RESPONSE SCHEMA (JSON):
{
  "financial_health_score": integer (0-100),
  "summary_sentence": string (<=120 chars),
  "wins": [string up to 60 chars] (max 3),
  "blunders": [string up to 60 chars] (max 3),
  "actions": [string up to 120 chars] (1-3 items),
  "pro_tip": string (<=80 chars)
}`;

        const userPrompt = `Age bracket: ${context.ageBracket}
Context JSON: ${JSON.stringify(context)}

TASK:
Using the context, produce JSON that follows the RESPONSE SCHEMA. Keep language simple for the age bracket. If you cannot produce output based on the context, return {"error": "INSUFFICIENT_CONTEXT","reason":"..."}.

Constraints:
- No PII.
- No financial advice requiring licensure.
- Positive, encouraging tone.
- Short, concrete actions.`;

        return `${systemPrompt}\n\n${userPrompt}`;
    }

    /**
     * Build quiz generation prompt
     */
    private buildQuizPrompt(
        ageBracket: AgeBracket,
        count: number,
        categories: string[]
    ): string {
        const difficulty = this.getDifficultyForAge(ageBracket);

        return `Generate ${count} multiple-choice quiz questions about personal finance for children aged ${ageBracket}. 
    
Topics: ${categories.join(', ')}
Difficulty: ${difficulty}

Requirements:
- Questions should be educational and age-appropriate
- Each question must have exactly 4 options
- Include a brief explanation for the correct answer
- Use simple language appropriate for the age group
- Questions should teach practical money concepts

Return ONLY valid JSON in this format:
{
  "questions": [
    {
      "question": "string",
      "options": ["option1", "option2", "option3", "option4"],
      "correctIndex": 0-3,
      "explanation": "Brief explanation of why this is correct",
      "category": "budgeting|saving|investing|spending",
      "difficulty": "easy|medium|hard"
    }
  ]
}`;
    }

    /**
     * Parse JSON from response text (handles markdown code blocks)
     */
    private parseJsonResponse<T>(text: string): T {
        // Remove markdown code blocks if present
        let cleaned = text.trim();
        if (cleaned.startsWith('```json')) {
            cleaned = cleaned.slice(7);
        } else if (cleaned.startsWith('```')) {
            cleaned = cleaned.slice(3);
        }
        if (cleaned.endsWith('```')) {
            cleaned = cleaned.slice(0, -3);
        }

        return JSON.parse(cleaned.trim());
    }

    /**
     * Validate feedback structure
     */
    private isValidFeedback(obj: unknown): obj is StructuredFeedback {
        if (!obj || typeof obj !== 'object') return false;
        const f = obj as Record<string, unknown>;

        return (
            typeof f.financial_health_score === 'number' &&
            f.financial_health_score >= 0 &&
            f.financial_health_score <= 100 &&
            typeof f.summary_sentence === 'string' &&
            f.summary_sentence.length <= 120 &&
            Array.isArray(f.wins) &&
            Array.isArray(f.blunders) &&
            Array.isArray(f.actions) &&
            typeof f.pro_tip === 'string'
        );
    }

    /**
     * Validate question structure
     */
    private isValidQuestion(q: unknown): q is GeneratedQuizQuestion {
        if (!q || typeof q !== 'object') return false;
        const question = q as Record<string, unknown>;

        return (
            typeof question.question === 'string' &&
            Array.isArray(question.options) &&
            question.options.length === 4 &&
            typeof question.correctIndex === 'number' &&
            question.correctIndex >= 0 &&
            question.correctIndex <= 3 &&
            typeof question.explanation === 'string'
        );
    }

    /**
     * Check for blocked content
     */
    private containsBlockedContent(feedback: StructuredFeedback): boolean {
        const allText = [
            feedback.summary_sentence,
            feedback.pro_tip,
            ...feedback.wins,
            ...feedback.blunders,
            ...feedback.actions,
        ].join(' ').toLowerCase();

        return BLOCKED_TERMS.some(term => allText.includes(term));
    }

    /**
     * Get appropriate difficulty for age bracket
     */
    private getDifficultyForAge(ageBracket: AgeBracket): string {
        switch (ageBracket) {
            case '8-11': return 'easy';
            case '12-14': return 'easy to medium';
            case '15-17': return 'medium';
            case '18+': return 'medium to hard';
            default: return 'easy';
        }
    }
}

/**
 * Create a feedback generator based on configuration
 * Falls back to rule-based if no API key
 */
export function createFeedbackGenerator(config?: AIClientConfig): FeedbackGenerator {
    const apiKey = config?.apiKey || process.env.GEMINI_API_KEY;

    if (!apiKey) {
        console.warn('No Gemini API key found, using rule-based feedback');
        return new RuleBasedClient();
    }

    return new GeminiClient(config);
}

/**
 * Create a quiz generator
 */
export function createQuizGenerator(config?: AIClientConfig): QuizGenerator | null {
    const apiKey = config?.apiKey || process.env.GEMINI_API_KEY;

    if (!apiKey) {
        console.warn('No Gemini API key found, quiz generation unavailable');
        return null;
    }

    return new GeminiClient(config);
}
