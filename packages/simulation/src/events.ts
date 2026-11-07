/**
 * Random Event Generation Engine
 * 
 * Generates and evaluates random events that affect player finances.
 * Events have probability, severity, and impact distributions.
 */

import { EVENTS } from '@fincraft/shared';
import type { EventSeverity } from '@fincraft/shared';
import type { DeterministicRNG } from './rng';

export interface GeneratedEvent {
    name: string;
    description: string;
    severity: EventSeverity;
    impact: number;  // Positive for rewards, negative for costs
    isNegative: boolean;
    tags: readonly string[];
}

export interface EventGeneratorOptions {
    /**
     * Multiplier for event probabilities (for testing)
     */
    probabilityMultiplier?: number;

    /**
     * Maximum consecutive catastrophic events allowed
     */
    maxConsecutiveCatastrophic?: number;

    /**
     * Minimum emergency fund (in months) below which events are softened
     */
    emergencyFundThreshold?: number;
}

/**
 * Generate events for a single tick (day/month)
 * 
 * @param rng - Deterministic RNG instance
 * @param options - Event generation options
 * @param playerState - Current player state for conditional logic
 * @returns Array of generated events
 */
export function generateEvents(
    rng: DeterministicRNG,
    options: EventGeneratorOptions = {},
    playerState: {
        emergencyFundMonths: number;
        recentCatastrophicCount: number;
        riskyAssetValue: number;
    }
): GeneratedEvent[] {
    const {
        probabilityMultiplier = 1,
        maxConsecutiveCatastrophic = 2,
        emergencyFundThreshold = 1,
    } = options;

    const generatedEvents: GeneratedEvent[] = [];

    for (const eventDef of EVENTS) {
        // Adjust probability based on multiplier
        let adjustedProbability = eventDef.monthlyProbability * probabilityMultiplier;

        // Soft protection: reduce probability if player is struggling
        // Check for 'major' severity (highest in our event definitions)
        if (
            eventDef.isNegative &&
            eventDef.severity === 'major' &&
            playerState.recentCatastrophicCount >= maxConsecutiveCatastrophic
        ) {
            adjustedProbability *= 0.1; // 90% reduction
        }

        if (
            eventDef.isNegative &&
            playerState.emergencyFundMonths < emergencyFundThreshold
        ) {
            // Reduce negative event probability for struggling players
            adjustedProbability *= 0.5;
        }

        // Roll for event occurrence
        if (!rng.chance(adjustedProbability)) {
            continue;
        }

        // Calculate impact based on distribution type
        const impact = calculateEventImpact(rng, eventDef, playerState.riskyAssetValue);

        generatedEvents.push({
            name: eventDef.name,
            description: eventDef.description,
            severity: eventDef.severity,
            impact: eventDef.isNegative ? -Math.abs(impact) : Math.abs(impact),
            isNegative: eventDef.isNegative,
            tags: eventDef.tags,
        });
    }

    return generatedEvents;
}

/**
 * Calculate the impact amount for an event based on its distribution
 */
function calculateEventImpact(
    rng: DeterministicRNG,
    eventDef: typeof EVENTS[number],
    riskyAssetValue: number
): number {
    switch (eventDef.impactType) {
        case 'fixed':
            return eventDef.impactMin ?? 0;

        case 'uniform':
            return rng.randomInt(eventDef.impactMin ?? 0, eventDef.impactMax ?? 0);

        case 'normal': {
            const mean = eventDef.impactMean ?? 0;
            const stdDev = eventDef.impactStdDev ?? 0;
            // Clamp to positive values
            return Math.max(0, Math.round(rng.randomNormal(mean, stdDev)));
        }

        case 'percentage': {
            const percentage = eventDef.impactPercentage ?? 0;
            return Math.round(riskyAssetValue * percentage);
        }

        default:
            return 0;
    }
}

