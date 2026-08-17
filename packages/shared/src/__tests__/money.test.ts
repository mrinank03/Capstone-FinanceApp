/**
 * Money formatting. Amounts are integer paise everywhere; only these functions
 * know about rupees.
 */

import { describe, it, expect } from 'vitest';
import {
    formatMoney,
    formatMoneyCompact,
    formatMoneyDelta,
    toPaise,
    toRupees,
    PAISE_PER_RUPEE,
} from '../money';

describe('formatMoney', () => {
    it('drops decimals on whole rupees', () => {
        expect(formatMoney(100000)).toBe('₹1,000');
        expect(formatMoney(0)).toBe('₹0');
    });

    it('keeps both decimals on fractional amounts', () => {
        expect(formatMoney(31450)).toBe('₹314.50');
        expect(formatMoney(1)).toBe('₹0.01');
    });

    it('groups with Indian digit separators', () => {
        // Lakh grouping: 18,50,000 not 1,850,000 — the audience reads it this way.
        expect(formatMoney(185000000)).toBe('₹18,50,000');
    });

    it('can omit the symbol', () => {
        expect(formatMoney(100000, { symbol: false })).toBe('1,000');
    });

    it('handles negatives', () => {
        expect(formatMoney(-50000)).toBe('₹-500');
    });
});

describe('formatMoneyCompact', () => {
    it('uses lakh and crore', () => {
        expect(formatMoneyCompact(550000000)).toBe('₹55L');
        // 1,20,00,000 paise-per-crore: 1.2 crore rupees == 1_200_000_000 paise.
        expect(formatMoneyCompact(1200000000)).toBe('₹1.2Cr');
    });

    it('uses K below a lakh', () => {
        expect(formatMoneyCompact(1800000)).toBe('₹18K');
    });

    it('never leaves a trailing .0', () => {
        expect(formatMoneyCompact(100000000)).toBe('₹10L');
    });

    it('keeps the sign', () => {
        expect(formatMoneyCompact(-550000000)).toBe('-₹55L');
    });
});

describe('formatMoneyDelta', () => {
    it('always shows direction', () => {
        expect(formatMoneyDelta(20000)).toBe('+₹200');
        expect(formatMoneyDelta(-20000)).toBe('-₹200');
        expect(formatMoneyDelta(0)).toBe('₹0');
    });
});

describe('toPaise / toRupees', () => {
    it('round-trips whole rupees', () => {
        expect(toPaise(1000)).toBe(100000);
        expect(toRupees(100000)).toBe(1000);
    });

    it('rounds to the nearest paisa rather than truncating', () => {
        expect(toPaise(10.005)).toBe(1001);
        expect(toPaise('314.50')).toBe(31450);
    });

    it('returns 0 for unparseable input instead of NaN', () => {
        // A NaN leaking into an amount would poison the ledger.
        expect(toPaise('not money')).toBe(0);
    });

    it('agrees with the subunit constant', () => {
        expect(toPaise(1)).toBe(PAISE_PER_RUPEE);
    });
});
