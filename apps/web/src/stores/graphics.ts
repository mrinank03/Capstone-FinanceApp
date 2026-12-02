/**
 * Graphics Store - Render quality, kept per browser
 *
 * Medium is the default because this has to run on a fanless laptop: nothing
 * ever makes a browser game idle, so a preset that holds 60fps by running the
 * GPU flat out still ends up throttling. `fps` is a hard cap rather than an
 * adaptive one for that reason — frame rate never drops, so nothing would
 * trigger a scale-down until the machine was already hot.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type GraphicsQuality = 'low' | 'medium';

export const FPS_CAP = 30;
/** Redraw the shadow map every Nth frame. */
export const SHADOW_EVERY = 2;

export interface GraphicsPreset {
    dpr: number | [number, number];
    /** 0 turns the sun's shadow off altogether. */
    shadowMapSize: number;
    postFx: boolean;
}

export const GRAPHICS_PRESETS: Record<GraphicsQuality, GraphicsPreset> = {
    low: { dpr: 1, shadowMapSize: 0, postFx: false },
    medium: { dpr: [1, 1.25], shadowMapSize: 1024, postFx: true },
};

interface GraphicsStore {
    quality: GraphicsQuality;
    setQuality: (quality: GraphicsQuality) => void;
    /** Night look for the city: moonlight, stars, dark fog, a lantern on the player. */
    night: boolean;
    setNight: (night: boolean) => void;
}

export const useGraphicsStore = create<GraphicsStore>()(
    persist(
        (set) => ({
            quality: 'medium',
            setQuality: (quality) => set({ quality }),
            night: false,
            setNight: (night) => set({ night }),
        }),
        {
            name: 'graphics-storage',
            version: 1,
            // Version 0 had a High preset. Left as saved, it would look up nothing.
            migrate: (saved) => {
                const { quality } = saved as { quality?: string };
                return { quality: quality === 'low' ? 'low' : 'medium' } as GraphicsStore;
            },
        }
    )
);
