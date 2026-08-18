/**
 * Owned property, and where each one stands in the city.
 *
 * Buying property used to be invisible in the world — the money left your balance
 * and a number went up. Each purchase now claims one of the decorative houses, so
 * the city visibly fills in with things you own.
 *
 * Slots are assigned by purchase order against a fixed list, so a given property
 * keeps its building across reloads rather than hopping around the map.
 */

import { create } from 'zustand';
import { api } from '../services/api';

export interface OwnedProperty {
    id: string;
    name: string;
    description: string;
    passiveIncome: number | null;
    unlockedAt: string;
}

/**
 * Decorative houses that a bought property can take over, in claim order. These
 * are ids from BUILDING_CONFIG; anything not listed here is never claimed.
 */
export const PROPERTY_SLOT_IDS = [
    'house-2', 'house-3', 'house-4', 'house-5', 'house-6', 'house-7',
    'house-8', 'house-9', 'house-10', 'house-11', 'house-12',
];

interface PropertyState {
    owned: OwnedProperty[];
    loaded: boolean;
    refresh: () => Promise<void>;
}

export const usePropertyStore = create<PropertyState>((set) => ({
    owned: [],
    loaded: false,

    refresh: async () => {
        try {
            const res = await api.get('/api/shop/inventory');
            const all = res.data?.data ?? res.data ?? [];
            const owned: OwnedProperty[] = all
                .filter((i: any) => i.category === 'property')
                // Oldest first, so the earliest purchase keeps the first slot even
                // after buying more.
                .sort((a: any, b: any) =>
                    new Date(a.unlockedAt).getTime() - new Date(b.unlockedAt).getTime());
            set({ owned, loaded: true });
        } catch {
            set({ loaded: true });
        }
    },
}));

/** The property standing on a given building, or null if that slot is empty. */
export function propertyForBuilding(
    buildingId: string,
    owned: OwnedProperty[],
): OwnedProperty | null {
    const slot = PROPERTY_SLOT_IDS.indexOf(buildingId);
    if (slot === -1) return null;
    return owned[slot] ?? null;
}
