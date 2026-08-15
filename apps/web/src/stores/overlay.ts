/**
 * Overlay Store — Manages which overlay panel is open
 */

import { create } from 'zustand';

interface OverlayState {
    activeOverlay: string | null;
    buildingId: string | null;

    openOverlay: (overlayId: string, buildingId?: string) => void;
    closeOverlay: () => void;
}

export const useOverlayStore = create<OverlayState>((set) => ({
    activeOverlay: null,
    buildingId: null,

    openOverlay: (overlayId, buildingId) => {
        set({ activeOverlay: overlayId, buildingId: buildingId ?? overlayId });
    },

    closeOverlay: () => {
        set({ activeOverlay: null, buildingId: null });
    },
}));
