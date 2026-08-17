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
        // Don't redirect on 401 for auth check, login, or register endpoints (allows graceful failure)
        const isAuthCheck = error.config?.url?.includes('/auth/');

        if (error.response?.status === 401 && !isAuthCheck) {
            // Redirect to login on unauthorized (but not from auth endpoints)
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

// Format coins for display
export function formatCoins(coins: number): string {
    return (coins / 100).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

// Format large numbers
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
