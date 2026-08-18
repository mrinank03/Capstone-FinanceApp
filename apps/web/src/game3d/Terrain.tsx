import { useMemo, useRef, useEffect } from 'react';
import { Instances, Instance } from '@react-three/drei';
import * as THREE from 'three';
import {
    MAP_W, MAP_H, gridToWorld, isLand, isRoad, CITY_TOP_ROW,
    BUILDING_CONFIG, PROPS_CONFIG,
} from './config';

// Tile-based island terrain: every land tile is an instanced box, giving an
// irregular raised landmass with sandy beach edges, occasional rocky cliff
// tiles and subtle per-tile grass tint variation. 4 draw calls total.

const GRASS_TINTS = ['#73a244', '#76a747', '#709d41'];
const SAND = '#e3cf9d';
const SAND_DARK = '#d4bd85';
const ROCK = '#8b939d';

// Terrain tiles colour themselves through drei <Instances> (`instanceColor`),
// which compiles to a near-identical program to the ocean's `vertexColors`
// variant. three.js can then serve one a program cached for the other and the
// grass renders in the ocean's blue. Pinning a distinct cache key on the
// instanced materials keeps the two shader programs from ever being conflated.
// See the matching note in Water.tsx.
function InstancedTileMaterial({ roughness }: { roughness: number }) {
    const ref = useRef<THREE.MeshStandardMaterial>(null);
    useEffect(() => {
        const mat = ref.current;
        if (!mat) return;
        mat.customProgramCacheKey = () => 'fincraft-tile-instancecolor';
        mat.needsUpdate = true;
    }, []);
    return <meshStandardMaterial ref={ref} roughness={roughness} />;
}

function tileHash(col: number, row: number): number {
    const x = Math.sin(col * 91.7 + row * 47.3) * 43758.5453;
    return x - Math.floor(x);
}

// Low-frequency noise so grass varies in soft patches instead of per-tile
function patchNoise(col: number, row: number): number {
    const v = Math.sin(col * 0.33 + row * 0.17) + Math.sin(row * 0.27 - col * 0.11);
    return (v + 2) / 4; // 0..1
}

interface Tile { x: number; z: number; color: string; }

export default function Terrain() {
    const { grassTiles, sandTiles, cliffTiles, dirtTiles } = useMemo(() => {
        const grass: Tile[] = [];
        const sand: Tile[] = [];
        const cliff: Tile[] = [];
        const dirt: Tile[] = [];

        // Tiles where raising the ground would clip buildings/props/roads
        const flat = new Set<string>();
        for (const b of BUILDING_CONFIG)
            for (let dc = -1; dc <= 1; dc++)
                for (let dr = -1; dr <= 1; dr++)
                    flat.add(`${b.col + dc},${b.row + dr}`);
        for (const p of PROPS_CONFIG)
            for (let dc = -1; dc <= 1; dc++)
                for (let dr = -1; dr <= 1; dr++)
                    flat.add(`${p.col + dc},${p.row + dr}`);

        const coastal = (c: number, r: number) =>
            [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => !isLand(c + dc, r + dr));

        for (let c = 0; c < MAP_W; c++) {
            for (let r = 0; r < MAP_H; r++) {
                if (!isLand(c, r)) continue;
                const [x, z] = gridToWorld(c, r);
                const h = tileHash(c, r);
                const isCoast = coastal(c, r);
                const mayRaise = !isRoad(c, r) && !flat.has(`${c},${r}`) && r >= CITY_TOP_ROW;

                if (isCoast && mayRaise && h > 0.78) {
                    cliff.push({ x, z, color: ROCK });          // low rocky cliff
                } else if (isCoast) {
                    sand.push({ x, z, color: h > 0.5 ? SAND : SAND_DARK });
                    dirt.push({ x, z, color: '#8a6f47' });
                } else {
                    const tint = Math.min(GRASS_TINTS.length - 1, Math.floor(patchNoise(c, r) * GRASS_TINTS.length));
                    grass.push({ x, z, color: GRASS_TINTS[tint] });
                    dirt.push({ x, z, color: '#8a6f47' });
                }
            }
        }
        return { grassTiles: grass, sandTiles: sand, cliffTiles: cliff, dirtTiles: dirt };
    }, []);

    return (
        <group>
            {/* Grass tops (thin boxes, top flush with y=0) */}
            <Instances limit={grassTiles.length} castShadow={false} receiveShadow>
                <boxGeometry args={[1, 0.14, 1]} />
                <InstancedTileMaterial roughness={1} />
                {grassTiles.map((t, i) => (
                    <Instance key={i} position={[t.x, -0.07, t.z]} color={t.color} />
                ))}
            </Instances>

            {/* Beach sand tops */}
            <Instances limit={sandTiles.length} castShadow={false} receiveShadow>
                <boxGeometry args={[1, 0.14, 1]} />
                <InstancedTileMaterial roughness={1} />
                {sandTiles.map((t, i) => (
                    <Instance key={i} position={[t.x, -0.07, t.z]} color={t.color} />
                ))}
            </Instances>

            {/* Rocky cliff tiles (slightly raised) */}
            <Instances limit={cliffTiles.length} castShadow receiveShadow>
                <boxGeometry args={[1, 0.55, 1]} />
                <InstancedTileMaterial roughness={0.95} />
                {cliffTiles.map((t, i) => (
                    <Instance key={i} position={[t.x, -0.12, t.z]} color={t.color} />
                ))}
            </Instances>

            {/* Dirt base under everything — the island mass rising from the sea */}
            <Instances limit={dirtTiles.length} castShadow={false} receiveShadow={false}>
                <boxGeometry args={[1, 0.32, 1]} />
                <InstancedTileMaterial roughness={1} />
                {dirtTiles.map((t, i) => (
                    <Instance key={i} position={[t.x, -0.3, t.z]} color={t.color} />
                ))}
            </Instances>
        </group>
    );
}
