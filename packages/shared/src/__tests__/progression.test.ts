/**
 * XP thresholds. This maths existed in four places with four subtly different
 * loops; these tests pin the one surviving implementation.
 */

import { describe, it, expect } from 'vitest';
import { XP_THRESHOLDS, xpForLevel, levelFromXp, levelProgress, levelTitle } from '../progression';
import { GAME_CONFIG } from '../constants';

describe('XP thresholds', () => {
    it('matches the documented curve', () => {
        expect([...XP_THRESHOLDS]).toEqual([0, 100, 300, 600, 1000, 1500, 2100, 2800, 3600, 4500]);
    });

    it('has one entry per level', () => {
        expect(XP_THRESHOLDS).toHaveLength(GAME_CONFIG.MAX_LEVEL);
    });

    it('increases strictly', () => {
        for (let i = 1; i < XP_THRESHOLDS.length; i++) {
            expect(XP_THRESHOLDS[i]).toBeGreaterThan(XP_THRESHOLDS[i - 1]);
        }
    });
});

describe('levelFromXp', () => {
    it('starts at level 1', () => {
        expect(levelFromXp(0)).toBe(1);
        expect(levelFromXp(99)).toBe(1);
    });

    it('levels up exactly on the threshold', () => {
        expect(levelFromXp(100)).toBe(2);
        expect(levelFromXp(299)).toBe(2);
        expect(levelFromXp(300)).toBe(3);
    });

    it('caps at MAX_LEVEL', () => {
        expect(levelFromXp(4500)).toBe(GAME_CONFIG.MAX_LEVEL);
        expect(levelFromXp(999_999)).toBe(GAME_CONFIG.MAX_LEVEL);
    });

    it('agrees with xpForLevel at every boundary', () => {
        for (let level = 1; level <= GAME_CONFIG.MAX_LEVEL; level++) {
            expect(levelFromXp(xpForLevel(level))).toBe(level);
        }
    });

    it('never regresses as XP grows', () => {
        let previous = 1;
        for (let xp = 0; xp <= 5000; xp += 37) {
            const level = levelFromXp(xp);
            expect(level).toBeGreaterThanOrEqual(previous);
            previous = level;
        }
    });
});

describe('levelProgress', () => {
    it('reports position inside the level', () => {
        const progress = levelProgress(200);
        expect(progress.level).toBe(2);
        expect(progress.xpInLevel).toBe(100);   // 200 - 100
        expect(progress.xpNeeded).toBe(200);    // 300 - 100
        expect(progress.percent).toBeCloseTo(50);
    });

    it('is 0% right after levelling and never negative', () => {
        expect(levelProgress(100).percent).toBe(0);
        expect(levelProgress(0).percent).toBe(0);
    });

    it('saturates at max level instead of dividing by zero', () => {
        const progress = levelProgress(9999);
        expect(progress.isMaxLevel).toBe(true);
        expect(progress.percent).toBe(100);
        expect(progress.xpNeeded).toBe(0);
    });

    it('keeps percent within bounds across the whole curve', () => {
        for (let xp = 0; xp <= 5000; xp += 13) {
            const { percent } = levelProgress(xp);
            expect(percent).toBeGreaterThanOrEqual(0);
            expect(percent).toBeLessThanOrEqual(100);
        }
    });
});

describe('levelTitle', () => {
    it('covers every level and clamps out of range', () => {
        expect(levelTitle(1)).toBe('Curious Learner');
        expect(levelTitle(10)).toBe('Master Investor');
        expect(levelTitle(99)).toBe('Master Investor');
        expect(levelTitle(0)).toBe('Curious Learner');
    });
});
