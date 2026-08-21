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
    { id: 'top-hat',      name: 'Top Hat',      type: 'hat', variant: 'top',    color: '#1e1e1e', price: 300,  minLevel: 1 },
    { id: 'cap',          name: 'Baseball Cap', type: 'hat', variant: 'cap',    color: '#dc2626', price: 200,  minLevel: 1 },
    { id: 'crown',        name: 'Golden Crown', type: 'hat', variant: 'top',    color: '#fbbf24', price: 2500, minLevel: 3 },
    { id: 'wizard-hat',   name: 'Wizard Hat',   type: 'hat', variant: 'wizard', color: '#7c3aed', price: 1200, minLevel: 2 },
    // Hair
    { id: 'hair-brown',   name: 'Classic Brown', type: 'hair', variant: 'short', color: '#6b4226', price: 0,   minLevel: 1 },
    { id: 'hair-black',   name: 'Jet Black',     type: 'hair', variant: 'short', color: '#1f2937', price: 0,   minLevel: 1 },
    { id: 'hair-blonde',  name: 'Sunny Blonde',  type: 'hair', variant: 'long',  color: '#eab308', price: 150, minLevel: 1 },
    { id: 'hair-red',     name: 'Fiery Spikes',  type: 'hair', variant: 'spiky', color: '#dc2626', price: 400, minLevel: 2 },
    { id: 'hair-blue',    name: 'Neon Spikes',   type: 'hair', variant: 'spiky', color: '#3b82f6', price: 600, minLevel: 2 },
    // Capes
    { id: 'red-cape',     name: 'Red Cape',     type: 'cape', color: '#ef4444', price: 400,  minLevel: 1 },
    { id: 'blue-cape',    name: 'Blue Cape',    type: 'cape', color: '#3b82f6', price: 400,  minLevel: 1 },
    { id: 'gold-cape',    name: 'Gold Cape',    type: 'cape', color: '#f59e0b', price: 1500, minLevel: 3 },
    // Glasses
    { id: 'sunglasses',   name: 'Sunglasses',   type: 'glasses', color: '#1e293b', price: 250, minLevel: 1 },
    { id: 'nerd-glasses', name: 'Smart Specs',  type: 'glasses', color: '#64748b', price: 250, minLevel: 1 },
    // Wings
    { id: 'angel-wings',  name: 'Angel Wings',  type: 'wings', color: '#f0f9ff', price: 3500, minLevel: 4 },
    { id: 'devil-wings',  name: 'Devil Wings',  type: 'wings', color: '#991b1b', price: 3500, minLevel: 4 },
    // Backpacks
    { id: 'school-pack',  name: 'School Pack',  type: 'backpack', color: '#16a34a', price: 350,  minLevel: 1 },
    { id: 'explorer-pack', name: 'Explorer Pack', type: 'backpack', color: '#b45309', price: 800, minLevel: 2 },
    { id: 'rocket-pack',  name: 'Rocket Pack',  type: 'backpack', color: '#64748b', price: 4000, minLevel: 5 },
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
    { id: 'alto',        name: 'Maruti Alto',      description: 'India’s favourite first car. Cheap, tiny, gets the job done.',  price: 400,   speed: '+15%', color: '#dc2626', minLevel: 1 },
    { id: 'dzire',       name: 'Maruti Dzire',     description: 'The compact sedan every cab in the country seems to be.',            price: 900,   speed: '+22%', color: '#94a3b8', minLevel: 2 },
    { id: 'red-sedan',   name: 'Red Sedan',       description: 'A reliable everyday car. Gets you around town faster.', price: 500,   speed: '+25%', color: '#ef4444', minLevel: 3 },
    { id: 'honda-city',  name: 'Honda City',       description: 'The sedan that made "segment leader" a personality trait.',          price: 1800,  speed: '+30%', color: '#1e293b', minLevel: 3 },
    { id: 'blue-suv',    name: 'Blue SUV',        description: 'Sturdy and spacious. Perfect for the city explorer.',   price: 1200,  speed: '+35%', color: '#3b82f6', minLevel: 4 },
    { id: 'green-truck', name: 'Green Truck',     description: 'Built tough for the working entrepreneur.',             price: 2000,  speed: '+30%', color: '#22c55e', minLevel: 4 },
    { id: 'gold-sports', name: 'Gold Sports Car', description: 'Sleek and fast. Turn heads everywhere you go!',          price: 3000,  speed: '+50%', color: '#f59e0b', minLevel: 5 },
    { id: 'seltos',      name: 'Kia Seltos',       description: 'The compact SUV every college parking lot has three of.',            price: 4200,  speed: '+45%', color: '#f97316', minLevel: 5 },
    { id: 'purple-limo', name: 'Purple Limo',     description: 'Travel in style like a true tycoon.',                   price: 5000,  speed: '+40%', color: '#8b5cf6', minLevel: 6 },
    { id: 'thar-roxx',   name: 'Mahindra Thar Roxx', description: 'Built for the trail, mostly used for the school run.',             price: 6500,  speed: '+40%', color: '#15803d', minLevel: 6 },
    { id: 'black-super', name: 'Black Supercar',  description: 'The ultimate status symbol. Pure speed.',               price: 10000, speed: '+75%', color: '#1e293b', minLevel: 7 },
    { id: 'fortuner',    name: 'Toyota Fortuner',  description: 'The full-size SUV that means someone in the family did well.',       price: 11000, speed: '+55%', color: '#78716c', minLevel: 7 },
    { id: 'f1-car',      name: 'F1 Race Car',      description: 'Open-wheel, all business. There is nothing faster in this city.', price: 20000, speed: '+90%', color: '#dc2626', minLevel: 8 },
];
