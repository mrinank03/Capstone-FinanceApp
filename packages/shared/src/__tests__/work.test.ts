/**
 * Gig limits and the daily reward curve — the numbers the server validates
 * claims against.
 */

import { describe, it, expect } from 'vitest';
import {
    GIGS,
    getGig,
    GIG_LIMITS,
    minimumRunMs,
    maximumRunMs,
    DAILY_REWARD,
    dailyRewardFor,
} from '../work';

describe('gig catalog', () => {
    it('has unique ids', () => {
        const ids = GIGS.map((g) => g.id);
        expect(new Set(ids).size).toBe(ids.length);
    });

    it('pays whole paise', () => {
        for (const gig of GIGS) {
            expect(Number.isInteger(gig.reward)).toBe(true);
            expect(gig.reward).toBeGreaterThan(0);
        }
    });

    it('is completable — the time limit allows the required taps', () => {
        // If a gig demanded more taps than its timer physically permits, it could
        // never be claimed and would look like a broken reward.
        for (const gig of GIGS) {
            const fastestSec = gig.tapsRequired / GIG_LIMITS.MAX_TAPS_PER_SEC;
            expect(fastestSec).toBeLessThan(gig.timeLimitSec);
        }
    });

    it('pays more for gigs that ask more', () => {
        const byTaps = [...GIGS].sort((a, b) => a.tapsRequired - b.tapsRequired);
        const cheapest = byTaps[0];
        const dearest = byTaps[byTaps.length - 1];
        expect(dearest.reward).toBeGreaterThan(cheapest.reward);
    });

    it('resolves by id and returns undefined for nonsense', () => {
        expect(getGig('dog_walk')?.title).toBe('Dog Walking');
        expect(getGig('not_a_gig')).toBeUndefined();
    });
});

describe('run validation bounds', () => {
    const gig = getGig('dog_walk')!;

    it('sets a floor no human can beat', () => {
        // 15 taps at 10/s == 1500ms.
        expect(minimumRunMs(gig)).toBe(1500);
    });

    it('sets a ceiling that includes latency grace', () => {
        expect(maximumRunMs(gig)).toBe((gig.timeLimitSec + GIG_LIMITS.CLAIM_GRACE_SEC) * 1000);
    });

    it('leaves a usable window between floor and ceiling', () => {
        for (const g of GIGS) {
            expect(maximumRunMs(g)).toBeGreaterThan(minimumRunMs(g));
        }
    });
});

describe('dailyRewardFor', () => {
    it('pays the base on day one', () => {
        expect(dailyRewardFor(0)).toBe(DAILY_REWARD.BASE);
    });

    it('grows with the streak', () => {
        expect(dailyRewardFor(3)).toBe(DAILY_REWARD.BASE + 3 * DAILY_REWARD.STREAK_BONUS);
    });

    it('caps the bonus', () => {
        const capped = DAILY_REWARD.BASE + DAILY_REWARD.STREAK_CAP * DAILY_REWARD.STREAK_BONUS;
        expect(dailyRewardFor(DAILY_REWARD.STREAK_CAP)).toBe(capped);
        expect(dailyRewardFor(500)).toBe(capped);
    });

    it('treats a negative streak as day one', () => {
        expect(dailyRewardFor(-5)).toBe(DAILY_REWARD.BASE);
    });
});
