import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ROAD_CONFIG, isRoad, gridToWorld } from './config';

// Lightweight pedestrians that wander the road network tile-by-tile.
// Purely decorative: no interaction, no collision with the player.

const NPC_COUNT = 16;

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
        lateral: (rand(index * 4 + 6) - 0.5) * 0.5,        // sidewalk-ish offset
        scale: 0.72 + rand(index * 4 + 7) * 0.16,
    }), [index]);

    // Mutable walk state (not React state — updated every frame)
    const walk = useRef((() => {
        const tile = ROAD_CONFIG[Math.floor(rand(index * 9 + 8) * ROAD_CONFIG.length)];
        const dir = DIRS[Math.floor(rand(index * 9 + 9) * DIRS.length)];
        return { col: tile.col, row: tile.row, dir, t: rand(index * 9 + 10) };
    })());

    useFrame((_, dt) => {
        const w = walk.current;
        w.t += dt * look.speed;

        while (w.t >= 1) {
            w.t -= 1;
            // Arrive at next tile
            w.col += w.dir[0];
            w.row += w.dir[1];
            // Choose the next direction: keep straight if possible, otherwise
            // turn onto any connected road; never reverse unless dead end.
            const options = DIRS.filter(([dc, dr]) =>
                !(dc === -w.dir[0] && dr === -w.dir[1]) && isRoad(w.col + dc, w.row + dr));
            if (options.length > 0) {
                const straight = options.find(([dc, dr]) => dc === w.dir[0] && dr === w.dir[1]);
                const turnRoll = Math.random();
                w.dir = straight && turnRoll < 0.65
                    ? straight
                    : options[Math.floor(Math.random() * options.length)];
            } else {
                w.dir = [-w.dir[0], -w.dir[1]]; // dead end — turn around
            }
        }

        if (!groupRef.current) return;
        const [x1, z1] = gridToWorld(w.col, w.row);
        const [x2, z2] = gridToWorld(w.col + w.dir[0], w.row + w.dir[1]);
        // Lateral offset perpendicular to travel direction (sidewalk feel)
        const px = x1 + (x2 - x1) * w.t - w.dir[1] * look.lateral;
        const pz = z1 + (z2 - z1) * w.t + w.dir[0] * look.lateral;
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

// Idle bystanders chatting near landmarks
const IDLE_SPOTS: { col: number; row: number; rot: number }[] = [
    { col: 24, row: 18, rot: 2.2 },   // plaza
    { col: 23, row: 20, rot: -0.7 },  // plaza
    { col: 8,  row: 13, rot: 1.2 },   // near mall
    { col: 17, row: 9,  rot: -2.4 },  // near bank
    { col: 25, row: 9,  rot: 0.4 },   // near job center
];

function IdleNPC({ spot, index }: { spot: typeof IDLE_SPOTS[number]; index: number }) {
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
        <group ref={ref} position={[x, 0, z]} scale={0.78}>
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
