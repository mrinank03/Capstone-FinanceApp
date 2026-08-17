/**
 * Customization store — a mirror of server state, not the source of truth.
 *
 * This used to be a `persist`ed zustand store where `buyAccessory()` and
 * `buyVehicle()` simply pushed an id into a localStorage array. No cash was
 * debited, level requirements were unenforced, and clearing site data wiped
 * everything you had "bought".
 *
 * Ownership, equipping and colours now live behind /api/cosmetics. This store
 * holds a local copy for rendering and posts intents; the server decides.
 * Mutations apply optimistically so the 3D avatar reacts instantly, and roll back
 * if the server refuses.
 */

import { create } from 'zustand';
import { api } from '../services/api';
import { DEFAULT_APPEARANCE, getAccessory, ACCESSORIES } from '@fincraft/shared';

interface CustomizationState {
    bodyColor: string;
    skinTone: string;
    pantsColor: string;
    /** Equipped accessory ids. */
    accessories: string[];
    /** Equipped vehicle id, or null on foot. */
    vehicle: string | null;
    ownedAccessories: string[];
    ownedVehicles: string[];

    isHydrated: boolean;
    isBusy: boolean;
    error: string | null;

    hydrate: () => Promise<void>;
    setBodyColor: (color: string) => Promise<void>;
    setSkinTone: (color: string) => Promise<void>;
    setPantsColor: (color: string) => Promise<void>;
    /** Buy any catalog item. The server prices it and auto-equips on success. */
    purchase: (cosmeticId: string) => Promise<string | null>;
    /** Equip or unequip an owned accessory. */
    toggleAccessory: (id: string) => Promise<void>;
    /** Equip a vehicle, or pass null to go back on foot. */
    equipVehicle: (id: string | null) => Promise<void>;
    isAccessoryOwned: (id: string) => boolean;
    isVehicleOwned: (id: string) => boolean;
}

function errorFrom(error: unknown, fallback: string): string {
    const response = (error as { response?: { data?: { error?: string } } }).response;
    return response?.data?.error ?? fallback;
}

export const useCustomizationStore = create<CustomizationState>((set, get) => ({
    bodyColor: DEFAULT_APPEARANCE.bodyColor,
    skinTone: DEFAULT_APPEARANCE.skinTone,
    pantsColor: DEFAULT_APPEARANCE.pantsColor,
    accessories: [],
    vehicle: null,
    ownedAccessories: [],
    ownedVehicles: [],

    isHydrated: false,
    isBusy: false,
    error: null,

    hydrate: async () => {
        try {
            const { data } = await api.get('/api/cosmetics');
            const payload = data.data;
            set({
                bodyColor: payload.appearance.bodyColor,
                skinTone: payload.appearance.skinTone,
                pantsColor: payload.appearance.pantsColor,
                accessories: payload.equippedAccessories,
                vehicle: payload.equippedVehicle,
                ownedAccessories: payload.accessories.filter((a: { isOwned: boolean }) => a.isOwned).map((a: { id: string }) => a.id),
                ownedVehicles: payload.vehicles.filter((v: { isOwned: boolean }) => v.isOwned).map((v: { id: string }) => v.id),
                isHydrated: true,
                error: null,
            });
        } catch (error) {
            // A failed hydrate leaves the defaults in place — the avatar still
            // renders, it just renders plain.
            set({ error: errorFrom(error, 'Could not load your wardrobe'), isHydrated: true });
        }
    },

    setBodyColor: (color) => patchAppearance(set, get, { bodyColor: color }),
    setSkinTone: (color) => patchAppearance(set, get, { skinTone: color }),
    setPantsColor: (color) => patchAppearance(set, get, { pantsColor: color }),

    purchase: async (cosmeticId) => {
        set({ isBusy: true, error: null });
        try {
            await api.post('/api/cosmetics/purchase', { cosmeticId });
            // Refetch rather than guess: the purchase also equips, and which slot
            // it displaced is the server's call.
            await get().hydrate();
            return null;
        } catch (error) {
            const message = errorFrom(error, 'Purchase failed');
            set({ error: message });
            return message;
        } finally {
            set({ isBusy: false });
        }
    },

    toggleAccessory: async (id) => {
        const previous = get().accessories;
        const definition = getAccessory(id);

        // Optimistic: mirror the server's one-per-slot rule so the preview does
        // not briefly show two hats.
        const isEquipped = previous.includes(id);
        const next = isEquipped
            ? previous.filter((a) => a !== id)
            : [
                ...previous.filter((a) => ACCESSORIES.find((x) => x.id === a)?.type !== definition?.type),
                id,
            ];
        set({ accessories: next, error: null });

        try {
            await api.post('/api/cosmetics/equip', { cosmeticId: id, kind: 'accessory' });
        } catch (error) {
            set({ accessories: previous, error: errorFrom(error, 'Could not equip that') });
        }
    },

    equipVehicle: async (id) => {
        const previous = get().vehicle;
        set({ vehicle: id, error: null });

        try {
            await api.post('/api/cosmetics/equip', { cosmeticId: id, kind: 'vehicle' });
        } catch (error) {
            set({ vehicle: previous, error: errorFrom(error, 'Could not equip that vehicle') });
        }
    },

    isAccessoryOwned: (id) => get().ownedAccessories.includes(id),
    isVehicleOwned: (id) => get().ownedVehicles.includes(id),
}));

type Setter = (partial: Partial<CustomizationState>) => void;
type Getter = () => CustomizationState;

/** Colours are free, so they apply immediately and only roll back on rejection. */
async function patchAppearance(
    set: Setter,
    get: Getter,
    patch: Partial<Pick<CustomizationState, 'bodyColor' | 'skinTone' | 'pantsColor'>>,
): Promise<void> {
    const previous = {
        bodyColor: get().bodyColor,
        skinTone: get().skinTone,
        pantsColor: get().pantsColor,
    };
    set({ ...patch, error: null });

    try {
        await api.patch('/api/cosmetics/appearance', patch);
    } catch (error) {
        set({ ...previous, error: errorFrom(error, 'Could not save that colour') });
    }
}
