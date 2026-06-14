import { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { gridToWorld, TILE_SIZE, MAP_W, MAP_H, CITY_TOP_ROW } from './config';

// Accessory definitions matching shop items
const ACCESSORY_DEFS: Record<string, { type: 'hat' | 'cape' | 'glasses' | 'wings'; color: string }> = {
    'top-hat':      { type: 'hat',     color: '#1e1e1e' },
    'crown':        { type: 'hat',     color: '#fbbf24' },
    'wizard-hat':   { type: 'hat',     color: '#7c3aed' },
    'red-cape':     { type: 'cape',    color: '#ef4444' },
    'blue-cape':    { type: 'cape',    color: '#3b82f6' },
    'gold-cape':    { type: 'cape',    color: '#f59e0b' },
    'sunglasses':   { type: 'glasses', color: '#1e293b' },
    'nerd-glasses': { type: 'glasses', color: '#64748b' },
    'angel-wings':  { type: 'wings',   color: '#f0f9ff' },
    'devil-wings':  { type: 'wings',   color: '#991b1b' },
};

// Vehicle definitions
const VEHICLE_DEFS: Record<string, { color: string; name: string }> = {
    'red-sedan':    { color: '#ef4444', name: 'Red Sedan' },
    'blue-suv':     { color: '#3b82f6', name: 'Blue SUV' },
    'gold-sports':  { color: '#f59e0b', name: 'Gold Sports Car' },
    'green-truck':  { color: '#22c55e', name: 'Green Truck' },
    'purple-limo':  { color: '#8b5cf6', name: 'Purple Limo' },
    'black-super':  { color: '#1e293b', name: 'Black Supercar' },
};

// Procedural 3D car
function Vehicle3D({ color }: { color: string }) {
    return (
        <group position={[0.8, 0, 0.3]}>
            {/* Chassis */}
            <mesh position={[0, 0.15, 0]} castShadow>
                <boxGeometry args={[0.9, 0.15, 0.45]} />
                <meshStandardMaterial color={color} metalness={0.4} roughness={0.3} />
            </mesh>
            {/* Cabin */}
            <mesh position={[0.05, 0.32, 0]} castShadow>
                <boxGeometry args={[0.45, 0.2, 0.4]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.6} roughness={0.2} />
            </mesh>
            {/* Wheels */}
            {[[-0.3, 0.06, 0.24], [-0.3, 0.06, -0.24], [0.3, 0.06, 0.24], [0.3, 0.06, -0.24]].map((pos, i) => (
                <mesh key={`w-${i}`} position={pos as [number, number, number]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.07, 0.07, 0.05, 8]} />
                    <meshStandardMaterial color="#1e293b" />
                </mesh>
            ))}
            {/* Headlights */}
            <mesh position={[0.45, 0.18, 0.15]}>
                <sphereGeometry args={[0.03, 6, 6]} />
                <meshBasicMaterial color="#fef08a" />
            </mesh>
            <mesh position={[0.45, 0.18, -0.15]}>
                <sphereGeometry args={[0.03, 6, 6]} />
                <meshBasicMaterial color="#fef08a" />
            </mesh>
            {/* Taillights */}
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
    accessories?: string[];
    vehicle?: string | null; // Vehicle ID from shop
}

export default function PlayerCharacter({
    startCol = 10,
    startRow = 10,
    bodyColor = '#60a5fa',
    accessories = [],
    vehicle = null,
}: PlayerCharacterProps) {
    const groupRef = useRef<THREE.Group>(null);
    const [startX, startZ] = gridToWorld(startCol, startRow);
    const targetPos = useRef(new THREE.Vector3(startX, 0, startZ));
    const currentPos = useRef(targetPos.current.clone());
    const isMoving = useRef(false);

    // Parse accessories
    const equippedAccessories = useMemo(() => {
        return accessories
            .map(id => ACCESSORY_DEFS[id])
            .filter(Boolean);
    }, [accessories]);

    // Parse vehicle
    const equippedVehicle = useMemo(() => {
        return vehicle ? VEHICLE_DEFS[vehicle] : null;
    }, [vehicle]);

    // Keyboard-based movement
    useEffect(() => {
        const keys = new Set<string>();

        const handleDown = (e: KeyboardEvent) => {
            keys.add(e.key.toLowerCase());
        };
        const handleUp = (e: KeyboardEvent) => {
            keys.delete(e.key.toLowerCase());
        };

        const interval = setInterval(() => {
            const speed = equippedVehicle ? 0.25 : 0.15; // Faster with vehicle!
            let dx = 0, dz = 0;
            if (keys.has('w') || keys.has('arrowup'))    dz -= speed;
            if (keys.has('s') || keys.has('arrowdown'))  dz += speed;
            if (keys.has('a') || keys.has('arrowleft'))  dx -= speed;
            if (keys.has('d') || keys.has('arrowright')) dx += speed;

            if (dx !== 0 || dz !== 0) {
                const isoDx = dx - dz;
                const isoDz = dx + dz;
                targetPos.current.x += isoDx * 0.5;
                targetPos.current.z += isoDz * 0.5;

                const m = TILE_SIZE * 0.5;
                const minX = gridToWorld(0, 0)[0] + m;
                const maxX = gridToWorld(MAP_W - 1, 0)[0] - m;
                const minZ = gridToWorld(0, CITY_TOP_ROW)[1] + m;
                const maxZ = gridToWorld(0, MAP_H - 1)[1] - m;
                targetPos.current.x = Math.max(minX, Math.min(maxX, targetPos.current.x));
                targetPos.current.z = Math.max(minZ, Math.min(maxZ, targetPos.current.z));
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

    // Animate position + bob
    useFrame(() => {
        if (!groupRef.current) return;

        currentPos.current.lerp(targetPos.current, 0.12);
        groupRef.current.position.x = currentPos.current.x;
        groupRef.current.position.z = currentPos.current.z;

        if (isMoving.current) {
            groupRef.current.position.y = Math.abs(Math.sin(Date.now() * 0.008)) * 0.1;
        } else {
            groupRef.current.position.y *= 0.9;
        }

        const dir = targetPos.current.clone().sub(currentPos.current);
        if (dir.length() > 0.01) {
            const angle = Math.atan2(dir.x, dir.z);
            groupRef.current.rotation.y = angle;
        }
    });

    return (
        <group ref={groupRef}>
            {/* === BODY === */}
            {/* Legs */}
            <mesh position={[-0.12, 0.25, 0]} castShadow>
                <capsuleGeometry args={[0.06, 0.3, 4, 8]} />
                <meshStandardMaterial color="#334155" />
            </mesh>
            <mesh position={[0.12, 0.25, 0]} castShadow>
                <capsuleGeometry args={[0.06, 0.3, 4, 8]} />
                <meshStandardMaterial color="#334155" />
            </mesh>

            {/* Torso */}
            <mesh position={[0, 0.7, 0]} castShadow>
                <boxGeometry args={[0.4, 0.45, 0.25]} />
                <meshStandardMaterial color={bodyColor} />
            </mesh>

            {/* Arms */}
            <mesh position={[-0.28, 0.7, 0]} castShadow>
                <capsuleGeometry args={[0.05, 0.35, 4, 8]} />
                <meshStandardMaterial color={bodyColor} />
            </mesh>
            <mesh position={[0.28, 0.7, 0]} castShadow>
                <capsuleGeometry args={[0.05, 0.35, 4, 8]} />
                <meshStandardMaterial color={bodyColor} />
            </mesh>

            {/* Head */}
            <mesh position={[0, 1.12, 0]} castShadow>
                <sphereGeometry args={[0.2, 10, 10]} />
                <meshStandardMaterial color="#fde68a" />
            </mesh>

            {/* Eyes */}
            <mesh position={[-0.07, 1.15, 0.18]}>
                <sphereGeometry args={[0.035, 6, 6]} />
                <meshBasicMaterial color="#1e293b" />
            </mesh>
            <mesh position={[0.07, 1.15, 0.18]}>
                <sphereGeometry args={[0.035, 6, 6]} />
                <meshBasicMaterial color="#1e293b" />
            </mesh>

            {/* Mouth */}
            <mesh position={[0, 1.06, 0.19]}>
                <boxGeometry args={[0.1, 0.02, 0.01]} />
                <meshBasicMaterial color="#dc2626" />
            </mesh>

            {/* === ACCESSORIES === */}
            {equippedAccessories.map((acc, i) => {
                switch (acc.type) {
                    case 'hat':
                        return (
                            <group key={`acc-${i}`} position={[0, 1.38, 0]}>
                                <mesh>
                                    <cylinderGeometry args={[0.28, 0.28, 0.04, 10]} />
                                    <meshStandardMaterial color={acc.color} />
                                </mesh>
                                <mesh position={[0, 0.18, 0]}>
                                    <cylinderGeometry args={[0.16, 0.18, 0.3, 10]} />
                                    <meshStandardMaterial color={acc.color} />
                                </mesh>
                            </group>
                        );
                    case 'cape':
                        return (
                            <mesh key={`acc-${i}`} position={[0, 0.65, -0.2]} castShadow>
                                <boxGeometry args={[0.42, 0.6, 0.05]} />
                                <meshStandardMaterial color={acc.color} side={THREE.DoubleSide} />
                            </mesh>
                        );
                    case 'glasses':
                        return (
                            <group key={`acc-${i}`} position={[0, 1.15, 0.21]}>
                                <mesh position={[-0.08, 0, 0]}>
                                    <torusGeometry args={[0.045, 0.012, 6, 12]} />
                                    <meshStandardMaterial color={acc.color} />
                                </mesh>
                                <mesh position={[0.08, 0, 0]}>
                                    <torusGeometry args={[0.045, 0.012, 6, 12]} />
                                    <meshStandardMaterial color={acc.color} />
                                </mesh>
                                <mesh>
                                    <boxGeometry args={[0.04, 0.015, 0.015]} />
                                    <meshStandardMaterial color={acc.color} />
                                </mesh>
                            </group>
                        );
                    case 'wings':
                        return (
                            <group key={`acc-${i}`} position={[0, 0.8, -0.2]}>
                                <mesh position={[-0.35, 0.1, 0]} rotation={[0, 0, 0.3]}>
                                    <boxGeometry args={[0.4, 0.5, 0.03]} />
                                    <meshStandardMaterial color={acc.color} transparent opacity={0.7} side={THREE.DoubleSide} />
                                </mesh>
                                <mesh position={[0.35, 0.1, 0]} rotation={[0, 0, -0.3]}>
                                    <boxGeometry args={[0.4, 0.5, 0.03]} />
                                    <meshStandardMaterial color={acc.color} transparent opacity={0.7} side={THREE.DoubleSide} />
                                </mesh>
                            </group>
                        );
                    default:
                        return null;
                }
            })}

            {/* === VEHICLE === */}
            {equippedVehicle && <Vehicle3D color={equippedVehicle.color} />}

            {/* Player name tag — occlude behind HUD using proper z-index */}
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
