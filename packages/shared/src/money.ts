// ===========================================
// MONEY
// ===========================================
//
// Every monetary value in FinCraft is an integer in the smallest unit (paise).
// 100 == ₹1.00. Storing integers keeps the ledger exact — floating-point rupees
// would drift a paisa at a time and eventually break the invariant that the
// transaction log sums to the cash balance (see ./ledger.ts).
//
// Only the display layer knows about rupees. Nothing below this file should ever
// divide by 100.

/** Subunits per rupee. */
export const PAISE_PER_RUPEE = 100;

/**
 * Format an integer paise amount as rupees for display.
 *
 * Whole amounts drop the decimals, because "₹18,000" reads as money and
 * "₹18,000.00" reads as a spreadsheet. Fractional amounts keep both places.
 *
 *   formatMoney(1850000) -> "₹18,500"
 *   formatMoney(31450)   -> "₹314.50"
 */
export function formatMoney(paise: number, opts: { symbol?: boolean } = {}): string {
    const symbol = opts.symbol !== false ? '₹' : '';
    const rupees = paise / PAISE_PER_RUPEE;
    const isWhole = paise % PAISE_PER_RUPEE === 0;
    return symbol + rupees.toLocaleString('en-IN', {
        minimumFractionDigits: isWhole ? 0 : 2,
        maximumFractionDigits: 2,
    });
}

/**
 * Short form for tight HUD space, using Indian numbering (lakh / crore) —
 * the units the audience actually thinks in.
 *
 *   formatMoneyCompact(550000000) -> "₹55L"
 *   formatMoneyCompact(120000000000) -> "₹1.2Cr"
 */
export function formatMoneyCompact(paise: number): string {
    const rupees = paise / PAISE_PER_RUPEE;
    const abs = Math.abs(rupees);
    const sign = rupees < 0 ? '-' : '';

    if (abs >= 1_00_00_000) return `${sign}₹${trim(abs / 1_00_00_000)}Cr`;
    if (abs >= 1_00_000) return `${sign}₹${trim(abs / 1_00_000)}L`;
    if (abs >= 1_000) return `${sign}₹${trim(abs / 1_000)}K`;
    return `${sign}₹${trim(abs)}`;
}

function trim(value: number): string {
    // One decimal, but never a trailing ".0" — "₹55L" not "₹55.0L".
    return value.toFixed(1).replace(/\.0$/, '');
}

/** Rupees (possibly fractional) -> integer paise. */
export function toPaise(rupees: number | string): number {
    const value = typeof rupees === 'string' ? parseFloat(rupees) : rupees;
    if (!Number.isFinite(value)) return 0;
    return Math.round(value * PAISE_PER_RUPEE);
}

/** Integer paise -> rupees as a number. For maths in UI only, never for storage. */
export function toRupees(paise: number): number {
    return paise / PAISE_PER_RUPEE;
}

/**
 * Format a signed delta, always with its sign — for P&L and ledger rows where
 * the direction matters more than the magnitude.
 */
export function formatMoneyDelta(paise: number): string {
    const sign = paise > 0 ? '+' : paise < 0 ? '-' : '';
    return sign + formatMoney(Math.abs(paise));
}
