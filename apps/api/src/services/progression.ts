/**
 * Curriculum progression.
 *
 * Objectives are rules, not rows: each one names a `check` here, and this
 * service evaluates it against the player's real state. That matters because
 * the client cannot be trusted to report "I opened a fixed deposit" — only the
 * genuinely UI-shaped objectives (`visit`, `acknowledge`) are recorded on the
 * client's say-so, and even those are validated against the level definition.
 *
 * Levelling up is a two-step gate: every objective on the current level must be
 * complete, and only then does the level quiz become available. Passing the quiz
 * is what raises financeLevel.
 */

import { prisma } from '@fincraft/database';
import {
    LEVELS,
    MAX_FINANCE_LEVEL,
    getLevel,
    getObjective,
    unlockedFeatures,
    unlockedOverlays,
    unlockedPhoneApps,
    type Objective,
} from '@fincraft/shared';

export interface ObjectiveStatus {
    id: string;
    label: string;
    hint: string;
    kind: string;
    target?: string;
    complete: boolean;
    /** Live progress for state objectives that are not obvious, e.g. which asset classes count so far. */
    progress?: string;
}

export interface ProgressionState {
    financeLevel: number;
    levelName: string;
    tagline: string;
    question: string;
    narrator: string;
    supporting: string[];
    concepts: string[];
    objectives: ObjectiveStatus[];
    objectivesComplete: number;
    objectivesTotal: number;
    /** All objectives done — the level quiz is now offered. */
    quizUnlocked: boolean;
    quizPassed: boolean;
    /** The player has finished the whole progression and holds the graduation rank. */
    isComplete: boolean;
    /** Level 8: a rank rather than a level. No objectives, no quiz. */
    isTerminal: boolean;
    seenDialogues: string[];
    unlockedFeatures: string[];
    unlockedOverlays: string[];
    unlockedPhoneApps: string[];
    reward: { coins: number; gems: number; xp: number };
}

/**
 * The facts every objective check runs against.
 *
 * Gathered once per request rather than per objective — a level has up to six
 * objectives and most of them look at the same three tables.
 */
interface ProgressFacts {
    savings: number;
    interestEarned: number;
    questsCompleted: number;
    hasOpenFD: boolean;
    hasActiveLoan: boolean;
    emiPaid: boolean;
    primaryProperties: number;
    secondaryProperties: number;
    rentedProperties: number;
    hasActiveSip: boolean;
    categories: Set<string>;
    topHoldingSharePercent: number;
    /** Which class the largest holding is, for the rebalance readout. */
    topCategory: string | null;
}

/** How each asset class is named to the player. */
const CATEGORY_LABEL: Record<string, string> = {
    cash: 'Cash & savings',
    fd: 'Fixed deposits',
    stock: 'Stocks',
    index_fund: 'Index funds',
    mutual_fund: 'Mutual funds',
    commodity: 'Commodities',
    bond: 'Bonds',
    crypto: 'Crypto',
    property: 'Property',
};
const labelOf = (c: string) => CATEGORY_LABEL[c] ?? c;

/** A line under the objective saying where the player stands, where that is not obvious. */
function progressFor(objective: Objective, facts: ProgressFacts): string | undefined {
    const t = objective.threshold ?? 0;
    switch (objective.check) {
        case 'distinct_categories_at_least': {
            const held = [...facts.categories].map(labelOf);
            return `You hold ${held.length} of ${t}: ${held.join(', ') || 'nothing yet'}.`;
        }
        case 'top_holding_share_below':
            return facts.topCategory
                ? `Largest: ${labelOf(facts.topCategory)} at ${Math.round(facts.topHoldingSharePercent)}% — get it under ${t}%.`
                : undefined;
        default:
            return undefined;
    }
}

async function gatherFacts(userId: string): Promise<ProgressFacts> {
    const [gameState, quests, investments, loans, properties, sips, emiTx] = await Promise.all([
        prisma.gameState.findUnique({ where: { userId } }),
        prisma.completedQuest.count({ where: { userId } }),
        prisma.investment.findMany({ where: { userId }, include: { asset: true } }),
        prisma.loan.findMany({ where: { userId, isClosed: false } }),
        prisma.property.findMany({ where: { userId } }),
        prisma.sipPlan.count({ where: { userId, isActive: true } }),
        prisma.transaction.count({ where: { userId, type: 'emi' } }),
    ]);

    const categories = new Set<string>();
    // Value per class, so the largest holding is a class (all your stocks), not one position.
    const byCategory = new Map<string, number>();
    const add = (category: string, value: number) => {
        if (value <= 0) return;
        categories.add(category);
        byCategory.set(category, (byCategory.get(category) ?? 0) + value);
    };

    for (const inv of investments) {
        const value =
            inv.asset.category === 'fd'
                ? inv.principal ?? 0
                : Math.round(inv.quantity * inv.asset.currentPrice);
        add(inv.asset.category, value);
    }

    // Property is an asset class too: what you own of it, i.e. its value minus
    // the loan still owed on it.
    for (const p of properties) {
        const owed = loans.find((l) => l.id === p.loanId || l.propertyId === p.id)?.outstanding ?? 0;
        add('property', p.currentValue - owed);
    }

    // Cash and savings count as an asset class for diversification: a player who
    // is 90% in equities and 10% cash is not diversified, and the check should
    // say so rather than flattering them.
    add('cash', (gameState?.cash ?? 0) + (gameState?.savings ?? 0));

    let totalValue = 0;
    let topValue = 0;
    let topCategory: string | null = null;
    for (const [category, value] of byCategory) {
        totalValue += value;
        if (value > topValue) { topValue = value; topCategory = category; }
    }

    return {
        savings: gameState?.savings ?? 0,
        interestEarned: gameState?.interestEarned ?? 0,
        questsCompleted: quests,
        hasOpenFD: investments.some((i) => i.asset.category === 'fd' && !i.isMatured && (i.principal ?? 0) > 0),
        hasActiveLoan: loans.length > 0,
        emiPaid: emiTx > 0,
        primaryProperties: properties.filter((p) => p.isPrimary).length,
        secondaryProperties: properties.filter((p) => !p.isPrimary).length,
        rentedProperties: properties.filter((p) => p.isRented).length,
        hasActiveSip: sips > 0,
        categories,
        topHoldingSharePercent: totalValue > 0 ? (topValue / totalValue) * 100 : 0,
        topCategory,
    };
}

/** Evaluate one server-checked objective. */
function evaluate(objective: Objective, facts: ProgressFacts): boolean {
    const t = objective.threshold ?? 0;

    switch (objective.check) {
        case 'savings_balance_at_least':
            return facts.savings >= t;
        case 'has_earned_interest':
            return facts.interestEarned > 0;
        case 'side_quests_completed_at_least':
            return facts.questsCompleted >= t;
        case 'has_open_fd':
            return facts.hasOpenFD;
        case 'has_active_loan':
            return facts.hasActiveLoan;
        case 'owns_primary_property':
            return facts.primaryProperties > 0;
        case 'has_paid_emi':
            return facts.emiPaid;
        case 'owns_secondary_property':
            return facts.secondaryProperties > 0;
        case 'has_rented_property':
            return facts.rentedProperties > 0;
        case 'holds_fund':
            return facts.categories.has('index_fund') || facts.categories.has('mutual_fund');
        case 'holds_commodity':
            return facts.categories.has('commodity');
        case 'holds_equity':
            return facts.categories.has('stock');
        case 'holds_debt':
            return facts.categories.has('bond');
        case 'has_active_sip':
            return facts.hasActiveSip;
        case 'distinct_categories_at_least':
            return facts.categories.size >= t;
        case 'top_holding_share_below':
            // Only meaningful once there is something to concentrate in.
            return facts.categories.size >= 2 && facts.topHoldingSharePercent < t;
        default:
            return false;
    }
}

/**
 * Recompute which objectives on the current level are satisfied and persist any
 * newly completed ones.
 *
 * Completion is sticky: an objective that was true once stays complete even if
 * the player later spends the money. Making progress revocable would mean a
 * market dip could demote someone mid-level, which teaches nothing.
 */
export async function syncObjectives(userId: string): Promise<string[]> {
    const gameState = await prisma.gameState.findUnique({ where: { userId } });
    if (!gameState) throw new Error('Game state not found');

    const level = getLevel(gameState.financeLevel);
    const serverChecked = level.objectives.filter((o) => o.kind === 'state' || o.kind === 'action');
    const outstanding = serverChecked.filter((o) => !gameState.completedObjectives.includes(o.id));

    if (outstanding.length === 0) return [];

    const facts = await gatherFacts(userId);
    const newlyDone = outstanding.filter((o) => evaluate(o, facts)).map((o) => o.id);

    if (newlyDone.length > 0) {
        await prisma.gameState.update({
            where: { userId },
            data: { completedObjectives: { push: newlyDone } },
        });
    }

    return newlyDone;
}

/**
 * Record a client-reported objective (`visit` or `acknowledge`).
 *
 * The objective must exist, must belong to the player's current level, and must
 * be of a kind the client is allowed to report — otherwise a crafted request
 * could skip the whole curriculum.
 */
export async function completeClientObjective(
    userId: string,
    objectiveId: string
): Promise<{ completed: boolean; reason?: string }> {
    const found = getObjective(objectiveId);
    if (!found) return { completed: false, reason: 'Unknown objective' };

    const { level, objective } = found;
    if (objective.kind !== 'visit' && objective.kind !== 'acknowledge') {
        return { completed: false, reason: 'This objective is verified from game state, not reported' };
    }

    const gameState = await prisma.gameState.findUnique({ where: { userId } });
    if (!gameState) return { completed: false, reason: 'Game state not found' };

    if (level.level !== gameState.financeLevel) {
        return { completed: false, reason: 'Objective is not on your current level' };
    }
    if (gameState.completedObjectives.includes(objectiveId)) {
        return { completed: true };
    }

    await prisma.gameState.update({
        where: { userId },
        data: { completedObjectives: { push: objectiveId } },
    });

    return { completed: true };
}

/** Mark a dialogue as read, and complete the objective it satisfies, if any. */
export async function markDialogueSeen(userId: string, dialogueId: string): Promise<void> {
    const gameState = await prisma.gameState.findUnique({ where: { userId } });
    if (!gameState) throw new Error('Game state not found');
    if (gameState.seenDialogues.includes(dialogueId)) return;

    await prisma.gameState.update({
        where: { userId },
        data: { seenDialogues: { push: dialogueId } },
    });
}

/** Full progression snapshot for the HUD tracker and the quest app. */
export async function getProgression(userId: string): Promise<ProgressionState> {
    await syncObjectives(userId);

    const gameState = await prisma.gameState.findUnique({ where: { userId } });
    if (!gameState) throw new Error('Game state not found');

    const level = getLevel(gameState.financeLevel);
    const needsFacts = level.objectives.some((o) => o.check === 'distinct_categories_at_least' || o.check === 'top_holding_share_below');
    const facts = needsFacts ? await gatherFacts(userId) : null;
    const objectives: ObjectiveStatus[] = level.objectives.map((o) => {
        const complete = gameState.completedObjectives.includes(o.id);
        return {
            id: o.id,
            label: o.label,
            hint: o.hint,
            kind: o.kind,
            target: o.target,
            complete,
            progress: !complete && facts ? progressFor(o, facts) : undefined,
        };
    });

    const done = objectives.filter((o) => o.complete).length;
    const quizPassed = gameState.passedQuizLevels.includes(level.level);
    const isTerminal = Boolean(level.isTerminal);

    return {
        financeLevel: level.level,
        levelName: level.name,
        tagline: level.tagline,
        question: level.question,
        narrator: level.narrator,
        supporting: level.supporting,
        concepts: level.concepts,
        objectives,
        objectivesComplete: done,
        objectivesTotal: objectives.length,
        // A terminal level has zero objectives, so "all objectives done" is
        // trivially true — it must not be read as "the quiz is ready".
        quizUnlocked: !isTerminal && done === objectives.length,
        quizPassed,
        isComplete: isTerminal,
        isTerminal,
        seenDialogues: gameState.seenDialogues,
        unlockedFeatures: unlockedFeatures(level.level),
        unlockedOverlays: unlockedOverlays(level.level),
        unlockedPhoneApps: unlockedPhoneApps(level.level),
        reward: level.reward,
    };
}

/**
 * Advance to the next curriculum level after a passed quiz.
 *
 * Passing Level 7 promotes the player to Level 8 — the graduation rank, which
 * has no objectives and no quiz of its own, so this is the last time the level
 * can move.
 */
export async function advanceLevel(userId: string, passedLevel: number): Promise<number> {
    const gameState = await prisma.gameState.findUnique({ where: { userId } });
    if (!gameState) throw new Error('Game state not found');

    const alreadyPassed = gameState.passedQuizLevels.includes(passedLevel);
    const nextLevel = Math.min(passedLevel + 1, MAX_FINANCE_LEVEL);

    await prisma.gameState.update({
        where: { userId },
        data: {
            passedQuizLevels: alreadyPassed ? undefined : { push: passedLevel },
            financeLevel: gameState.financeLevel === passedLevel ? nextLevel : gameState.financeLevel,
        },
    });

    return nextLevel;
}

/** Every level with the player's status against it, for the level map screen. */
export async function getLevelMap(userId: string) {
    const gameState = await prisma.gameState.findUnique({ where: { userId } });
    if (!gameState) throw new Error('Game state not found');

    return LEVELS.map((l) => ({
        level: l.level,
        isTerminal: Boolean(l.isTerminal),
        name: l.name,
        tagline: l.tagline,
        question: l.question,
        narrator: l.narrator,
        concepts: l.concepts,
        unlocked: l.level <= gameState.financeLevel,
        current: l.level === gameState.financeLevel,
        quizPassed: gameState.passedQuizLevels.includes(l.level),
        objectivesComplete: l.objectives.filter((o) => gameState.completedObjectives.includes(o.id)).length,
        objectivesTotal: l.objectives.length,
    }));
}
