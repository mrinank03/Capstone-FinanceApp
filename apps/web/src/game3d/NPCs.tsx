import { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ROAD_CONFIG, isRoad, gridToWorld } from './config';
import { claimLane, releaseLane, releaseAll, lanesFor, LANE_OFFSETS } from './traffic';

// Lightweight pedestrians that wander the road network tile-by-tile.
//
// They reserve a lane of each tile through the shared traffic model, so
// pedestrians and cars never overlap, and oncoming traffic uses the opposite
// lanes so nothing can deadlock head-on. Pedestrians ignore the traffic lights
// (they cross freely); only vehicles obey them. The player is exempt from all of
// it by design and walks straight through the crowd.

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
        // 0.536-0.655, averaging 0.596. Sized against the cars rather than the
        // tile grid: the avatar model is 1.32 tall at scale 1, so this puts a
        // pedestrian at 0.786 units against a 0.652-tall car — the 0.83 height
        // ratio a real person has beside a real car. The previous 0.72-0.88 made
        // people tower over the traffic at a ratio of 0.62.
        scale: 0.536 + rand(index * 4 + 7) * 0.119,
    }), [index]);

    const agentId = `npc-${index}`;

    // Mutable walk state (not React state — updated every frame)
    const walk = useRef((() => {
        // Spread the starting tiles out; if the pick is taken, walk the list
        // until a free one turns up so two NPCs never spawn on top of each other.
        // The heading has to face an actual road, otherwise the agent can never
        // take its first step and sits frozen forever.
        const start = Math.floor(rand(index * 9 + 8) * ROAD_CONFIG.length);
        let tile = ROAD_CONFIG[start];
        let dir: [number, number] = [0, 1];
        let lane = 0;
        for (let i = 0; i < ROAD_CONFIG.length; i++) {
            const cand = ROAD_CONFIG[(start + i) % ROAD_CONFIG.length];
            const valid = DIRS.filter(([dc, dr]) => isRoad(cand.col + dc, cand.row + dr));
            if (valid.length === 0) continue;
            const d = valid[index % valid.length];
            const lanes = lanesFor(d);
            const l = lanes[index % lanes.length];
            if (claimLane(cand.col, cand.row, l, agentId)) {
                tile = cand; dir = d; lane = l;
                break;
            }
        }
        return { col: tile.col, row: tile.row, dir, lane, t: rand(index * 9 + 10) };
    })());

    // Hand the lane back when this NPC goes away, so it doesn't stay blocked.
    useEffect(() => () => releaseAll(agentId), [agentId]);

    useFrame((_, dt) => {
        const w = walk.current;
        w.t += dt * look.speed;

        while (w.t >= 1) {
            const from = { col: w.col, row: w.row, lane: w.lane };
            const next = { col: w.col + w.dir[0], row: w.row + w.dir[1] };

            // Facing something that isn't road (map edge): turn now rather than
            // stalling against it forever.
            if (!isRoad(next.col, next.row)) {
                const open = DIRS.filter(([dc, dr]) => isRoad(w.col + dc, w.row + dr));
                if (open.length === 0) { w.t = 1; break; }
                w.dir = open[Math.floor(Math.random() * open.length)];
                continue;
            }

            // Take either lane on our side of the road; if both are occupied,
            // hold at the end of this tile rather than walking through anyone.
            const lanes = lanesFor(w.dir);
            let got = -1;
            for (const l of lanes) {
                if (claimLane(next.col, next.row, l, agentId)) { got = l; break; }
            }
            if (got < 0) { w.t = 1; break; }

            w.t -= 1;
            w.col = next.col;
            w.row = next.row;
            w.lane = got;
            releaseLane(from.col, from.row, from.lane, agentId);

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
        // Lateral offset perpendicular to travel direction (sidewalk feel)
        // Sit in the reserved lane: offset perpendicular to travel by that
        // lane's distance across the road.
        const off = LANE_OFFSETS[w.lane];
        const px = x1 + (x2 - x1) * w.t - w.dir[1] * off;
        const pz = z1 + (z2 - z1) * w.t + w.dir[0] * off;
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
