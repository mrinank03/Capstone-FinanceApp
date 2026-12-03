import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RING_COLS, RING_ROWS, COAST_CLEARANCE, COAST_EROSION_DEPTH, gridToWorld } from './config';

// Ocean beyond the coastline carved in config.ts's LAND_SET — a depth gradient
// (light near the beach, deep blue further out). Replaces the forest that used
// to close the map off past the ring road.
//
// There used to be a ring of pale "foam" quads on every water tile touching
// land; on a 1-unit grid they read as light-blue tiles, not surf, so they went.
//
// The gradient plane is 400 units across, which a zoomed-out or photo-mode
// camera can see the end of. A plain deep-blue plane far below it carries the
// sea on to the horizon, where the fog takes over.

const SHALLOW = new THREE.Color('#4da3d6');
const DEEP = new THREE.Color('#16456e');

export default function Water() {
    const matRef = useRef<THREE.MeshLambertMaterial>(null);

    // The plane's centre doesn't line up with world (0,0): the ring sits off
    // the map's own centroid (its clearance to the top of the map differs
    // from its clearance to the bottom), so centring the shading on world
    // origin would leave the gradient visibly off from the actual coastline.
    // Centring it on the ring instead keeps "shallow near shore" true on every
    // side regardless of that asymmetry.
    const [ringLeft, ringRight] = RING_COLS;
    const [ringTop, ringBottom] = RING_ROWS;
    const [centerX, centerZ] = gridToWorld((ringLeft + ringRight) / 2, (ringTop + ringBottom) / 2);
    // Roughly where the shore sits, in local (plane-centred) units — the
    // shallow-to-deep gradient starts here rather than at the map edge.
    const halfX = (ringRight - ringLeft) / 2 + COAST_CLEARANCE + COAST_EROSION_DEPTH * 0.6;
    const halfZ = (ringBottom - ringTop) / 2 + COAST_CLEARANCE + COAST_EROSION_DEPTH * 0.6;

    // Vertex-coloured plane: colour blends to deep blue away from the coast
    const geometry = useMemo(() => {
        const geo = new THREE.PlaneGeometry(400, 400, 56, 56);
        const pos = geo.attributes.position;
        const colors = new Float32Array(pos.count * 3);
        const c = new THREE.Color();
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i); // plane local Y == world Z after rotation
            const e = Math.hypot(x / halfX, y / halfZ);
            const t = Math.min(1, Math.max(0, (e - 0.95) * 1.4));
            c.copy(SHALLOW).lerp(DEEP, t);
            colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
        }
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        return geo;
        // halfX/halfZ are derived from constants that never change at runtime.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useFrame(({ clock }) => {
        const t = clock.getElapsedTime();
        if (matRef.current) {
            matRef.current.emissiveIntensity = 0.09 + Math.sin(t * 0.8) * 0.035;
        }
    });

    return (
        <group>
            {/* The ocean fills half the frame, so its material is the costliest
                per pixel in the scene. Nothing casts a shadow out here. */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[centerX, -0.08, centerZ]} geometry={geometry}>
                <meshLambertMaterial
                    ref={matRef}
                    vertexColors
                    emissive="#1d6aa6"
                    emissiveIntensity={0.1}
                />
            </mesh>

            {/* Open sea to the horizon. Low enough under the gradient plane
                that the two never z-fight at a distance. */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[centerX, -0.35, centerZ]}>
                <planeGeometry args={[4000, 4000]} />
                <meshLambertMaterial color={DEEP} emissive="#1d6aa6" emissiveIntensity={0.1} />
            </mesh>
        </group>
    );
}
