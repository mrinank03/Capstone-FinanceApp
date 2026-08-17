/**
 * Auth Store using Zustand
 */

import { create } from 'zustand';
import { api } from '../services/api';

interface User {
    id: string;
    email: string;
    displayName: string;
    role: 'child' | 'parent';
    ageBracket: string;
    consentGiven: boolean;
    createdAt: string;
}

interface AuthState {
    user: User | null;
    isLoading: boolean;
    error: string | null;

    // Actions
    login: (email: string, password: string) => Promise<void>;
    register: (data: RegisterData) => Promise<void>;
    logout: () => Promise<void>;
    checkAuth: () => Promise<void>;
    clearError: () => void;
}

interface RegisterData {
    email: string;
    password: string;
    displayName: string;
    role: 'child' | 'parent';
    ageBracket: string;
    parentEmail?: string;
}

export const useAuthStore = create<AuthState>((set) => ({
    user: null,
    isLoading: true,
    error: null,

    login: async (email, password) => {
        try {
            set({ isLoading: true, error: null });
            const response = await api.post('/api/auth/login', { email, password });
            set({ user: response.data.user, isLoading: false });
        } catch (error: any) {
            set({
                error: error.response?.data?.error || 'Login failed',
                isLoading: false
            });
            throw error;
        }
    },

    register: async (data) => {
        try {
            set({ isLoading: true, error: null });
            const payload = {
                ...data,
                parentEmail: data.parentEmail || undefined,
            };
            const response = await api.post('/api/auth/register', payload);
            set({ user: response.data.user, isLoading: false });
        } catch (error: any) {
            set({
                error: error.response?.data?.error || 'Registration failed',
                isLoading: false
            });
            throw error;
        }
    },

    logout: async () => {
        try {
            await api.post('/api/auth/logout');
            set({ user: null });
        } catch (error) {
            // Still clear user on error
            set({ user: null });
        }
    },

    checkAuth: async () => {
        try {
            set({ isLoading: true });
            const response = await api.get('/api/auth/me');
            set({ user: response.data.user, isLoading: false });
        } catch (error) {
            set({ user: null, isLoading: false });
        }
    },

    clearError: () => set({ error: null }),
}));

// Check auth on app load
useAuthStore.getState().checkAuth();
