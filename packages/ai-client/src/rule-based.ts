/**
 * Rule-Based Feedback Engine
 * 
 * Deterministic feedback generation using predefined rules.
 * This is the fallback when Gemini fails and ensures consistent behavior.
 */

import type { SanitizedContext, StructuredFeedback, AgeBracket } from '@fincraft/shared';
import { clamp, GAME_CONFIG } from '@fincraft/shared';
import type {
    FeedbackGenerator,
    QuizGenerator,
    LearnGenerator,
    GeneratedQuizQuestion,
    GeneratedLearnTopic,
} from './interface';
import type { Clock } from './types';
import { systemClock } from './types';
import { STATIC_QUIZ_BANK } from './static/quiz-bank';
import { STATIC_LEARN_TOPICS } from './static/learn-topics';

/**
 * Rule-based feedback generator
 */
export class RuleBasedClient implements FeedbackGenerator, QuizGenerator, LearnGenerator {
    /**
     * The clock is injected so the daily rotation is testable. Tier 3 has no
     * other source of variety -- and it must never be random, because the quiz
     * route grades against the exact set it handed out.
     */
    constructor(private readonly clock: Clock = systemClock) {}
    getName(): string {
        return 'rule-based';
    }

    async generateFeedback(context: SanitizedContext): Promise<StructuredFeedback> {
        // Calculate core metrics
        const savingsRate = context.savingsRate;
        const diversificationScore = this.calculateDiversification(context.portfolio);
        const debtRatio = 0; // Phase 1: No debt tracking yet
        const quizPerformance = context.quizScore7dAvg / 100;

        // Calculate financial health score
        const healthScore = this.calculateHealthScore(
            savingsRate,
            diversificationScore,
            debtRatio,
            quizPerformance
        );

        // Generate wins, blunders, and actions
        const wins = this.identifyWins(context, savingsRate, diversificationScore);
        const blunders = this.identifyBlunders(context, savingsRate, diversificationScore);
        const actions = this.generateActions(context, savingsRate, diversificationScore, blunders);

        // Generate summary and pro tip
        const summary = this.generateSummary(healthScore, wins.length, blunders.length);
        const proTip = this.generateProTip(context);

        return {
            financial_health_score: healthScore,
            summary_sentence: summary,
            wins: wins.slice(0, 3),
            blunders: blunders.slice(0, 3),
            actions: actions.slice(0, 3),
            pro_tip: proTip,
        };
    }

    /**
     * Calculate financial health score (0-100)
     * Formula: 40*savings + 30*diversification + 20*(1-debt) + 10*quiz
     */
    private calculateHealthScore(
        savingsRate: number,
        diversificationScore: number,
        debtRatio: number,
        quizPerformance: number
    ): number {
        const savingsNorm = clamp(savingsRate / 0.3, 0, 1);
        const debtNorm = clamp(1 - debtRatio, 0, 1);
        const quizNorm = clamp(quizPerformance, 0, 1);

        const score =
            40 * savingsNorm +
            30 * diversificationScore +
            20 * debtNorm +
            10 * quizNorm;

        return Math.round(clamp(score, 0, 100));
    }

    /**
     * Calculate diversification score from portfolio
     */
    private calculateDiversification(
        portfolio: SanitizedContext['portfolio']
    ): number {
        if (portfolio.length === 0) return 0;

        // Find max asset share
        const maxShare = Math.max(...portfolio.map(p => p.percent));
        return 1 - maxShare;
    }

    /**
     * Identify positive behaviors (wins)
     */
    private identifyWins(
        context: SanitizedContext,
        savingsRate: number,
        diversificationScore: number
    ): string[] {
        const wins: string[] = [];

        if (savingsRate >= 0.3) {
            wins.push(`Saved ${Math.round(savingsRate * 100)}% this month - great job!`);
        } else if (savingsRate >= 0.2) {
            wins.push(`Saved ${Math.round(savingsRate * 100)}% - solid saving habit.`);
        }

        if (diversificationScore >= 0.5) {
            wins.push('Portfolio is well diversified!');
        }

        if (context.quizScore7dAvg >= 80) {
            wins.push('Strong quiz performance - keep it up!');
        } else if (context.quizScore7dAvg >= 60) {
            wins.push('Good quiz streak going!');
        }

        if (context.emergencyFundMonths >= 3) {
            wins.push('Emergency fund is well stocked!');
        } else if (context.emergencyFundMonths >= 1) {
            wins.push('Building your emergency fund - nice!');
        }

        // Check for FD investments (low risk)
        const lowRiskPercent = context.portfolio
            .filter(p => p.risk === 'low')
            .reduce((sum, p) => sum + p.percent, 0);
        if (lowRiskPercent >= 0.2) {
            wins.push('Using FDs for steady growth!');
        }

        return wins;
    }

    /**
     * Identify areas for improvement (blunders)
     */
    private identifyBlunders(
        context: SanitizedContext,
        savingsRate: number,
        diversificationScore: number
    ): string[] {
        const blunders: string[] = [];

        if (savingsRate < 0.1) {
            blunders.push('Very low savings rate this month.');
        }

        if (context.emergencyFundMonths < 1) {
            blunders.push('Emergency fund below 1 month of expenses.');
        }

        // Check for over-concentration
        const maxAsset = context.portfolio.reduce(
            (max, p) => p.percent > max.percent ? p : max,
            { percent: 0, asset: '', risk: 'low' as const }
        );

        if (maxAsset.percent > 0.6) {
            blunders.push(`${Math.round(maxAsset.percent * 100)}% in one asset - too concentrated!`);
        }

        // Check for too much high risk
        const highRiskPercent = context.portfolio
            .filter(p => p.risk === 'high')
            .reduce((sum, p) => sum + p.percent, 0);
        if (highRiskPercent > 0.5) {
            blunders.push('Over 50% in high-risk investments.');
        }

        // Check for negative events
        const recentLosses = context.recentEvents
            .filter(e => e.cost && e.cost > 10000)
            .length;
        if (recentLosses >= 2) {
            blunders.push('Multiple unexpected expenses hit hard.');
        }

        return blunders;
    }

    /**
     * Generate actionable recommendations
     */
    private generateActions(
        context: SanitizedContext,
        savingsRate: number,
        diversificationScore: number,
        blunders: string[]
    ): string[] {
        const actions: string[] = [];

        // Priority: Emergency fund
        if (context.emergencyFundMonths < 1) {
            const targetMonthly = Math.round(context.monthlyExpenses);
            actions.push(`Try to save ${formatCoins(targetMonthly)} for your emergency fund.`);
        }

        // Priority: Savings rate
        if (savingsRate < 0.1) {
            const target = Math.round(context.monthlyIncome * 0.1);
            actions.push(`Aim to save at least ${formatCoins(target)} per month.`);
        }

        // Priority: Diversification
        if (diversificationScore < 0.4) {
            actions.push('Spread investments across more assets to reduce risk.');
        }

        // Suggest FDs for stability
        const lowRiskPercent = context.portfolio
            .filter(p => p.risk === 'low')
            .reduce((sum, p) => sum + p.percent, 0);
        if (lowRiskPercent < 0.2 && context.cash > 5000) {
            actions.push('Consider a Fixed Deposit for guaranteed returns.');
        }

        // Quiz encouragement
        if (context.quizScore7dAvg < 50) {
            actions.push('Take daily quizzes to boost your learning and earn rewards!');
        }

        return actions;
    }

    /**
     * Generate summary sentence based on overall health
     */
    private generateSummary(
        healthScore: number,
        winsCount: number,
        blundersCount: number
    ): string {
        if (healthScore >= 80) {
            return "Excellent work! You're managing your coins like a pro.";
        } else if (healthScore >= 60) {
            return "Good progress! A few tweaks will boost your score.";
        } else if (healthScore >= 40) {
            return "You're learning! Focus on the actions below.";
        } else {
            return "Let's work together to improve your finances!";
        }
    }

    /**
     * Generate a pro tip based on context
     */
    private generateProTip(context: SanitizedContext): string {
        const tips = [
            'Quizzes boost your learning and earn rewards!',
            'FDs are safe but stocks can grow faster long-term.',
            'Keep 3 months of expenses as emergency savings.',
            'Diversifying reduces risk when markets fall.',
            'Small consistent savings beat big occasional ones.',
            'Check your portfolio weekly to stay on track.',
        ];

        // Choose based on context
        if (context.quizScore7dAvg < 50) {
            return 'Daily quizzes give you a small boost to returns!';
        }
        if (context.emergencyFundMonths < 1) {
            return 'Emergency funds protect you from surprises!';
        }
        if (context.level < 3) {
            return 'Level up by saving more and taking quizzes!';
        }

        // Random from tips based on context hash
        const index = Math.abs(hashString(context.userHash)) % tips.length;
        return tips[index];
    }
    /**
     * Tier 3 quiz. Never throws, never returns fewer than one question.
     *
     * The set rotates once per real day so a daily quiz is not the same four
     * questions forever, but it is deterministic within a day: the route hands
     * out the questions and grades against them, so a second call inside one
     * session must produce the same set.
     */
    async generateQuestions(
        ageBracket: AgeBracket,
        count: number = 3,
        _categories?: string[]
    ): Promise<GeneratedQuizQuestion[]> {
        const bank = STATIC_QUIZ_BANK[ageBracket] ?? STATIC_QUIZ_BANK['12-14'];
        const wanted = Math.max(1, Math.min(count, bank.length));
        const offset = Math.floor(this.clock.now() / 86_400_000) % bank.length;

        return Array.from({ length: wanted }, (_, i) => {
            const question = bank[(offset + i) % bank.length];
            return { ...question, id: `static_${ageBracket}_${(offset + i) % bank.length}_${i}` };
        });
    }

    /**
     * Tier 3 learn. Never throws, never returns empty.
     *
     * Topics the player can already open are preferred; if the filter leaves
     * nothing, the level constraint is dropped before the category one, because
     * a topic slightly above their level still teaches, and a topic from the
     * wrong category answers a question they did not ask.
     */
    async generateLearnTopics(
        level: number,
        _ageBracket: AgeBracket,
        category: string = 'all',
        count: number = 4
    ): Promise<GeneratedLearnTopic[]> {
        const byCategory = category === 'all'
            ? STATIC_LEARN_TOPICS
            : STATIC_LEARN_TOPICS.filter((t) => t.category === category);

        const pool = byCategory.length > 0 ? byCategory : STATIC_LEARN_TOPICS;

        const openable = pool.filter((t) => t.unlockLevel <= level + 2);
        const chosen = (openable.length > 0 ? openable : pool)
            .slice()
            .sort((a, b) => a.unlockLevel - b.unlockLevel)
            .slice(0, Math.max(1, count));

        return chosen.map((topic, i) => ({
            ...topic,
            id: `static_topic_${topic.category}_${topic.unlockLevel}_${i}`,
        }));
    }
}

/**
 * Format coins for display in messages
 */
function formatCoins(coins: number): string {
    return `${(coins / 100).toFixed(0)} coins`;
}

/**
 * Simple hash function for deterministic selection
 */
function hashString(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = ((hash << 5) - hash) + str.charCodeAt(i);
        hash = hash & hash;
    }
    return hash;
}
