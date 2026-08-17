/**
 * The ledger invariant: cash == sum(transactions).
 *
 * These are the first tests in the repo, and they cover the rule that the
 * original bugs all broke — a reward shown but never recorded, cash never
 * debited. Pure functions, no database.
 */

import { describe, it, expect } from 'vitest';
import { applyToBalance, replayBalance, reconciles } from '../ledger';

describe('applyToBalance', () => {
    it('credits and debits', () => {
        expect(applyToBalance(100000, 25000, 'income')).toEqual({ ok: true, balanceAfter: 125000 });
        expect(applyToBalance(100000, -25000, 'expense')).toEqual({ ok: true, balanceAfter: 75000 });
    });

    it('refuses a debit that would push cash negative', () => {
        const result = applyToBalance(10000, -10001, 'shop_purchase');
        expect(result.ok).toBe(false);
        expect(result.reason).toBe('insufficient_funds');
        // The balance must be untouched on refusal.
        expect(result.balanceAfter).toBe(10000);
    });

    it('allows spending down to exactly zero', () => {
        expect(applyToBalance(10000, -10000, 'shop_purchase')).toEqual({ ok: true, balanceAfter: 0 });
    });

    it('permits a negative balance only for a loan', () => {
        expect(applyToBalance(0, -50000, 'loan').ok).toBe(true);
        expect(applyToBalance(0, -50000, 'expense').ok).toBe(false);
    });

    it('rejects fractional amounts', () => {
        // A fractional amount means something divided by 100 upstream. Rounding
        // it here silently is how a ledger starts drifting a paisa at a time.
        const result = applyToBalance(100000, 12.5, 'income');
        expect(result.ok).toBe(false);
        expect(result.reason).toBe('not_an_integer');
    });

    it('rejects a zero amount', () => {
        expect(applyToBalance(100000, 0, 'income').reason).toBe('zero_amount');
    });
});

describe('replayBalance / reconciles', () => {
    const opening = 100000;
    const log = [
        { amount: 20000 },   // gig
        { amount: -35000 },  // cosmetic
        { amount: 50000 },   // salary
        { amount: -1200 },   // event cost
    ];

    it('replays a log to the same balance', () => {
        expect(replayBalance(log, opening)).toBe(133800);
    });

    it('reconciles when the stored balance matches the log', () => {
        expect(reconciles(133800, log, opening)).toBe(true);
    });

    it('fails to reconcile when cash moved without a transaction', () => {
        // Exactly the Style Studio bug: an item was granted, cash was not debited.
        expect(reconciles(133800 + 35000, log, opening)).toBe(false);
    });

    it('fails to reconcile when a transaction was recorded but cash did not move', () => {
        // And the Job Center bug in the other direction.
        expect(reconciles(113800, log, opening)).toBe(false);
    });

    it('a sequence of valid applications equals the replayed log', () => {
        let cash = opening;
        for (const entry of log) {
            const result = applyToBalance(cash, entry.amount, entry.amount > 0 ? 'income' : 'expense');
            expect(result.ok).toBe(true);
            cash = result.balanceAfter;
        }
        expect(cash).toBe(replayBalance(log, opening));
    });
});
