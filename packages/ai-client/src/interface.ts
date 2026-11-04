/**
 * AI Client Abstraction Interface
 * 
 * This interface allows swapping between Gemini and future in-house models.
 */

import type { SanitizedContext, StructuredFeedback, AgeBracket } from '@fincraft/shared';

/**
 * Interface for feedback generation
 * Implementations: FallbackChain over GeminiProvider, GroqProvider, RuleBasedClient
 */
export interface FeedbackGenerator {
    /**
     * Generate structured feedback from player context
     */
    generateFeedback(context: SanitizedContext): Promise<StructuredFeedback>;

    /**
     * Get the name of this generator (for logging/metrics)
     */
    getName(): string;
}

/**
 * Interface for quiz question generation
 */
export interface QuizGenerator {
    /**
     * Generate quiz questions for a user
     */
    generateQuestions(
        ageBracket: AgeBracket,
        count: number,
        categories?: string[]
    ): Promise<GeneratedQuizQuestion[]>;

    getName(): string;
}

/**
 * Generated quiz question structure
 */
export interface GeneratedQuizQuestion {
    id: string;
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
    category: string;
    difficulty: 'easy' | 'medium' | 'hard';
}

/**
 * Result from AI generation with metadata
 */
export interface GenerationResult<T> {
    success: boolean;
    data?: T;
    error?: string;
    latencyMs: number;
    usedFallback: boolean;
    generatorUsed: string;
}

/**
 * Generated learning topic structure
 */
export interface GeneratedLearnTopic {
    id: string;
    title: string;
    description: string;
    category: 'basics' | 'trading' | 'investing' | 'market' | 'risk';
    difficulty: 'beginner' | 'intermediate' | 'advanced';
    unlockLevel: number;
    content: {
        type: 'text' | 'example' | 'tip' | 'warning';
        title?: string;
        content: string;
    }[];
}

/**
 * Interface for learning topic generation
 */
export interface LearnGenerator {
    /**
     * Generate personalised learning topics based on player level & age
     */
    generateLearnTopics(
        level: number,
        ageBracket: AgeBracket,
        category?: string,
        count?: number
    ): Promise<GeneratedLearnTopic[]>;

    getName(): string;
}

/**
 * Configuration for AI clients
 */
export interface AIClientConfig {
    apiKey?: string;
    modelName?: string;
    maxRetries?: number;
    timeoutMs?: number;
    enableCache?: boolean;
}
