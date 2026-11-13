/**
 * Work store: the "go to work" sequence at the Job Centre.
 *
 * Clicking Work fades the screen to black, collects the month's salary while
 * it is dark (POST /api/career/work), fades back in, then shows a centred
 * "MONEY CREDITED" message. Nothing about it is interactive. The sequence lives
 * here rather than in the Job Centre panel because the panel closes while the
 * screen is dark, and the message has to outlive it.
 */

import { create } from 'zustand';
import { api } from '../services/api';
import { useGameStore } from './game';
import { useOverlayStore } from './overlay';

export type WorkPhase = 'idle' | 'fadeOut' | 'dark' | 'fadeIn' | 'credited';

export interface WorkResult {
    job: { id: string; title: string; employer: string; icon: string };
    /** The in-game calendar month paid for, e.g. "July". */
    month: string;
    gross: number;
    tax: number;
    net: number;
}

export const FADE_MS = 1600;
const DARK_MIN_MS = 1100;
const MESSAGE_MS = 3800;

interface WorkStore {
    phase: WorkPhase;
    result: WorkResult | null;
    error: string | null;
    /** Run the whole sequence. Resolves once the screen is back to normal. */
    work: () => Promise<void>;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const useWorkStore = create<WorkStore>((set, get) => ({
    phase: 'idle',
    result: null,
    error: null,

    work: async () => {
        if (get().phase !== 'idle') return;
        set({ phase: 'fadeOut', result: null, error: null });
        await wait(FADE_MS);
        set({ phase: 'dark' });

        let result: WorkResult | null = null;
        let error: string | null = null;
        const [res] = await Promise.allSettled([api.post('/api/career/work'), wait(DARK_MIN_MS)]);
        if (res.status === 'fulfilled') result = res.value.data.data;
        else {
            const d = (res.reason as any)?.response?.data;
            error = (typeof d?.error === 'string' ? d.error : d?.error?.message) ?? 'Could not reach work. Try again.';
        }

        // Back to the street, not the Job Centre desk.
        useOverlayStore.getState().closeOverlay();
        if (result) void useGameStore.getState().refreshGameState();
        set({ phase: 'fadeIn', result, error });
        await wait(FADE_MS);
        set({ phase: 'credited' });
        await wait(MESSAGE_MS);
        set({ phase: 'idle' });
    },
}));
