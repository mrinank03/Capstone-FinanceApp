import { useMemo } from 'react';
import { useGLTF, Clone } from '@react-three/drei';
import { gridToWorld, TreeSpot } from './config';
import { modelUrl } from './assets';

export default function Greenery({ config }: { config: TreeSpot }) {
    const [x, z] = gridToWorld(config.col, config.row);
    const { scene } = useGLTF(modelUrl(config.model));

    useMemo(() => {
        scene.traverse((c: any) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
    }, [scene]);

    // Slight deterministic rotation so repeated trees don't look identical.
    const rot = ((config.col * 7 + config.row * 13) % 360) * (Math.PI / 180);

    return <Clone object={scene} position={[x, 0, z]} scale={config.scale} rotation={[0, rot, 0]} />;
}
