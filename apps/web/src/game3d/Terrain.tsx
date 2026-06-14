import { TILE_SIZE, MAP_W, MAP_H, gridToWorld, ISLAND_COLS, ISLAND_ROWS, CITY_TOP_ROW } from './config';

// Ground for the city (and the lighthouse island). The northern sea rows are
// covered by the <Water> component instead.
export default function Terrain() {
    const half = TILE_SIZE / 2;

    // City land rectangle (rows CITY_TOP_ROW .. MAP_H-1, all columns)
    const [, zTop] = gridToWorld(0, CITY_TOP_ROW);
    const [, zBot] = gridToWorld(0, MAP_H - 1);
    const landW = MAP_W * TILE_SIZE;
    const landD = (zBot - zTop) + TILE_SIZE;
    const landCx = 0;
    const landCz = (zTop + zBot) / 2;

    // Island patch
    const [ixMin] = gridToWorld(Math.min(...ISLAND_COLS), 0);
    const [ixMax] = gridToWorld(Math.max(...ISLAND_COLS), 0);
    const [, izMin] = gridToWorld(0, Math.min(...ISLAND_ROWS));
    const [, izMax] = gridToWorld(0, Math.max(...ISLAND_ROWS));
    const islandW = (ixMax - ixMin) + TILE_SIZE;
    const islandD = (izMax - izMin) + TILE_SIZE;

    return (
        <group>
            {/* Grass — city */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[landCx, -0.02, landCz]} receiveShadow>
                <planeGeometry args={[landW, landD]} />
                <meshStandardMaterial color="#86c34a" roughness={1} />
            </mesh>

            {/* Grass — lighthouse island */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(ixMin + ixMax) / 2, 0.0, (izMin + izMax) / 2]} receiveShadow>
                <planeGeometry args={[islandW + half, islandD + half]} />
                <meshStandardMaterial color="#86c34a" roughness={1} />
            </mesh>
        </group>
    );
}
