/**
 * Customization Store — player avatar cosmetics + vehicle.
 * Persisted to localStorage so the look survives reloads. CityCanvas reads this
 * and feeds it to <PlayerCharacter>; the Shop and Dealership overlays mutate it.
 *
 * The look and accessories are not server-backed — a single localStorage blob
 * for the whole browser, not per-account. Owned cars are the exception: they
 * are bought with real in-game money at the dealership, so the server holds
 * them (GameState.ownedVehicles) and this store mirrors that list from the game
 * state; only which car is equipped stays local. Left alone, that means a fresh account
 * created in a browser that already had someone driving a car around
 * inherits that car: same storage key, same "vehicle" field, no idea a new
 * user even exists. `ownerUserId` below is what closes that gap — it's
 * persisted alongside the rest of the state, and the subscription at the
 * bottom of this file wipes everything back to defaults the moment the
 * authenticated user (from useAuthStore) turns out to be someone other than
 * whoever this browser's cosmetics currently belong to.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ACCESSORIES } from '../game3d/cosmetics';
import { useAuthStore } from './auth';
import { useGameStore } from './game';

interface CustomizationState {
    bodyColor: string;
    skinTone: string;
    pantsColor: string;
    accessories: string[];        // equipped accessory ids (max one per type)
    vehicle: string | null;       // equipped vehicle id
    ownedAccessories: string[];
    ownedVehicles: string[];
    /** Which account this browser's saved look currently belongs to. Not
     *  shown anywhere — purely so the sync below can tell "same person back
     *  again" from "someone else is using this browser now". */
    ownerUserId: string | null;

    setBodyColor: (color: string) => void;
    setSkinTone: (color: string) => void;
    setPantsColor: (color: string) => void;
    buyAccessory: (id: string) => void;
    toggleAccessory: (id: string) => void;
    /** Replace the owned-car list with the server's. Unequips a car no longer owned. */
    setOwnedVehicles: (ids: string[]) => void;
    equipVehicle: (id: string | null) => void;
    isAccessoryOwned: (id: string) => boolean;
    isVehicleOwned: (id: string) => boolean;
}

const DEFAULTS = {
    bodyColor: '#60a5fa',
    skinTone: '#f5c6a0',
    pantsColor: '#334155',
    accessories: [] as string[],
    vehicle: null as string | null,
    ownedAccessories: [] as string[],
    ownedVehicles: [] as string[],
};

export const useCustomizationStore = create<CustomizationState>()(
    persist(
        (set, get) => ({
            ...DEFAULTS,
            ownerUserId: null,

            setBodyColor: (color) => set({ bodyColor: color }),
            setSkinTone: (color) => set({ skinTone: color }),
            setPantsColor: (color) => set({ pantsColor: color }),

            buyAccessory: (id) => set((s) =>
                s.ownedAccessories.includes(id)
                    ? s
                    : { ownedAccessories: [...s.ownedAccessories, id] }
            ),

            toggleAccessory: (id) => set((s) => {
                if (s.accessories.includes(id)) {
                    return { accessories: s.accessories.filter((a) => a !== id) };
                }
                const def = ACCESSORIES.find((a) => a.id === id);
                // Only one accessory per type can be worn at once
                const kept = def
                    ? s.accessories.filter((a) => ACCESSORIES.find((x) => x.id === a)?.type !== def.type)
                    : s.accessories;
                return { accessories: [...kept, id] };
            }),

            setOwnedVehicles: (ids) => set((s) => ({
                ownedVehicles: ids,
                vehicle: s.vehicle && ids.includes(s.vehicle) ? s.vehicle : null,
            })),

            equipVehicle: (id) => set({ vehicle: id }),

            isAccessoryOwned: (id) => get().ownedAccessories.includes(id),
            isVehicleOwned: (id) => get().ownedVehicles.includes(id),
        }),
        { name: 'fincraft-customization' }
    )
);

// Reconcile against whoever is actually logged in. Runs once immediately
// (covers a page load where checkAuth() has already resolved by the time
// this module evaluates) and again on every subsequent auth change (login,
// register, logout).
function syncOwner(userId: string | null) {
    const { ownerUserId } = useCustomizationStore.getState();
    if (userId === ownerUserId) return; // same person (or still logged out) — nothing to do
    if (userId === null) return;        // logged out: leave the look as-is for whoever returns
    if (ownerUserId !== null) {
        // A different account than whatever this browser last belonged to —
        // this is the actual bug fix. A brand-new browser (ownerUserId still
        // null) doesn't hit this branch, since there's nothing to have
        // inherited yet.
        useCustomizationStore.setState({ ...DEFAULTS, ownerUserId: userId });
    } else {
        useCustomizationStore.setState({ ownerUserId: userId });
    }
}

syncOwner(useAuthStore.getState().user?.id ?? null);
useAuthStore.subscribe((state) => syncOwner(state.user?.id ?? null));

// Mirror the server's owned-car list whenever the game state refreshes. Cars
// from the old, local-only dealership (never paid for) drop off here.
function syncVehicles(owned: string[] | undefined) {
    if (!owned) return;
    const current = useCustomizationStore.getState().ownedVehicles;
    if (current.length === owned.length && current.every((id, i) => id === owned[i])) {
        const v = useCustomizationStore.getState().vehicle;
        if (v === null || owned.includes(v)) return;
    }
    useCustomizationStore.getState().setOwnedVehicles(owned);
}
syncVehicles(useGameStore.getState().gameState?.ownedVehicles);
useGameStore.subscribe((state) => syncVehicles(state.gameState?.ownedVehicles));
