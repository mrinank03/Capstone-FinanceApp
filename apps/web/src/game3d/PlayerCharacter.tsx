import { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { gridToWorld, isWalkableWorld } from './config';
import { playerPosition } from './playerPosition';
import AvatarModel from './AvatarModel';

// Vehicle colours (id -> paint). Geometry is procedural below.
const VEHICLE_DEFS: Record<string, { color: string; name: string }> = {
    'red-sedan':    { color: '#ef4444', name: 'Red Sedan' },
    'blue-suv':     { color: '#3b82f6', name: 'Blue SUV' },
    'gold-sports':  { color: '#f59e0b', name: 'Gold Sports Car' },
    'green-truck':  { color: '#22c55e', name: 'Green Truck' },
    'purple-limo':  { color: '#8b5cf6', name: 'Purple Limo' },
    'black-super':  { color: '#1e293b', name: 'Black Supercar' },
};

// Procedural 3D car shown beside the player when a vehicle is equipped
function Vehicle3D({ color }: { color: string }) {
    return (
        <group position={[0.8, 0, 0.3]}>
            <mesh position={[0, 0.15, 0]} castShadow>
                <boxGeometry args={[0.9, 0.15, 0.45]} />
                <meshStandardMaterial color={color} metalness={0.4} roughness={0.3} />
            </mesh>
            <mesh position={[0.05, 0.32, 0]} castShadow>
                <boxGeometry args={[0.45, 0.2, 0.4]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.6} roughness={0.2} />
            </mesh>
            {[[-0.3, 0.06, 0.24], [-0.3, 0.06, -0.24], [0.3, 0.06, 0.24], [0.3, 0.06, -0.24]].map((pos, i) => (
                <mesh key={`w-${i}`} position={pos as [number, number, number]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.07, 0.07, 0.05, 8]} />
                    <meshStandardMaterial color="#1e293b" />
                </mesh>
            ))}
            <mesh position={[0.45, 0.18, 0.15]}>
                <sphereGeometry args={[0.03, 6, 6]} />
                <meshBasicMaterial color="#fef08a" />
            </mesh>
            <mesh position={[0.45, 0.18, -0.15]}>
                <sphereGeometry args={[0.03, 6, 6]} />
                <meshBasicMaterial color="#fef08a" />
            </mesh>
            <mesh position={[-0.45, 0.18, 0.15]}>
                <sphereGeometry args={[0.03, 6, 6]} />
                <meshBasicMaterial color="#ef4444" />
            </mesh>
            <mesh position={[-0.45, 0.18, -0.15]}>
                <sphereGeometry args={[0.03, 6, 6]} />
                <meshBasicMaterial color="#ef4444" />
            </mesh>
        </group>
    );
}

interface PlayerCharacterProps {
    startCol?: number;
    startRow?: number;
    bodyColor?: string;
    skinTone?: string;
    pantsColor?: string;
    accessories?: string[];
    vehicle?: string | null;
}

export default function PlayerCharacter({
    startCol = 10,
    startRow = 10,
    bodyColor = '#60a5fa',
    skinTone = '#f5c6a0',
    pantsColor = '#334155',
    accessories = [],
    vehicle = null,
}: PlayerCharacterProps) {
    const groupRef = useRef<THREE.Group>(null);
    const [startX, startZ] = gridToWorld(startCol, startRow);
    const targetPos = useRef(new THREE.Vector3(startX, 0, startZ));
    const currentPos = useRef(targetPos.current.clone());
    const isMoving = useRef(false);

    const equippedVehicle = useMemo(() => (vehicle ? VEHICLE_DEFS[vehicle] : null), [vehicle]);

    // Keyboard movement — restricted to the road network (isWalkableWorld)
    useEffect(() => {
        const keys = new Set<string>();
        const handleDown = (e: KeyboardEvent) => {
            // Prevent WASD / arrow keys from scrolling the page
            if (['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(e.key.toLowerCase())) {
                e.preventDefault();
            }
            keys.add(e.key.toLowerCase());
        };
        const handleUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());

        const interval = setInterval(() => {
            const speed = equippedVehicle ? 0.28 : 0.18;
            let dx = 0, dz = 0;
            if (keys.has('w') || keys.has('arrowup'))    dz -= speed;
            if (keys.has('s') || keys.has('arrowdown'))  dz += speed;
            if (keys.has('a') || keys.has('arrowleft'))  dx -= speed;
            if (keys.has('d') || keys.has('arrowright')) dx += speed;

            if (dx !== 0 || dz !== 0) {
                // Normalize diagonal so it isn't faster than cardinal movement
                if (dx !== 0 && dz !== 0) {
                    dx *= Math.SQRT1_2;
                    dz *= Math.SQRT1_2;
                }

                const t = targetPos.current;
                // Per-axis collision so the player slides along the road network
                if (isWalkableWorld(t.x + dx, t.z)) t.x += dx;
                if (isWalkableWorld(t.x, t.z + dz)) t.z += dz;
                isMoving.current = true;
            } else {
                isMoving.current = false;
            }
        }, 16);

        window.addEventListener('keydown', handleDown);
        window.addEventListener('keyup', handleUp);
        return () => {
            window.removeEventListener('keydown', handleDown);
            window.removeEventListener('keyup', handleUp);
            clearInterval(interval);
        };
    }, [equippedVehicle]);

    // Teleport (from the HUD teleport rail): jump to a road tile instantly
    useEffect(() => {
        const handler = (e: Event) => {
            const { col, row } = (e as CustomEvent).detail as { col: number; row: number };
            const [x, z] = gridToWorld(col, row);
            targetPos.current.set(x, 0, z);
            currentPos.current.set(x, 0, z);
        };
        window.addEventListener('fincraft:teleport', handler);
        return () => window.removeEventListener('fincraft:teleport', handler);
    }, []);

    // Animate position + bob
    useFrame(() => {
        if (!groupRef.current) return;

        currentPos.current.lerp(targetPos.current, 0.25);
        groupRef.current.position.x = currentPos.current.x;
        groupRef.current.position.z = currentPos.current.z;

        // Broadcast position for proximity-aware building labels
        playerPosition.x = currentPos.current.x;
        playerPosition.z = currentPos.current.z;

        if (isMoving.current) {
            groupRef.current.position.y = Math.abs(Math.sin(Date.now() * 0.008)) * 0.1;
        } else {
            groupRef.current.position.y *= 0.9;
        }

        const dir = targetPos.current.clone().sub(currentPos.current);
        if (dir.length() > 0.01) {
            groupRef.current.rotation.y = Math.atan2(dir.x, dir.z);
        }
    });

    return (
        <group ref={groupRef}>
            <AvatarModel
                bodyColor={bodyColor}
                skinTone={skinTone}
                pantsColor={pantsColor}
                accessories={accessories}
            />

            {equippedVehicle && <Vehicle3D color={equippedVehicle.color} />}

            {/* Player name tag */}
            <Html
                position={[0, 1.8, 0]}
                center
                style={{ pointerEvents: 'none' }}
                zIndexRange={[0, 0]}
                occlude={false}
            >
                <div
                    className="px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap"
                    style={{
                        background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                        color: 'white',
                        border: '1px solid rgba(255,255,255,0.3)',
                        boxShadow: '0 2px 8px rgba(99,102,241,0.4)',
                        pointerEvents: 'none',
                    }}
                >
                    ⭐ You
                </div>
            </Html>
        </group>
    );
}
