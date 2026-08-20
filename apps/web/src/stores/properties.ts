/**
 * Owned property, and where each one stands in the city.
 *
 * Buying property used to be invisible in the world — the money left your balance
 * and a number went up. Each purchase claims one of the decorative houses, so
 * the city visibly fills in with things you own.
 *
 * Slots come from the server now rather than from client-side purchase order.
 * Property became server-side when rent turned into taxable income, and the slot
 * has to travel with it: two devices working out the ordering independently
 * would put the same house in different places.
 */

import { create } from 'zustand';
import { api } from '../services/api';

export interface OwnedProperty {
    id: string;
    name: string;
    description: string;
    passiveIncome: number | null;
    unlockedAt: string;
    /** Index into PROPERTY_SLOT_IDS. */
    slot: number;
    isPrimary: boolean;
    isRented: boolean;
    currentValue: number;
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
            const res = await api.get('/api/property');
            const all = res.data?.data ?? [];
            const owned: OwnedProperty[] = all.map((p: any, index: number) => ({
                id: p.id,
                name: p.name,
                description: p.isPrimary
                    ? 'Your home'
                    : p.isRented
                    ? `Let out for ${(p.monthlyRent / 100).toFixed(0)} a month`
                    : 'Owned, currently empty',
                passiveIncome: p.isRented ? p.monthlyRent : null,
                unlockedAt: p.purchasedAt,
                slot: typeof p.slot === 'number' ? p.slot : index,
                isPrimary: Boolean(p.isPrimary),
                isRented: Boolean(p.isRented),
                currentValue: p.currentValue ?? 0,
            }));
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
    return owned.find((p) => p.slot === slot) ?? null;
}
