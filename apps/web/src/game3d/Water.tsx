import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Instances, Instance } from '@react-three/drei';
import * as THREE from 'three';
import { MAP_W, MAP_H, RING_COLS, RING_ROWS, COAST_CLEARANCE, COAST_EROSION_DEPTH, gridToWorld, isLand } from './config';

// Ocean beyond the coastline carved in config.ts's LAND_SET — a depth gradient
// (light near the beach, deep blue further out) plus an animated foam ring
// hugging the shore. Replaces the forest that used to close the map off past
// the ring road.

const SHALLOW = new THREE.Color('#4da3d6');
const DEEP = new THREE.Color('#16456e');

export default function Water() {
    const matRef = useRef<THREE.MeshLambertMaterial>(null);
    const foamMatRef = useRef<THREE.MeshBasicMaterial>(null);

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

    // Foam quads: water tiles touching land (checked on a 1-tile margin ring
    // beyond the map bounds too, so the coast doesn't lose its foam right at
    // the map's own edge).
    const foamTiles = useMemo(() => {
        const tiles: { x: number; z: number; s: number }[] = [];
        for (let c = -1; c <= MAP_W; c++) {
            for (let r = -1; r <= MAP_H; r++) {
                if (isLand(c, r)) continue;
                const touchesLand = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => isLand(c + dc, r + dr));
                if (!touchesLand) continue;
                const [x, z] = gridToWorld(c, r);
                const h = Math.abs(Math.sin(c * 12.9898 + r * 78.233));
                tiles.push({ x, z, s: 0.85 + h * 0.25 });
            }
        }
        return tiles;
    }, []);

    useFrame(({ clock }) => {
        const t = clock.getElapsedTime();
        if (matRef.current) {
            matRef.current.emissiveIntensity = 0.09 + Math.sin(t * 0.8) * 0.035;
        }
        if (foamMatRef.current) {
            foamMatRef.current.opacity = 0.34 + Math.sin(t * 1.6) * 0.12;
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

            {/* Shoreline foam */}
            <Instances limit={foamTiles.length} frames={2} frustumCulled={false}>
                <planeGeometry args={[1, 1]} />
                <meshBasicMaterial ref={foamMatRef} color="#e8f6ff" transparent opacity={0.35} depthWrite={false} />
                {foamTiles.map((f, i) => (
                    <Instance
                        key={i}
                        position={[f.x, -0.05, f.z]}
                        rotation={[-Math.PI / 2, 0, 0]}
                        scale={[f.s, f.s, 1]}
                    />
                ))}
            </Instances>
        </group>
    );
}
