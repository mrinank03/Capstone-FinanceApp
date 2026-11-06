import { useCallback, useMemo } from 'react';
import { Instances, Instance } from '@react-three/drei';
import * as THREE from 'three';
import {
    MAP_W, MAP_H, gridToWorld, isLand, isRoad, isUnderRoad, CITY_TOP_ROW,
    BUILDING_CONFIG, PROPS_CONFIG,
} from './config';
import Frozen from './Frozen';

// Tile-based island terrain: every land tile is an instanced box, giving an
// irregular raised landmass with sandy beach edges, occasional rocky cliff
// tiles and subtle per-tile grass tint variation. 4 draw calls total.

const GRASS_TINTS = ['#73a244', '#76a747', '#709d41'];
const SAND = '#e3cf9d';
const SAND_DARK = '#d4bd85';
const ROCK = '#8b939d';
const ROAD_BED = '#4b5158'; // Road3D's ASPHALT

// Terrain tiles colour themselves through drei <Instances> (`instanceColor`),
// which compiles to a near-identical program to the ocean's `vertexColors`
// variant. three.js can then serve one a program cached for the other, and the
// grass renders in the ocean's blue.
//
// This used to be handled by setting `customProgramCacheKey` in an effect. That
// is too late: effects run after the first compile, so whichever material
// happened to compile first could still be handed the other's program, and the
// bug came back the moment an unrelated change shifted render order.
//
// A `defines` entry fixes it structurally instead. Defines are part of the
// shader source and therefore of the program key three.js computes *before*
// looking in the cache, so these two materials can never collide however they
// are ordered. The key is set as well, belt and braces, via a callback ref that
// runs at commit rather than after paint.
const TILE_DEFINES = { FINCRAFT_TILE: '1' };

function InstancedTileMaterial({ roughness }: { roughness: number }) {
    const pin = useCallback((mat: THREE.MeshStandardMaterial | null) => {
        if (!mat) return;
        mat.customProgramCacheKey = () => 'fincraft-tile-instancecolor';
        mat.needsUpdate = true;
    }, []);
    return <meshStandardMaterial ref={pin} roughness={roughness} defines={TILE_DEFINES} />;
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
                // The carriageway is 3 units across on a 1-unit grid, so it
                // covers its own tile and the whole of each neighbour. Grass
                // drawn there is buried under tarmac and only ever shows up as
                // z-fighting along the kerb. It still needs a bed in the road's
                // own colour: the sea runs under the whole island, and it shows
                // through the hairline seams between road and tile.
                const [x, z] = gridToWorld(c, r);
                if (isUnderRoad(c, r)) {
                    grass.push({ x, z, color: ROAD_BED });
                    continue;
                }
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

    // frames={2} on all of these: drei's default re-reads every tile and re-uploads
    // the whole buffer each frame, for a map that never changes. Two, not one,
    // because instance world matrices are not valid until after the first render.
    // frustumCulled off because three takes the bounding sphere from that same
    // first render, with every tile still at the origin: the island would vanish
    // whenever the origin left the view. It spans the map, so it never culls anyway.
    return (
        <Frozen>
            {/* Grass tops (thin boxes, top flush with y=0) */}
            <Instances limit={grassTiles.length} frames={2} frustumCulled={false} castShadow={false} receiveShadow>
                <boxGeometry args={[1, 0.14, 1]} />
                <InstancedTileMaterial roughness={1} />
                {grassTiles.map((t, i) => (
                    <Instance key={i} position={[t.x, -0.07, t.z]} color={t.color} />
                ))}
            </Instances>

            {/* Beach sand tops */}
            <Instances limit={sandTiles.length} frames={2} frustumCulled={false} castShadow={false} receiveShadow>
                <boxGeometry args={[1, 0.14, 1]} />
                <InstancedTileMaterial roughness={1} />
                {sandTiles.map((t, i) => (
                    <Instance key={i} position={[t.x, -0.07, t.z]} color={t.color} />
                ))}
            </Instances>

            {/* Rocky cliff tiles (slightly raised) */}
            <Instances limit={cliffTiles.length} frames={2} frustumCulled={false} castShadow receiveShadow>
                <boxGeometry args={[1, 0.55, 1]} />
                <InstancedTileMaterial roughness={0.95} />
                {cliffTiles.map((t, i) => (
                    <Instance key={i} position={[t.x, -0.12, t.z]} color={t.color} />
                ))}
            </Instances>

            {/* Dirt base under everything — the island mass rising from the sea */}
            <Instances limit={dirtTiles.length} frames={2} frustumCulled={false} castShadow={false} receiveShadow={false}>
                <boxGeometry args={[1, 0.32, 1]} />
                <InstancedTileMaterial roughness={1} />
                {dirtTiles.map((t, i) => (
                    <Instance key={i} position={[t.x, -0.3, t.z]} color={t.color} />
                ))}
            </Instances>
        </Frozen>
    );
}
