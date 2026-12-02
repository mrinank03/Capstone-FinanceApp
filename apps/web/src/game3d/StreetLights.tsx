/**
 * Street lamps, and how the roads are lit at night.
 *
 * Lamps line every road (avenues, streets and the ring road), spaced evenly
 * along each stretch between junctions and alternating kerbs (see
 * STREET_LAMPS). Junctions themselves are left clear. Lamps
 * stand in daylight too, unlit. All of them are drawn as instanced meshes,
 * one draw call per part.
 *
 * Night lighting is designed to be even, not a row of circles:
 *   - One canvas texture covers the whole map. Every tarmac tile is painted
 *     lit, the result is blurred so the light spills softly onto the
 *     pavements, and the texture lies over the ground as a single additive
 *     plane. Every stretch of road, junctions included, gets the same light,
 *     in one draw call.
 *   - A fixed pool of REAL_LIGHTS point lights sits on the lamps nearest the
 *     player, so characters, cars and walls close by are shaded by real
 *     light. The count never changes, so walking never recompiles shaders.
 *
 * Buildings light their own windows (Building3D.tsx).
 */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MAP_H, MAP_W, ROAD_CONFIG, gridToWorld, isLand, isUnderRoad, worldToGrid, type RoadTile } from './config';
import { playerPosition } from './playerPosition';

const LAMP_HEIGHT = 2;
const ARM_LENGTH = 0.55;
const LAMP_COLOR = '#ffd08a';
/** Target distance between lamps along a road, in tiles; kerbs alternate. */
const LAMP_SPACING = 6;
/** No two lamps closer than this (world units), e.g. on either road at a corner. */
const MIN_LAMP_GAP = 3;
/** How far beyond the tarmac edge the pole stands. */
const KERB_OFFSET = 0.15;
const STREET_HALF_WIDTH = 1.5;
const RING_HALF_WIDTH = 2;

/** Road light texture: pixels per tile, blur radius in pixels, and its strength. */
const ROAD_LIGHT_PX = 8;
const ROAD_LIGHT_BLUR = 7;
const ROAD_LIGHT_COLOR = 'rgba(255, 212, 150, 0.3)';

const REAL_LIGHTS = 4;
const REASSIGN_EVERY = 12; // frames

interface Lamp {
    x: number;
    z: number;
    /** Rotation that points the arm out over the road. */
    yaw: number;
    /** Where the lamp head hangs, which is where its light comes from. */
    hx: number;
    hz: number;
}

/**
 * Lamps per stretch of road.
 *
 * Every road line (each avenue column, street row and side of the ring) is cut
 * at its junctions and ends into segments. Each segment gets
 * round(length / LAMP_SPACING) lamps (at least one), centred in equal slices
 * of it. A normal block gets one lamp at its midpoint, so spacing is even
 * along every road and the corners stay clear. Kerbs alternate lamp by lamp
 * along the line, and MIN_LAMP_GAP drops any lamp that would stand next to
 * another.
 */
export const STREET_LAMPS: Lamp[] = (() => {
    const lamps: Lamp[] = [];

    const lay = (vertical: boolean) => {
        // Road tiles grouped by the line they run along.
        const lines = new Map<number, RoadTile[]>();
        for (const t of ROAD_CONFIG) {
            const runs = vertical
                ? t.kind === 'straight-v' || t.kind === 'crossing-v' || t.kind === 'cross'
                : t.kind === 'straight-h' || t.kind === 'crossing-h' || t.kind === 'cross';
            if (!runs) continue;
            const key = vertical ? t.col : t.row;
            if (!lines.has(key)) lines.set(key, []);
            lines.get(key)!.push(t);
        }

        for (const [line, tiles] of lines) {
            const along = (t: RoadTile) => (vertical ? t.row : t.col);
            tiles.sort((a, b) => along(a) - along(b));
            // A junction only counts if this line really runs through it.
            const byPos = new Map(tiles.map((t) => [along(t), t]));
            const straight = tiles.filter((t) => t.kind !== 'cross');
            if (straight.length === 0) continue;

            // Split straight tiles into contiguous runs between junctions/ends.
            const segments: { from: number; to: number; wide: boolean }[] = [];
            let runStart = along(straight[0]);
            let prev = runStart;
            const close = (endPos: number) => {
                // Bounds sit on the junction centre (or half a tile past a dead end).
                const from = byPos.get(runStart - 1)?.kind === 'cross' ? runStart - 1 : runStart - 0.5;
                const to = byPos.get(endPos + 1)?.kind === 'cross' ? endPos + 1 : endPos + 0.5;
                segments.push({ from, to, wide: Boolean(byPos.get(runStart)?.wide) });
            };
            for (const t of straight.slice(1)) {
                const pos = along(t);
                if (pos !== prev + 1) {
                    close(prev);
                    runStart = pos;
                }
                prev = pos;
            }
            close(prev);

            let parity = 0;
            for (const seg of segments) {
                const length = seg.to - seg.from;
                if (length < 3) continue;
                const n = Math.max(1, Math.round(length / LAMP_SPACING));
                const half = (seg.wide ? RING_HALF_WIDTH : STREET_HALF_WIDTH) + KERB_OFFSET;
                for (let k = 0; k < n; k++) {
                    const pos = seg.from + ((k + 0.5) * length) / n;
                    const side = parity++ % 2 === 0 ? 1 : -1;
                    const [cx, cz] = vertical ? gridToWorld(line, pos) : gridToWorld(pos, line);
                    const x = vertical ? cx + side * half : cx;
                    const z = vertical ? cz : cz + side * half;
                    const [lc, lr] = worldToGrid(x, z);
                    if (!isLand(lc, lr)) continue;
                    if (lamps.some((l) => Math.hypot(l.x - x, l.z - z) < MIN_LAMP_GAP)) continue;
                    // Arm points back across the kerb, over the road.
                    const yaw = Math.atan2(cx - x, cz - z);
                    lamps.push({ x, z, yaw, hx: x + Math.sin(yaw) * ARM_LENGTH, hz: z + Math.cos(yaw) * ARM_LENGTH });
                }
            }
        }
    };

    lay(true);
    lay(false);
    return lamps;
})();

/** The whole map's tarmac, painted lit and softened. */
function makeRoadLightTexture(): THREE.Texture {
    const w = MAP_W * ROAD_LIGHT_PX;
    const h = MAP_H * ROAD_LIGHT_PX;
    const sharp = document.createElement('canvas');
    sharp.width = w;
    sharp.height = h;
    const sg = sharp.getContext('2d')!;
    sg.fillStyle = ROAD_LIGHT_COLOR;
    for (let c = 0; c < MAP_W; c++)
        for (let r = 0; r < MAP_H; r++)
            if (isUnderRoad(c, r)) sg.fillRect(c * ROAD_LIGHT_PX, r * ROAD_LIGHT_PX, ROAD_LIGHT_PX, ROAD_LIGHT_PX);

    const soft = document.createElement('canvas');
    soft.width = w;
    soft.height = h;
    const g = soft.getContext('2d')!;
    g.filter = `blur(${ROAD_LIGHT_BLUR}px)`;
    g.drawImage(sharp, 0, 0);

    const tex = new THREE.CanvasTexture(soft);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/** One plane over the whole map; canvas column = grid column, canvas row = grid row. */
function RoadLight() {
    const texture = useMemo(makeRoadLightTexture, []);
    useEffect(() => () => texture.dispose(), [texture]);
    return (
        <mesh position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1} frustumCulled={false}>
            <planeGeometry args={[MAP_W, MAP_H]} />
            <meshBasicMaterial
                map={texture}
                transparent
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                toneMapped={false}
                fog={false}
            />
        </mesh>
    );
}

/** A fixed set of point lights parked on the lamps nearest the player. */
function NearbyLights() {
    const lights = useRef<(THREE.PointLight | null)[]>([]);
    const frame = useRef(0);

    useFrame(() => {
        if (frame.current++ % REASSIGN_EVERY !== 0) return;
        const nearest = STREET_LAMPS
            .map((l) => ({ l, d: Math.hypot(l.hx - playerPosition.x, l.hz - playerPosition.z) }))
            .sort((a, b) => a.d - b.d)
            .slice(0, REAL_LIGHTS);
        lights.current.forEach((light, i) => {
            const pick = nearest[i];
            if (!light || !pick) return;
            light.position.set(pick.l.hx, LAMP_HEIGHT - 0.2, pick.l.hz);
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
                    intensity={4}
                    distance={7}
                    decay={1.5}
                />
            ))}
        </>
    );
}

/** One lamp part (pole, arm, ...) instanced across every lamp. */
function LampPart({ geometry, material, offset, castShadow }: {
    geometry: THREE.BufferGeometry;
    material: THREE.Material;
    offset: [number, number, number];
    castShadow?: boolean;
}) {
    const mesh = useRef<THREE.InstancedMesh>(null);
    useEffect(() => {
        const m = mesh.current;
        if (!m) return;
        const lamp = new THREE.Object3D();
        const part = new THREE.Matrix4().makeTranslation(...offset);
        STREET_LAMPS.forEach((l, i) => {
            lamp.position.set(l.x, 0, l.z);
            lamp.rotation.set(0, l.yaw, 0);
            lamp.updateMatrix();
            m.setMatrixAt(i, lamp.matrix.clone().multiply(part));
        });
        m.instanceMatrix.needsUpdate = true;
        m.computeBoundingSphere();
        m.updateMatrixWorld();
    }, [offset]);
    return <instancedMesh ref={mesh} args={[geometry, material, STREET_LAMPS.length]} castShadow={castShadow} />;
}

const PARTS = (() => {
    const metal = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.6, metalness: 0.3 });
    const dark = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.6 });
    return {
        dark,
        metal,
        base: { geometry: new THREE.CylinderGeometry(0.13, 0.16, 0.16, 8), offset: [0, 0.08, 0] as [number, number, number] },
        pole: { geometry: new THREE.CylinderGeometry(0.045, 0.06, LAMP_HEIGHT, 8), offset: [0, LAMP_HEIGHT / 2, 0] as [number, number, number] },
        arm: { geometry: new THREE.BoxGeometry(0.05, 0.05, ARM_LENGTH), offset: [0, LAMP_HEIGHT - 0.04, ARM_LENGTH / 2] as [number, number, number] },
        shade: { geometry: new THREE.CylinderGeometry(0.1, 0.2, 0.14, 10), offset: [0, LAMP_HEIGHT - 0.05, ARM_LENGTH] as [number, number, number] },
        bulb: { geometry: new THREE.SphereGeometry(0.1, 10, 8), offset: [0, LAMP_HEIGHT - 0.15, ARM_LENGTH] as [number, number, number] },
    };
})();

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
            <LampPart geometry={PARTS.base.geometry} material={PARTS.dark} offset={PARTS.base.offset} castShadow />
            <LampPart geometry={PARTS.pole.geometry} material={PARTS.metal} offset={PARTS.pole.offset} castShadow />
            <LampPart geometry={PARTS.arm.geometry} material={PARTS.metal} offset={PARTS.arm.offset} />
            <LampPart geometry={PARTS.shade.geometry} material={PARTS.dark} offset={PARTS.shade.offset} />
            <LampPart geometry={PARTS.bulb.geometry} material={bulb} offset={PARTS.bulb.offset} />
            {night && (
                <>
                    <RoadLight />
                    <NearbyLights />
                </>
            )}
        </group>
    );
}
