import { useRef } from 'react';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { TILE_SIZE, MAP_SIZE } from './config';
import { useGameStore } from '../stores/game';



interface BuildingProps {
    id: string;
    name: string;
    type: string;
    mechanic?: string;
    col: number;
    row: number;
    color: string;
    minLevel?: number;
    objUrl?: string;
    mtlUrl?: string;
}

export default function Building3D({ config }: { config: BuildingProps }) {
    const meshRef = useRef<THREE.Group>(null);
    const { gameState } = useGameStore();

    // Calculate world position based on grid (centering map at 0,0)
    const x = (config.col - MAP_SIZE / 2) * TILE_SIZE;
    const z = (config.row - MAP_SIZE / 2) * TILE_SIZE;

    // Level check
    const isLocked = config.minLevel ? (gameState?.level || 1) < config.minLevel : false;

    // Fallback simple geometry
    const height = config.type === 'interactive' ? 3 : 2;
    
    const handleClick = (e: any) => {
        e.stopPropagation();
        
        if (config.type === 'interactive' && !isLocked) {
            // Animate bump
            if (meshRef.current) {
                meshRef.current.position.y = 0.5;
                setTimeout(() => {
                    if (meshRef.current) meshRef.current.position.y = 0;
                }, 100);
            }

            // Dispatch event for React overlays
            const event = new CustomEvent('fincraft:building_clicked', {
                detail: {
                    buildingId: config.id,
                    buildingType: config.type,
                    mechanic: config.mechanic
                }
            });
            window.dispatchEvent(event);
        }
    };

    return (
        <group ref={meshRef} position={[x, height / 2, z]}>
            {/* If we have a custom OBJ model, render it. Otherwise, render the colorful fallback block. */}
            {config.objUrl ? (
                <CustomModel url={config.objUrl} isLocked={isLocked} onClick={handleClick} config={config} />
            ) : (
                <mesh 
                    onClick={handleClick}
                    onPointerOver={() => document.body.style.cursor = (config.type === 'interactive' && !isLocked) ? 'pointer' : 'default'}
                    onPointerOut={() => document.body.style.cursor = 'default'}
                    castShadow 
                    receiveShadow
                >
                    <boxGeometry args={[TILE_SIZE * 0.8, height, TILE_SIZE * 0.8]} />
                    <meshStandardMaterial 
                        color={isLocked ? '#888888' : config.color} 
                        roughness={0.7} 
                        metalness={0.2} 
                    />
                </mesh>
            )}

            {/* Lock Icon Indicator */}
            {isLocked && (
                <mesh position={[0, height / 2 + 0.5, 0]}>
                    <planeGeometry args={[1, 1]} />
                    <meshBasicMaterial color="#ff0000" />
                </mesh>
            )}

            {/* Floating Label for Interactive Buildings */}
            {config.type === 'interactive' && (
                <Html position={[0, height / 2 + 3, 0]} center zIndexRange={[10, 0]}>
                    <div 
                        className="px-3 py-1.5 rounded shadow-lg pointer-events-none whitespace-nowrap font-bold text-sm tracking-wide border-2"
                        style={{ 
                            backgroundColor: isLocked ? '#475569' : '#1e293b', 
                            color: isLocked ? '#94a3b8' : 'white',
                            borderColor: isLocked ? '#64748b' : config.color
                        }}
                    >
                        {isLocked ? `🔒 Level ${config.minLevel} Required` : config.name}
                    </div>
                </Html>
            )}
        </group>
    );
}

// Separate component for Suspense to handle the useLoader correctly
import { useLoader } from '@react-three/fiber';
import { OBJLoader } from 'three-stdlib';

function CustomModel({ url, isLocked, onClick, config }: { url: string, isLocked: boolean, onClick: any, config: any }) {
    const obj = useLoader(OBJLoader, url);
    
    // Optional: Recolor materials if locked
    const model = obj.clone();
    model.traverse((child: any) => {
        if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            
            // Create a vibrant standard material
            child.material = new THREE.MeshStandardMaterial({ 
                color: isLocked ? '#888888' : config.color,
                roughness: 0.6,
                metalness: 0.0,
            });
        }
    });

    // Randomize rotation slightly based on ID so they don't all look identical
    const rotations = [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2];
    const rotationIndex = config.id.length % 4;

    return (
        <primitive 
            object={model} 
            scale={1.5} // Adjust scale as needed based on your OBJ files
            position={[0, -1, 0]} // Adjust offset to sit flat on the grid
            rotation={[0, rotations[rotationIndex], 0]}
            onClick={onClick}
            onPointerOver={() => document.body.style.cursor = (config.type === 'interactive' && !isLocked) ? 'pointer' : 'default'}
            onPointerOut={() => document.body.style.cursor = 'default'}
        />
    );
}
