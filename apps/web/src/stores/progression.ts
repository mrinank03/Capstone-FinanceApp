/**
 * Curriculum progression store.
 *
 * Holds the player's current level, its objectives, and which narrator scripts
 * they have read. Every feature gate in the UI reads `financeLevel` from here
 * rather than from the XP level on the game store — those are different numbers
 * and confusing them is what would let a player walk into the crypto desk at
 * Level 2.
 *
 * The heartbeat lives here too: the worker decides how fast in-game time runs
 * from lastSeenAt, so a session that never checks in is simulated as an absence.
 */

import { create } from 'zustand';
import { api } from '../services/api';

export interface ObjectiveStatus {
    id: string;
    label: string;
    hint: string;
    kind: string;
    target?: string;
    complete: boolean;
    /** Live readout under the hint, e.g. which asset classes count so far. */
    progress?: string;
}

export interface Progression {
    financeLevel: number;
    levelName: string;
    tagline: string;
    question: string;
    narrator: string;
    supporting: string[];
    concepts: string[];
    objectives: ObjectiveStatus[];
    objectivesComplete: number;
    objectivesTotal: number;
    quizUnlocked: boolean;
    quizPassed: boolean;
    isComplete: boolean;
    /** Level 8 — the graduation rank. No objectives, no quiz. */
    isTerminal: boolean;
    seenDialogues: string[];
    unlockedFeatures: string[];
    unlockedOverlays: string[];
    unlockedPhoneApps: string[];
    reward: { coins: number; gems: number; xp: number };
}

interface ProgressionStore {
    progression: Progression | null;
    isLoading: boolean;
    /** Set when a level-up has just happened and the celebration is owed. */
    pendingLevelUp: { level: number; name: string; tagline: string; unlocks: string[] } | null;

    fetch: () => Promise<void>;
    sync: () => Promise<string[]>;
    completeObjective: (objectiveId: string) => Promise<void>;
    markDialogueSeen: (dialogueId: string) => Promise<void>;
    heartbeat: () => Promise<void>;
    setPendingLevelUp: (value: ProgressionStore['pendingLevelUp']) => void;

    hasFeature: (feature: string) => boolean;
    canOpenOverlay: (overlayId: string) => boolean;
    hasSeenDialogue: (dialogueId: string) => boolean;
}

/**
 * Overlays with no entry here are always open — the gate only applies to panels
 * a level explicitly unlocks. Kept in step with LEVELS[].unlocksOverlays in
 * @fincraft/shared, which the server enforces regardless of what the UI shows.
 */
const OVERLAY_MIN_LEVEL: Record<string, number> = {
    house: 0,
    job_center: 0,
    bank: 0,
    quiz: 0,
    // Level 1 unlocks the 'side_quests' feature, which /api/quests checks. Without
    // this entry the bottom-bar button showed at Level 0 and opened onto a refusal.
    side_quest: 1,
    loans: 3,
    properties: 3,
    dealership: 3,
    tax: 4,
    stock_market: 5,
    portfolio: 5,
    sip: 6,
    advisor: 7,
};

export const overlayMinLevel = (overlayId: string): number => OVERLAY_MIN_LEVEL[overlayId] ?? 0;

export const useProgressionStore = create<ProgressionStore>((set, get) => ({
    progression: null,
    isLoading: false,
    pendingLevelUp: null,

    fetch: async () => {
        set({ isLoading: true });
        try {
            const response = await api.get('/api/progression');
            set({ progression: response.data.data, isLoading: false });
        } catch {
            set({ isLoading: false });
        }
    },

    sync: async () => {
        try {
            const response = await api.post('/api/progression/sync');
            set({ progression: response.data.data.progression });
            return response.data.data.newlyCompleted as string[];
        } catch {
            return [];
        }
    },

    completeObjective: async (objectiveId) => {
        // An objective that is already done, or belongs to another level, is
        // rejected by the server. That is expected rather than exceptional —
        // the UI reports visits optimistically — so it is not surfaced.
        try {
            const response = await api.post(`/api/progression/objective/${objectiveId}`);
            set({ progression: response.data.data });
        } catch {
            /* already complete or not on this level */
        }
    },

    markDialogueSeen: async (dialogueId) => {
        try {
            const response = await api.post(`/api/progression/dialogue/${dialogueId}`);
            set({ progression: response.data.data });
        } catch {
            /* non-fatal: the script was still read */
        }
    },

    heartbeat: async () => {
        try {
            await api.post('/api/user/heartbeat');
        } catch {
            /* the next beat will do */
        }
    },

    setPendingLevelUp: (value) => set({ pendingLevelUp: value }),

    hasFeature: (feature) => get().progression?.unlockedFeatures.includes(feature) ?? false,

    canOpenOverlay: (overlayId) => {
        const level = get().progression?.financeLevel;
        if (level === undefined) return false;
        return level >= overlayMinLevel(overlayId);
    },

    hasSeenDialogue: (dialogueId) => get().progression?.seenDialogues.includes(dialogueId) ?? false,
}));
