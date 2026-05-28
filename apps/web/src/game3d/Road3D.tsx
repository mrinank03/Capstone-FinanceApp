import { useLoader } from '@react-three/fiber';
import { OBJLoader } from 'three-stdlib';
import * as THREE from 'three';
import { TILE_SIZE, MAP_SIZE } from './config';

export default function Road3D({ col, row, url, rotation = 0 }: { col: number, row: number, url: string, rotation?: number }) {
    const x = (col - MAP_SIZE / 2) * TILE_SIZE;
    const z = (row - MAP_SIZE / 2) * TILE_SIZE;

    const obj = useLoader(OBJLoader, url);
    
    const model = obj.clone();
    model.traverse((child: any) => {
        if (child.isMesh) {
            child.receiveShadow = true;
            child.material = new THREE.MeshStandardMaterial({ 
                color: '#475569',
                roughness: 0.85,
            });
        }
    });

    return (
        <primitive 
            object={model} 
            scale={[TILE_SIZE / 2, 0.02, TILE_SIZE / 2]}
            position={[x, 0.01, z]} 
            rotation={[0, rotation, 0]}
        />
    );
}
