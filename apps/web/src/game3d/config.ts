export const MAP_SIZE = 20;
export const TILE_SIZE = 2; // Size of each grid cell in 3D units

// Roads run at columns/rows: 3, 10, 17
// Buildings are placed in the BLOCKS between roads, never on a road tile
export const BUILDING_CONFIG = [
    // Interactive buildings — placed in the center of each city block
    { id: 'bank',         name: 'Bank',            type: 'interactive', mechanic: 'bank',     col: 6,  row: 6,  color: '#3b82f6', minLevel: 1, objUrl: '/assets/building-j.obj' },
    { id: 'job_center',   name: 'Job Center',      type: 'interactive', mechanic: 'job',      col: 13, row: 6,  color: '#eab308', minLevel: 1, objUrl: '/assets/building-m.obj' },
    { id: 'stock_market', name: 'Stock Market',    type: 'interactive', mechanic: 'stocks',   col: 6,  row: 13, color: '#22c55e', minLevel: 3, objUrl: '/assets/building-n.obj' },
    { id: 'quiz',         name: 'Quiz Hall',       type: 'interactive', mechanic: 'quiz',     col: 13, row: 13, color: '#a855f7', minLevel: 2, objUrl: '/assets/building-j.obj' },
    { id: 'shop',         name: 'City Mall',       type: 'interactive', mechanic: 'shop',     col: 1,  row: 6,  color: '#ec4899', minLevel: 4, objUrl: '/assets/building-m.obj' },
    { id: 'advisor',      name: 'AI Advisor',      type: 'interactive', mechanic: 'advisor',  col: 19, row: 6,  color: '#06b6d4', minLevel: 5, objUrl: '/assets/building-n.obj' },
    { id: 'house',        name: 'Your House',      type: 'interactive', mechanic: 'house',    col: 1,  row: 13, color: '#f43f5e', minLevel: 1, objUrl: '/assets/building-j.obj' },
    { id: 'business',     name: 'Business Center', type: 'interactive', mechanic: 'business', col: 19, row: 13, color: '#f97316', minLevel: 6, objUrl: '/assets/building-m.obj' },
    { id: 'dealership',   name: 'Car Dealership',  type: 'interactive', mechanic: 'dealership', col: 10, row: 19, color: '#14b8a6', minLevel: 3, objUrl: '/assets/building-n.obj' },

    // Decorative buildings — fill remaining blocks
    { id: 'park',       name: 'Central Park',    type: 'decorative', col: 10, row: 1,  color: '#10b981', objUrl: '/assets/building-n.obj' },
    { id: 'cafe',       name: 'Cafe',            type: 'decorative', col: 6,  row: 1,  color: '#8b5cf6', objUrl: '/assets/building-j.obj' },
    { id: 'hospital',   name: 'Hospital',        type: 'decorative', col: 13, row: 1,  color: '#ef4444', objUrl: '/assets/building-m.obj' },
    { id: 'school',     name: 'School',          type: 'decorative', col: 6,  row: 19, color: '#f59e0b', objUrl: '/assets/building-n.obj' },
    { id: 'police',     name: 'Police Station',  type: 'decorative', col: 13, row: 19, color: '#3b82f6', objUrl: '/assets/building-j.obj' },
    { id: 'factory',    name: 'Factory',         type: 'decorative', col: 1,  row: 1,  color: '#64748b', objUrl: '/assets/building-m.obj' },
    { id: 'apartments', name: 'Apartments',      type: 'decorative', col: 19, row: 1,  color: '#0ea5e9', objUrl: '/assets/building-n.obj' },
    { id: 'stadium',    name: 'Stadium',         type: 'decorative', col: 1,  row: 19, color: '#84cc16', objUrl: '/assets/building-j.obj' },
];

// Road layout — two main arteries crossing the map forming a + shape
// Vertical road at col=3, col=10, col=17
// Horizontal road at row=3, row=10, row=17
const ROAD_COLS = [3, 10, 17];
const ROAD_ROWS = [3, 10, 17];

export const ROAD_CONFIG = (() => {
    const roads: { col: number; row: number; url: string; rotation: number }[] = [];

    for (let c = 0; c <= MAP_SIZE; c++) {
        for (let r = 0; r <= MAP_SIZE; r++) {
            const isRoadCol = ROAD_COLS.includes(c);
            const isRoadRow = ROAD_ROWS.includes(r);

            if (isRoadCol && isRoadRow) {
                // Intersection
                roads.push({ col: c, row: r, url: '/assets/roadtri.obj', rotation: 0 });
            } else if (isRoadCol) {
                // Vertical avenue
                roads.push({ col: c, row: r, url: '/assets/road1.obj', rotation: 0 });
            } else if (isRoadRow) {
                // Horizontal street
                roads.push({ col: c, row: r, url: '/assets/road1.obj', rotation: Math.PI / 2 });
            }
        }
    }
    return roads;
})();

// Greenery spots — trees and bushes placed in empty spaces
export const GREENERY_CONFIG = (() => {
    const spots: { col: number; row: number; type: 'tree' | 'bush' | 'flower'; scale: number }[] = [];
    const occupied = new Set<string>();

    // Mark road tiles
    for (const r of ROAD_CONFIG) occupied.add(`${r.col},${r.row}`);
    // Mark building tiles (and a 1-tile buffer around them)
    for (const b of BUILDING_CONFIG) {
        for (let dc = -1; dc <= 1; dc++) {
            for (let dr = -1; dr <= 1; dr++) {
                occupied.add(`${b.col + dc},${b.row + dr}`);
            }
        }
    }

    // Scatter greenery in empty spots
    const types: Array<'tree' | 'bush' | 'flower'> = ['tree', 'bush', 'flower'];
    for (let c = 0; c <= MAP_SIZE; c++) {
        for (let r = 0; r <= MAP_SIZE; r++) {
            if (occupied.has(`${c},${r}`)) continue;
            // Use a deterministic "random" based on position
            const hash = (c * 31 + r * 17) % 100;
            if (hash < 25) { // ~25% chance
                const typeIdx = (c + r) % 3;
                const scale = 0.5 + (hash % 10) / 20; // 0.5 – 0.95
                spots.push({ col: c, row: r, type: types[typeIdx], scale });
            }
        }
    }
    return spots;
})();
