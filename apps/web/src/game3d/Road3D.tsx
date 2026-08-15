import { useMemo } from 'react';
import { useGLTF, Clone } from '@react-three/drei';
import { gridToWorld, RoadTile } from './config';
import { modelUrl, ROAD_MODELS } from './assets';

export default function Road3D({ tile }: { tile: RoadTile }) {
    const [x, z] = gridToWorld(tile.col, tile.row);
    const { scene } = useGLTF(modelUrl(ROAD_MODELS[tile.kind]));

    // Enable shadow receiving on the shared source once.
    useMemo(() => {
        scene.traverse((c: any) => { if (c.isMesh) c.receiveShadow = true; });
    }, [scene]);

    return (
        <Clone
            object={scene}
            position={[x, 0, z]}
            rotation={[0, tile.rotation, 0]}
        />
    );
}
