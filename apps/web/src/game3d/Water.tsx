import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// Large stylised ocean that surrounds the whole island city. Its edges extend
// well past the camera/fog range so the water fades seamlessly into the sky
// horizon (no hard border). Cheap standard material with a gentle shimmer.
export default function Water() {
    const matRef = useRef<THREE.MeshStandardMaterial>(null);

    useFrame(({ clock }) => {
        if (matRef.current) {
            const t = clock.getElapsedTime();
            matRef.current.emissiveIntensity = 0.09 + Math.sin(t * 0.8) * 0.035;
        }
    });

    return (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.08, 2]} receiveShadow>
            <planeGeometry args={[400, 400, 1, 1]} />
            <meshStandardMaterial
                ref={matRef}
                color="#236b9c"
                emissive="#0f3f63"
                emissiveIntensity={0.1}
                metalness={0.65}
                roughness={0.18}
            />
        </mesh>
    );
}
