// =============================================================================
// City layout configuration
//
// Kenney CC0 kits (City Kit Commercial/Suburban/Roads + Car Kit) are authored on
// a 1-unit tile footprint with the model base sitting at y=0. We use TILE_SIZE=1
// so each kit tile maps exactly to one grid cell with no scaling.
//
// Grid coordinates: col = west->east (x), row = north->south (z).
// rows 0..SEA_DEPTH-1 are the northern sea; the city is one big island.
// =============================================================================

export const TILE_SIZE = 1;
export const MAP_W = 42; // columns (0..MAP_W-1)
export const MAP_H = 38; // rows    (0..MAP_H-1)

export const MAP_SIZE = MAP_W; // legacy alias

export function gridToWorld(col: number, row: number): [number, number] {
    const x = (col - (MAP_W - 1) / 2) * TILE_SIZE;
    const z = (row - (MAP_H - 1) / 2) * TILE_SIZE;
    return [x, z];
}

export function worldToGrid(x: number, z: number): [number, number] {
    const col = Math.round(x / TILE_SIZE + (MAP_W - 1) / 2);
    const row = Math.round(z / TILE_SIZE + (MAP_H - 1) / 2);
    return [col, row];
}

// -----------------------------------------------------------------------------
// Road network — vertical avenues + horizontal streets forming a dense grid.
// -----------------------------------------------------------------------------
export const AVENUE_COLS = [6, 13, 20, 27, 34]; // north-south roads
export const STREET_ROWS = [10, 16, 22, 28, 34]; // east-west roads
export const CITY_TOP_ROW = 5;            // first land row of the city
const BRIDGE_COL = 20;

export type RoadKind = 'straight-v' | 'straight-h' | 'cross' | 'bridge' | 'crossing-v' | 'crossing-h';
export interface RoadTile { col: number; row: number; kind: RoadKind; rotation: number; }

// -----------------------------------------------------------------------------
// Water / island zones (the northern sea + lighthouse island)
// -----------------------------------------------------------------------------
export const ISLAND_COLS = [18, 19, 20, 21, 22];
export const ISLAND_ROWS = [0, 1, 2];

export function isIsland(col: number, row: number): boolean {
    return ISLAND_ROWS.includes(row) && ISLAND_COLS.includes(col);
}
export function isBridge(col: number, row: number): boolean {
    return col === BRIDGE_COL && row >= ISLAND_ROWS.length && row < CITY_TOP_ROW;
}
// Land is defined by LAND_SET (built below after roads/buildings/props so the
// coastline can be carved without touching anything important). Function
// declarations hoist, so these are safe to call once the module has loaded.
export function isLand(col: number, row: number): boolean {
    return LAND_SET.has(`${col},${row}`);
}
export function isWater(col: number, row: number): boolean {
    return !isLand(col, row) && !isBridge(col, row);
}

export const ROAD_CONFIG: RoadTile[] = (() => {
    const roads: RoadTile[] = [];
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
                // Zebra crossing on the tile just before/after each intersection
                const nearCross = STREET_ROWS.includes(r - 1) || STREET_ROWS.includes(r + 1);
                roads.push({ col: c, row: r, kind: nearCross ? 'crossing-v' : 'straight-v', rotation: 0 });
            } else if (isStreet) {
                const nearCross = AVENUE_COLS.includes(c - 1) || AVENUE_COLS.includes(c + 1);
                roads.push({ col: c, row: r, kind: nearCross ? 'crossing-h' : 'straight-h', rotation: Math.PI / 2 });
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
// Buildings — arranged into districts across a 6x6 grid of blocks.
// Block centers: cols [3,10,17,24,31,38], rows [7,13,19,25,31,36].
// -----------------------------------------------------------------------------
export interface BuildingConfig {
    id: string;
    name: string;
    type: 'interactive' | 'decorative';
    mechanic?: string;
    col: number;
    row: number;
    color: string;
    minLevel?: number;
    model: string;
    scale?: number;
    rotation?: number;
    feature?: 'smokestacks';
    tagline?: string;   // short slogan shown on the building plaque
    signText?: string;  // storefront 3D sign lettering
    extra?: 'portico' | 'ticker' | 'awning' | 'showroom' | 'antenna' | 'gradcap' | 'yard'; // identity landmark
}

// Sized to fill each block without ever reaching a road tile — a building whose
// mesh swallows the road beside it traps the player inside it, since collision
// only ever permits a step onto walkable ground.
//
// Measured clearances: the houses are the tight case at 2 tiles from the nearest
// road (so a half-footprint up to 1.5), everything else has 3 tiles (up to 2.5).
// At 2.2 the houses reach 1.43 of their 1.5 allowance, which is as large as the
// plots permit. An earlier 2.6 overflowed by a wide margin and did trap the
// player; 1.3 was then over-corrected, leaving buildings marooned in their lots.
const B = 2.2;   // default commercial scale
const T = 2.2;   // skyscraper scale
const H = 2.2;   // house scale

export const BUILDING_CONFIG: BuildingConfig[] = [
    // ---- Interactive (9) ----
    { id: 'house',        name: 'Your House',      type: 'interactive', mechanic: 'house',      col: 31, row: 7,  color: '#f43f5e', minLevel: 1, model: 'houses/building-type-a.glb',          scale: 1.6, tagline: 'Home Sweet Home',          extra: 'yard' },
    { id: 'quiz',         name: 'Quiz Hall',       type: 'interactive', mechanic: 'quiz',       col: 10, row: 7,  color: '#a855f7', minLevel: 2, model: 'buildings/building-h.glb',            scale: B,   tagline: 'Learn. Play. Win.',        signText: 'QUIZ',   extra: 'gradcap' },
    { id: 'bank',         name: 'Bank',            type: 'interactive', mechanic: 'bank',       col: 17, row: 7,  color: '#3b82f6', minLevel: 1, model: 'buildings/building-d.glb',            scale: B,   tagline: 'Save. Loan. Grow.',        signText: 'BANK',   extra: 'portico' },
    { id: 'job_center',   name: 'Job Center',      type: 'interactive', mechanic: 'job',        col: 24, row: 7,  color: '#eab308', minLevel: 1, model: 'buildings/building-g.glb',            scale: B,   tagline: 'Find Jobs. Earn Money.',   signText: 'JOBS' },
    { id: 'dealership',   name: 'Car Dealership',  type: 'interactive', mechanic: 'dealership', col: 3,  row: 13, color: '#14b8a6', minLevel: 3, model: 'buildings/building-j.glb',            scale: T,   tagline: 'Ride in Style.',           signText: 'AUTO',   extra: 'showroom' },
    { id: 'shop',         name: 'City Mall',       type: 'interactive', mechanic: 'shop',       col: 10, row: 13, color: '#ec4899', minLevel: 4, model: 'buildings/building-e.glb',            scale: 1.5, tagline: 'Shop. Spend. Enjoy.',      signText: 'MALL',   extra: 'awning' },
    { id: 'stock_market', name: 'Stock Market',    type: 'interactive', mechanic: 'stocks',     col: 17, row: 13, color: '#22c55e', minLevel: 3, model: 'buildings/building-skyscraper-a.glb', scale: T,   tagline: 'Invest. Trade. Earn.',     signText: 'STOCKS', extra: 'ticker' },
    { id: 'business',     name: 'Business Center', type: 'interactive', mechanic: 'business',   col: 24, row: 13, color: '#f97316', minLevel: 6, model: 'buildings/building-skyscraper-b.glb', scale: T,   tagline: 'Start Business. Be Boss.', signText: 'BIZ' },
    { id: 'advisor',      name: 'AI Advisor',      type: 'interactive', mechanic: 'advisor',    col: 31, row: 13, color: '#06b6d4', minLevel: 5, model: 'buildings/building-skyscraper-c.glb', scale: T,   tagline: 'Smart Money Tips.',        signText: 'AI',     extra: 'antenna' },

    // ---- Decorative — top / civic row ----
    { id: 'cafe',       name: 'Cafe',        type: 'decorative', col: 38, row: 7,  color: '#8b5cf6', model: 'buildings/building-b.glb',            scale: B },
    { id: 'apartments', name: 'Apartments',  type: 'decorative', col: 38, row: 13, color: '#0ea5e9', model: 'buildings/building-skyscraper-d.glb', scale: T },

    // ---- Midtown (row 19) ----
    { id: 'hospital',  name: 'Hospital',   type: 'decorative', col: 3,  row: 19, color: '#ef4444', model: 'buildings/building-c.glb',            scale: B },
    { id: 'office-1',  name: 'Office',     type: 'decorative', col: 10, row: 19, color: '#64748b', model: 'buildings/building-a.glb',            scale: B },
    { id: 'tower-1',   name: 'Tower',      type: 'decorative', col: 17, row: 19, color: '#64748b', model: 'buildings/building-skyscraper-e.glb', scale: T },
    { id: 'office-2',  name: 'Office',     type: 'decorative', col: 31, row: 19, color: '#64748b', model: 'buildings/building-m.glb',            scale: B },
    { id: 'office-3',  name: 'Office',     type: 'decorative', col: 38, row: 19, color: '#64748b', model: 'buildings/building-n.glb',            scale: B },

    // ---- Industrial / mixed (row 25) ----
    { id: 'factory',   name: 'Factory',    type: 'decorative', col: 3,  row: 25, color: '#64748b', model: 'buildings/building-i.glb',            scale: B, feature: 'smokestacks' },
    { id: 'warehouse', name: 'Warehouse',  type: 'decorative', col: 10, row: 25, color: '#64748b', model: 'buildings/low-detail-building-wide-a.glb', scale: B },
    { id: 'office-4',  name: 'Office',     type: 'decorative', col: 17, row: 25, color: '#64748b', model: 'buildings/building-l.glb',            scale: B },
    { id: 'house-2',   name: 'House',      type: 'decorative', col: 31, row: 25, color: '#94a3b8', model: 'houses/building-type-b.glb',          scale: H, extra: 'yard' },
    { id: 'house-3',   name: 'House',      type: 'decorative', col: 38, row: 25, color: '#94a3b8', model: 'houses/building-type-c.glb',          scale: H, extra: 'yard' },

    // ---- Residential / industrial (row 31) ----
    { id: 'depot',     name: 'Depot',      type: 'decorative', col: 3,  row: 31, color: '#64748b', model: 'buildings/low-detail-building-wide-b.glb', scale: B },
    { id: 'school',    name: 'School',     type: 'decorative', col: 10, row: 31, color: '#f59e0b', model: 'buildings/building-f.glb',            scale: B },
    { id: 'office-5',  name: 'Office',     type: 'decorative', col: 17, row: 31, color: '#64748b', model: 'buildings/building-k.glb',            scale: B },
    { id: 'house-4',   name: 'House',      type: 'decorative', col: 24, row: 31, color: '#94a3b8', model: 'houses/building-type-d.glb',          scale: H, extra: 'yard' },
    { id: 'house-5',   name: 'House',      type: 'decorative', col: 31, row: 31, color: '#94a3b8', model: 'houses/building-type-e.glb',          scale: H, extra: 'yard' },
    { id: 'house-6',   name: 'House',      type: 'decorative', col: 38, row: 31, color: '#94a3b8', model: 'houses/building-type-f.glb',          scale: H, extra: 'yard' },

    // ---- Residential bottom (row 36) ----
    { id: 'house-7',   name: 'House',      type: 'decorative', col: 3,  row: 36, color: '#94a3b8', model: 'houses/building-type-g.glb',          scale: H, extra: 'yard' },
    { id: 'house-8',   name: 'House',      type: 'decorative', col: 10, row: 36, color: '#94a3b8', model: 'houses/building-type-h.glb',          scale: H, extra: 'yard' },
    { id: 'house-9',   name: 'House',      type: 'decorative', col: 17, row: 36, color: '#94a3b8', model: 'houses/building-type-i.glb',          scale: H, extra: 'yard' },
    { id: 'house-10',  name: 'House',      type: 'decorative', col: 24, row: 36, color: '#94a3b8', model: 'houses/building-type-j.glb',          scale: H, extra: 'yard' },
    { id: 'house-11',  name: 'House',      type: 'decorative', col: 31, row: 36, color: '#94a3b8', model: 'houses/building-type-k.glb',          scale: H, extra: 'yard' },
    { id: 'house-12',  name: 'House',      type: 'decorative', col: 38, row: 36, color: '#94a3b8', model: 'houses/building-type-l.glb',          scale: H, extra: 'yard' },
];

// -----------------------------------------------------------------------------
// Decorative props & landmarks
// -----------------------------------------------------------------------------
export type PropType =
    | 'ferriswheel' | 'lighthouse' | 'fountain' | 'statue'
    | 'boat' | 'streetlight' | 'bench' | 'park-plaza'
    | 'stall' | 'busstop' | 'hydrant' | 'mailbox' | 'crates' | 'planter';

export interface PropConfig { type: PropType; col: number; row: number; rotation?: number; scale?: number; }

export const PROPS_CONFIG: PropConfig[] = [
    // Amusement park (block 3,7)
    { type: 'park-plaza',  col: 3, row: 7 },
    { type: 'ferriswheel', col: 3, row: 7 },
    { type: 'bench', col: 1, row: 8, rotation: Math.PI / 4 },

    // Central plaza (block 24,19): statue + fountains
    { type: 'statue',   col: 24, row: 19 },
    { type: 'fountain', col: 23, row: 18 },
    { type: 'fountain', col: 25, row: 20 },
    { type: 'bench',    col: 23, row: 20, rotation: Math.PI / 4 },
    { type: 'bench',    col: 25, row: 18, rotation: -Math.PI / 4 },

    // Green park (block 24,25)
    { type: 'park-plaza', col: 24, row: 25 },
    { type: 'fountain',   col: 24, row: 25 },
    { type: 'bench',      col: 23, row: 26, rotation: Math.PI / 3 },

    // Lighthouse on the island
    { type: 'lighthouse', col: 20, row: 1 },

    // Boats in the sea
    { type: 'boat', col: 10, row: 2, rotation: 0.3 },
    { type: 'boat', col: 30, row: 3, rotation: -0.6 },
    { type: 'boat', col: 15, row: 4, rotation: 1.2 },
    { type: 'boat', col: 35, row: 1, rotation: -0.2 },

    // Street lights along avenues
    ...[7, 13, 19, 25, 31].flatMap(r => [6, 27].map(c => ({ type: 'streetlight' as const, col: c - 1, row: r }))),
    ...[7, 13, 19, 25, 31].flatMap(r => [13, 34].map(c => ({ type: 'streetlight' as const, col: c + 1, row: r }))),

    // Market stalls near the plaza & mall
    { type: 'stall', col: 26, row: 18, rotation: -Math.PI / 2 },
    { type: 'stall', col: 26, row: 20, rotation: -Math.PI / 2 },
    { type: 'stall', col: 7,  row: 12, rotation: Math.PI / 2 },

    // Bus stops beside the avenues
    { type: 'busstop', col: 21, row: 11 },
    { type: 'busstop', col: 12, row: 23, rotation: Math.PI },

    // Hydrants near intersections
    { type: 'hydrant', col: 7,  row: 9 },
    { type: 'hydrant', col: 19, row: 17 },
    { type: 'hydrant', col: 28, row: 21 },
    { type: 'hydrant', col: 33, row: 15 },

    // Mailboxes in the residential district
    { type: 'mailbox', col: 29, row: 26 },
    { type: 'mailbox', col: 37, row: 32 },
    { type: 'mailbox', col: 22, row: 35 },

    // Crates & pallets at the industrial zone
    { type: 'crates', col: 5, row: 24 },
    { type: 'crates', col: 5, row: 26, rotation: 0.5 },
    { type: 'crates', col: 5, row: 30, rotation: -0.4 },
    { type: 'crates', col: 8, row: 26, rotation: 0.9 },

    // Planters along the commercial streets
    { type: 'planter', col: 15, row: 8 },
    { type: 'planter', col: 19, row: 8 },
    { type: 'planter', col: 22, row: 12 },
    { type: 'planter', col: 29, row: 12 },
];

// Parked cars along the roadside (kit GLBs)
export interface CarConfig { model: string; col: number; row: number; rotation: number; }
export const CARS_CONFIG: CarConfig[] = [
    { model: 'cars/sedan.glb',        col: 6,  row: 8,  rotation: 0 },
    { model: 'cars/suv.glb',          col: 6,  row: 14, rotation: 0 },
    { model: 'cars/taxi.glb',         col: 13, row: 12, rotation: 0 },
    { model: 'cars/van.glb',          col: 20, row: 24, rotation: 0 },
    { model: 'cars/police.glb',       col: 27, row: 9,  rotation: 0 },
    { model: 'cars/sedan-sports.glb', col: 27, row: 26, rotation: 0 },
    { model: 'cars/delivery.glb',     col: 12, row: 16, rotation: Math.PI / 2 },
    { model: 'cars/suv-luxury.glb',   col: 24, row: 22, rotation: Math.PI / 2 },
    { model: 'cars/truck.glb',        col: 4,  row: 22, rotation: Math.PI / 2 },
    { model: 'cars/garbage-truck.glb', col: 34, row: 20, rotation: 0 },
];

// Driving cars that loop along an avenue
export interface DrivingCar { model: string; axis: 'v' | 'h'; lane: number; speed: number; offset: number; }
export const DRIVING_CARS: DrivingCar[] = [
    { model: 'cars/sedan.glb', axis: 'v', lane: 20, speed: 2.4, offset: 0 },
    { model: 'cars/taxi.glb',  axis: 'v', lane: 13, speed: 2.0, offset: 14 },
    { model: 'cars/suv.glb',   axis: 'v', lane: 27, speed: 2.2, offset: 8 },
    { model: 'cars/van.glb',   axis: 'h', lane: 16, speed: 1.8, offset: 6 },
    { model: 'cars/delivery.glb', axis: 'h', lane: 28, speed: 1.6, offset: 20 },
];

// -----------------------------------------------------------------------------
// Land mask — an irregular island silhouette. Starts from the full city
// rectangle + lighthouse island, then carves coves and rounds the corners with
// deterministic noise. Tiles under roads, building footprints or props are
// protected so nothing ever ends up standing in the sea.
// -----------------------------------------------------------------------------
function tileHash(col: number, row: number): number {
    const x = Math.sin(col * 91.7 + row * 47.3) * 43758.5453;
    return x - Math.floor(x);
}

const LAND_SET: Set<string> = (() => {
    const land = new Set<string>();
    const protectedTiles = new Set<string>();

    for (const t of ROAD_CONFIG) protectedTiles.add(`${t.col},${t.row}`);
    for (const b of BUILDING_CONFIG) {
        for (let dc = -1; dc <= 1; dc++)
            for (let dr = -1; dr <= 1; dr++)
                protectedTiles.add(`${b.col + dc},${b.row + dr}`);
    }
    for (const p of PROPS_CONFIG) {
        for (let dc = -1; dc <= 1; dc++)
            for (let dr = -1; dr <= 1; dr++)
                protectedTiles.add(`${p.col + dc},${p.row + dr}`);
    }

    // Base landmass: city rectangle + lighthouse island (island never carved)
    for (let c = 0; c < MAP_W; c++)
        for (let r = CITY_TOP_ROW; r < MAP_H; r++)
            land.add(`${c},${r}`);
    for (const c of ISLAND_COLS) for (const r of ISLAND_ROWS) land.add(`${c},${r}`);

    const carvable = (c: number, r: number) =>
        r >= CITY_TOP_ROW && !protectedTiles.has(`${c},${r}`);

    // Round the city rectangle's corners
    const corners: [number, number][] = [
        [0, CITY_TOP_ROW], [MAP_W - 1, CITY_TOP_ROW], [0, MAP_H - 1], [MAP_W - 1, MAP_H - 1],
    ];
    for (const [cc, cr] of corners) {
        for (let dc = -5; dc <= 5; dc++) {
            for (let dr = -5; dr <= 5; dr++) {
                const c = cc + dc, r = cr + dr;
                if (Math.hypot(c - cc, r - cr) < 3.6 + tileHash(c, r) * 1.2 && carvable(c, r)) {
                    land.delete(`${c},${r}`);
                }
            }
        }
    }

    // Cove wobble along the outer ring, then a lighter second ring that only
    // deepens already-open coast (never creates inland holes)
    const edgeDist = (c: number, r: number) =>
        Math.min(c, MAP_W - 1 - c, r - CITY_TOP_ROW, MAP_H - 1 - r);
    for (let c = 0; c < MAP_W; c++) {
        for (let r = CITY_TOP_ROW; r < MAP_H; r++) {
            if (edgeDist(c, r) === 0 && carvable(c, r) && tileHash(c, r) < 0.34) {
                land.delete(`${c},${r}`);
            }
        }
    }
    for (let c = 0; c < MAP_W; c++) {
        for (let r = CITY_TOP_ROW; r < MAP_H; r++) {
            if (edgeDist(c, r) === 1 && carvable(c, r) && tileHash(c * 3, r * 7) < 0.18) {
                const openNeighbor = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => {
                    const k = `${c + dc},${r + dr}`;
                    const outside = c + dc < 0 || c + dc >= MAP_W || r + dr < CITY_TOP_ROW || r + dr >= MAP_H;
                    return outside || !land.has(k);
                });
                if (openNeighbor) land.delete(`${c},${r}`);
            }
        }
    }

    return land;
})();

// -----------------------------------------------------------------------------
// Walkability — the player is confined to the road / path network.
// -----------------------------------------------------------------------------
export function isWalkable(col: number, row: number): boolean {
    if (col < 0 || col >= MAP_W || row < 0 || row >= MAP_H) return false;
    // The bridge north to the lighthouse island stays in ROAD_CONFIG so Road3D
    // still draws it — the island reads as real scenery rather than floating
    // unconnected — but it is deliberately not walkable, so the island is
    // look-but-don't-visit. Checked before isRoad, which would otherwise
    // happily accept those tiles.
    if (isBridge(col, row)) return false;
    // Player is restricted to the road / path network only.
    return isRoad(col, row);
}
export function isWalkableWorld(x: number, z: number): boolean {
    const [c, r] = worldToGrid(x, z);
    return isWalkable(c, r);
}

// Nearest road tile to a grid cell — used by the HUD Teleport feature so the
// player always lands on the walkable network next to the chosen building.
export function nearestRoadTile(col: number, row: number): [number, number] {
    let best: [number, number] = [col, row];
    let bestDist = Infinity;
    for (const t of ROAD_CONFIG) {
        // Skip the lighthouse bridge: it is drawn but not walkable, so teleport
        // must never strand the player on a tile they cannot walk off.
        if (!isWalkable(t.col, t.row)) continue;
        const d = Math.abs(t.col - col) + Math.abs(t.row - row);
        if (d < bestDist) { bestDist = d; best = [t.col, t.row]; }
    }
    return best;
}

// -----------------------------------------------------------------------------
// Greenery — trees scattered on empty land, denser to fill the bigger map.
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

    // Greenery belongs to the residential blocks only. Scattering trees over
    // every spare tile made the commercial core read as parkland with offices
    // dropped into it; keeping them to the houses gives the city an actual
    // downtown-versus-suburbs distinction. Residential is identified by the
    // model path, which is how the kit separates houses from everything else.
    const RESIDENTIAL_RADIUS = 2;
    const nearHome = new Set<string>();
    for (const b of BUILDING_CONFIG) {
        if (!b.model.startsWith('houses/')) continue;
        for (let dc = -RESIDENTIAL_RADIUS; dc <= RESIDENTIAL_RADIUS; dc++) {
            for (let dr = -RESIDENTIAL_RADIUS; dr <= RESIDENTIAL_RADIUS; dr++) {
                nearHome.add(`${b.col + dc},${b.row + dr}`);
            }
        }
    }

    const models = ['houses/tree-large.glb', 'houses/tree-small.glb'];
    for (let c = 0; c < MAP_W; c++) {
        for (let r = CITY_TOP_ROW; r < MAP_H; r++) {
            if (occupied.has(`${c},${r}`)) continue;
            if (isRoad(c, r) || !isLand(c, r)) continue;
            if (!nearHome.has(`${c},${r}`)) continue;
            const hash = (c * 31 + r * 17) % 100;
            if (hash < 55) {
                const model = models[(c + r) % models.length];
                // The kit trees are 0.77 tall and only 0.21 across — nearly four
                // times taller than wide. At the old 1.6-2.35 they stood barely
                // twice a pedestrian's height, which is shrub scale, so the
                // canopy never read as foliage and they looked like posts or
                // logs stuck in the grass. Real trees are three to eight times a
                // person, and at 3.1-3.9 these reach about four, where the crown
                // is finally wide enough to register. Still under half a tile
                // across, so they never spill onto a road.
                const scale = 3.1 + (hash % 10) / 12;
                spots.push({ col: c, row: r, model, scale });
            }
        }
    }
    return spots;
})();
