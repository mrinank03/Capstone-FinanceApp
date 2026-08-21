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

import { ROAD_WIDTH, RING_ROAD_WIDTH } from './traffic';

export const TILE_SIZE = 1;
/**
 * Blank land kept outside the city grid, in tiles.
 *
 * The ring road runs through it. Without a margin there is nowhere for an outer
 * road to go — the outermost buildings already sit against the coast — so the
 * map grew by this much on every side and the authored city coordinates are
 * shifted into the middle of it. Everything below is written in the original
 * city coordinates and offset once, here, rather than renumbering 33 buildings
 * and every prop by hand.
 */
export const CITY_MARGIN = 9;

export const MAP_W = 42 + 2 * CITY_MARGIN; // columns (0..MAP_W-1)
export const MAP_H = 38 + 2 * CITY_MARGIN; // rows    (0..MAP_H-1)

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
export const AVENUE_COLS = [6, 13, 20, 27, 34].map((c) => c + CITY_MARGIN); // north-south roads
export const STREET_ROWS = [10, 16, 22, 28, 34].map((r) => r + CITY_MARGIN); // east-west roads
export const CITY_TOP_ROW = 5;            // first land row of the city
const BRIDGE_COL = 20 + CITY_MARGIN;

export type RoadKind = 'straight-v' | 'straight-h' | 'cross' | 'bridge' | 'crossing-v' | 'crossing-h';
export interface RoadTile {
    col: number;
    row: number;
    kind: RoadKind;
    rotation: number;
    /** Ring road: a dual carriageway, drawn wider than a city street. */
    wide?: boolean;
}

// -----------------------------------------------------------------------------
// Island zones — retained as empty sets; see the note below.
// -----------------------------------------------------------------------------
/**
 * The lighthouse island and its bridge are gone.
 *
 * They sat north of the city across open water, reachable only by a bridge that
 * was deliberately not walkable — so the whole thing was scenery you could see
 * and never visit, and the bridge left road running out past the coast at
 * z = -18.5. Kept as empty arrays rather than deleted so the helpers below and
 * their callers keep working unchanged.
 */
export const ISLAND_COLS: number[] = [];
export const ISLAND_ROWS: number[] = [];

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

/**
 * Ring road — a rectangle enclosing the whole city.
 *
 * Sits in the margin outside the outermost avenues and streets, far enough from
 * them that the two carriageways never merge into one wide band, and far enough
 * from the coast that the 3-unit surface stays on land.
 */
export const RING_COLS = [8, MAP_W - 9];
export const RING_ROWS = [12, MAP_H - 6];

/**
 * The ring is a dual carriageway: two lanes each way rather than one.
 *
 * Its surface is wider than a city street's accordingly — see RING_ROAD_WIDTH in
 * traffic.ts — so it needs 2 tiles of clearance either side instead of 1, which
 * is why it sits further in from the map edge than the old single-lane ring did.
 */
export function isRingTile(col: number, row: number): boolean {
    const [l, r] = RING_COLS;
    const [t, b] = RING_ROWS;
    const onVertical = (col === l || col === r) && row >= t && row <= b;
    const onHorizontal = (row === t || row === b) && col >= l && col <= r;
    return onVertical || onHorizontal;
}

export const ROAD_CONFIG: RoadTile[] = (() => {
    const roads: RoadTile[] = [];
    // The grid stops at the ring. It used to run the full width and height of
    // the map, which left every avenue and street poking out past the ring as a
    // stub that petered out at the coast — most visibly at the four corners.
    //
    // The one exception is the bridge column, which carries on north to meet the
    // bridge; without it the bridge would end in open grass.
    const [gridLeft, gridRight] = RING_COLS;
    const [gridTop, gridBottom] = RING_ROWS;

    for (let c = 0; c < MAP_W; c++) {
        for (let r = CITY_TOP_ROW; r < MAP_H; r++) {
            // Nothing runs outside the ring any more. The bridge approach used
            // to be carved out as an exception here; with the island gone there
            // is nothing north of the ring to approach.
            if (c < gridLeft || c > gridRight || r < gridTop || r > gridBottom) continue;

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

    // Ring road. Laid after the grid so its junctions with the avenues and
    // streets it crosses replace those tiles rather than doubling up on them.
    const placed = new Set(roads.map((t) => `${t.col},${t.row}`));
    const [ringLeft, ringRight] = RING_COLS;
    const [ringTop, ringBottom] = RING_ROWS;

    const put = (col: number, row: number, kind: RoadKind, rotation: number) => {
        const key = `${col},${row}`;
        if (placed.has(key)) {
            // Already a grid road here: promote it to a junction, since the ring
            // now meets it.
            const existing = roads.find((t) => t.col === col && t.row === row)!;
            existing.kind = 'cross';
            existing.rotation = 0;
            existing.wide = true;
            return;
        }
        placed.add(key);
        roads.push({ col, row, kind, rotation, wide: true });
    };

    for (let r = ringTop; r <= ringBottom; r++) {
        const corner = r === ringTop || r === ringBottom;
        const meets = STREET_ROWS.includes(r);
        put(ringLeft, r, corner || meets ? 'cross' : 'straight-v', 0);
        put(ringRight, r, corner || meets ? 'cross' : 'straight-v', 0);
    }
    for (let c = ringLeft; c <= ringRight; c++) {
        const corner = c === ringLeft || c === ringRight;
        const meets = AVENUE_COLS.includes(c);
        put(c, ringTop, corner || meets ? 'cross' : 'straight-h', Math.PI / 2);
        put(c, ringBottom, corner || meets ? 'cross' : 'straight-h', Math.PI / 2);
    }

    return roads;
})();

const ROAD_SET = new Set(ROAD_CONFIG.map(r => `${r.col},${r.row}`));
export function isRoad(col: number, row: number): boolean {
    return ROAD_SET.has(`${col},${row}`);
}

/**
 * Is this tile under tarmac?
 *
 * A road tile's surface is ROAD_WIDTH (3) across but only one tile long, so it
 * spreads sideways and not lengthways: a north-south road covers the tile either
 * side of it, an east-west road covers the tile above and below, and a junction
 * covers all eight neighbours.
 *
 * This used to test all four neighbours regardless of the road's direction,
 * which claimed a tile beyond each road's *end* as tarmac when nothing was drawn
 * there. Since walkability is derived from this, the player could drive a full
 * tile off the end of a road and out onto the grass.
 */
const TARMAC_SET: Set<string> = (() => {
    const covered = new Set<string>();
    for (const t of ROAD_CONFIG) {
        covered.add(`${t.col},${t.row}`);
        if (t.kind === 'bridge') continue;

        const junction = t.kind === 'cross';
        const alongX = t.kind === 'straight-h' || t.kind === 'crossing-h';

        // A tile counts as tarmac only when it is *entirely* covered, because
        // walkability is derived from this and a half-covered tile lets the
        // player walk off the edge of the surface.
        //
        // A tile one out spans 0.5..1.5 from the road centre, so it needs a
        // half-width of at least 1.5: both the 3-unit street and the 4-unit ring
        // clear that, and neither reaches far enough to claim the tile after it
        // (which would need a half-width of 2.5). So the reach is one either way,
        // and the ring's extra width is shoulder rather than walkable lane.
        const reach = 1;

        // Spread across the direction of travel only.
        const spreadX = junction || !alongX ? reach : 0;
        const spreadZ = junction || alongX ? reach : 0;

        for (let dc = -spreadX; dc <= spreadX; dc++)
            for (let dr = -spreadZ; dr <= spreadZ; dr++)
                covered.add(`${t.col + dc},${t.row + dr}`);
    }
    return covered;
})();

export function isUnderRoad(col: number, row: number): boolean {
    return TARMAC_SET.has(`${col},${row}`);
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
    /**
     * Extra height, applied on top of the fitted scale.
     *
     * Footprint is capped by the plot, so a landmark that wants to read as
     * bigger has to grow upward rather than outward. 1 leaves it alone.
     */
    heightScale?: number;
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

const BUILDINGS_RAW: BuildingConfig[] = [
    // ---- Interactive (9) ----
    { id: 'house',        name: 'Your House',      type: 'interactive', mechanic: 'house',      col: 31, row: 7,  color: '#f43f5e', minLevel: 1, model: 'houses/building-type-a.glb',          scale: 1.6, tagline: 'Home Sweet Home',          extra: 'yard' },
    { id: 'quiz',         name: 'Quiz Hall',       type: 'interactive', mechanic: 'quiz',       col: 10, row: 7,  color: '#a855f7', minLevel: 2, model: 'buildings/building-h.glb',            scale: B,   tagline: 'Learn. Play. Win.',        signText: 'QUIZ',   extra: 'gradcap' },
    { id: 'bank',         name: 'Bank',            type: 'interactive', mechanic: 'bank',       col: 17, row: 7,  color: '#3b82f6', minLevel: 1, model: 'buildings/building-d.glb',            scale: B,   tagline: 'Save. Loan. Grow.',        signText: 'BANK',   extra: 'portico' },
    { id: 'job_center',   name: 'Job Center',      type: 'interactive', mechanic: 'job',        col: 24, row: 7,  color: '#eab308', minLevel: 1, model: 'buildings/building-g.glb',            scale: B,   tagline: 'Find Jobs. Earn Money.',   signText: 'JOBS' },
    { id: 'dealership',   name: 'Car Dealership',  type: 'interactive', mechanic: 'dealership', col: 3,  row: 13, color: '#14b8a6', minLevel: 3, model: 'buildings/building-j.glb',            scale: T,   tagline: 'Ride in Style.',           signText: 'AUTO' },
    { id: 'shop',         name: 'City Mall',       type: 'interactive', mechanic: 'shop',       col: 10, row: 13, color: '#ec4899', minLevel: 4, model: 'buildings/building-e.glb',            scale: 3.0, heightScale: 2.0, tagline: 'Shop. Spend. Enjoy.',      signText: 'MALL',   extra: 'awning' },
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
/** Authored in city coordinates; shifted into the padded map. */
export const BUILDING_CONFIG: BuildingConfig[] = BUILDINGS_RAW.map((b) => ({
    ...b,
    col: b.col + CITY_MARGIN,
    row: b.row + CITY_MARGIN,
}));


// -----------------------------------------------------------------------------
// Decorative props & landmarks
// -----------------------------------------------------------------------------
export type PropType =
    | 'ferriswheel' | 'lighthouse' | 'fountain' | 'statue'
    | 'boat' | 'streetlight' | 'bench' | 'park-plaza'
    | 'stall' | 'busstop' | 'hydrant' | 'mailbox' | 'crates' | 'planter' | 'gas-pump' | 'mcdonalds';

export interface PropConfig { type: PropType; col: number; row: number; rotation?: number; scale?: number; }

const PROPS_RAW: PropConfig[] = [
    // Amusement park (block 3,7)
    { type: 'park-plaza',  col: 3, row: 7 },
    { type: 'ferriswheel', col: 3, row: 7 },
    { type: 'bench', col: 1, row: 8, rotation: Math.PI / 4 },

    // Block 24,19 — was the central plaza (statue + fountains + benches), now
    // a fast-food stand with a roadside golden-arches sign.
    { type: 'mcdonalds', col: 24, row: 19, rotation: Math.PI },

    // Block 24,25 — was a park-plaza + fountain + bench, now a petrol pump
    { type: 'gas-pump', col: 24, row: 25 },


    // Boats used to sit out here when this band was open sea. It's the ring's
    // guaranteed-land clearance now (see COAST_CLEARANCE in the land-mask
    // section), so a boat here would be marooned on grass — removed rather
    // than moved, since LAND_SET no longer puts water anywhere near these
    // coordinates.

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

/**
 * Street furniture, minus anything the widened carriageway now covers.
 *
 * Benches and lamps were hand-placed against the old 2-unit road. At 3 units the
 * kerbside tiles are tarmac, so those props ended up standing in traffic; they
 * are dropped rather than nudged, because shifting them outward would push them
 * into the yards and footpaths they were positioned against.
 */
export const PROPS_CONFIG: PropConfig[] = PROPS_RAW
    .map((p) => ({ ...p, col: p.col + CITY_MARGIN, row: p.row + CITY_MARGIN }))
    .filter((p) => !isUnderRoad(p.col, p.row));


// Parked cars along the roadside (kit GLBs)
export interface CarConfig { model: string; col: number; row: number; rotation: number; }

/**
 * Kept only so the asset preloader still knows which car models to fetch.
 *
 * These used to be parked cars standing on fixed tiles. A city where a third of
 * the vehicles never move reads as broken rather than calm, so every one of them
 * now drives — see DRIVING_CARS below, which starts each of these models from
 * roughly where it used to be parked.
 */
export const CARS_CONFIG: CarConfig[] = [];

// Driving cars.
//
// Every car in the city is in this list: there are no parked ones. `lane` is the
// column (axis 'v') or row (axis 'h') the car starts hunting along, and `offset`
// staggers where along it each one begins so they do not all set off from the
// same edge. Neither is binding after the first junction — cars turn freely from
// there, so the pair is a seed rather than a route.
export interface DrivingCar { model: string; axis: 'v' | 'h'; lane: number; speed: number; offset: number; }
const DRIVING_CARS_RAW: DrivingCar[] = [
    { model: 'cars/sedan.glb',         axis: 'v', lane: 20, speed: 2.4, offset: 0 },
    { model: 'cars/taxi.glb',          axis: 'v', lane: 13, speed: 2.0, offset: 14 },
    { model: 'cars/suv.glb',           axis: 'v', lane: 27, speed: 2.2, offset: 8 },
    { model: 'cars/van.glb',           axis: 'h', lane: 16, speed: 1.8, offset: 6 },
    { model: 'cars/delivery.glb',      axis: 'h', lane: 28, speed: 1.6, offset: 20 },

    // Formerly parked, now in traffic. Seeded near where each used to stand so
    // the spread across the map is unchanged.
    { model: 'cars/police.glb',        axis: 'v', lane: 27, speed: 2.6, offset: 9 },
    { model: 'cars/sedan-sports.glb',  axis: 'v', lane: 27, speed: 2.8, offset: 26 },
    { model: 'cars/suv-luxury.glb',    axis: 'h', lane: 22, speed: 2.1, offset: 24 },
    { model: 'cars/truck.glb',         axis: 'h', lane: 22, speed: 1.4, offset: 4 },
    { model: 'cars/garbage-truck.glb', axis: 'v', lane: 34, speed: 1.3, offset: 20 },
    { model: 'cars/sedan.glb',         axis: 'h', lane: 8,  speed: 2.3, offset: 6 },
    { model: 'cars/suv.glb',           axis: 'h', lane: 14, speed: 1.9, offset: 6 },
    { model: 'cars/taxi.glb',          axis: 'v', lane: 13, speed: 2.5, offset: 12 },
    { model: 'cars/van.glb',           axis: 'h', lane: 24, speed: 1.7, offset: 20 },
    { model: 'cars/delivery.glb',      axis: 'v', lane: 12, speed: 2.0, offset: 16 },

    // Filling the city out to 25. Speeds are deliberately spread: a column of
    // cars all moving at one pace reads as a conveyor belt rather than traffic.
    { model: 'cars/sedan-sports.glb',  axis: 'h', lane: 12, speed: 2.9, offset: 30 },
    { model: 'cars/police.glb',        axis: 'h', lane: 20, speed: 2.7, offset: 12 },
    { model: 'cars/suv.glb',           axis: 'v', lane: 6,  speed: 2.1, offset: 22 },
    { model: 'cars/sedan.glb',         axis: 'v', lane: 31, speed: 2.5, offset: 4 },
    { model: 'cars/taxi.glb',          axis: 'h', lane: 32, speed: 2.2, offset: 26 },
    { model: 'cars/truck.glb',         axis: 'v', lane: 24, speed: 1.5, offset: 30 },
    { model: 'cars/van.glb',           axis: 'v', lane: 17, speed: 1.9, offset: 18 },
    { model: 'cars/suv-luxury.glb',    axis: 'v', lane: 9,  speed: 2.3, offset: 10 },
    { model: 'cars/delivery.glb',      axis: 'h', lane: 10, speed: 1.7, offset: 14 },
    { model: 'cars/garbage-truck.glb', axis: 'h', lane: 26, speed: 1.2, offset: 34 },
];
export const DRIVING_CARS: DrivingCar[] = DRIVING_CARS_RAW.map((c) => ({
    ...c,
    lane: c.lane + CITY_MARGIN,
    offset: c.offset + CITY_MARGIN,
}));

// -----------------------------------------------------------------------------
// Land mask — an irregular coastline a few tiles beyond the ring road.
//
// Replaces the dense forest that used to fill the whole margin (see the old
// FOREST_CONFIG, removed): everything inside the ring plus COAST_CLEARANCE
// tiles stays solid ground, so the ring's own carriageway — and its extra
// shoulder width, see RING_ROAD_WIDTH in traffic.ts — never ends up on sand
// or in water. Past that, land erodes to water over COAST_EROSION_DEPTH
// tiles, jittered per-tile by deterministic noise so the shore reads as a
// real ragged coastline rather than a perfect rounded rectangle traced at a
// fixed distance from the ring. Roads, building footprints and props are
// protected everywhere, not just near the ring, so nothing standing on the
// map can ever be carved out from under itself.
// -----------------------------------------------------------------------------
function tileHash(col: number, row: number): number {
    const x = Math.sin(col * 91.7 + row * 47.3) * 43758.5453;
    return x - Math.floor(x);
}

/** Tiles beyond the ring guaranteed solid ground — the ring's shoulder + beach. */
export const COAST_CLEARANCE = 3;
/** Tiles over which that guaranteed ground eroded away to open water. */
export const COAST_EROSION_DEPTH = 6;

const LAND_SET: Set<string> = (() => {
    const land = new Set<string>();
    const protectedTiles = new Set<string>();

    for (const t of ROAD_CONFIG) protectedTiles.add(`${t.col},${t.row}`);
    for (const b of BUILDING_CONFIG)
        for (let dc = -1; dc <= 1; dc++)
            for (let dr = -1; dr <= 1; dr++)
                protectedTiles.add(`${b.col + dc},${b.row + dr}`);
    for (const p of PROPS_CONFIG)
        for (let dc = -1; dc <= 1; dc++)
            for (let dr = -1; dr <= 1; dr++)
                protectedTiles.add(`${p.col + dc},${p.row + dr}`);

    const [ringLeft, ringRight] = RING_COLS;
    const [ringTop, ringBottom] = RING_ROWS;

    for (let c = 0; c < MAP_W; c++) {
        for (let r = 0; r < MAP_H; r++) {
            if (protectedTiles.has(`${c},${r}`)) { land.add(`${c},${r}`); continue; }

            // Euclidean, not axis-aligned: combining the two clamped axis
            // distances with hypot rounds the corners of the ring's rectangle
            // into a natural curve instead of carving a coastline with four
            // right angles in it.
            const dx = Math.max(0, ringLeft - COAST_CLEARANCE - c, c - (ringRight + COAST_CLEARANCE));
            const dz = Math.max(0, ringTop - COAST_CLEARANCE - r, r - (ringBottom + COAST_CLEARANCE));
            const beyond = Math.hypot(dx, dz);
            if (beyond <= 0) { land.add(`${c},${r}`); continue; }

            const erosion = beyond / COAST_EROSION_DEPTH + (tileHash(c, r) - 0.5) * 0.6;
            if (erosion < 1) land.add(`${c},${r}`);
        }
    }
    return land;
})();

// -----------------------------------------------------------------------------
// Walkability — the player is confined to the road / path network.
// -----------------------------------------------------------------------------
/**
 * The buildable plot a tile sits in.
 *
 * Blocks are bounded by the road surfaces around them, not by the road tiles:
 * the carriageway is ROAD_WIDTH across, so it eats 1.5 units either side of its
 * centre line and the free rectangle is what is left between those edges.
 *
 * Returned in world units, centred on the plot rather than on the tile the
 * building happens to be registered at — the two are rarely the same, because
 * the avenues are 7 columns apart while buildings sit on whole tiles, so a
 * building placed "in the middle" is usually half a tile off.
 */
const ROAD_HALF_WIDTH = 1.5;

export interface Plot { cx: number; cz: number; w: number; d: number; }

const ROAD_COLUMNS: number[] = (() => {
    const cols = new Set<number>();
    for (const t of ROAD_CONFIG) {
        if (t.kind === 'straight-v' || t.kind === 'crossing-v' || t.kind === 'cross') cols.add(t.col);
    }
    return [...cols].sort((a, b) => a - b);
})();

const ROAD_ROWS: number[] = (() => {
    const rows = new Set<number>();
    for (const t of ROAD_CONFIG) {
        if (t.kind === 'straight-h' || t.kind === 'crossing-h' || t.kind === 'cross') rows.add(t.row);
    }
    return [...rows].sort((a, b) => a - b);
})();

/** Edges of the gap between the nearest roads either side of `v`. */
function span(v: number, lines: number[], worldOf: (n: number) => number): [number, number] {
    let lo = -Infinity;
    let hi = Infinity;
    for (const line of lines) {
        if (line < v) lo = Math.max(lo, worldOf(line) + ROAD_HALF_WIDTH);
        else if (line > v) hi = Math.min(hi, worldOf(line) - ROAD_HALF_WIDTH);
    }
    // A plot on the outside of the grid has no road beyond it. Fall back to a
    // block's worth of room so edge buildings are not treated as unbounded.
    const FALLBACK = 4;
    if (lo === -Infinity) lo = hi - FALLBACK;
    if (hi === Infinity) hi = lo + FALLBACK;
    return [lo, hi];
}

export function plotFor(col: number, row: number): Plot {
    const [x0, x1] = span(col, ROAD_COLUMNS, (c) => gridToWorld(c, 0)[0]);
    const [z0, z1] = span(row, ROAD_ROWS, (r) => gridToWorld(0, r)[1]);
    return { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 };
}

export function isWalkable(col: number, row: number): boolean {
    if (col < 0 || col >= MAP_W || row < 0 || row >= MAP_H) return false;
    // The player is restricted to the road network, but "the road" is the grey
    // surface they can see, not the single tile it is registered on. The
    // carriageway spans several units on a 1-unit grid, so the tarmac reaches a
    // tile beyond each road tile — walking used to be pinned to the centre
    // strip, which felt like an invisible kerb down the middle of an empty road.
    //
    // isUnderRoad only claims a tile it covers completely, so this can never let
    // the player off the edge of the surface.
    return isRoad(col, row) || isUnderRoad(col, row);
}
export function isWalkableWorld(x: number, z: number): boolean {
    const [c, r] = worldToGrid(x, z);
    return isWalkable(c, r);
}

/**
 * Extra verge a car may drive onto beyond the painted tarmac, in world units.
 * Purely a collision allowance — Road3D still draws exactly ROAD_WIDTH /
 * RING_ROAD_WIDTH, so this never shows up as anything visually wider.
 */
export const DRIVE_SHOULDER = 0.5;

/**
 * Extra allowance specifically on the ring road's *outer* edge — the side
 * facing the beach, not the city — on top of DRIVE_SHOULDER. Lets a car
 * follow the coastline the whole way round without ever technically leaving
 * "the road" as far as collision is concerned, while the ring still looks
 * exactly ROAD_WIDTH/RING_ROAD_WIDTH wide. The inner edge (facing the city
 * grid) only gets the ordinary DRIVE_SHOULDER, same as every other road.
 */
export const RING_OUTER_SHOULDER = 2.5;

/**
 * Is this exact world position within driving distance of a road's real
 * surface?
 *
 * isWalkable/isUnderRoad work in whole tiles — rounding a position to its
 * nearest tile is plenty precise for where a pedestrian's feet land, but it
 * can't express "half a unit," since anywhere that rounds into a tile gets
 * that whole tile, not a half-unit sliver of it. This checks each road
 * tile's real rectangle in continuous space instead, which is what makes a
 * fraction of a unit a meaningful distance rather than something the
 * rounding throws away.
 *
 * The expansion is asymmetric for ring tiles: RING_OUTER_SHOULDER only
 * applies on whichever side of the tile actually faces away from the ring
 * rectangle (found by checking which of the four ring boundary lines —
 * RING_COLS/RING_ROWS — the tile sits on; every ring tile, corners and
 * mid-span alike, sits on at least one by construction). Every other side of
 * every road, ring included, gets the flat DRIVE_SHOULDER.
 *
 * A handful of car-lengths' worth of linear scan over ROAD_CONFIG, twice a
 * frame, only while the one local vehicle is actually moving — orders of
 * magnitude too small a workload to be worth a spatial index over.
 */
export function isDrivableWorld(x: number, z: number): boolean {
    if (isWalkableWorld(x, z)) return true;
    const [ringLeft, ringRight] = RING_COLS;
    const [ringTop, ringBottom] = RING_ROWS;

    for (const t of ROAD_CONFIG) {
        if (t.kind === 'bridge') continue;
        const [cx, cz] = gridToWorld(t.col, t.row);
        const junction = t.kind === 'cross';
        const alongX = t.kind === 'straight-h' || t.kind === 'crossing-h';
        const halfWidth = (t.wide ? RING_ROAD_WIDTH : ROAD_WIDTH) / 2 + DRIVE_SHOULDER;
        const halfLength = 0.5; // a tile is 1 unit along the direction of travel

        let xMin = cx - (junction ? halfWidth : (alongX ? halfLength : halfWidth));
        let xMax = cx + (junction ? halfWidth : (alongX ? halfLength : halfWidth));
        let zMin = cz - (junction ? halfWidth : (alongX ? halfWidth : halfLength));
        let zMax = cz + (junction ? halfWidth : (alongX ? halfWidth : halfLength));

        if (t.wide) {
            if (t.col === ringLeft) xMin -= RING_OUTER_SHOULDER;
            if (t.col === ringRight) xMax += RING_OUTER_SHOULDER;
            if (t.row === ringTop) zMin -= RING_OUTER_SHOULDER;
            if (t.row === ringBottom) zMax += RING_OUTER_SHOULDER;
        }

        if (x >= xMin && x <= xMax && z >= zMin && z <= zMax) return true;
    }
    return false;
}

// Nearest road tile to a grid cell — used by the HUD Teleport feature so the
// player always lands on the walkable network next to the chosen building.
export function nearestRoadTile(col: number, row: number): [number, number] {
    let best: [number, number] = [col, row];
    let bestDist = Infinity;
    for (const t of ROAD_CONFIG) {
        // Teleport must never strand the player on a tile they cannot walk off.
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
            if (isUnderRoad(c, r) || !isLand(c, r)) continue;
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


// -----------------------------------------------------------------------------
// Idle bystanders — people standing about on the grass near buildings.
//
// Generated rather than hand-placed: hand-written coordinates drift the moment
// the map changes, and several of the original five had ended up on tiles that
// were no longer grass. This picks tiles that are demonstrably land, not road,
// not under a building or prop, and within a couple of tiles of a building, so
// the crowd gathers where there is something to gather around.
// -----------------------------------------------------------------------------
export interface IdleSpot { col: number; row: number; rot: number; }

export const IDLE_NPC_COUNT = 25;

export const IDLE_SPOTS: IdleSpot[] = (() => {
    const occupied = new Set<string>();
    for (const t of ROAD_CONFIG) occupied.add(`${t.col},${t.row}`);
    for (const b of BUILDING_CONFIG) {
        for (let dc = -1; dc <= 1; dc++)
            for (let dr = -1; dr <= 1; dr++)
                occupied.add(`${b.col + dc},${b.row + dr}`);
    }
    for (const p of PROPS_CONFIG) occupied.add(`${p.col},${p.row}`);
    for (const g of GREENERY_CONFIG) occupied.add(`${g.col},${g.row}`);

    // Candidate tiles: free grass within NEAR_RADIUS of any building.
    const NEAR_RADIUS = 3;
    const candidates: { col: number; row: number; key: number }[] = [];
    const seen = new Set<string>();

    for (const b of BUILDING_CONFIG) {
        for (let dc = -NEAR_RADIUS; dc <= NEAR_RADIUS; dc++) {
            for (let dr = -NEAR_RADIUS; dr <= NEAR_RADIUS; dr++) {
                const c = b.col + dc;
                const r = b.row + dr;
                const key = `${c},${r}`;
                if (seen.has(key)) continue;
                seen.add(key);
                if (c < 0 || r < 0 || c >= MAP_W || r >= MAP_H) continue;
                if (occupied.has(key)) continue;
                if (isUnderRoad(c, r) || !isLand(c, r)) continue;
                // Deterministic ordering key, so the same tiles are chosen every
                // load and nobody teleports between sessions.
                candidates.push({ col: c, row: r, key: (c * 73856093) ^ (r * 19349663) });
            }
        }
    }

    candidates.sort((a, b) => (a.key >>> 0) - (b.key >>> 0));

    // Spread them out: taking the first N of a sorted list clusters them, so
    // skip through the candidates at a stride instead.
    const spots: IdleSpot[] = [];
    if (candidates.length === 0) return spots;

    const stride = Math.max(1, Math.floor(candidates.length / IDLE_NPC_COUNT));
    for (let i = 0; spots.length < IDLE_NPC_COUNT && i < candidates.length; i += stride) {
        const t = candidates[i];
        // Face a direction derived from position rather than at random, so the
        // crowd is not all staring the same way.
        spots.push({ col: t.col, row: t.row, rot: ((t.col * 7 + t.row * 13) % 63) / 10 - 3.1 });
    }

    // If stride overshot, top up from whatever is left unused.
    for (let i = 0; spots.length < IDLE_NPC_COUNT && i < candidates.length; i++) {
        const t = candidates[i];
        if (spots.some((s) => s.col === t.col && s.row === t.row)) continue;
        spots.push({ col: t.col, row: t.row, rot: ((t.col * 7 + t.row * 13) % 63) / 10 - 3.1 });
    }

    return spots;
})();

// -----------------------------------------------------------------------------
// Palm trees — scattered on the grass beyond the ring road, between the
// guaranteed-solid clearance and the sandy fringe right at the waterline (see
// LAND_SET above). Procedural rather than a kit model: the kit ships no palm,
// and building one from primitives is how the removed woodland (FOREST_CONFIG)
// did it too — see PalmTrees.tsx for the trunk + frond-fan render.
// -----------------------------------------------------------------------------
export interface PalmSpot { x: number; z: number; rot: number; lean: number; scale: number; }

export const PALM_CONFIG: PalmSpot[] = (() => {
    const palms: PalmSpot[] = [];
    const [ringLeft, ringRight] = RING_COLS;
    const [ringTop, ringBottom] = RING_ROWS;

    // Same "does this tile touch water" test Terrain.tsx uses to pick sand
    // over grass — palms belong on the grass, not planted in the sand.
    const coastal = (c: number, r: number) =>
        [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => !isLand(c + dc, r + dr));

    for (let c = 0; c < MAP_W; c++) {
        for (let r = 0; r < MAP_H; r++) {
            const outsideRing = c < ringLeft || c > ringRight || r < ringTop || r > ringBottom;
            if (!outsideRing) continue;
            if (!isLand(c, r) || isUnderRoad(c, r) || coastal(c, r)) continue;

            // Sparse: a scattered handful, not a plantation.
            if (tileHash(c, r) > 0.16) continue;

            const [x, z] = gridToWorld(c, r);
            const jx = (tileHash(c * 3 + 1, r * 5 + 1) - 0.5) * 0.6;
            const jz = (tileHash(c * 7 + 2, r * 11 + 2) - 0.5) * 0.6;
            palms.push({
                x: x + jx,
                z: z + jz,
                rot: tileHash(c * 13, r * 17) * Math.PI * 2,
                // A slight permanent lean reads as windswept; dead-straight
                // palms look planted rather than wild.
                lean: (tileHash(c * 19, r * 23) - 0.5) * 0.35,
                scale: 0.85 + tileHash(c * 29, r * 31) * 0.5,
            });
        }
    }
    return palms;
})();

// -----------------------------------------------------------------------------
// Beachgoers — the opposite tile filter from PALM_CONFIG: this wants the sand
// itself (coastal tiles), not the grass behind it. See BeachPeople.tsx for
// the render.
// -----------------------------------------------------------------------------
export interface BeachSpot { x: number; z: number; rot: number; }

export const BEACH_PEOPLE_CONFIG: BeachSpot[] = (() => {
    const spots: BeachSpot[] = [];
    const [ringLeft, ringRight] = RING_COLS;
    const [ringTop, ringBottom] = RING_ROWS;

    const coastal = (c: number, r: number) =>
        [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => !isLand(c + dc, r + dr));

    for (let c = 0; c < MAP_W; c++) {
        for (let r = 0; r < MAP_H; r++) {
            const outsideRing = c < ringLeft || c > ringRight || r < ringTop || r > ringBottom;
            if (!outsideRing) continue;
            // Sand only — isLand and coastal (touches water), which is
            // exactly Terrain.tsx's own test for drawing sand over grass.
            if (!isLand(c, r) || isUnderRoad(c, r) || !coastal(c, r)) continue;

            // A bit denser than the palms — a beach with three people on it
            // the whole way round reads as empty, not calm.
            if (tileHash(c * 41, r * 43) > 0.32) continue;

            const [x, z] = gridToWorld(c, r);
            const jx = (tileHash(c * 3 + 5, r * 5 + 5) - 0.5) * 0.7;
            const jz = (tileHash(c * 7 + 6, r * 11 + 6) - 0.5) * 0.7;
            spots.push({
                x: x + jx,
                z: z + jz,
                rot: tileHash(c * 17 + 1, r * 19 + 1) * Math.PI * 2,
            });
        }
    }
    return spots;
})();
