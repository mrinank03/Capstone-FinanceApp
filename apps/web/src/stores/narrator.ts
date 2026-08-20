/**
 * Narrator store — who is speaking, and what they are saying.
 *
 * Dialogue is queued rather than replaced so two triggers firing in the same
 * frame (walking into the bank while an objective completes) do not cut each
 * other off mid-sentence.
 */

import { create } from 'zustand';
import { api } from '../services/api';
import { useProgressionStore } from './progression';

export interface Narrator {
    id: string;
    name: string;
    role: string;
    domain: string;
    color: string;
    avatar: string;
    topics: string[];
}

export interface DialogueLine {
    speaker: string;
    text: string;
}

export interface Dialogue {
    id: string;
    level: number;
    title: string;
    lines: DialogueLine[];
    completesObjective?: string;
}

interface NarratorStore {
    narrators: Record<string, Narrator>;
    dialogues: Record<string, Dialogue>;
    loaded: boolean;

    /** The script currently on screen. */
    active: Dialogue | null;
    lineIndex: number;
    queue: string[];

    load: () => Promise<void>;
    /** Show a script now, or queue it behind whatever is already speaking. */
    say: (dialogueId: string) => void;
    /** Show a script only if the player has never read it. */
    sayOnce: (dialogueId: string) => void;
    next: () => void;
    dismiss: () => void;
}

export const useNarratorStore = create<NarratorStore>((set, get) => ({
    narrators: {},
    dialogues: {},
    loaded: false,
    active: null,
    lineIndex: 0,
    queue: [],

    load: async () => {
        if (get().loaded) return;
        try {
            const response = await api.get('/api/progression/narrators');
            const { narrators, dialogues } = response.data.data;
            set({
                narrators,
                dialogues: Object.fromEntries((dialogues as Dialogue[]).map((d) => [d.id, d])),
                loaded: true,
            });
        } catch {
            /* narration is not load-bearing; the game plays without it */
        }
    },

    say: (dialogueId) => {
        const { dialogues, active, queue } = get();
        const dialogue = dialogues[dialogueId];
        if (!dialogue) return;

        if (active) {
            if (active.id !== dialogueId && !queue.includes(dialogueId)) {
                set({ queue: [...queue, dialogueId] });
            }
            return;
        }
        set({ active: dialogue, lineIndex: 0 });
    },

    sayOnce: (dialogueId) => {
        if (useProgressionStore.getState().hasSeenDialogue(dialogueId)) return;
        get().say(dialogueId);
    },

    next: () => {
        const { active, lineIndex } = get();
        if (!active) return;

        if (lineIndex < active.lines.length - 1) {
            set({ lineIndex: lineIndex + 1 });
            return;
        }
        get().dismiss();
    },

    dismiss: () => {
        const { active, queue, dialogues } = get();

        // Reading a script to the end is what marks it seen, and what completes
        // any `acknowledge` objective attached to it. Dismissing early does not
        // count, which is deliberate.
        if (active) {
            void useProgressionStore.getState().markDialogueSeen(active.id);
        }

        const [nextId, ...rest] = queue;
        set({
            active: nextId ? dialogues[nextId] ?? null : null,
            lineIndex: 0,
            queue: rest,
        });
    },
}));
