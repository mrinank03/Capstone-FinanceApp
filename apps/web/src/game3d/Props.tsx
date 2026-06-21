import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF, Clone, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import {
    gridToWorld, MAP_W, MAP_H, CITY_TOP_ROW,
    PROPS_CONFIG, CARS_CONFIG, DRIVING_CARS, PropConfig,
} from './config';
import { modelUrl } from './assets';

// ---------------------------------------------------------------------------
// Reusable kit-model loader (cars)
// ---------------------------------------------------------------------------
function KitModel({ path, position, rotation = 0, scale = 1 }: {
    path: string; position: [number, number, number]; rotation?: number; scale?: number;
}) {
    const { scene } = useGLTF(modelUrl(path));
    useMemo(() => {
        scene.traverse((c: any) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
    }, [scene]);
    return <Clone object={scene} position={position} rotation={[0, rotation, 0]} scale={scale} />;
}

const CAR_SCALE = 0.42;
const CAR_LIFT = 0.3 * CAR_SCALE;

// ---------------------------------------------------------------------------
// Procedural landmarks
// ---------------------------------------------------------------------------
function FerrisWheel({ position }: { position: [number, number, number] }) {
    const wheelRef = useRef<THREE.Group>(null);
    const R = 2.6;
    const cabins = 12;
    useFrame((_, dt) => { if (wheelRef.current) wheelRef.current.rotation.z += dt * 0.25; });

    const cabinNodes = useMemo(() => {
        const arr: { x: number; y: number; c: string }[] = [];
        const colors = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899'];
        for (let i = 0; i < cabins; i++) {
            const a = (i / cabins) * Math.PI * 2;
            arr.push({ x: Math.cos(a) * R, y: Math.sin(a) * R, c: colors[i % colors.length] });
        }
        return arr;
    }, []);

    const hubY = R + 0.6;
    return (
        <group position={position}>
            {/* Support legs */}
            {[-1, 1].map(s => (
                <mesh key={s} position={[s * 1.3, hubY / 2, 0]} rotation={[0, 0, s * 0.32]} castShadow>
                    <cylinderGeometry args={[0.12, 0.16, hubY + 0.6, 8]} />
                    <meshStandardMaterial color="#cbd5e1" metalness={0.4} roughness={0.5} />
                </mesh>
            ))}
            {/* Rotating wheel */}
            <group ref={wheelRef} position={[0, hubY, 0]}>
                {[-0.35, 0.35].map(z => (
                    <mesh key={z} position={[0, 0, z]}>
                        <torusGeometry args={[R, 0.07, 8, 36]} />
                        <meshStandardMaterial color="#e2e8f0" metalness={0.5} roughness={0.4} />
                    </mesh>
                ))}
                {/* Spokes */}
                {cabinNodes.map((n, i) => (
                    <mesh key={`sp-${i}`} position={[n.x / 2, n.y / 2, 0]} rotation={[0, 0, Math.atan2(n.y, n.x)]}>
                        <boxGeometry args={[R, 0.03, 0.03]} />
                        <meshStandardMaterial color="#cbd5e1" />
                    </mesh>
                ))}
                {/* Cabins */}
                {cabinNodes.map((n, i) => (
                    <mesh key={`cab-${i}`} position={[n.x, n.y, 0]} castShadow>
                        <boxGeometry args={[0.4, 0.4, 0.5]} />
                        <meshStandardMaterial color={n.c} />
                    </mesh>
                ))}
                {/* Hub */}
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.25, 0.25, 0.8, 12]} />
                    <meshStandardMaterial color="#94a3b8" metalness={0.6} />
                </mesh>
            </group>
        </group>
    );
}

function Lighthouse({ position }: { position: [number, number, number] }) {
    const beamRef = useRef<THREE.Group>(null);
    useFrame((_, dt) => { if (beamRef.current) beamRef.current.rotation.y += dt * 0.8; });
    return (
        <group position={position}>
            {/* Base rock */}
            <mesh position={[0, 0.15, 0]} receiveShadow castShadow>
                <cylinderGeometry args={[1.0, 1.2, 0.3, 12]} />
                <meshStandardMaterial color="#7c8a99" roughness={1} />
            </mesh>
            {/* Tower with red/white bands */}
            {[0, 1, 2, 3].map(i => (
                <mesh key={i} position={[0, 0.6 + i * 0.8, 0]} castShadow>
                    <cylinderGeometry args={[0.35 - i * 0.04, 0.42 - i * 0.04, 0.8, 14]} />
                    <meshStandardMaterial color={i % 2 === 0 ? '#f1f5f9' : '#dc2626'} roughness={0.7} />
                </mesh>
            ))}
            {/* Lantern room */}
            <mesh position={[0, 3.7, 0]}>
                <cylinderGeometry args={[0.28, 0.28, 0.45, 12]} />
                <meshStandardMaterial color="#fde68a" emissive="#fde047" emissiveIntensity={1.2} />
            </mesh>
            <group ref={beamRef} position={[0, 3.7, 0]}>
                <mesh position={[0.9, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                    <coneGeometry args={[0.35, 1.8, 12, 1, true]} />
                    <meshBasicMaterial color="#fef9c3" transparent opacity={0.28} side={THREE.DoubleSide} />
                </mesh>
            </group>
            {/* Roof */}
            <mesh position={[0, 4.1, 0]}>
                <coneGeometry args={[0.34, 0.4, 12]} />
                <meshStandardMaterial color="#b91c1c" />
            </mesh>
        </group>
    );
}

function Fountain({ position }: { position: [number, number, number] }) {
    return (
        <group position={position}>
            <mesh position={[0, 0.12, 0]} receiveShadow castShadow>
                <cylinderGeometry args={[0.7, 0.75, 0.24, 20]} />
                <meshStandardMaterial color="#cbd5e1" roughness={0.8} />
            </mesh>
            <mesh position={[0, 0.16, 0]}>
                <cylinderGeometry args={[0.58, 0.58, 0.08, 20]} />
                <meshStandardMaterial color="#3b82f6" transparent opacity={0.85} metalness={0.3} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.45, 0]}>
                <cylinderGeometry args={[0.08, 0.12, 0.5, 10]} />
                <meshStandardMaterial color="#e2e8f0" />
            </mesh>
            <mesh position={[0, 0.72, 0]}>
                <cylinderGeometry args={[0.28, 0.1, 0.12, 16]} />
                <meshStandardMaterial color="#cbd5e1" />
            </mesh>
            <Sparkles count={18} scale={[0.5, 0.8, 0.5]} position={[0, 0.8, 0]} size={3} speed={0.6} color="#bfdbfe" />
        </group>
    );
}

function Statue({ position }: { position: [number, number, number] }) {
    const gold = { color: '#d4af37', metalness: 0.9, roughness: 0.3 };
    return (
        <group position={position}>
            {/* Pedestal */}
            <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.9, 0.6, 0.9]} />
                <meshStandardMaterial color="#94a3b8" roughness={0.8} />
            </mesh>
            <mesh position={[0, 0.65, 0]} castShadow>
                <boxGeometry args={[0.6, 0.12, 0.6]} />
                <meshStandardMaterial color="#cbd5e1" />
            </mesh>
            {/* Figure */}
            <mesh position={[0, 1.15, 0]} castShadow>
                <capsuleGeometry args={[0.16, 0.5, 6, 12]} />
                <meshStandardMaterial {...gold} />
            </mesh>
            <mesh position={[0, 1.6, 0]} castShadow>
                <sphereGeometry args={[0.16, 16, 16]} />
                <meshStandardMaterial {...gold} />
            </mesh>
            {/* Raised arm */}
            <mesh position={[0.22, 1.35, 0]} rotation={[0, 0, -0.9]} castShadow>
                <capsuleGeometry args={[0.05, 0.4, 4, 8]} />
                <meshStandardMaterial {...gold} />
            </mesh>
        </group>
    );
}

function Boat({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
    const ref = useRef<THREE.Group>(null);
    const seed = position[0] + position[2];
    useFrame(({ clock }) => {
        if (ref.current) {
            const t = clock.getElapsedTime() + seed;
            ref.current.position.y = position[1] + Math.sin(t * 1.2) * 0.06;
            ref.current.rotation.z = Math.sin(t * 0.9) * 0.05;
        }
    });
    return (
        <group ref={ref} position={position} rotation={[0, rotation, 0]}>
            <mesh castShadow>
                <boxGeometry args={[1.1, 0.22, 0.5]} />
                <meshStandardMaterial color="#e2e8f0" />
            </mesh>
            <mesh position={[0.42, 0.05, 0]} rotation={[0, 0, -0.4]}>
                <boxGeometry args={[0.35, 0.22, 0.5]} />
                <meshStandardMaterial color="#cbd5e1" />
            </mesh>
            <mesh position={[-0.1, 0.28, 0]} castShadow>
                <boxGeometry args={[0.4, 0.28, 0.36]} />
                <meshStandardMaterial color="#3b82f6" />
            </mesh>
            {/* Mast + flag */}
            <mesh position={[-0.1, 0.7, 0]}>
                <cylinderGeometry args={[0.02, 0.02, 0.6, 6]} />
                <meshStandardMaterial color="#78716c" />
            </mesh>
            <mesh position={[0.05, 0.8, 0]}>
                <boxGeometry args={[0.2, 0.14, 0.02]} />
                <meshStandardMaterial color="#ef4444" side={THREE.DoubleSide} />
            </mesh>
        </group>
    );
}

function StreetLight({ position }: { position: [number, number, number] }) {
    return (
        <group position={position}>
            <mesh position={[0, 0.6, 0]} castShadow>
                <cylinderGeometry args={[0.04, 0.05, 1.2, 6]} />
                <meshStandardMaterial color="#334155" />
            </mesh>
            <mesh position={[0.18, 1.2, 0]}>
                <boxGeometry args={[0.4, 0.05, 0.05]} />
                <meshStandardMaterial color="#334155" />
            </mesh>
            <mesh position={[0.36, 1.15, 0]}>
                <sphereGeometry args={[0.08, 8, 8]} />
                <meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={1.4} />
            </mesh>
        </group>
    );
}

function Bench({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
    return (
        <group position={position} rotation={[0, rotation, 0]}>
            <mesh position={[0, 0.18, 0]} castShadow>
                <boxGeometry args={[0.6, 0.05, 0.22]} />
                <meshStandardMaterial color="#a16207" />
            </mesh>
            <mesh position={[0, 0.32, -0.09]} castShadow>
                <boxGeometry args={[0.6, 0.22, 0.04]} />
                <meshStandardMaterial color="#a16207" />
            </mesh>
        </group>
    );
}

function ParkPlaza({ position }: { position: [number, number, number] }) {
    return (
        <mesh position={[position[0], 0.01, position[2]]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <circleGeometry args={[2.6, 32]} />
            <meshStandardMaterial color="#cdb892" roughness={1} />
        </mesh>
    );
}

// ---------------------------------------------------------------------------
// Driving cars looping along an avenue
// ---------------------------------------------------------------------------
function DrivingCar({ cfg }: { cfg: typeof DRIVING_CARS[number] }) {
    const ref = useRef<THREE.Group>(null);
    const { scene } = useGLTF(modelUrl(cfg.model));
    useMemo(() => { scene.traverse((c: any) => { if (c.isMesh) c.castShadow = true; }); }, [scene]);

    const [xStart] = gridToWorld(0, 0);
    const [xEnd] = gridToWorld(MAP_W - 1, 0);
    const [, zStart] = gridToWorld(0, CITY_TOP_ROW);
    const [, zEnd] = gridToWorld(0, MAP_H - 1);
    const laneOffset = 0.22; // keep to the right lane

    useFrame(({ clock }) => {
        if (!ref.current) return;
        const t = clock.getElapsedTime() * cfg.speed + cfg.offset;
        if (cfg.axis === 'v') {
            const len = zEnd - zStart;
            const p = ((t % len) + len) % len;
            const [lx] = gridToWorld(cfg.lane, 0);
            ref.current.position.set(lx + laneOffset, CAR_LIFT, zStart + p);
            ref.current.rotation.y = 0;
        } else {
            const len = xEnd - xStart;
            const p = ((t % len) + len) % len;
            const [, lz] = gridToWorld(0, cfg.lane);
            ref.current.position.set(xStart + p, CAR_LIFT, lz + laneOffset);
            ref.current.rotation.y = Math.PI / 2;
        }
    });

    return <group ref={ref}><Clone object={scene} scale={CAR_SCALE} /></group>;
}

// ---------------------------------------------------------------------------
// Top-level Props renderer
// ---------------------------------------------------------------------------
function renderProp(p: PropConfig, i: number) {
    const [x, z] = gridToWorld(p.col, p.row);
    const pos: [number, number, number] = [x, 0, z];
    switch (p.type) {
        case 'ferriswheel': return <FerrisWheel key={i} position={pos} />;
        case 'lighthouse':  return <Lighthouse key={i} position={pos} />;
        case 'fountain':    return <Fountain key={i} position={pos} />;
        case 'statue':      return <Statue key={i} position={pos} />;
        case 'boat':        return <Boat key={i} position={[x, 0, z]} rotation={p.rotation} />;
        case 'streetlight': return <StreetLight key={i} position={pos} />;
        case 'bench':       return <Bench key={i} position={pos} rotation={p.rotation} />;
        case 'park-plaza':  return <ParkPlaza key={i} position={pos} />;
        default: return null;
    }
}

export default function Props() {
    return (
        <group>
            {PROPS_CONFIG.map(renderProp)}

            {/* Parked cars */}
            {CARS_CONFIG.map((c, i) => {
                const [x, z] = gridToWorld(c.col, c.row);
                return <KitModel key={`car-${i}`} path={c.model} position={[x, CAR_LIFT, z]} rotation={c.rotation} scale={CAR_SCALE} />;
            })}

            {/* Driving cars */}
            {DRIVING_CARS.map((c, i) => <DrivingCar key={`drive-${i}`} cfg={c} />)}
        </group>
    );
}
