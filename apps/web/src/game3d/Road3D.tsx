import { useGLTF, Clone } from '@react-three/drei';
import { gridToWorld, RoadTile } from './config';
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
 */

const ASPHALT = '#4b5158';
const LINE = '#e8eaed';

/** Centre-line dash: length along the road, and width across it. */
const DASH_LENGTH = 0.5;
const DASH_WIDTH = 0.07;

/** Lifted off the ground so the line never z-fights the asphalt beneath it. */
const SURFACE_Y = 0.012;
const LINE_Y = 0.02;

export default function Road3D({ tile }: { tile: RoadTile }) {
    const [x, z] = gridToWorld(tile.col, tile.row);

    // The bridge is the one kind that still needs its model.
    if (tile.kind === 'bridge') {
        const { scene } = useGLTF(modelUrl(ROAD_MODELS.bridge));
        return <Clone object={scene} position={[x, 0, z]} rotation={[0, tile.rotation, 0]} />;
    }

    const junction = tile.kind === 'cross';

    // A tile is 1 unit along the road and one carriageway across it. The ring is
    // a dual carriageway and therefore wider than a city street. A junction is
    // the full width both ways so the four arms meet without a notch at each
    // corner.
    const width = tile.wide ? RING_ROAD_WIDTH : ROAD_WIDTH;
    const alongX = tile.kind === 'straight-h' || tile.kind === 'crossing-h';
    const sizeX = junction ? width : alongX ? 1 : width;
    const sizeZ = junction ? width : alongX ? width : 1;

    return (
        <group position={[x, 0, z]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, SURFACE_Y, 0]} receiveShadow>
                <planeGeometry args={[sizeX, sizeZ]} />
                <meshStandardMaterial color={ASPHALT} roughness={0.95} metalness={0} />
            </mesh>

            {/* Dashed centre line, one dash per tile. Junctions are left bare —
                a line painted across a crossing reads as a lane you may not
                leave, which is the opposite of what a junction is.

                The ring gets a third line: a solid one down the middle dividing
                the two carriageways, and a dash in each half separating that
                side's two lanes. */}
            {!junction && (
                <>
                    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, LINE_Y, 0]}>
                        <planeGeometry
                            args={alongX
                                ? [tile.wide ? 1 : DASH_LENGTH, DASH_WIDTH]
                                : [DASH_WIDTH, tile.wide ? 1 : DASH_LENGTH]}
                        />
                        <meshStandardMaterial color={LINE} roughness={0.8} />
                    </mesh>

                    {tile.wide && [-1, 1].map((side) => (
                        <mesh
                            key={side}
                            rotation={[-Math.PI / 2, 0, 0]}
                            position={alongX
                                ? [0, LINE_Y, side * RING_ROAD_WIDTH / 4]
                                : [side * RING_ROAD_WIDTH / 4, LINE_Y, 0]}
                        >
                            <planeGeometry
                                args={alongX ? [DASH_LENGTH, DASH_WIDTH] : [DASH_WIDTH, DASH_LENGTH]}
                            />
                            <meshStandardMaterial color={LINE} roughness={0.8} />
                        </mesh>
                    ))}
                </>
            )}
        </group>
    );
}
