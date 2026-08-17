// ===========================================
// LEDGER INVARIANT
// ===========================================
//
// The rule the whole economy rests on:
//
//   cash == sum(all transaction amounts)
//
// Every rupee that enters or leaves a player's balance must exist as a
// transaction row. The bugs this project started with all broke that rule in the
// same way — the client decided a reward and the UI showed it, but no row was
// ever written (JobCenterOverlay), or cash was never debited (Style Studio,
// Dealership). Nothing here talks to a database, so the invariant can be tested
// in isolation, which is exactly where the first tests go.

import type { TransactionType } from './types';

/** Transaction types permitted to drive the balance below zero. */
const OVERDRAFT_ALLOWED: ReadonlySet<TransactionType> = new Set<TransactionType>(['loan']);

export interface BalanceChange {
    ok: boolean;
    /** Balance after applying the change. Equals `cash` when `ok` is false. */
    balanceAfter: number;
    reason?: 'insufficient_funds' | 'not_an_integer' | 'zero_amount';
}

/**
 * Apply a signed amount to a balance under the ledger rules.
 *
 * Positive amount = credit, negative = debit. Amounts must be whole paise:
 * a fractional amount means somebody divided by 100 upstream, and silently
 * rounding it here is how a ledger starts drifting.
 */
export function applyToBalance(
    cash: number,
    amount: number,
    type: TransactionType,
): BalanceChange {
    if (!Number.isInteger(amount)) {
        return { ok: false, balanceAfter: cash, reason: 'not_an_integer' };
    }
    if (amount === 0) {
        return { ok: false, balanceAfter: cash, reason: 'zero_amount' };
    }

    const next = cash + amount;

    if (next < 0 && !OVERDRAFT_ALLOWED.has(type)) {
        return { ok: false, balanceAfter: cash, reason: 'insufficient_funds' };
    }

    return { ok: true, balanceAfter: next };
}

/**
 * Recompute a balance from a transaction log. Used by tests and by the
 * reconciliation check — if this disagrees with the stored balance, something
 * wrote to cash without recording a transaction.
 */
export function replayBalance(
    transactions: readonly { amount: number }[],
    openingBalance = 0,
): number {
    return transactions.reduce((sum, tx) => sum + tx.amount, openingBalance);
}

/**
 * Does the stored balance match its transaction log?
 * Exposed so a dev endpoint (and a test) can assert the invariant directly.
 */
export function reconciles(
    storedCash: number,
    transactions: readonly { amount: number }[],
    openingBalance = 0,
): boolean {
    return replayBalance(transactions, openingBalance) === storedCash;
}
