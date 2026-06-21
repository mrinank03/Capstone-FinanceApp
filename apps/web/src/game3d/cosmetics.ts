// Shared catalog of character cosmetics + vehicles.
// IDs MUST match the procedural definitions in PlayerCharacter.tsx
// (ACCESSORY_DEFS and VEHICLE_DEFS) so equipping updates the 3D avatar.

export type AccessoryType = 'hat' | 'cape' | 'glasses' | 'wings';

export interface Accessory {
    id: string;
    name: string;
    type: AccessoryType;
    color: string;      // swatch / preview colour
    price: number;
    minLevel: number;
}

export const ACCESSORIES: Accessory[] = [
    // Hats
    { id: 'top-hat',      name: 'Top Hat',      type: 'hat',     color: '#1e1e1e', price: 300,  minLevel: 1 },
    { id: 'crown',        name: 'Golden Crown', type: 'hat',     color: '#fbbf24', price: 2500, minLevel: 3 },
    { id: 'wizard-hat',   name: 'Wizard Hat',   type: 'hat',     color: '#7c3aed', price: 1200, minLevel: 2 },
    // Capes
    { id: 'red-cape',     name: 'Red Cape',     type: 'cape',    color: '#ef4444', price: 400,  minLevel: 1 },
    { id: 'blue-cape',    name: 'Blue Cape',    type: 'cape',    color: '#3b82f6', price: 400,  minLevel: 1 },
    { id: 'gold-cape',    name: 'Gold Cape',    type: 'cape',    color: '#f59e0b', price: 1500, minLevel: 3 },
    // Glasses
    { id: 'sunglasses',   name: 'Sunglasses',   type: 'glasses', color: '#1e293b', price: 250,  minLevel: 1 },
    { id: 'nerd-glasses', name: 'Smart Specs',  type: 'glasses', color: '#64748b', price: 250,  minLevel: 1 },
    // Wings
    { id: 'angel-wings',  name: 'Angel Wings',  type: 'wings',   color: '#f0f9ff', price: 3500, minLevel: 4 },
    { id: 'devil-wings',  name: 'Devil Wings',  type: 'wings',   color: '#991b1b', price: 3500, minLevel: 4 },
];

export const ACCESSORY_TYPES: { type: AccessoryType; label: string }[] = [
    { type: 'hat', label: 'Hats' },
    { type: 'cape', label: 'Capes' },
    { type: 'glasses', label: 'Glasses' },
    { type: 'wings', label: 'Wings' },
];

export interface BodyColor { name: string; value: string; }
export const BODY_COLORS: BodyColor[] = [
    { name: 'Sky',     value: '#60a5fa' },
    { name: 'Emerald', value: '#34d399' },
    { name: 'Rose',    value: '#fb7185' },
    { name: 'Amber',   value: '#fbbf24' },
    { name: 'Violet',  value: '#a78bfa' },
    { name: 'Teal',    value: '#2dd4bf' },
    { name: 'Slate',   value: '#94a3b8' },
    { name: 'Coral',   value: '#fb923c' },
];

export interface Vehicle {
    id: string;
    name: string;
    description: string;
    price: number;
    speed: string;
    color: string;
    minLevel: number;
}

export const VEHICLES: Vehicle[] = [
    { id: 'red-sedan',   name: 'Red Sedan',       description: 'A reliable everyday car. Gets you around town faster.', price: 500,   speed: '+25%', color: '#ef4444', minLevel: 3 },
    { id: 'blue-suv',    name: 'Blue SUV',        description: 'Sturdy and spacious. Perfect for the city explorer.',   price: 1200,  speed: '+35%', color: '#3b82f6', minLevel: 4 },
    { id: 'green-truck', name: 'Green Truck',     description: 'Built tough for the working entrepreneur.',             price: 2000,  speed: '+30%', color: '#22c55e', minLevel: 4 },
    { id: 'gold-sports', name: 'Gold Sports Car', description: 'Sleek and fast. Turn heads everywhere you go!',          price: 3000,  speed: '+50%', color: '#f59e0b', minLevel: 5 },
    { id: 'purple-limo', name: 'Purple Limo',     description: 'Travel in style like a true tycoon.',                   price: 5000,  speed: '+40%', color: '#8b5cf6', minLevel: 6 },
    { id: 'black-super', name: 'Black Supercar',  description: 'The ultimate status symbol. Pure speed.',               price: 10000, speed: '+75%', color: '#1e293b', minLevel: 7 },
];
