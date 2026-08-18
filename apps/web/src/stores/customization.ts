/**
 * Customization Store — player avatar cosmetics + vehicle.
 * Persisted to localStorage so the look survives reloads. CityCanvas reads this
 * and feeds it to <PlayerCharacter>; the Shop and Dealership overlays mutate it.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ACCESSORIES } from '../game3d/cosmetics';

interface CustomizationState {
    bodyColor: string;
    skinTone: string;
    pantsColor: string;
    accessories: string[];        // equipped accessory ids (max one per type)
    vehicle: string | null;       // equipped vehicle id
    ownedAccessories: string[];
    ownedVehicles: string[];

    setBodyColor: (color: string) => void;
    setSkinTone: (color: string) => void;
    setPantsColor: (color: string) => void;
    buyAccessory: (id: string) => void;
    toggleAccessory: (id: string) => void;
    buyVehicle: (id: string) => void;
    equipVehicle: (id: string | null) => void;
    isAccessoryOwned: (id: string) => boolean;
    isVehicleOwned: (id: string) => boolean;
}

export const useCustomizationStore = create<CustomizationState>()(
    persist(
        (set, get) => ({
            bodyColor: '#60a5fa',
            skinTone: '#f5c6a0',
            pantsColor: '#334155',
            accessories: [],
            vehicle: null,
            ownedAccessories: [],
            ownedVehicles: [],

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

            buyVehicle: (id) => set((s) =>
                s.ownedVehicles.includes(id)
                    ? { vehicle: id }
                    : { ownedVehicles: [...s.ownedVehicles, id], vehicle: id }
            ),

            equipVehicle: (id) => set({ vehicle: id }),

            isAccessoryOwned: (id) => get().ownedAccessories.includes(id),
            isVehicleOwned: (id) => get().ownedVehicles.includes(id),
        }),
        { name: 'fincraft-customization' }
    )
);
