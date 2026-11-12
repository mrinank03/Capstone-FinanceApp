/**
 * Navigation Store — the one building the player is being guided to.
 *
 * Picked from the Navigation panel in the bottom bar. While set, the same yellow
 * beacon and edge arrow the tutorial uses point the way (NavigationPointer.tsx),
 * and the target clears itself once the player arrives.
 *
 * It used to hold a multi-select list of compass markers to hide; that was
 * dropped, and the compass strip now always shows every building.
 *
 * Persisted to localStorage so a route survives a reload.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface NavigationState {
    target: string | null;
    setTarget: (buildingId: string | null) => void;
}

export const useNavigationStore = create<NavigationState>()(
    persist(
        (set) => ({
            target: null,
            setTarget: (buildingId) => set({ target: buildingId }),
        }),
        {
            name: 'fincraft-navigation-target',
            partialize: (s) => ({ target: s.target }),
        },
    ),
);
