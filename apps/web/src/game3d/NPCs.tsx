import { useMemo } from 'react';
import * as THREE from 'three';
import { ROAD_CONFIG, isRoad, gridToWorld, IDLE_SPOTS } from './config';
import { leftOffset, PEDESTRIAN_HALF_WIDTH, NPC_SCALE } from './traffic';
import Crowd, { CrowdSlot, mergeParts, PlacePerson } from './Crowd';

// Lightweight pedestrians that wander the road network tile-by-tile.
//
// They pass through each other and through traffic, and never stop: an agent that
// waits for a tile to clear can end up waiting forever, and a frozen crowd looks
// far worse than an occasional overlap. Opposing headings still sit on opposite
// sides of the road, so most passing goes unnoticed.

// Fifteen walking the roads, twenty-five standing about on the grass. The
// standing ones are generated in config.ts from the building layout rather than
// hand-placed, so they cannot drift onto a road or into the sea when the map
// changes.
const NPC_COUNT = 15;

const SHIRTS = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#ec4899', '#14b8a6', '#f97316'];
const PANTS = ['#334155', '#3b5b86', '#1f2430', '#a08a5f', '#6d2f3c'];
const SKINS = ['#fde4c8', '#f5c6a0', '#d1976a', '#a86a3d', '#8d5a3b', '#5f3b22'];
const HAIRS = ['#6b4226', '#1f2937', '#eab308', '#9ca3af', '#dc2626'];

// Deterministic pseudo-random from an integer seed
function rand(seed: number): number {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
}

const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Blocky Roblox-proportioned body shared by walkers and idlers. A person is
// sized to stand exactly as tall as a car (NPC_SCALE), so they all share a scale.
const LEGS = mergeParts([
    [[0.13, 0.32, 0.14], [-0.09, 0.2, 0]],
    [[0.13, 0.32, 0.14], [0.09, 0.2, 0]],
]);
const TORSO_AND_ARMS = mergeParts([
    [[0.34, 0.4, 0.2], [0, 0.56, 0]],
    [[0.11, 0.36, 0.14], [-0.235, 0.56, 0]],
    [[0.11, 0.36, 0.14], [0.235, 0.56, 0]],
]);
const HEAD = mergeParts([[[0.26, 0.24, 0.24], [0, 0.95, 0]]]);
const EYES = mergeParts([
    [[0.035, 0.05, 0.01], [-0.06, 0.97, 0.125]],
    [[0.035, 0.05, 0.01], [0.06, 0.97, 0.125]],
]);
const HAIR = mergeParts([[[0.28, 0.08, 0.26], [0, 1.09, -0.01]]]);

const CLOTH = new THREE.MeshStandardMaterial();
const HAIR_MATERIAL = new THREE.MeshStandardMaterial({ roughness: 0.9 });
const EYE_MATERIAL = new THREE.MeshBasicMaterial({ color: '#1e293b' });

type Walker = ReturnType<typeof makeWalker>;

function makeWalker(index: number) {
    // Spread the starting tiles out across the network.
    const start = Math.floor(rand(index * 9 + 8) * ROAD_CONFIG.length);
    let tile = ROAD_CONFIG[start];
    let dir: [number, number] = [0, 1];
    for (let i = 0; i < ROAD_CONFIG.length; i++) {
        const cand = ROAD_CONFIG[(start + i) % ROAD_CONFIG.length];
        const valid = DIRS.filter(([dc, dr]) => isRoad(cand.col + dc, cand.row + dr));
        if (valid.length === 0) continue;
        // The heading has to face actual road or the agent can never take its
        // first step and sits frozen forever.
        tile = cand;
        dir = valid[index % valid.length];
        break;
    }
    return {
        col: tile.col,
        row: tile.row,
        dir,
        t: rand(index * 9 + 10),
        speed: 0.55 + rand(index * 4 + 5) * 0.5, // tiles per second
    };
}

function stepWalker(w: Walker, dt: number) {
    w.t += dt * w.speed;

    while (w.t >= 1) {
        const next = { col: w.col + w.dir[0], row: w.row + w.dir[1] };

        // Facing something that isn't road (map edge): turn now rather than
        // stalling against it forever.
        if (!isRoad(next.col, next.row)) {
            const open = DIRS.filter(([dc, dr]) => isRoad(w.col + dc, w.row + dr));
            if (open.length === 0) {
                // Nothing connected. This used to pin `t` at 1 and break,
                // which froze the walker permanently — every frame re-entered
                // the same branch and bailed straight back out. Reversing
                // always leaves somewhere to go, because they walked in from
                // behind.
                w.dir = [-w.dir[0], -w.dir[1]];
                w.t = 0;
                break;
            }
            w.dir = open[Math.floor(Math.random() * open.length)];
            continue;
        }

        w.t -= 1;
        w.col = next.col;
        w.row = next.row;

        // Pick the next heading with equal probability across every road
        // that isn't a reversal. Previously straight-on carried a 65% bias,
        // which made the crowd flow in lanes instead of milling about.
        const options = DIRS.filter(([dc, dr]) =>
            !(dc === -w.dir[0] && dr === -w.dir[1]) && isRoad(w.col + dc, w.row + dr));
        if (options.length > 0) {
            w.dir = options[Math.floor(Math.random() * options.length)];
        } else {
            w.dir = [-w.dir[0], -w.dir[1]]; // dead end — turn around
        }
    }
}

export default function NPCs() {
    const walkers = useMemo(() => Array.from({ length: NPC_COUNT }, (_, i) => makeWalker(i)), []);

    // Walkers first, then the idle bystanders standing about on the grass near
    // buildings, each with the colours their old seed gave them.
    const slots = useMemo<CrowdSlot[]>(() => {
        const pick = (list: string[], walkerSlot: number, idleSlot: number) => [
            ...walkers.map((_, i) => list[Math.floor(rand(i * 4 + walkerSlot) * list.length)]),
            ...IDLE_SPOTS.map((_, i) => list[Math.floor(rand(i * 8 + idleSlot) * list.length)]),
        ];
        return [
            { geometry: LEGS, material: CLOTH, colors: pick(PANTS, 2, 62), castShadow: true },
            { geometry: TORSO_AND_ARMS, material: CLOTH, colors: pick(SHIRTS, 1, 61), castShadow: true },
            { geometry: HEAD, material: CLOTH, colors: pick(SKINS, 3, 63), castShadow: true },
            { geometry: HAIR, material: HAIR_MATERIAL, colors: pick(HAIRS, 4, 64) },
            { geometry: EYES, material: EYE_MATERIAL },
        ];
    }, [walkers]);

    const place: PlacePerson = (i, d, t, dt) => {
        d.scale.setScalar(NPC_SCALE);

        if (i >= NPC_COUNT) {
            const index = i - NPC_COUNT;
            const spot = IDLE_SPOTS[index];
            const [x, z] = gridToWorld(spot.col, spot.row);
            d.position.set(x, 0, z);
            // subtle idle sway
            d.rotation.set(0, spot.rot + Math.sin(t * 0.7 + index) * 0.12, 0);
            return;
        }

        const w = walkers[i];
        stepWalker(w, dt);
        const [x1, z1] = gridToWorld(w.col, w.row);
        const [x2, z2] = gridToWorld(w.col + w.dir[0], w.row + w.dir[1]);
        // Offset perpendicular to travel, so the two directions walk on opposite
        // sides of the road.
        const [offX, offZ] = leftOffset(w.dir, PEDESTRIAN_HALF_WIDTH);
        const px = x1 + (x2 - x1) * w.t + offX;
        const pz = z1 + (z2 - z1) * w.t + offZ;
        d.position.set(px, Math.abs(Math.sin((w.t + i) * Math.PI * 4)) * 0.04, pz);
        d.rotation.set(0, Math.atan2(x2 - x1, z2 - z1), 0);
    };

    return <Crowd count={NPC_COUNT + IDLE_SPOTS.length} slots={slots} place={place} />;
}
