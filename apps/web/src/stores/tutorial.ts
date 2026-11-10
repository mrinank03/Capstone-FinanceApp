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
 *
 * The same director also runs the per-level guides (`guide` = the level). A
 * guide starts once, the first time the player is at that level, and is marked
 * seen on the server when it ends or is skipped (POST /api/user/guide/:level).
 * Guides save no step: a reload simply starts the guide again from the top.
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
    /** The level whose guide is running, or null for the first-run tutorial. */
    guide: number | null;
    step: number;
    line: number;
    phase: TutorialPhase;
    /** Set when the final step's reward has come back from the server. */
    reward: { gems: number; xp: number } | null;

    start: (step: number, replay: boolean, guide?: number | null) => void;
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
    guide: null,
    step: 0,
    line: 0,
    phase: 'lines',
    reward: null,

    start: (step, replay, guide = null) => set({ active: true, replay, guide, step, line: 0, phase: 'lines', reward: null }),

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
        if (!get().replay && get().guide === null) {
            // Fire and forget: losing one save only means resuming a step early.
            api.put('/api/user/tutorial', { step }).catch(() => {});
        }
    },

    complete: async () => {
        const { guide } = get();
        if (guide !== null) {
            // Guides pay nothing; they only need to never start again.
            await api.post(`/api/user/guide/${guide}`).catch(() => {});
            return;
        }
        if (get().replay) return;
        try {
            const response = await api.post('/api/user/tutorial/complete');
            set({ reward: response.data.data.reward });
        } catch {
            // The next load will try again: tutorialDone is still false server-side.
        }
    },

    close: () => set({ active: false, replay: false, guide: null, step: 0, line: 0, phase: 'lines' }),
}));
