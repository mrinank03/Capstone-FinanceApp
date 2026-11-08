/**
 * First-run tutorial state: whether it is running, which step, which line of
 * that step's dialogue, and whether this is a replay.
 *
 * The step list itself (what each step says, highlights and waits for) is in
 * components/tutorial/steps.ts; this store only moves through it.
 *
 * Progress is saved to the server on every step (PUT /api/user/tutorial) so a
 * reload resumes where the player left off. A replay, started from Settings,
 * saves nothing and pays nothing.
 */

import { create } from 'zustand';
import { api } from '../services/api';

export type TutorialPhase =
    /** Showing the step's dialogue lines; only "continue" works. */
    | 'lines'
    /** Waiting for the player to do the step's action. */
    | 'action';

interface TutorialStore {
    active: boolean;
    replay: boolean;
    step: number;
    line: number;
    phase: TutorialPhase;
    /** Set when the final step's reward has come back from the server. */
    reward: { gems: number; xp: number } | null;

    start: (step: number, replay: boolean) => void;
    /** Advance one dialogue line; returns false if that was the last line. */
    nextLine: (lineCount: number) => boolean;
    beginAction: () => void;
    goTo: (step: number) => void;
    /** Mark the tutorial finished on the server (first run only). */
    complete: () => Promise<void>;
    close: () => void;
}

export const useTutorialStore = create<TutorialStore>((set, get) => ({
    active: false,
    replay: false,
    step: 0,
    line: 0,
    phase: 'lines',
    reward: null,

    start: (step, replay) => set({ active: true, replay, step, line: 0, phase: 'lines', reward: null }),

    nextLine: (lineCount) => {
        const { line } = get();
        if (line + 1 < lineCount) {
            set({ line: line + 1 });
            return true;
        }
        return false;
    },

    beginAction: () => set({ phase: 'action' }),

    goTo: (step) => {
        set({ step, line: 0, phase: 'lines' });
        if (!get().replay) {
            // Fire and forget: losing one save only means resuming a step early.
            api.put('/api/user/tutorial', { step }).catch(() => {});
        }
    },

    complete: async () => {
        if (get().replay) return;
        try {
            const response = await api.post('/api/user/tutorial/complete');
            set({ reward: response.data.data.reward });
        } catch {
            // The next load will try again: tutorialDone is still false server-side.
        }
    },

    close: () => set({ active: false, replay: false, step: 0, line: 0, phase: 'lines' }),
}));
