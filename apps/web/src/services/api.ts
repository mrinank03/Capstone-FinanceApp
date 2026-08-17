/**
 * API Client
 */

import axios from 'axios';

// Create axios instance
export const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || '',
    withCredentials: true,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Response interceptor for error handling
api.interceptors.response.use(
    (response) => response,
    (error) => {
        // Don't redirect on 401 for auth check endpoint (allows graceful failure)
        const isAuthCheck = error.config?.url?.includes('/auth/me');

        if (error.response?.status === 401 && !isAuthCheck) {
            // Redirect to login on unauthorized (but not from auth check)
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

// Money formatting lives in @fincraft/shared so the server, the worker and the
// client all render the same number the same way. Re-exported here because every
// component already imports from this module.
//
// Amounts are integer paise throughout (100 = ₹1.00) — see
// packages/shared/src/money.ts. Nothing in the app divides by 100 itself.
export { formatMoney, formatMoneyCompact, formatMoneyDelta, toPaise, toRupees } from '@fincraft/shared';

// Format large plain numbers (counts, not money).
export function formatCompact(value: number): string {
    if (value >= 1000000) {
        return (value / 1000000).toFixed(1) + 'M';
    }
    if (value >= 1000) {
        return (value / 1000).toFixed(1) + 'K';
    }
    return value.toString();
}

// Format percentage
export function formatPercent(value: number): string {
    const sign = value >= 0 ? '+' : '';
    return sign + value.toFixed(2) + '%';
}
