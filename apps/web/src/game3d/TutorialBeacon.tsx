// The first-run tutorial's "go here" marker: a light pillar and ground ring at
// tutorialWorld.target, the same look as a side job's beacon (JobWorld.tsx).
//
// It also projects the target onto the screen every frame and writes the result
// back to tutorialWorld.screen, so the DOM layer can draw an arrow toward a
// target that is off the edge of the screen.

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { tutorialWorld } from './tutorialWorld';

/** Keep the off-screen arrow this far in from the edge, in CSS pixels. */
const EDGE_MARGIN = 56;

export default function TutorialBeacon() {
    const group = useRef<THREE.Group>(null);
    const pillar = useRef<THREE.MeshBasicMaterial>(null);
    const ring = useRef<THREE.MeshBasicMaterial>(null);
    const scratch = useRef(new THREE.Vector3());
    const t = useRef(0);

    useFrame(({ camera, size }, dt) => {
        t.current += dt;
        const g = group.current;
        const target = tutorialWorld.target;
        if (!g) return;
        g.visible = Boolean(target);
        if (!target) return;

        const pulse = 0.85 + Math.sin(t.current * 3) * 0.15;
        g.position.set(target.x, 0, target.z);
        g.scale.set(pulse * 1.3, 1, pulse * 1.3);
        pillar.current?.color.set(target.color);
        ring.current?.color.set(target.color);

        // Project the top-ish of the pillar, which is what the eye looks for.
        const v = scratch.current.set(target.x, 1.5, target.z).project(camera);
        // Behind the camera the projection mirrors; flip it so the arrow still
        // points the right way round.
        const behind = v.z > 1;
        let nx = behind ? -v.x : v.x;
        let ny = behind ? -v.y : v.y;
        const onScreen = !behind && Math.abs(nx) <= 0.92 && Math.abs(ny) <= 0.88;
        if (!onScreen) {
            // Push the point out to the screen edge along its direction.
            const k = 1 / Math.max(Math.abs(nx) / 0.92, Math.abs(ny) / 0.88, 1e-6);
            nx *= k;
            ny *= k;
        }
        const x = ((nx + 1) / 2) * size.width;
        const y = ((1 - ny) / 2) * size.height;
        tutorialWorld.screen.x = THREE.MathUtils.clamp(x, EDGE_MARGIN, size.width - EDGE_MARGIN);
        tutorialWorld.screen.y = THREE.MathUtils.clamp(y, EDGE_MARGIN, size.height - EDGE_MARGIN);
        tutorialWorld.screen.onScreen = onScreen;
    });

    return (
        <group ref={group} visible={false}>
            <mesh position={[0, 4, 0]}>
                <cylinderGeometry args={[0.4, 0.4, 8, 16, 1, true]} />
                <meshBasicMaterial ref={pillar} transparent opacity={0.32} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[1, 1.35, 32]} />
                <meshBasicMaterial ref={ring} transparent opacity={0.85} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
        </group>
    );
}
