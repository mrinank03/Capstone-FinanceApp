import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TILE_SIZE, MAP_W, gridToWorld, CITY_TOP_ROW } from './config';

// Lightweight stylised water plane covering the northern sea
// (rows 0 .. CITY_TOP_ROW-1). Uses a standard material with a gentle animated
// shimmer — robust on every GPU and far cheaper than a live reflector.
export default function Water() {
    const matRef = useRef<THREE.MeshStandardMaterial>(null);

    const [, zTop] = gridToWorld(0, 0);
    const [, zBot] = gridToWorld(0, CITY_TOP_ROW - 1);
    const width = MAP_W * TILE_SIZE + 6;
    const depth = (zBot - zTop) + TILE_SIZE + 6;
    const cz = (zTop + zBot) / 2 - 1;

    useFrame(({ clock }) => {
        if (matRef.current) {
            const t = clock.getElapsedTime();
            matRef.current.emissiveIntensity = 0.12 + Math.sin(t * 0.8) * 0.05;
        }
    });

    return (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, cz]} receiveShadow>
            <planeGeometry args={[width, depth, 1, 1]} />
            <meshStandardMaterial
                ref={matRef}
                color="#2f7bb0"
                emissive="#1e5b86"
                emissiveIntensity={0.15}
                metalness={0.55}
                roughness={0.25}
                transparent
                opacity={0.92}
            />
        </mesh>
    );
}
