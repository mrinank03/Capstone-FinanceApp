import { useRef, useMemo } from 'react';
import { Html, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { gridToWorld, BuildingConfig } from './config';
import { modelUrl } from './assets';
import { useGameStore } from '../stores/game';

export default function Building3D({ config }: { config: BuildingConfig }) {
    const groupRef = useRef<THREE.Group>(null);
    const bumpRef = useRef(0);
    const { gameState } = useGameStore();

    const [x, z] = gridToWorld(config.col, config.row);
    const isLocked = config.minLevel ? (gameState?.level || 1) < config.minLevel : false;
    const scale = config.scale ?? 1;

    const { scene } = useGLTF(modelUrl(config.model));

    // Clone so the same GLB can be reused across buildings, enable shadows,
    // and measure the model height for label placement.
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
        bumpRef.current = 1; // trigger a little hop
        window.dispatchEvent(new CustomEvent('fincraft:building_clicked', {
            detail: { buildingId: config.id, buildingType: config.type, mechanic: config.mechanic },
        }));
    };

    const interactive = config.type === 'interactive' && !isLocked;

    // Animate the click bump (ease back to rest)
    useFrame(() => {
        if (!groupRef.current) return;
        if (bumpRef.current > 0.001) {
            groupRef.current.position.y = Math.sin(bumpRef.current * Math.PI) * 0.4;
            bumpRef.current = Math.max(0, bumpRef.current - 0.06);
        } else {
            groupRef.current.position.y = 0;
        }
    });

    return (
        <group position={[x, 0, z]}>
            <group
                ref={groupRef}
                scale={scale}
                rotation={[0, config.rotation ?? 0, 0]}
                onClick={handleClick}
                onPointerOver={() => { if (interactive) document.body.style.cursor = 'pointer'; }}
                onPointerOut={() => { document.body.style.cursor = 'default'; }}
            >
                <primitive object={model} />
            </group>

            {config.feature === 'smokestacks' && <Smokestacks height={height} />}

            {/* Floating label for interactive buildings */}
            {config.type === 'interactive' && (
                <Html position={[0, height + 0.8, 0]} center zIndexRange={[10, 0]}>
                    <div
                        className="px-3 py-1.5 rounded shadow-lg pointer-events-none whitespace-nowrap font-bold text-sm tracking-wide border-2"
                        style={{
                            backgroundColor: isLocked ? '#475569' : '#1e293b',
                            color: isLocked ? '#94a3b8' : 'white',
                            borderColor: isLocked ? '#64748b' : config.color,
                        }}
                    >
                        {isLocked ? `🔒 Level ${config.minLevel} Required` : config.name}
                    </div>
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
