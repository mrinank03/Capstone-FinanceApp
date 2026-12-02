/**
 * Game Store - Player state and actions
 */

import { create } from 'zustand';
import { api } from '../services/api';

interface GameState {
    simTime: string;
    cash: number;
    gems: number;
    netWorth: number;
    monthlyIncome: number;
    xp: number;
    /** XP level, 1-10. Not the curriculum level — see the progression store. */
    level: number;
    hearts: number;
    quizStreak: number;
    activeDays: number;
    /** Curriculum level 0-7, mirrored here so the HUD can read it in one place. */
    financeLevel: number;
    savings: number;
    interestEarned: number;
    creditCardBalance: number;
    monthlyExpenses: number;
    /** In-game days elapsed, shown instead of a wall clock. */
    simDay: number;
    /** Calendar month (calendarMonthKey) of the last salary the worker credited. */
    salaryPaidMonth?: number;
    /** That salary's payslip: gross, income tax at source, net. */
    lastPayslip?: { gross: number; tax: number; net: number };
    /** First-run tutorial: the step to resume at, and whether it is finished. */
    tutorialStep: number;
    tutorialDone: boolean;
    /** Dealership cars owned (server-side). */
    ownedVehicles?: string[];
    /** A filed tax return not opened yet: drives the phone notification. */
    taxNoticeId?: string | null;
    /** Tax a return left unpaid, taken from the next salary. */
    taxDue?: number;
}

interface GameStore {
    gameState: GameState | null;
    isLoading: boolean;
    error: string | null;

    // Actions
    fetchGameState: () => Promise<void>;
    refreshGameState: () => Promise<void>;
}

export const useGameStore = create<GameStore>((set) => ({
    gameState: null,
    isLoading: false,
    error: null,

    fetchGameState: async () => {
        try {
            set({ isLoading: true, error: null });
            const response = await api.get('/api/user/me');
            set({
                gameState: response.data.data.gameState,
                isLoading: false
            });
        } catch (error: any) {
            set({
                error: error.response?.data?.error || 'Failed to fetch game state',
                isLoading: false
            });
        }
    },

    refreshGameState: async () => {
        try {
            const response = await api.get('/api/user/me');
            set({ gameState: response.data.data.gameState });
        } catch (error) {
            // Silently fail on refresh
        }
    },
}));
