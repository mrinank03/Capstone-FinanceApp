import { useMemo } from 'react';
import { Instances, Instance } from '@react-three/drei';
import * as THREE from 'three';
import { FOREST_CONFIG } from './config';

/**
 * The woodland beyond the ring road.
 *
 * Built from primitives rather than the kit's tree models, and drawn instanced:
 * there are thousands of trunks out here, and a GLB clone each would be
 * thousands of draw calls for scenery the player can never walk into. Two
 * instanced meshes — trunks and canopies — cover the lot.
 *
 * It replaced the ocean, so it has to read as impassable from a distance. Height
 * variation and three canopy greens do most of that work; the density does the
 * rest.
 */

const CANOPY_GREENS = ['#2f6b34', '#37793b', '#295c2e', '#3d8442'];
const TRUNK = '#5b4632';

export default function Forest() {
    const trees = FOREST_CONFIG;

    // Instance colour wants a THREE.Color per entry; building them once here
    // keeps the render pass from allocating thousands of objects a frame.
    const colours = useMemo(
        () => trees.map((t) => new THREE.Color(CANOPY_GREENS[Math.floor(t.tint * CANOPY_GREENS.length) % CANOPY_GREENS.length])),
        [trees],
    );

    if (trees.length === 0) return null;

    return (
        <group>
            {/* Trunks */}
            <Instances limit={trees.length} range={trees.length} castShadow receiveShadow={false}>
                <cylinderGeometry args={[0.055, 0.075, 0.6, 5]} />
                <meshStandardMaterial color={TRUNK} roughness={1} flatShading />
                {trees.map((t, i) => (
                    <Instance
                        key={i}
                        position={[t.x, 0.3 * t.scale, t.z]}
                        scale={[t.scale, t.scale, t.scale]}
                        rotation={[0, t.rot, 0]}
                    />
                ))}
            </Instances>

            {/* Canopies — two stacked cones would double the count, so one
                tall cone carries the shape instead. */}
            <Instances limit={trees.length} range={trees.length} castShadow receiveShadow={false}>
                <coneGeometry args={[0.42, 1.25, 7]} />
                <meshStandardMaterial roughness={1} flatShading />
                {trees.map((t, i) => (
                    <Instance
                        key={i}
                        position={[t.x, (0.6 + 0.62) * t.scale, t.z]}
                        scale={[t.scale, t.scale, t.scale]}
                        rotation={[0, t.rot, 0]}
                        color={colours[i]}
                    />
                ))}
            </Instances>
        </group>
    );
}
