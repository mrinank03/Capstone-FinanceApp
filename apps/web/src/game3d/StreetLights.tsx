/**
 * Street lamps, and how the city is lit at night.
 *
 * Lamps are sparse on purpose: one on a pavement corner at every other junction
 * of the avenue/street grid (a checkerboard), about a dozen across the city.
 * They stand in daylight too, unlit.
 *
 * At night, light is faked where it is cheap and real where the player is:
 *   - Every lamp and every building gets a soft additive pool of light on the
 *     ground: one InstancedMesh, one draw call.
 *   - A fixed pool of REAL_LIGHTS point lights jumps to the light sources
 *     nearest the player a few times a second, so the street around them is
 *     genuinely lit (shading on characters, cars and walls). The count never
 *     changes, so three.js never has to recompile shaders as you walk.
 *
 * Buildings themselves glow faintly at night through their own materials
 * (Building3D.tsx); this file only does their ground pools.
 */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { AVENUE_COLS, BUILDING_CONFIG, STREET_ROWS, gridToWorld, isLand, isUnderRoad, plotFor } from './config';
import { playerPosition } from './playerPosition';

const LAMP_HEIGHT = 2.4;
const ARM_LENGTH = 0.7;
const LAMP_COLOR = '#ffd08a';
const BUILDING_GLOW = '#ffb866';
/** Real point lights that follow the player around. */
const REAL_LIGHTS = 4;
const REASSIGN_EVERY = 12; // frames

interface Lamp {
    x: number;
    z: number;
    /** Rotation that points the arm at the junction. */
    yaw: number;
    /** Where the lamp head hangs, which is where its light comes from. */
    hx: number;
    hz: number;
}

/** One lamp per lit junction, on the first pavement tile off a corner. */
export const STREET_LAMPS: Lamp[] = (() => {
    const corners: [number, number][] = [[2, 2], [-2, -2], [2, -2], [-2, 2]];
    const lamps: Lamp[] = [];
    AVENUE_COLS.forEach((c, i) => {
        STREET_ROWS.forEach((r, j) => {
            if ((i + j) % 2 !== 0) return; // every other junction
            // Rotate which corner is tried first, so lamps do not all sit on the same side.
            for (let k = 0; k < corners.length; k++) {
                const [dc, dr] = corners[(i + j + k) % corners.length];
                const col = c + dc;
                const row = r + dr;
                if (!isLand(col, row) || isUnderRoad(col, row)) continue;
                const [x, z] = gridToWorld(col, row);
                const [jx, jz] = gridToWorld(c, r);
                const yaw = Math.atan2(jx - x, jz - z);
                lamps.push({
                    x, z, yaw,
                    hx: x + Math.sin(yaw) * ARM_LENGTH,
                    hz: z + Math.cos(yaw) * ARM_LENGTH,
                });
                break;
            }
        });
    });
    return lamps;
})();

/** Ground pools: every lamp, then every building. */
const POOLS: { x: number; z: number; r: number; color: string; strength: number }[] = [
    ...STREET_LAMPS.map((l) => ({ x: l.hx, z: l.hz, r: 3, color: LAMP_COLOR, strength: 0.5 })),
    ...BUILDING_CONFIG.map((b) => {
        const p = plotFor(b.col, b.row);
        return { x: p.cx, z: p.cz, r: Math.max(p.w, p.d) / 2 + 1.4, color: BUILDING_GLOW, strength: b.type === 'interactive' ? 0.22 : 0.12 };
    }),
];

/** Where the real lights may go: lamp heads, and just above each interactive building's plot. */
const SOURCES: { x: number; y: number; z: number; intensity: number; distance: number }[] = [
    ...STREET_LAMPS.map((l) => ({ x: l.hx, y: LAMP_HEIGHT - 0.2, z: l.hz, intensity: 5, distance: 7 })),
    ...BUILDING_CONFIG.filter((b) => b.type === 'interactive').map((b) => {
        const p = plotFor(b.col, b.row);
        return { x: p.cx, y: 2.2, z: p.cz, intensity: 2.5, distance: Math.max(p.w, p.d) / 2 + 3 };
    }),
];

/** Soft round falloff, white so instance colours tint it. */
function makePoolTexture(): THREE.Texture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const g = canvas.getContext('2d')!;
    const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function LightPools() {
    const mesh = useRef<THREE.InstancedMesh>(null);
    const texture = useMemo(makePoolTexture, []);

    useEffect(() => {
        const m = mesh.current;
        if (!m) return;
        const mat = new THREE.Matrix4();
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
        const color = new THREE.Color();
        POOLS.forEach((p, i) => {
            mat.compose(new THREE.Vector3(p.x, 0.06, p.z), q, new THREE.Vector3(p.r * 2, p.r * 2, 1));
            m.setMatrixAt(i, mat);
            m.setColorAt(i, color.set(p.color).multiplyScalar(p.strength));
        });
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
        m.updateMatrixWorld();
    }, []);

    useEffect(() => () => texture.dispose(), [texture]);

    return (
        <instancedMesh ref={mesh} args={[undefined, undefined, POOLS.length]} frustumCulled={false} renderOrder={1}>
            <planeGeometry args={[1, 1]} />
            <meshBasicMaterial
                map={texture}
                transparent
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                toneMapped={false}
                fog={false}
            />
        </instancedMesh>
    );
}

/** A fixed set of point lights parked on whichever sources are nearest the player. */
function NearbyLights() {
    const lights = useRef<(THREE.PointLight | null)[]>([]);
    const frame = useRef(0);

    useFrame(() => {
        if (frame.current++ % REASSIGN_EVERY !== 0) return;
        const nearest = SOURCES
            .map((s) => ({ s, d: Math.hypot(s.x - playerPosition.x, s.z - playerPosition.z) }))
            .sort((a, b) => a.d - b.d)
            .slice(0, REAL_LIGHTS);
        lights.current.forEach((light, i) => {
            const pick = nearest[i];
            if (!light || !pick) return;
            light.position.set(pick.s.x, pick.s.y, pick.s.z);
            light.intensity = pick.s.intensity;
            light.distance = pick.s.distance;
            light.updateMatrixWorld();
        });
    });

    return (
        <>
            {Array.from({ length: REAL_LIGHTS }, (_, i) => (
                <pointLight
                    key={i}
                    ref={(l) => { lights.current[i] = l; }}
                    color={LAMP_COLOR}
                    intensity={0}
                    decay={1.5}
                />
            ))}
        </>
    );
}

function LampPost({ lamp, bulb }: { lamp: Lamp; bulb: THREE.Material }) {
    return (
        <group position={[lamp.x, 0, lamp.z]} rotation={[0, lamp.yaw, 0]}>
            <mesh position={[0, 0.08, 0]} castShadow>
                <cylinderGeometry args={[0.13, 0.16, 0.16, 8]} />
                <meshStandardMaterial color="#1f2937" roughness={0.8} />
            </mesh>
            <mesh position={[0, LAMP_HEIGHT / 2, 0]} castShadow>
                <cylinderGeometry args={[0.045, 0.06, LAMP_HEIGHT, 8]} />
                <meshStandardMaterial color="#334155" roughness={0.6} metalness={0.3} />
            </mesh>
            <mesh position={[0, LAMP_HEIGHT - 0.04, ARM_LENGTH / 2]}>
                <boxGeometry args={[0.05, 0.05, ARM_LENGTH]} />
                <meshStandardMaterial color="#334155" roughness={0.6} metalness={0.3} />
            </mesh>
            {/* Shade, then the bulb under it. */}
            <mesh position={[0, LAMP_HEIGHT - 0.05, ARM_LENGTH]}>
                <cylinderGeometry args={[0.1, 0.2, 0.14, 10]} />
                <meshStandardMaterial color="#1f2937" roughness={0.5} />
            </mesh>
            <mesh position={[0, LAMP_HEIGHT - 0.15, ARM_LENGTH]} material={bulb}>
                <sphereGeometry args={[0.1, 10, 8]} />
            </mesh>
        </group>
    );
}

export default function StreetLights({ night }: { night: boolean }) {
    const bulb = useMemo(
        () => new THREE.MeshStandardMaterial({ color: '#fff3d0', emissive: LAMP_COLOR, emissiveIntensity: 0.15 }),
        [],
    );
    useEffect(() => {
        bulb.emissiveIntensity = night ? 3 : 0.15;
    }, [night, bulb]);
    useEffect(() => () => bulb.dispose(), [bulb]);

    return (
        <group>
            {STREET_LAMPS.map((l, i) => <LampPost key={i} lamp={l} bulb={bulb} />)}
            {night && (
                <>
                    <LightPools />
                    <NearbyLights />
                </>
            )}
        </group>
    );
}
