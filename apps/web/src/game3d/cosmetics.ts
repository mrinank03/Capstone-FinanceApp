// Single source of truth for character cosmetics + vehicles.
// The catalog drives BOTH the Style Studio UI and the 3D avatar renderer
// (AvatarModel reads `type`/`variant`/`color` to build geometry).

export type AccessoryType = 'hat' | 'hair' | 'cape' | 'glasses' | 'wings' | 'backpack';

export interface Accessory {
    id: string;
    name: string;
    type: AccessoryType;
    variant?: string;    // geometry variant within the type (e.g. hair style)
    color: string;       // main colour used by the renderer + swatch
    price: number;
    minLevel: number;
}

export const ACCESSORIES: Accessory[] = [
    // Hats
    { id: 'top-hat',      name: 'Top Hat',      type: 'hat', variant: 'top',    color: '#1e1e1e', price: 210000,  minLevel: 1 },
    { id: 'cap',          name: 'Baseball Cap', type: 'hat', variant: 'cap',    color: '#dc2626', price: 140000,  minLevel: 1 },
    { id: 'crown',        name: 'Golden Crown', type: 'hat', variant: 'top',    color: '#fbbf24', price: 1750000, minLevel: 3 },
    { id: 'wizard-hat',   name: 'Wizard Hat',   type: 'hat', variant: 'wizard', color: '#7c3aed', price: 840000, minLevel: 2 },
    // Hair
    { id: 'hair-brown',   name: 'Classic Brown', type: 'hair', variant: 'short', color: '#6b4226', price: 0,   minLevel: 1 },
    { id: 'hair-black',   name: 'Jet Black',     type: 'hair', variant: 'short', color: '#1f2937', price: 0,   minLevel: 1 },
    { id: 'hair-blonde',  name: 'Sunny Blonde',  type: 'hair', variant: 'long',  color: '#eab308', price: 105000, minLevel: 1 },
    { id: 'hair-red',     name: 'Fiery Spikes',  type: 'hair', variant: 'spiky', color: '#dc2626', price: 280000, minLevel: 2 },
    { id: 'hair-blue',    name: 'Neon Spikes',   type: 'hair', variant: 'spiky', color: '#3b82f6', price: 420000, minLevel: 2 },
    // Capes
    { id: 'red-cape',     name: 'Red Cape',     type: 'cape', color: '#ef4444', price: 280000,  minLevel: 1 },
    { id: 'blue-cape',    name: 'Blue Cape',    type: 'cape', color: '#3b82f6', price: 280000,  minLevel: 1 },
    { id: 'gold-cape',    name: 'Gold Cape',    type: 'cape', color: '#f59e0b', price: 1050000, minLevel: 3 },
    // Glasses
    { id: 'sunglasses',   name: 'Sunglasses',   type: 'glasses', color: '#1e293b', price: 175000, minLevel: 1 },
    { id: 'nerd-glasses', name: 'Smart Specs',  type: 'glasses', color: '#64748b', price: 175000, minLevel: 1 },
    // Wings
    { id: 'angel-wings',  name: 'Angel Wings',  type: 'wings', color: '#f0f9ff', price: 2450000, minLevel: 4 },
    { id: 'devil-wings',  name: 'Devil Wings',  type: 'wings', color: '#991b1b', price: 2450000, minLevel: 4 },
    // Backpacks
    { id: 'school-pack',  name: 'School Pack',  type: 'backpack', color: '#16a34a', price: 245000,  minLevel: 1 },
    { id: 'explorer-pack', name: 'Explorer Pack', type: 'backpack', color: '#b45309', price: 560000, minLevel: 2 },
    { id: 'rocket-pack',  name: 'Rocket Pack',  type: 'backpack', color: '#64748b', price: 2800000, minLevel: 5 },
];

export const ACCESSORY_TYPES: { type: AccessoryType; label: string }[] = [
    { type: 'hair', label: 'Hair' },
    { type: 'hat', label: 'Hats' },
    { type: 'glasses', label: 'Glasses' },
    { type: 'cape', label: 'Capes' },
    { type: 'backpack', label: 'Packs' },
    { type: 'wings', label: 'Wings' },
];

export function getAccessory(id: string): Accessory | undefined {
    return ACCESSORIES.find((a) => a.id === id);
}

export interface ColorOption { name: string; value: string; }

export const BODY_COLORS: ColorOption[] = [
    { name: 'Sky',     value: '#60a5fa' },
    { name: 'Emerald', value: '#34d399' },
    { name: 'Rose',    value: '#fb7185' },
    { name: 'Amber',   value: '#fbbf24' },
    { name: 'Violet',  value: '#a78bfa' },
    { name: 'Teal',    value: '#2dd4bf' },
    { name: 'Slate',   value: '#94a3b8' },
    { name: 'Coral',   value: '#fb923c' },
];

export const SKIN_TONES: ColorOption[] = [
    { name: 'Porcelain', value: '#fde4c8' },
    { name: 'Warm',      value: '#f5c6a0' },
    { name: 'Tan',       value: '#d1976a' },
    { name: 'Bronze',    value: '#a86a3d' },
    { name: 'Deep',      value: '#8d5a3b' },
    { name: 'Rich',      value: '#5f3b22' },
];

export const PANTS_COLORS: ColorOption[] = [
    { name: 'Navy',     value: '#334155' },
    { name: 'Denim',    value: '#3b5b86' },
    { name: 'Black',    value: '#1f2430' },
    { name: 'Khaki',    value: '#a08a5f' },
    { name: 'Forest',   value: '#3d5a3f' },
    { name: 'Maroon',   value: '#6d2f3c' },
];

/**
 * How each dealership car looks and drives in the city.
 *
 * The catalogue itself (names, prices) comes from the server (DEALER_CARS in
 * @fincraft/shared, served by GET /api/dealership); this is the client half,
 * keyed by the same ids. speedBoost must match the server's figure.
 */
export type CarStyle =
    | 'compact' | 'hatchback' | 'sedan' | 'muscle' | 'coupe' | 'suv'
    | 'luxury' | 'sports' | 'convertible' | 'limo' | 'supercar' | 'hypercar';

export interface VehicleLook {
    color: string;
    style: CarStyle;
    /** Top-speed boost while driving: 0.15 = +15%. */
    speedBoost: number;
    /** Paint finish: higher for metallic and gold. */
    metalness?: number;
}

export const VEHICLE_LOOKS: Record<string, VehicleLook> = {
    'white-compact':     { color: '#f1f5f9', style: 'compact', speedBoost: 0.15 },
    'red-hatchback':     { color: '#dc2626', style: 'hatchback', speedBoost: 0.2 },
    'blue-sedan':        { color: '#2563eb', style: 'sedan', speedBoost: 0.25 },
    'black-muscle':      { color: '#111827', style: 'muscle', speedBoost: 0.35 },
    'silver-coupe':      { color: '#cbd5e1', style: 'coupe', speedBoost: 0.4, metalness: 0.75 },
    'red-suv':           { color: '#b91c1c', style: 'suv', speedBoost: 0.45 },
    'black-luxury':      { color: '#0b0f19', style: 'luxury', speedBoost: 0.5, metalness: 0.6 },
    'green-sports':      { color: '#16a34a', style: 'sports', speedBoost: 0.6 },
    'white-convertible': { color: '#f8fafc', style: 'convertible', speedBoost: 0.65 },
    'black-limo':        { color: '#0f172a', style: 'limo', speedBoost: 0.7, metalness: 0.6 },
    'yellow-supercar':   { color: '#facc15', style: 'supercar', speedBoost: 0.8 },
    'gold-hypercar':     { color: '#d4a017', style: 'hypercar', speedBoost: 0.9, metalness: 0.9 },
};
