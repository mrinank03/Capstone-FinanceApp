// Central GLB asset manifest + preloading.
// Models live under /apps/web/public/assets/models/{buildings,houses,roads,cars}
// and share a per-folder Textures/colormap.png atlas (resolved relative to each .glb).

import { useGLTF } from '@react-three/drei';
import { BUILDING_CONFIG, GREENERY_CONFIG, CARS_CONFIG, DRIVING_CARS } from './config';

export const MODELS_BASE = '/assets/models';

export function modelUrl(path: string): string {
    return `${MODELS_BASE}/${path}`;
}

// Road tiles used by Road3D
export const ROAD_MODELS = {
    'straight-v': 'roads/road-straight.glb',
    'straight-h': 'roads/road-straight.glb',
    'cross': 'roads/road-crossroad.glb',
    'bridge': 'roads/road-bridge.glb',
    'crossing-v': 'roads/road-crossing.glb',
    'crossing-h': 'roads/road-crossing.glb',
} as const;

// Gather every distinct GLB path the scene references so we can preload them.
const ALL_MODEL_PATHS: string[] = Array.from(new Set([
    ...BUILDING_CONFIG.map(b => b.model),
    ...GREENERY_CONFIG.map(g => g.model),
    ...CARS_CONFIG.map(c => c.model),
    ...DRIVING_CARS.map(c => c.model),
    ...Object.values(ROAD_MODELS),
    // Not driven by config.ts — this is the player's own equippable F1 car
    // (see VEHICLE_DEFS in PlayerCharacter.tsx), not a traffic vehicle. The
    // rest of the Indian-market cars added alongside it all reuse a kit
    // model DRIVING_CARS already preloads (sedan/sedan-sports/suv/suv-luxury/
    // van) except the Alto, which is a procedural body (AltoBody in
    // PlayerCharacter.tsx) rather than a GLB, so nothing to preload for it.
    'cars/race.glb',
]));

// Kick off preloading immediately (module side-effect).
export function preloadAllModels() {
    for (const p of ALL_MODEL_PATHS) {
        useGLTF.preload(modelUrl(p));
    }
}
preloadAllModels();
