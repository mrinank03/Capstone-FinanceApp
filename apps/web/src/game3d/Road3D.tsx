import { useMemo } from 'react';
import { useGLTF, Clone } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { gridToWorld, RoadTile, ROAD_CONFIG } from './config';
import { modelUrl, ROAD_MODELS } from './assets';
import { ROAD_WIDTH, RING_ROAD_WIDTH } from './traffic';

/**
 * Road surface.
 *
 * Drawn as plain geometry rather than the kit's road tiles. Those carried
 * painted markings — lane edges, zebra crossings, junction boxes — that were
 * authored for a 2-unit tile, so widening the carriageway to ROAD_WIDTH
 * stretched every one of them, and the crossings and box junctions were never
 * wanted anyway. Two grey quads and a dashed line give exactly the surface the
 * city needs and cost less to draw than the models did.
 *
 * The bridge keeps its model: it is a structure spanning water rather than a
 * flat surface, and there is nothing there to replace it with.
 *
 * Every other tile is baked into two meshes, asphalt and paint. The roads never
 * change, and one mesh per quad had this as the largest single source of draw
 * calls in the scene.
 */

const ASPHALT = '#4b5158';
const LINE = '#e8eaed';

/** Centre-line dash: length along the road, and width across it. */
const DASH_LENGTH = 0.5;
const DASH_WIDTH = 0.07;

/** Lifted off the ground so the line never z-fights the asphalt beneath it. */
const SURFACE_Y = 0.012;
const LINE_Y = 0.02;

function quad(sizeX: number, sizeZ: number, x: number, y: number, z: number) {
    return new THREE.PlaneGeometry(sizeX, sizeZ).rotateX(-Math.PI / 2).translate(x, y, z);
}

function tileQuads(tile: RoadTile, asphalt: THREE.BufferGeometry[], lines: THREE.BufferGeometry[]) {
    const [x, z] = gridToWorld(tile.col, tile.row);
    const junction = tile.kind === 'cross';

    // A tile is 1 unit along the road and one carriageway across it. The ring is
    // a dual carriageway and therefore wider than a city street. A junction is
    // the full width both ways so the four arms meet without a notch at each
    // corner.
    const width = tile.wide ? RING_ROAD_WIDTH : ROAD_WIDTH;
    const alongX = tile.kind === 'straight-h' || tile.kind === 'crossing-h';
    const sizeX = junction ? width : alongX ? 1 : width;
    const sizeZ = junction ? width : alongX ? width : 1;

    asphalt.push(quad(sizeX, sizeZ, x, SURFACE_Y, z));

    // Dashed centre line, one dash per tile. Junctions are left bare — a line
    // painted across a crossing reads as a lane you may not leave, which is the
    // opposite of what a junction is.
    if (junction) return;
    const centre = tile.wide ? 1 : DASH_LENGTH;
    lines.push(alongX
        ? quad(centre, DASH_WIDTH, x, LINE_Y, z)
        : quad(DASH_WIDTH, centre, x, LINE_Y, z));

    // The ring gets a third line: a solid one down the middle dividing the two
    // carriageways, and a dash in each half separating that side's two lanes.
    if (tile.wide) {
        for (const side of [-1, 1]) {
            const off = side * RING_ROAD_WIDTH / 4;
            lines.push(alongX
                ? quad(DASH_LENGTH, DASH_WIDTH, x, LINE_Y, z + off)
                : quad(DASH_WIDTH, DASH_LENGTH, x + off, LINE_Y, z));
        }
    }
}

function Bridge({ tile }: { tile: RoadTile }) {
    const [x, z] = gridToWorld(tile.col, tile.row);
    const { scene } = useGLTF(modelUrl(ROAD_MODELS.bridge));
    return <Clone object={scene} position={[x, 0, z]} rotation={[0, tile.rotation, 0]} />;
}

export default function Roads() {
    const { asphalt, lines } = useMemo(() => {
        const a: THREE.BufferGeometry[] = [];
        const l: THREE.BufferGeometry[] = [];
        for (const tile of ROAD_CONFIG) {
            if (tile.kind !== 'bridge') tileQuads(tile, a, l);
        }
        return { asphalt: mergeGeometries(a), lines: mergeGeometries(l) };
    }, []);

    return (
        <group>
            <mesh geometry={asphalt} receiveShadow>
                <meshStandardMaterial color={ASPHALT} roughness={0.95} metalness={0} />
            </mesh>
            <mesh geometry={lines}>
                <meshStandardMaterial color={LINE} roughness={0.8} />
            </mesh>
            {ROAD_CONFIG.filter((t) => t.kind === 'bridge').map((t) => (
                <Bridge key={`${t.col},${t.row}`} tile={t} />
            ))}
        </group>
    );
}
