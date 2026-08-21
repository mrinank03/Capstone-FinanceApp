import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BEACH_PEOPLE_CONFIG, BeachSpot } from './config';
import { NPC_SCALE } from './traffic';

// People on the beach — same blocky body NPCs.tsx uses for the crowd, minus
// the shirt and pants: bare skin for the torso/arms, a bright swim colour for
// the legs instead. Standing only, with the same gentle idle sway
// IdleNPC (NPCs.tsx) uses, since these are just as static — nobody here is
// walking a route, they're on a towel-less patch of sand enjoying the view.

const SWIM_COLORS = ['#0ea5e9', '#f43f5e', '#facc15', '#22c55e', '#f97316', '#a855f7', '#14b8a6', '#ec4899'];
const SKINS = ['#fde4c8', '#f5c6a0', '#d1976a', '#a86a3d', '#8d5a3b', '#5f3b22'];
const HAIRS = ['#6b4226', '#1f2937', '#eab308', '#9ca3af', '#dc2626'];

function rand(seed: number): number {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
}

function BeachBody({ look }: { look: { swim: string; skin: string; hair: string } }) {
    return (
        <group>
            {/* Legs / swim bottoms */}
            <mesh position={[-0.09, 0.2, 0]} castShadow>
                <boxGeometry args={[0.13, 0.32, 0.14]} />
                <meshStandardMaterial color={look.swim} />
            </mesh>
            <mesh position={[0.09, 0.2, 0]} castShadow>
                <boxGeometry args={[0.13, 0.32, 0.14]} />
                <meshStandardMaterial color={look.swim} />
            </mesh>
            {/* Bare torso */}
            <mesh position={[0, 0.56, 0]} castShadow>
                <boxGeometry args={[0.34, 0.4, 0.2]} />
                <meshStandardMaterial color={look.skin} />
            </mesh>
            {/* Bare arms */}
            <mesh position={[-0.235, 0.56, 0]} castShadow>
                <boxGeometry args={[0.11, 0.36, 0.14]} />
                <meshStandardMaterial color={look.skin} />
            </mesh>
            <mesh position={[0.235, 0.56, 0]} castShadow>
                <boxGeometry args={[0.11, 0.36, 0.14]} />
                <meshStandardMaterial color={look.skin} />
            </mesh>
            {/* Blocky head */}
            <mesh position={[0, 0.95, 0]} castShadow>
                <boxGeometry args={[0.26, 0.24, 0.24]} />
                <meshStandardMaterial color={look.skin} />
            </mesh>
            {/* Sunglasses, in place of NPCBody's plain eyes */}
            <mesh position={[0, 0.97, 0.125]}>
                <boxGeometry args={[0.22, 0.05, 0.02]} />
                <meshStandardMaterial color="#0f172a" roughness={0.2} metalness={0.4} />
            </mesh>
            {/* Hair slab */}
            <mesh position={[0, 1.09, -0.01]}>
                <boxGeometry args={[0.28, 0.08, 0.26]} />
                <meshStandardMaterial color={look.hair} roughness={0.9} />
            </mesh>
        </group>
    );
}

function Beachgoer({ spot, index }: { spot: BeachSpot; index: number }) {
    const ref = useRef<THREE.Group>(null);
    const look = useMemo(() => ({
        swim: SWIM_COLORS[Math.floor(rand(index * 6 + 81) * SWIM_COLORS.length)],
        skin: SKINS[Math.floor(rand(index * 6 + 82) * SKINS.length)],
        hair: HAIRS[Math.floor(rand(index * 6 + 83) * HAIRS.length)],
    }), [index]);

    useFrame(({ clock }) => {
        if (ref.current) {
            // Same subtle idle sway as IdleNPC (NPCs.tsx) — enough life that
            // a whole beach of statues doesn't read as frozen.
            ref.current.rotation.y = spot.rot + Math.sin(clock.getElapsedTime() * 0.6 + index) * 0.1;
        }
    });

    return (
        <group ref={ref} position={[spot.x, 0, spot.z]} scale={NPC_SCALE}>
            <BeachBody look={look} />
        </group>
    );
}

export default function BeachPeople() {
    return (
        <group>
            {BEACH_PEOPLE_CONFIG.map((s, i) => <Beachgoer key={i} spot={s} index={i} />)}
        </group>
    );
}
