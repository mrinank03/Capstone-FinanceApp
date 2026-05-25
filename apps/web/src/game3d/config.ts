export const BUILDING_CONFIG = [
    // Interactive buildings (Spaced out along the new grid)
    { id: 'bank', name: 'Bank', type: 'interactive', mechanic: 'bank', col: 4, row: 4, color: '#3b82f6', minLevel: 1, objUrl: '/assets/building-j.obj' },
    { id: 'job_center', name: 'Job Center', type: 'interactive', mechanic: 'job', col: 10, row: 4, color: '#eab308', minLevel: 1, objUrl: '/assets/building-m.obj' },
    { id: 'stock_market', name: 'Stock Market', type: 'interactive', mechanic: 'stocks', col: 16, row: 4, color: '#22c55e', minLevel: 3, objUrl: '/assets/building-n.obj' },
    { id: 'quiz', name: 'Quiz Hall', type: 'interactive', mechanic: 'quiz', col: 4, row: 10, color: '#a855f7', minLevel: 2, objUrl: '/assets/building-j.obj' },
    { id: 'shop', name: 'City Mall', type: 'interactive', mechanic: 'shop', col: 16, row: 10, color: '#ec4899', minLevel: 4, objUrl: '/assets/building-m.obj' },
    { id: 'advisor', name: 'AI Advisor', type: 'interactive', mechanic: 'advisor', col: 4, row: 16, color: '#06b6d4', minLevel: 5, objUrl: '/assets/building-n.obj' },
    { id: 'house', name: 'Your House', type: 'interactive', mechanic: 'house', col: 10, row: 16, color: '#f43f5e', minLevel: 1, objUrl: '/assets/building-j.obj' },
    { id: 'business', name: 'Business Center', type: 'interactive', mechanic: 'business', col: 16, row: 16, color: '#f97316', minLevel: 6, objUrl: '/assets/building-m.obj' },
    
    // Decorative buildings (Scattered around)
    { id: 'park', name: 'Central Park', type: 'decorative', col: 10, row: 10, color: '#10b981', objUrl: '/assets/building-n.obj' }, // Center piece
    { id: 'cafe', name: 'Cafe', type: 'decorative', col: 7, row: 7, color: '#8b5cf6', objUrl: '/assets/building-j.obj' },
    { id: 'hospital', name: 'Hospital', type: 'decorative', col: 13, row: 7, color: '#ef4444', objUrl: '/assets/building-m.obj' },
    { id: 'school', name: 'School', type: 'decorative', col: 7, row: 13, color: '#f59e0b', objUrl: '/assets/building-n.obj' },
    { id: 'police', name: 'Police Station', type: 'decorative', col: 13, row: 13, color: '#3b82f6', objUrl: '/assets/building-j.obj' },
    { id: 'factory', name: 'Factory', type: 'decorative', col: 4, row: 7, color: '#64748b', objUrl: '/assets/building-m.obj' },
    { id: 'apartments', name: 'Apartments', type: 'decorative', col: 16, row: 7, color: '#0ea5e9', objUrl: '/assets/building-n.obj' },
    { id: 'stadium', name: 'Stadium', type: 'decorative', col: 10, row: 13, color: '#84cc16', objUrl: '/assets/building-j.obj' }
];

export const MAP_SIZE = 20;
export const TILE_SIZE = 2; // Size of each grid cell in 3D units

// Generate a grid of roads, skipping spaces occupied by buildings
export const ROAD_CONFIG = (() => {
    const roads = [];
    
    // Define main avenues and streets matching the new spread out layout
    const avenues = [4, 10, 16]; // vertical roads
    const streets = [4, 10, 16]; // horizontal roads

    for (let c = 0; c <= MAP_SIZE; c++) {
        for (let r = 0; r <= MAP_SIZE; r++) {
            const isAvenue = avenues.includes(c);
            const isStreet = streets.includes(r);
            
            // Check if there's a building here
            const hasBuilding = BUILDING_CONFIG.some(b => b.col === c && b.row === r);
            
            if ((isAvenue || isStreet) && !hasBuilding) {
                // It's an intersection
                if (isAvenue && isStreet) {
                    roads.push({ col: c, row: r, url: '/assets/roadtri.obj', rotation: 0 });
                } 
                // Horizontal street
                else if (isStreet) {
                    roads.push({ col: c, row: r, url: '/assets/road1.obj', rotation: Math.PI / 2 });
                } 
                // Vertical avenue
                else {
                    roads.push({ col: c, row: r, url: '/assets/road1.obj', rotation: 0 });
                }
            }
        }
    }
    return roads;
})();
