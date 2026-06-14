// =============================================================================
// City layout configuration
//
// Kenney CC0 kits (City Kit Commercial/Suburban/Roads + Car Kit) are authored on
// a 1-unit tile footprint with the model base sitting at y=0. We therefore use
// TILE_SIZE = 1 so each kit tile maps exactly to one grid cell with no scaling.
//
// Grid coordinates: col = west->east (x), row = north->south (z).
// row 0 is the far (north) edge where the sea/island sits.
// =============================================================================

export const TILE_SIZE = 1;
export const MAP_W = 30; // columns (0..MAP_W-1)
export const MAP_H = 26; // rows    (0..MAP_H-1)

// Legacy export kept for any code referencing a single map dimension.
export const MAP_SIZE = MAP_W;

// Convert a grid cell to a centered world position (X,Z). Y is handled per-asset.
export function gridToWorld(col: number, row: number): [number, number] {
    const x = (col - (MAP_W - 1) / 2) * TILE_SIZE;
    const z = (row - (MAP_H - 1) / 2) * TILE_SIZE;
    return [x, z];
}

// -----------------------------------------------------------------------------
// Road network — vertical avenues + horizontal streets crossing the city.
// col 14 also extends north as a bridge across the sea to the lighthouse island.
// -----------------------------------------------------------------------------
const AVENUE_COLS = [6, 14, 22]; // north-south roads
const STREET_ROWS = [8, 14, 20]; // east-west roads
export const CITY_TOP_ROW = 4;   // first land row of the city (rows 0..3 = sea)
const BRIDGE_COL = 14;

export type RoadKind = 'straight-v' | 'straight-h' | 'cross' | 'bridge';
export interface RoadTile { col: number; row: number; kind: RoadKind; rotation: number; }

// -----------------------------------------------------------------------------
// Water / island zones (the northern sea)
// -----------------------------------------------------------------------------
const SEA_DEPTH = 4; // rows 0..3 are sea
export const ISLAND_COLS = [12, 13, 14, 15, 16];
export const ISLAND_ROWS = [0, 1];

export function isIsland(col: number, row: number): boolean {
    return ISLAND_ROWS.includes(row) && ISLAND_COLS.includes(col);
}
export function isBridge(col: number, row: number): boolean {
    return col === BRIDGE_COL && row >= ISLAND_ROWS.length && row < CITY_TOP_ROW;
}
export function isWater(col: number, row: number): boolean {
    return row < SEA_DEPTH && !isIsland(col, row) && !isBridge(col, row);
}
export function isLand(col: number, row: number): boolean {
    return !isWater(col, row);
}

// -----------------------------------------------------------------------------
// Build the road tile list (straights, crossroads, bridge spans)
// -----------------------------------------------------------------------------
export const ROAD_CONFIG: RoadTile[] = (() => {
    const roads: RoadTile[] = [];

    // Bridge spans crossing the sea on the main avenue
    for (let r = ISLAND_ROWS.length; r < CITY_TOP_ROW; r++) {
        roads.push({ col: BRIDGE_COL, row: r, kind: 'bridge', rotation: 0 });
    }

    for (let c = 0; c < MAP_W; c++) {
        for (let r = CITY_TOP_ROW; r < MAP_H; r++) {
            const isAve = AVENUE_COLS.includes(c);
            const isStreet = STREET_ROWS.includes(r);
            if (isAve && isStreet) {
                roads.push({ col: c, row: r, kind: 'cross', rotation: 0 });
            } else if (isAve) {
                roads.push({ col: c, row: r, kind: 'straight-v', rotation: 0 });
            } else if (isStreet) {
                roads.push({ col: c, row: r, kind: 'straight-h', rotation: Math.PI / 2 });
            }
        }
    }
    return roads;
})();

const ROAD_SET = new Set(ROAD_CONFIG.map(r => `${r.col},${r.row}`));
export function isRoad(col: number, row: number): boolean {
    return ROAD_SET.has(`${col},${row}`);
}

// -----------------------------------------------------------------------------
// Buildings — each mapped to a distinct Kenney GLB. Keeps the original fields
// (id/name/type/mechanic/minLevel/color) so the overlay click + lock logic in
// Building3D is unchanged; adds model/scale/rotation for the GLTF renderer.
// -----------------------------------------------------------------------------
export interface BuildingConfig {
    id: string;
    name: string;
    type: 'interactive' | 'decorative';
    mechanic?: string;
    col: number;
    row: number;
    color: string;       // accent color used for the floating label border / lock
    minLevel?: number;
    model: string;       // path under /assets/models
    scale?: number;
    rotation?: number;
    feature?: 'smokestacks'; // optional procedural add-on
}

const BSCALE = 1.4; // default building scale to fill a block

export const BUILDING_CONFIG: BuildingConfig[] = [
    // --- Interactive (9) ---
    { id: 'house',        name: 'Your House',      type: 'interactive', mechanic: 'house',      col: 3,  row: 6,  color: '#f43f5e', minLevel: 1, model: 'houses/building-type-a.glb',     scale: 1.6 },
    { id: 'bank',         name: 'Bank',            type: 'interactive', mechanic: 'bank',       col: 10, row: 6,  color: '#3b82f6', minLevel: 1, model: 'buildings/building-d.glb',        scale: BSCALE },
    { id: 'stock_market', name: 'Stock Market',    type: 'interactive', mechanic: 'stocks',     col: 18, row: 6,  color: '#22c55e', minLevel: 3, model: 'buildings/building-skyscraper-a.glb', scale: 1.3 },
    { id: 'job_center',   name: 'Job Center',      type: 'interactive', mechanic: 'job',        col: 26, row: 6,  color: '#eab308', minLevel: 1, model: 'buildings/building-g.glb',        scale: BSCALE },
    { id: 'shop',         name: 'City Mall',       type: 'interactive', mechanic: 'shop',       col: 3,  row: 11, color: '#ec4899', minLevel: 4, model: 'buildings/building-e.glb',        scale: 1.5 },
    { id: 'quiz',         name: 'Quiz Hall',       type: 'interactive', mechanic: 'quiz',       col: 10, row: 11, color: '#a855f7', minLevel: 2, model: 'buildings/building-h.glb',        scale: BSCALE },
    { id: 'business',     name: 'Business Center', type: 'interactive', mechanic: 'business',   col: 18, row: 11, color: '#f97316', minLevel: 6, model: 'buildings/building-skyscraper-b.glb', scale: 1.3 },
    { id: 'advisor',      name: 'AI Advisor',      type: 'interactive', mechanic: 'advisor',    col: 26, row: 11, color: '#06b6d4', minLevel: 5, model: 'buildings/building-skyscraper-c.glb', scale: 1.3 },
    { id: 'dealership',   name: 'Car Dealership',  type: 'interactive', mechanic: 'dealership', col: 3,  row: 17, color: '#14b8a6', minLevel: 3, model: 'buildings/building-j.glb',        scale: 1.3 },

    // --- Decorative buildings ---
    { id: 'hospital',   name: 'Hospital',     type: 'decorative', col: 26, row: 17, color: '#ef4444', model: 'buildings/building-c.glb',       scale: BSCALE },
    { id: 'factory',    name: 'Factory',      type: 'decorative', col: 3,  row: 23, color: '#64748b', model: 'buildings/building-i.glb',       scale: BSCALE, feature: 'smokestacks' },
    { id: 'school',     name: 'School',       type: 'decorative', col: 10, row: 23, color: '#f59e0b', model: 'buildings/building-f.glb',       scale: BSCALE },
    { id: 'apartments', name: 'Apartments',   type: 'decorative', col: 18, row: 23, color: '#0ea5e9', model: 'buildings/building-skyscraper-d.glb', scale: 1.3 },
    { id: 'cafe',       name: 'Cafe',         type: 'decorative', col: 26, row: 23, color: '#8b5cf6', model: 'buildings/building-b.glb',       scale: BSCALE },
];

// -----------------------------------------------------------------------------
// Decorative props & landmarks (procedural + kit cars). Placed by grid cell.
// -----------------------------------------------------------------------------
export type PropType =
    | 'ferriswheel' | 'lighthouse' | 'fountain' | 'statue'
    | 'boat' | 'streetlight' | 'bench' | 'park-plaza';

export interface PropConfig {
    type: PropType;
    col: number;
    row: number;
    rotation?: number;
    scale?: number;
}

export const PROPS_CONFIG: PropConfig[] = [
    // Central plaza: statue + fountains (block center 10,17)
    { type: 'statue',   col: 10, row: 17 },
    { type: 'fountain', col: 9,  row: 16 },
    { type: 'fountain', col: 11, row: 18 },
    { type: 'bench',    col: 9,  row: 18, rotation: Math.PI / 4 },
    { type: 'bench',    col: 11, row: 16, rotation: -Math.PI / 4 },

    // Amusement park (block center 18,17)
    { type: 'park-plaza', col: 18, row: 17 },
    { type: 'ferriswheel', col: 18, row: 17 },

    // Lighthouse on the northern island
    { type: 'lighthouse', col: 14, row: 0 },

    // Boats bobbing in the sea
    { type: 'boat', col: 5,  row: 2, rotation: 0.3 },
    { type: 'boat', col: 22, row: 1, rotation: -0.6 },
    { type: 'boat', col: 9,  row: 3, rotation: 1.2 },

    // Street lights along the main avenues (every few tiles)
    ...[(5), (9), (13), (17), (21), (25)].map(r => ({ type: 'streetlight' as const, col: 5, row: r })),
    ...[(5), (9), (13), (17), (21), (25)].map(r => ({ type: 'streetlight' as const, col: 23, row: r })),
];

// Parked cars along the roadside (kit GLBs). col/row is the road cell; offset nudges to curb.
export interface CarConfig { model: string; col: number; row: number; rotation: number; }
export const CARS_CONFIG: CarConfig[] = [
    { model: 'cars/sedan.glb',  col: 6,  row: 5,  rotation: 0 },
    { model: 'cars/suv.glb',    col: 6,  row: 11, rotation: 0 },
    { model: 'cars/taxi.glb',   col: 14, row: 9,  rotation: 0 },
    { model: 'cars/van.glb',    col: 14, row: 17, rotation: 0 },
    { model: 'cars/police.glb', col: 22, row: 7,  rotation: 0 },
    { model: 'cars/sedan-sports.glb', col: 22, row: 19, rotation: 0 },
    { model: 'cars/delivery.glb', col: 8, row: 8, rotation: Math.PI / 2 },
    { model: 'cars/suv-luxury.glb', col: 18, row: 14, rotation: Math.PI / 2 },
];

// Driving cars that loop along an avenue (animated in Props)
export interface DrivingCar { model: string; axis: 'v' | 'h'; lane: number; speed: number; offset: number; }
export const DRIVING_CARS: DrivingCar[] = [
    { model: 'cars/sedan.glb', axis: 'v', lane: 14, speed: 2.2, offset: 0 },
    { model: 'cars/taxi.glb',  axis: 'v', lane: 14, speed: 2.0, offset: 12 },
    { model: 'cars/suv.glb',   axis: 'h', lane: 14, speed: 1.8, offset: 6 },
    { model: 'cars/van.glb',   axis: 'h', lane: 20, speed: 1.6, offset: 18 },
];

// -----------------------------------------------------------------------------
// Greenery — trees scattered on empty land (kit tree GLBs), avoiding roads,
// buildings, water and reserved plazas.
// -----------------------------------------------------------------------------
export interface TreeSpot { col: number; row: number; model: string; scale: number; }
export const GREENERY_CONFIG: TreeSpot[] = (() => {
    const spots: TreeSpot[] = [];
    const occupied = new Set<string>();

    for (const t of ROAD_CONFIG) occupied.add(`${t.col},${t.row}`);
    for (const b of BUILDING_CONFIG) {
        for (let dc = -1; dc <= 1; dc++)
            for (let dr = -1; dr <= 1; dr++)
                occupied.add(`${b.col + dc},${b.row + dr}`);
    }
    for (const p of PROPS_CONFIG) occupied.add(`${p.col},${p.row}`);

    const models = ['houses/tree-large.glb', 'houses/tree-small.glb'];
    for (let c = 0; c < MAP_W; c++) {
        for (let r = CITY_TOP_ROW; r < MAP_H; r++) {
            if (occupied.has(`${c},${r}`)) continue;
            if (isRoad(c, r) || !isLand(c, r)) continue;
            const hash = (c * 31 + r * 17) % 100;
            if (hash < 38) {
                const model = models[(c + r) % models.length];
                const scale = 1.6 + (hash % 10) / 12; // 1.6 – 2.4
                spots.push({ col: c, row: r, model, scale });
            }
        }
    }
    return spots;
})();
