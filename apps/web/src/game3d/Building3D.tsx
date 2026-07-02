import { useRef, useMemo, useState } from 'react';
import { Html, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { Lock } from 'lucide-react';
import * as THREE from 'three';
import { gridToWorld, BuildingConfig } from './config';
import { modelUrl } from './assets';
import { playerPosition } from './playerPosition';
import BuildingExtras from './BuildingExtras';
import { useGameStore } from '../stores/game';

const NEAR_RADIUS = 5;   // world units — always show the plaque when this close
const ZOOM_PLAQUE = 24;  // camera zoom above which plaques show for all buildings

export default function Building3D({ config }: { config: BuildingConfig }) {
    const groupRef = useRef<THREE.Group>(null);
    const bumpRef = useRef(0);
    const { gameState } = useGameStore();

    const [x, z] = gridToWorld(config.col, config.row);
    const isLocked = config.minLevel ? (gameState?.level || 1) < config.minLevel : false;
    const scale = config.scale ?? 1;

    const [hovered, setHovered] = useState(false);
    const [near, setNear] = useState(false);
    const [zoomedIn, setZoomedIn] = useState(true);
    const nearRef = useRef(false);
    const zoomRef = useRef(true);

    const { scene } = useGLTF(modelUrl(config.model));

    const { model, height, size } = useMemo(() => {
        const clone = scene.clone(true);
        clone.traverse((child: any) => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
                child.material = child.material.clone();
            }
        });
        const box = new THREE.Box3().setFromObject(clone);
        const s = {
            w: (box.max.x - box.min.x) * scale,
            h: (box.max.y - box.min.y) * scale,
            d: (box.max.z - box.min.z) * scale,
        };
        return { model: clone, height: s.h, size: s };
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

    useFrame(({ camera }) => {
        if (!groupRef.current) return;
        // Click-bump animation
        if (bumpRef.current > 0.001) {
            groupRef.current.position.y = Math.sin(bumpRef.current * Math.PI) * 0.4;
            bumpRef.current = Math.max(0, bumpRef.current - 0.06);
        } else {
            groupRef.current.position.y = 0;
        }
        if (config.type === 'interactive') {
            // Player proximity
            const dx = playerPosition.x - x;
            const dz = playerPosition.z - z;
            const isNear = dx * dx + dz * dz < NEAR_RADIUS * NEAR_RADIUS;
            if (isNear !== nearRef.current) {
                nearRef.current = isNear;
                setNear(isNear);
            }
            // Camera zoom with hysteresis so plaques don't flicker at the edge
            const zoom = (camera as THREE.OrthographicCamera).zoom ?? 30;
            const zoomedNow = zoomRef.current ? zoom > ZOOM_PLAQUE - 2 : zoom > ZOOM_PLAQUE + 2;
            if (zoomedNow !== zoomRef.current) {
                zoomRef.current = zoomedNow;
                setZoomedIn(zoomedNow);
            }
        }
    });

    const showPlaque = hovered || near || zoomedIn;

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
            {(config.signText || config.extra) && <BuildingExtras config={config} size={size} />}

            {/* Roblox-style plaque with tagline; collapses to a pin when far out */}
            {config.type === 'interactive' && (
                <Html position={[0, height + 0.7, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
                    {showPlaque ? (
                        <div
                            className="rounded-lg shadow-xl whitespace-nowrap text-center overflow-hidden"
                            style={{
                                background: isLocked ? 'rgba(51,65,85,0.92)' : 'rgba(15,23,42,0.92)',
                                border: `2px solid ${isLocked ? '#64748b' : config.color}`,
                                boxShadow: `0 4px 14px rgba(0,0,0,0.35), 0 0 10px ${isLocked ? 'transparent' : config.color + '55'}`,
                            }}
                        >
                            <div className="px-3 pt-1 font-extrabold text-[13px] tracking-wide" style={{ color: isLocked ? '#cbd5e1' : 'white' }}>
                                {isLocked ? (
                                    <span className="inline-flex items-center gap-1.5">
                                        <Lock className="w-3.5 h-3.5" /> Level {config.minLevel} Required
                                    </span>
                                ) : config.name}
                            </div>
                            {!isLocked && config.tagline && (
                                <div className="px-3 pb-1 text-[9px] font-semibold" style={{ color: config.color }}>
                                    {config.tagline}
                                </div>
                            )}
                            {isLocked && <div className="pb-1" />}
                        </div>
                    ) : (
                        <div
                            className="rounded-full shadow-md flex items-center justify-center"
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

// Animated smoke puff rising from a stack
function SmokePuff({ x, z, topY, phase }: { x: number; z: number; topY: number; phase: number }) {
    const meshRef = useRef<THREE.Mesh>(null);
    const matRef = useRef<THREE.MeshStandardMaterial>(null);
    useFrame(({ clock }) => {
        const t = (clock.getElapsedTime() * 0.35 + phase) % 1; // 0..1 cycle
        if (meshRef.current) {
            meshRef.current.position.set(x + t * 0.25, topY + t * 1.3, z + t * 0.15);
            const s = 0.12 + t * 0.3;
            meshRef.current.scale.setScalar(s);
        }
        if (matRef.current) matRef.current.opacity = 0.5 * (1 - t);
    });
    return (
        <mesh ref={meshRef}>
            <sphereGeometry args={[1, 8, 8]} />
            <meshStandardMaterial ref={matRef} color="#d7dde3" transparent opacity={0.4} depthWrite={false} />
        </mesh>
    );
}

// Procedural smokestacks for the factory (with rising smoke)
function Smokestacks({ height }: { height: number }) {
    const positions: [number, number, number][] = [[-0.5, 0, -0.4], [0.5, 0, -0.5]];
    return (
        <group>
            {positions.map((p, i) => {
                const stackTop = height * 0.6 + 0.4 + (height * 1.2 + 0.8) / 2;
                return (
                    <group key={i}>
                        <mesh position={[p[0], height * 0.6 + 0.4, p[2]]} castShadow>
                            <cylinderGeometry args={[0.18, 0.22, height * 1.2 + 0.8, 10]} />
                            <meshStandardMaterial color="#9aa3ad" roughness={0.9} />
                        </mesh>
                        {[0, 0.33, 0.66].map((phase, j) => (
                            <SmokePuff key={j} x={p[0]} z={p[2]} topY={stackTop} phase={phase + i * 0.15} />
                        ))}
                    </group>
                );
            })}
        </group>
    );
}
