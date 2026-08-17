// ===========================================
// COSMETICS CATALOG
// ===========================================
//
// Single source of truth for avatar accessories, colours and vehicles. This
// catalog used to live only in apps/web/src/game3d/cosmetics.ts, which meant the
// client owned the prices — and the Style Studio and Dealership "bought" items
// straight into localStorage without ever debiting cash. The catalog lives here
// so the API can price and authorise every purchase; the web module now
// re-exports from this file, so the 3D renderer is untouched.
//
// Prices are integer paise (see ./money.ts).
//
// PRICING NOTE: these are scaled against the *current* economy — ₹1,000 starting
// cash and ₹500/month income — so the ladder stays reachable in a session. The
// transport economy in docs/story-mode-design.md §12 (bus pass ₹800/mo, scooter
// ₹90,000 with fuel and insurance) reprices vehicles when it lands; until then
// these are deliberately game-scaled rather than real-world-scaled.

export type AccessoryType = 'hat' | 'hair' | 'cape' | 'glasses' | 'wings' | 'backpack';

export interface Accessory {
    id: string;
    name: string;
    type: AccessoryType;
    /** Geometry variant within the type — read by the 3D avatar renderer. */
    variant?: string;
    /** Main colour, used by both the renderer and the swatch. */
    color: string;
    /** Price in paise. */
    price: number;
    minLevel: number;
}

export const ACCESSORIES: readonly Accessory[] = [
    // Hats
    { id: 'top-hat', name: 'Top Hat', type: 'hat', variant: 'top', color: '#1e1e1e', price: 35000, minLevel: 1 },
    { id: 'cap', name: 'Baseball Cap', type: 'hat', variant: 'cap', color: '#dc2626', price: 20000, minLevel: 1 },
    { id: 'crown', name: 'Golden Crown', type: 'hat', variant: 'top', color: '#fbbf24', price: 250000, minLevel: 3 },
    { id: 'wizard-hat', name: 'Wizard Hat', type: 'hat', variant: 'wizard', color: '#7c3aed', price: 120000, minLevel: 2 },

    // Hair — the two starters are free so a new player is never faceless.
    { id: 'hair-brown', name: 'Classic Brown', type: 'hair', variant: 'short', color: '#6b4226', price: 0, minLevel: 1 },
    { id: 'hair-black', name: 'Jet Black', type: 'hair', variant: 'short', color: '#1f2937', price: 0, minLevel: 1 },
    { id: 'hair-blonde', name: 'Sunny Blonde', type: 'hair', variant: 'long', color: '#eab308', price: 15000, minLevel: 1 },
    { id: 'hair-red', name: 'Fiery Spikes', type: 'hair', variant: 'spiky', color: '#dc2626', price: 40000, minLevel: 2 },
    { id: 'hair-blue', name: 'Neon Spikes', type: 'hair', variant: 'spiky', color: '#3b82f6', price: 60000, minLevel: 2 },

    // Capes
    { id: 'red-cape', name: 'Red Cape', type: 'cape', color: '#ef4444', price: 40000, minLevel: 1 },
    { id: 'blue-cape', name: 'Blue Cape', type: 'cape', color: '#3b82f6', price: 40000, minLevel: 1 },
    { id: 'gold-cape', name: 'Gold Cape', type: 'cape', color: '#f59e0b', price: 150000, minLevel: 3 },

    // Glasses
    { id: 'sunglasses', name: 'Sunglasses', type: 'glasses', color: '#1e293b', price: 25000, minLevel: 1 },
    { id: 'nerd-glasses', name: 'Smart Specs', type: 'glasses', color: '#64748b', price: 25000, minLevel: 1 },

    // Wings
    { id: 'angel-wings', name: 'Angel Wings', type: 'wings', color: '#f0f9ff', price: 350000, minLevel: 4 },
    { id: 'devil-wings', name: 'Devil Wings', type: 'wings', color: '#991b1b', price: 350000, minLevel: 4 },

    // Backpacks
    { id: 'school-pack', name: 'School Pack', type: 'backpack', color: '#16a34a', price: 35000, minLevel: 1 },
    { id: 'explorer-pack', name: 'Explorer Pack', type: 'backpack', color: '#b45309', price: 80000, minLevel: 2 },
    { id: 'rocket-pack', name: 'Rocket Pack', type: 'backpack', color: '#64748b', price: 400000, minLevel: 5 },
] as const;

export const ACCESSORY_TYPES: readonly { type: AccessoryType; label: string }[] = [
    { type: 'hair', label: 'Hair' },
    { type: 'hat', label: 'Hats' },
    { type: 'glasses', label: 'Glasses' },
    { type: 'cape', label: 'Capes' },
    { type: 'backpack', label: 'Packs' },
    { type: 'wings', label: 'Wings' },
] as const;

export function getAccessory(id: string): Accessory | undefined {
    return ACCESSORIES.find((a) => a.id === id);
}

export interface ColorOption { name: string; value: string; }

export const BODY_COLORS: readonly ColorOption[] = [
    { name: 'Sky', value: '#60a5fa' },
    { name: 'Emerald', value: '#34d399' },
    { name: 'Rose', value: '#fb7185' },
    { name: 'Amber', value: '#fbbf24' },
    { name: 'Violet', value: '#a78bfa' },
    { name: 'Teal', value: '#2dd4bf' },
    { name: 'Slate', value: '#94a3b8' },
    { name: 'Coral', value: '#fb923c' },
] as const;

export const SKIN_TONES: readonly ColorOption[] = [
    { name: 'Porcelain', value: '#fde4c8' },
    { name: 'Warm', value: '#f5c6a0' },
    { name: 'Tan', value: '#d1976a' },
    { name: 'Bronze', value: '#a86a3d' },
    { name: 'Deep', value: '#8d5a3b' },
    { name: 'Rich', value: '#5f3b22' },
] as const;

export const PANTS_COLORS: readonly ColorOption[] = [
    { name: 'Navy', value: '#334155' },
    { name: 'Denim', value: '#3b5b86' },
    { name: 'Black', value: '#1f2430' },
    { name: 'Khaki', value: '#a08a5f' },
    { name: 'Forest', value: '#3d5a3f' },
    { name: 'Maroon', value: '#6d2f3c' },
] as const;

export interface Vehicle {
    id: string;
    name: string;
    description: string;
    /** Price in paise. */
    price: number;
    speed: string;
    color: string;
    minLevel: number;
}

export const VEHICLES: readonly Vehicle[] = [
    { id: 'red-sedan', name: 'Red Sedan', description: 'A reliable everyday car. Gets you around town faster.', price: 200000, speed: '+25%', color: '#ef4444', minLevel: 3 },
    { id: 'blue-suv', name: 'Blue SUV', description: 'Sturdy and spacious. Perfect for the city explorer.', price: 400000, speed: '+35%', color: '#3b82f6', minLevel: 4 },
    { id: 'green-truck', name: 'Green Truck', description: 'Built tough for the working entrepreneur.', price: 600000, speed: '+30%', color: '#22c55e', minLevel: 4 },
    { id: 'gold-sports', name: 'Gold Sports Car', description: 'Sleek and fast. Turn heads everywhere you go!', price: 1000000, speed: '+50%', color: '#f59e0b', minLevel: 5 },
    { id: 'purple-limo', name: 'Purple Limo', description: 'Travel in style like a true tycoon.', price: 1800000, speed: '+40%', color: '#8b5cf6', minLevel: 6 },
    { id: 'black-super', name: 'Black Supercar', description: 'The ultimate status symbol. Pure speed.', price: 3500000, speed: '+75%', color: '#1e293b', minLevel: 7 },
] as const;

export function getVehicle(id: string): Vehicle | undefined {
    return VEHICLES.find((v) => v.id === id);
}

export type CosmeticKind = 'accessory' | 'vehicle';

export interface CosmeticLookup {
    kind: CosmeticKind;
    id: string;
    name: string;
    price: number;
    minLevel: number;
}

/**
 * Resolve any cosmetic id across both catalogs. The purchase endpoint takes an
 * id from the client and needs to price it without trusting anything the client
 * sent beyond that id.
 */
export function findCosmetic(id: string): CosmeticLookup | undefined {
    const accessory = getAccessory(id);
    if (accessory) {
        return { kind: 'accessory', id: accessory.id, name: accessory.name, price: accessory.price, minLevel: accessory.minLevel };
    }
    const vehicle = getVehicle(id);
    if (vehicle) {
        return { kind: 'vehicle', id: vehicle.id, name: vehicle.name, price: vehicle.price, minLevel: vehicle.minLevel };
    }
    return undefined;
}

/** Cosmetics granted at registration so nobody starts unable to look like anyone. */
export const STARTER_COSMETICS: readonly string[] = ['hair-brown', 'hair-black'] as const;

export const DEFAULT_APPEARANCE = {
    bodyColor: '#60a5fa',
    skinTone: '#f5c6a0',
    pantsColor: '#334155',
} as const;
