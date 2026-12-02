/**
 * The player's profile: identity, photo and the summary the profile panel shows.
 *
 * Kept apart from the auth store on purpose. The auth user comes from the
 * middleware on every request and deliberately excludes the photo; this store
 * loads it once from /api/user/profile and is the HUD card's source for the
 * name and picture.
 */

import { create } from 'zustand';
import { api } from '../services/api';

export interface Profile {
    id: string;
    displayName: string;
    email: string;
    avatar: string | null;
    role: 'child' | 'parent';
    ageBracket: string;
    memberSince: string;
    progress: {
        financeLevel: number;
        levelName: string;
        levelsPassed: number;
        xp: number;
        xpLevel: number;
        achievements: number;
        achievementsTotal: number;
        questsCompleted: number;
        jobsWorked: number;
        quizStreak: number;
    };
    money: {
        cash: number;
        savings: number;
        gems: number;
        investments: number;
        property: number;
        debt: number;
        netWorth: number;
        monthlyIncome: number;
        interestEarned: number;
    };
    activity: {
        monthlyQuiz: 'locked' | 'done' | 'ready';
        activeDays: number;
        simDay: number;
        simTime: string;
    };
}

interface ProfileStore {
    profile: Profile | null;
    fetch: () => Promise<void>;
    setAvatar: (avatar: string | null) => Promise<void>;
    rename: (displayName: string) => Promise<void>;
}

export const useProfileStore = create<ProfileStore>((set, get) => ({
    profile: null,

    fetch: async () => {
        try {
            const response = await api.get('/api/user/profile');
            set({ profile: response.data.data });
        } catch {
            // The HUD falls back to the auth user's name and the default face.
        }
    },

    setAvatar: async (avatar) => {
        await api.put('/api/user/avatar', { avatar });
        const current = get().profile;
        if (current) set({ profile: { ...current, avatar } });
    },

    rename: async (displayName) => {
        const response = await api.patch('/api/user/profile', { displayName });
        const current = get().profile;
        if (current) set({ profile: { ...current, displayName: response.data.data.displayName } });
    },
}));

/**
 * Centre-crop an image file to a square and re-encode it as a small JPEG data
 * URL, so the upload is ~10 KB whatever the camera produced.
 */
export function resizeToAvatar(file: File, size = 160): Promise<string> {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            URL.revokeObjectURL(url);
            const side = Math.min(img.naturalWidth, img.naturalHeight);
            const canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext('2d');
            if (!ctx) return reject(new Error('Canvas unavailable'));
            ctx.drawImage(
                img,
                (img.naturalWidth - side) / 2,
                (img.naturalHeight - side) / 2,
                side,
                side,
                0,
                0,
                size,
                size
            );
            resolve(canvas.toDataURL('image/jpeg', 0.85));
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('That file is not an image we can read.'));
        };
        img.src = url;
    });
}
