import { TILE_SIZE, MAP_SIZE } from './config';

// Procedurally generated tree
function Tree({ position, scale }: { position: [number, number, number]; scale: number }) {
    return (
        <group position={position} scale={scale}>
            {/* Trunk */}
            <mesh position={[0, 0.6, 0]} castShadow>
                <cylinderGeometry args={[0.08, 0.12, 1.2, 6]} />
                <meshStandardMaterial color="#8B5E3C" roughness={0.9} />
            </mesh>
            {/* Canopy layers */}
            <mesh position={[0, 1.5, 0]} castShadow>
                <coneGeometry args={[0.6, 1.2, 6]} />
                <meshStandardMaterial color="#2d8a4e" roughness={0.8} />
            </mesh>
            <mesh position={[0, 2.0, 0]} castShadow>
                <coneGeometry args={[0.45, 0.9, 6]} />
                <meshStandardMaterial color="#34a853" roughness={0.8} />
            </mesh>
            <mesh position={[0, 2.4, 0]} castShadow>
                <coneGeometry args={[0.3, 0.6, 6]} />
                <meshStandardMaterial color="#43b868" roughness={0.8} />
            </mesh>
        </group>
    );
}

// Procedurally generated bush
function Bush({ position, scale }: { position: [number, number, number]; scale: number }) {
    return (
        <group position={position} scale={scale}>
            <mesh position={[0, 0.25, 0]} castShadow>
                <sphereGeometry args={[0.35, 8, 6]} />
                <meshStandardMaterial color="#3a9e5c" roughness={0.85} />
            </mesh>
            <mesh position={[0.25, 0.2, 0.1]} castShadow>
                <sphereGeometry args={[0.25, 8, 6]} />
                <meshStandardMaterial color="#45b569" roughness={0.85} />
            </mesh>
            <mesh position={[-0.2, 0.2, -0.1]} castShadow>
                <sphereGeometry args={[0.28, 8, 6]} />
                <meshStandardMaterial color="#50c278" roughness={0.85} />
            </mesh>
        </group>
    );
}

// Procedurally generated flower patch
function Flower({ position, scale }: { position: [number, number, number]; scale: number }) {
    // Pick a color based on position hash
    const colors = ['#f472b6', '#fb923c', '#facc15', '#a78bfa', '#f87171'];
    const colorIdx = Math.abs(Math.round(position[0] * 7 + position[2] * 13)) % colors.length;

    return (
        <group position={position} scale={scale}>
            {/* Stem */}
            <mesh position={[0, 0.2, 0]}>
                <cylinderGeometry args={[0.02, 0.03, 0.4, 4]} />
                <meshStandardMaterial color="#4ade80" />
            </mesh>
            {/* Petals */}
            <mesh position={[0, 0.45, 0]}>
                <sphereGeometry args={[0.12, 6, 6]} />
                <meshStandardMaterial color={colors[colorIdx]} />
            </mesh>
            {/* Second flower nearby */}
            <mesh position={[0.15, 0.15, 0.1]}>
                <cylinderGeometry args={[0.02, 0.03, 0.3, 4]} />
                <meshStandardMaterial color="#4ade80" />
            </mesh>
            <mesh position={[0.15, 0.35, 0.1]}>
                <sphereGeometry args={[0.09, 6, 6]} />
                <meshStandardMaterial color={colors[(colorIdx + 2) % colors.length]} />
            </mesh>
        </group>
    );
}

interface GreeneryProps {
    col: number;
    row: number;
    type: 'tree' | 'bush' | 'flower';
    scale: number;
}

export default function Greenery({ config }: { config: GreeneryProps }) {
    const x = (config.col - MAP_SIZE / 2) * TILE_SIZE;
    const z = (config.row - MAP_SIZE / 2) * TILE_SIZE;
    const pos: [number, number, number] = [x, 0, z];

    switch (config.type) {
        case 'tree':
            return <Tree position={pos} scale={config.scale} />;
        case 'bush':
            return <Bush position={pos} scale={config.scale} />;
        case 'flower':
            return <Flower position={pos} scale={config.scale} />;
    }
}
