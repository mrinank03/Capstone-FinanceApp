import { ReactNode, useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';

// Bakes everything under it once and takes it out of three's per-frame matrix
// walk. Only for subtrees that never move: a transform changed afterwards is
// silently ignored. Animating a material inside one is fine.
export default function Frozen({ children }: { children: ReactNode }) {
    const ref = useRef<THREE.Group>(null);
    useLayoutEffect(() => {
        ref.current?.traverse((o) => {
            o.updateMatrix();
            o.matrixAutoUpdate = false;
        });
    }, []);
    return <group ref={ref}>{children}</group>;
}
