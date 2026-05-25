import { MAP_SIZE, TILE_SIZE } from './config';

export default function WorldGrid() {
    const worldSize = MAP_SIZE * TILE_SIZE;

    return (
        <group>
            {/* Ground Plane */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
                <planeGeometry args={[worldSize, worldSize]} />
                <meshStandardMaterial color="#86efac" />
            </mesh>

            {/* Grid helper for visual reference */}
            <gridHelper 
                args={[worldSize, MAP_SIZE, 0x000000, 0xffffff]} 
                position={[0, 0, 0]} 
                material-opacity={0.2} 
                material-transparent 
            />
        </group>
    );
}
