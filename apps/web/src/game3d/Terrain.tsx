import { TILE_SIZE, MAP_W, MAP_H, gridToWorld, ISLAND_COLS, ISLAND_ROWS, CITY_TOP_ROW } from './config';

// Ground for the island city (and the lighthouse island). The surrounding
// ocean is rendered by <Water>. Each land mass gets a sandy beach skirt so the
// coastline reads softly instead of a hard plane edge.
export default function Terrain() {
    // City land rectangle (rows CITY_TOP_ROW .. MAP_H-1, all columns)
    const [, zTop] = gridToWorld(0, CITY_TOP_ROW);
    const [, zBot] = gridToWorld(0, MAP_H - 1);
    const landW = MAP_W * TILE_SIZE;
    const landD = (zBot - zTop) + TILE_SIZE;
    const landCz = (zTop + zBot) / 2;

    // Island patch bounds
    const [ixMin] = gridToWorld(Math.min(...ISLAND_COLS), 0);
    const [ixMax] = gridToWorld(Math.max(...ISLAND_COLS), 0);
    const [, izMin] = gridToWorld(0, Math.min(...ISLAND_ROWS));
    const [, izMax] = gridToWorld(0, Math.max(...ISLAND_ROWS));
    const islandCx = (ixMin + ixMax) / 2;
    const islandCz = (izMin + izMax) / 2;
    const islandW = (ixMax - ixMin) + TILE_SIZE;
    const islandD = (izMax - izMin) + TILE_SIZE;

    const grass = '#74a345';  // more natural, less neon
    const sand = '#e0cf9c';

    return (
        <group>
            {/* City — sandy beach skirt then grass on top */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, landCz]} receiveShadow>
                <planeGeometry args={[landW + 2.4, landD + 2.4]} />
                <meshStandardMaterial color={sand} roughness={1} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, landCz]} receiveShadow>
                <planeGeometry args={[landW, landD]} />
                <meshStandardMaterial color={grass} roughness={1} />
            </mesh>

            {/* Lighthouse island — beach skirt then grass */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[islandCx, -0.04, islandCz]} receiveShadow>
                <planeGeometry args={[islandW + 1.6, islandD + 1.6]} />
                <meshStandardMaterial color={sand} roughness={1} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[islandCx, 0.0, islandCz]} receiveShadow>
                <planeGeometry args={[islandW, islandD]} />
                <meshStandardMaterial color={grass} roughness={1} />
            </mesh>
        </group>
    );
}
