import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ROAD_CONFIG, isRoad, gridToWorld, IDLE_SPOTS, IdleSpot } from './config';
import { leftOffset, PEDESTRIAN_HALF_WIDTH, NPC_SCALE } from './traffic';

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

function NPC({ index }: { index: number }) {
    const groupRef = useRef<THREE.Group>(null);

    // Stable per-NPC look + walk parameters
    const look = useMemo(() => ({
        shirt: SHIRTS[Math.floor(rand(index * 4 + 1) * SHIRTS.length)],
        pants: PANTS[Math.floor(rand(index * 4 + 2) * PANTS.length)],
        skin: SKINS[Math.floor(rand(index * 4 + 3) * SKINS.length)],
        hair: HAIRS[Math.floor(rand(index * 4 + 4) * HAIRS.length)],
        speed: 0.55 + rand(index * 4 + 5) * 0.5,           // tiles per second
        // 0.536-0.655, averaging 0.596. Sized against the cars rather than the
        // tile grid: the avatar model is 1.32 tall at scale 1, so this puts a
        // pedestrian at 0.786 units against a 0.652-tall car — the 0.83 height
        // ratio a real person has beside a real car. The previous 0.72-0.88 made
        // people tower over the traffic at a ratio of 0.62.
        // Uniform, not varied: people are specified to stand exactly as tall as
        // a car, so the old 0.536-0.655 spread would put most of the crowd off
        // that mark. Costs some crowd variety.
        scale: NPC_SCALE,
    }), [index]);

    // Mutable walk state (not React state — updated every frame)
    const walk = useRef((() => {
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
        return { col: tile.col, row: tile.row, dir, t: rand(index * 9 + 10) };
    })());

    useFrame((_, dt) => {
        const w = walk.current;
        w.t += dt * look.speed;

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

        if (!groupRef.current) return;
        const [x1, z1] = gridToWorld(w.col, w.row);
        const [x2, z2] = gridToWorld(w.col + w.dir[0], w.row + w.dir[1]);
        // Offset perpendicular to travel, so the two directions walk on opposite
        // sides of the road.
        const [offX, offZ] = leftOffset(w.dir, PEDESTRIAN_HALF_WIDTH);
        const px = x1 + (x2 - x1) * w.t + offX;
        const pz = z1 + (z2 - z1) * w.t + offZ;
        groupRef.current.position.set(px, Math.abs(Math.sin((w.t + index) * Math.PI * 4)) * 0.04, pz);
        groupRef.current.rotation.y = Math.atan2(x2 - x1, z2 - z1);
    });

    return (
        <group ref={groupRef} scale={look.scale}>
            <NPCBody look={look} />
        </group>
    );
}

// Blocky Roblox-proportioned body shared by walkers and idlers
function NPCBody({ look }: { look: { shirt: string; pants: string; skin: string; hair: string } }) {
    return (
        <group>
            {/* Legs */}
            <mesh position={[-0.09, 0.2, 0]} castShadow>
                <boxGeometry args={[0.13, 0.32, 0.14]} />
                <meshStandardMaterial color={look.pants} />
            </mesh>
            <mesh position={[0.09, 0.2, 0]} castShadow>
                <boxGeometry args={[0.13, 0.32, 0.14]} />
                <meshStandardMaterial color={look.pants} />
            </mesh>
            {/* Torso */}
            <mesh position={[0, 0.56, 0]} castShadow>
                <boxGeometry args={[0.34, 0.4, 0.2]} />
                <meshStandardMaterial color={look.shirt} />
            </mesh>
            {/* Arms */}
            <mesh position={[-0.235, 0.56, 0]} castShadow>
                <boxGeometry args={[0.11, 0.36, 0.14]} />
                <meshStandardMaterial color={look.shirt} />
            </mesh>
            <mesh position={[0.235, 0.56, 0]} castShadow>
                <boxGeometry args={[0.11, 0.36, 0.14]} />
                <meshStandardMaterial color={look.shirt} />
            </mesh>
            {/* Blocky head */}
            <mesh position={[0, 0.95, 0]} castShadow>
                <boxGeometry args={[0.26, 0.24, 0.24]} />
                <meshStandardMaterial color={look.skin} />
            </mesh>
            {/* Eyes */}
            <mesh position={[-0.06, 0.97, 0.125]}>
                <boxGeometry args={[0.035, 0.05, 0.01]} />
                <meshBasicMaterial color="#1e293b" />
            </mesh>
            <mesh position={[0.06, 0.97, 0.125]}>
                <boxGeometry args={[0.035, 0.05, 0.01]} />
                <meshBasicMaterial color="#1e293b" />
            </mesh>
            {/* Hair slab */}
            <mesh position={[0, 1.09, -0.01]}>
                <boxGeometry args={[0.28, 0.08, 0.26]} />
                <meshStandardMaterial color={look.hair} roughness={0.9} />
            </mesh>
        </group>
    );
}

// Idle bystanders standing about on the grass near buildings. Positions come
// from IDLE_SPOTS in config.ts, which derives them from the building layout.
function IdleNPC({ spot, index }: { spot: IdleSpot; index: number }) {
    const ref = useRef<THREE.Group>(null);
    const look = useMemo(() => ({
        shirt: SHIRTS[Math.floor(rand(index * 8 + 61) * SHIRTS.length)],
        pants: PANTS[Math.floor(rand(index * 8 + 62) * PANTS.length)],
        skin: SKINS[Math.floor(rand(index * 8 + 63) * SKINS.length)],
        hair: HAIRS[Math.floor(rand(index * 8 + 64) * HAIRS.length)],
    }), [index]);
    const [x, z] = gridToWorld(spot.col, spot.row);
    useFrame(({ clock }) => {
        if (ref.current) {
            // subtle idle sway
            ref.current.rotation.y = spot.rot + Math.sin(clock.getElapsedTime() * 0.7 + index) * 0.12;
        }
    });
    return (
        <group ref={ref} position={[x, 0, z]} scale={NPC_SCALE}>
            <NPCBody look={look} />
        </group>
    );
}

export default function NPCs() {
    return (
        <group>
            {Array.from({ length: NPC_COUNT }, (_, i) => <NPC key={i} index={i} />)}
            {IDLE_SPOTS.map((s, i) => <IdleNPC key={`idle-${i}`} spot={s} index={i} />)}
        </group>
    );
}
