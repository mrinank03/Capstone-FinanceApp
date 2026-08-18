import { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Instances, Instance } from '@react-three/drei';
import * as THREE from 'three';
import { MAP_W, MAP_H, gridToWorld, isLand } from './config';

// Ocean with a depth gradient (light near the island, deep blue far out) and
// an animated foam ring hugging the coastline.

const SHALLOW = new THREE.Color('#4da3d6');
const DEEP = new THREE.Color('#16456e');

export default function Water() {
    const matRef = useRef<THREE.MeshStandardMaterial>(null);
    const foamMatRef = useRef<THREE.MeshBasicMaterial>(null);

    // The ocean is the only material in the scene using `vertexColors`, while the
    // terrain draws through drei <Instances>, which colours via `instanceColor`.
    // Those are two different shader defines (USE_COLOR vs USE_INSTANCING_COLOR)
    // but they produce otherwise identical programs, so three.js's program cache
    // can hand the terrain a program compiled for the ocean — at which point the
    // grass samples the ocean's blue. Which one wins depends on the order things
    // are first rendered, so it only shows up once you walk somewhere that brings
    // the two into view in a new order. Forcing a distinct cache key keeps the
    // two programs separate and pins the grass to its own colours.
    useEffect(() => {
        const mat = matRef.current;
        if (!mat) return;
        mat.customProgramCacheKey = () => 'fincraft-ocean-vertexcolor';
        mat.needsUpdate = true;
    }, []);

    // Vertex-coloured plane: colour blends to deep blue away from the island
    const geometry = useMemo(() => {
        const geo = new THREE.PlaneGeometry(400, 400, 56, 56);
        const pos = geo.attributes.position;
        const colors = new Float32Array(pos.count * 3);
        const c = new THREE.Color();
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i); // plane local Y == world Z after rotation
            // Elliptical distance from the island footprint (~21 x 19 half-extents)
            const e = Math.hypot(x / 24, y / 22);
            const t = Math.min(1, Math.max(0, (e - 0.95) * 1.4));
            c.copy(SHALLOW).lerp(DEEP, t);
            colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
        }
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        return geo;
    }, []);

    // Foam quads: water tiles touching land (checked on a 1-tile margin ring too)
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
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.08, 2]} geometry={geometry} receiveShadow>
                <meshStandardMaterial
                    ref={matRef}
                    vertexColors
                    emissive="#1d6aa6"
                    emissiveIntensity={0.1}
                    metalness={0.5}
                    roughness={0.25}
                />
            </mesh>

            {/* Shoreline foam */}
            <Instances limit={foamTiles.length}>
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
