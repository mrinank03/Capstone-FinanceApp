import { useRef, useMemo, useState } from 'react';
import { Html, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { Lock } from 'lucide-react';
import * as THREE from 'three';
import { gridToWorld, BuildingConfig } from './config';
import { modelUrl } from './assets';
import { playerPosition } from './playerPosition';
import { useGameStore } from '../stores/game';

const NEAR_RADIUS = 5; // world units — show full label when the player is this close

export default function Building3D({ config }: { config: BuildingConfig }) {
    const groupRef = useRef<THREE.Group>(null);
    const bumpRef = useRef(0);
    const { gameState } = useGameStore();

    const [x, z] = gridToWorld(config.col, config.row);
    const isLocked = config.minLevel ? (gameState?.level || 1) < config.minLevel : false;
    const scale = config.scale ?? 1;

    const [hovered, setHovered] = useState(false);
    const [near, setNear] = useState(false);
    const nearRef = useRef(false);

    const { scene } = useGLTF(modelUrl(config.model));

    const { model, height } = useMemo(() => {
        const clone = scene.clone(true);
        clone.traverse((child: any) => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
                child.material = child.material.clone();
            }
        });
        const box = new THREE.Box3().setFromObject(clone);
        const h = (box.max.y - box.min.y) * scale;
        return { model: clone, height: h };
    }, [scene, scale]);

    const handleClick = (e: any) => {
        e.stopPropagation();
        if (config.type !== 'interactive' || isLocked) return;
        bumpRef.current = 1;
        window.dispatchEvent(new CustomEvent('fincraft:building_clicked', {
            detail: { buildingId: config.id, buildingType: config.type, mechanic: config.mechanic },
        }));
    };

    const interactive = config.type === 'interactive' && !isLocked;

    useFrame(() => {
        if (!groupRef.current) return;
        // Click-bump animation
        if (bumpRef.current > 0.001) {
            groupRef.current.position.y = Math.sin(bumpRef.current * Math.PI) * 0.4;
            bumpRef.current = Math.max(0, bumpRef.current - 0.06);
        } else {
            groupRef.current.position.y = 0;
        }
        // Proximity (interactive only) — only set state when it actually changes
        if (config.type === 'interactive') {
            const dx = playerPosition.x - x;
            const dz = playerPosition.z - z;
            const isNear = dx * dx + dz * dz < NEAR_RADIUS * NEAR_RADIUS;
            if (isNear !== nearRef.current) {
                nearRef.current = isNear;
                setNear(isNear);
            }
        }
    });

    const showLabel = hovered || near;

    return (
        <group position={[x, 0, z]}>
            <group
                ref={groupRef}
                scale={scale}
                rotation={[0, config.rotation ?? 0, 0]}
                onClick={handleClick}
                onPointerOver={() => {
                    if (config.type === 'interactive') setHovered(true);
                    if (interactive) document.body.style.cursor = 'pointer';
                }}
                onPointerOut={() => {
                    setHovered(false);
                    document.body.style.cursor = 'default';
                }}
            >
                <primitive object={model} />
            </group>

            {config.feature === 'smokestacks' && <Smokestacks height={height} />}

            {/* Compact pin that expands into a full label on hover / proximity */}
            {config.type === 'interactive' && (
                <Html position={[0, height + 0.7, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
                    {showLabel ? (
                        <div
                            className="px-3 py-1.5 rounded-lg shadow-lg whitespace-nowrap font-bold text-sm tracking-wide border-2 transition-all"
                            style={{
                                backgroundColor: isLocked ? '#475569' : '#1e293b',
                                color: isLocked ? '#cbd5e1' : 'white',
                                borderColor: isLocked ? '#64748b' : config.color,
                            }}
                        >
                            {isLocked ? (
                                <span className="inline-flex items-center gap-1.5">
                                    <Lock className="w-3.5 h-3.5" /> Level {config.minLevel}
                                </span>
                            ) : config.name}
                        </div>
                    ) : (
                        <div
                            className="rounded-full shadow-md flex items-center justify-center transition-all"
                            style={{
                                width: 18, height: 18,
                                background: isLocked ? '#64748b' : config.color,
                                border: '2px solid rgba(255,255,255,0.9)',
                            }}
                        >
                            {isLocked
                                ? <Lock style={{ width: 9, height: 9, color: 'white' }} />
                                : <span style={{ width: 5, height: 5, borderRadius: 9, background: 'rgba(255,255,255,0.95)' }} />}
                        </div>
                    )}
                </Html>
            )}
        </group>
    );
}

// Procedural smokestacks for the factory
function Smokestacks({ height }: { height: number }) {
    const positions: [number, number, number][] = [[-0.5, 0, -0.4], [0.5, 0, -0.5]];
    return (
        <group>
            {positions.map((p, i) => (
                <mesh key={i} position={[p[0], height * 0.6 + 0.4, p[2]]} castShadow>
                    <cylinderGeometry args={[0.18, 0.22, height * 1.2 + 0.8, 10]} />
                    <meshStandardMaterial color="#9aa3ad" roughness={0.9} />
                </mesh>
            ))}
        </group>
    );
}
