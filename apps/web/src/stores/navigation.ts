/**
 * Navigation Store — which building markers the top-of-screen compass shows.
 *
 * Persisted to localStorage so the choice survives reloads.
 *
 * Deliberately stores the HIDDEN ids rather than the visible ones: a building
 * added to BUILDING_CONFIG later then shows up by default instead of silently
 * missing because it wasn't in a previously-saved visible list.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface NavigationState {
    hiddenMarkers: string[];

    isMarkerVisible: (buildingId: string) => boolean;
    toggleMarker: (buildingId: string) => void;
    showAll: () => void;
    hideAll: (buildingIds: string[]) => void;
}

export const useNavigationStore = create<NavigationState>()(
    persist(
        (set, get) => ({
            hiddenMarkers: [],

            isMarkerVisible: (buildingId) => !get().hiddenMarkers.includes(buildingId),

            toggleMarker: (buildingId) => set((s) => ({
                hiddenMarkers: s.hiddenMarkers.includes(buildingId)
                    ? s.hiddenMarkers.filter((id) => id !== buildingId)
                    : [...s.hiddenMarkers, buildingId],
            })),

            showAll: () => set({ hiddenMarkers: [] }),

            hideAll: (buildingIds) => set({ hiddenMarkers: [...buildingIds] }),
        }),
        { name: 'fincraft-navigation' },
    ),
);
