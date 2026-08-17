/**
 * Ledger — re-exported from @fincraft/database.
 *
 * The implementation moved into the database package so the worker could use the
 * same one. It lived here, which is why the worker wrote its own cash mutations
 * inline and got `balanceAfter` wrong for FD interest.
 *
 * This file stays as the API's import path so existing routes are untouched.
 * New code can import from '@fincraft/database' directly.
 */

export {
    recordTransaction,
    tryRecordTransaction,
    calculateNetWorth,
    updateNetWorth,
    reconcile,
    getLedgerSummary,
    LedgerError,
} from '@fincraft/database';

export type { TransactionInput, TransactionResult } from '@fincraft/database';
