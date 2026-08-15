import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text, useGLTF, Clone } from '@react-three/drei';
import * as THREE from 'three';
import { BuildingConfig } from './config';
import { modelUrl } from './assets';

// Per-building identity: storefront 3D signs + procedural landmarks
// (bank portico, stock ticker + golden bull, mall awning, car showroom,
// AI antenna, quiz graduation cap, house yard). All positioned relative to
// the measured building size so they adapt to any model.

const SIGN_FONT = '/assets/fonts/outfit-800.woff';

export interface BuildingSize { w: number; h: number; d: number; }

function StorefrontSign({ text, color, size }: { text: string; color: string; size: BuildingSize }) {
    const boardW = Math.min(Math.max(text.length * 0.22 + 0.3, 0.7), size.w * 0.95);
    const y = Math.min(size.h * 0.42, 1.1);
    return (
        <group position={[0, y, size.d / 2 + 0.05]}>
            <mesh castShadow>
                <boxGeometry args={[boardW, 0.34, 0.07]} />
                <meshStandardMaterial color="#101826" roughness={0.5} />
            </mesh>
            {/* accent frame */}
            <mesh position={[0, 0, -0.005]}>
                <boxGeometry args={[boardW + 0.06, 0.4, 0.05]} />
                <meshStandardMaterial color={color} roughness={0.5} />
            </mesh>
            <Text
                font={SIGN_FONT}
                fontSize={0.22}
                position={[0, 0, 0.045]}
                anchorX="center"
                anchorY="middle"
                color="#ffffff"
                outlineWidth={0.008}
                outlineColor={color}
            >
                {text}
            </Text>
        </group>
    );
}

// --- Bank: white columns + pediment ------------------------------------------
function Portico({ size }: { size: BuildingSize }) {
    const cols = [-0.45, -0.15, 0.15, 0.45].map((f) => f * size.w);
    const h = Math.min(size.h * 0.55, 1.3);
    return (
        <group position={[0, 0, size.d / 2 + 0.16]}>
            {cols.map((x, i) => (
                <mesh key={i} position={[x, h / 2, 0]} castShadow>
                    <cylinderGeometry args={[0.055, 0.065, h, 10]} />
                    <meshStandardMaterial color="#f1f5f9" roughness={0.6} />
                </mesh>
            ))}
            {/* architrave + pediment */}
            <mesh position={[0, h + 0.06, 0]} castShadow>
                <boxGeometry args={[size.w * 1.02, 0.12, 0.3]} />
                <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
            </mesh>
            <mesh position={[0, h + 0.22, 0]} rotation={[Math.PI / 2, Math.PI, 0]} castShadow>
                <cylinderGeometry args={[size.w * 0.36, size.w * 0.36, 0.26, 3, 1]} />
                <meshStandardMaterial color="#f1f5f9" roughness={0.6} />
            </mesh>
            {/* steps */}
            <mesh position={[0, 0.03, 0.18]} receiveShadow>
                <boxGeometry args={[size.w * 0.9, 0.06, 0.34]} />
                <meshStandardMaterial color="#cbd5e1" roughness={0.9} />
            </mesh>
        </group>
    );
}

// --- Stock market: rooftop ticker + golden bull -------------------------------
function Ticker({ size }: { size: BuildingSize }) {
    const tickerRef = useRef<any>(null);
    useFrame(({ clock }) => {
        if (tickerRef.current) {
            const t = clock.getElapsedTime();
            tickerRef.current.material.emissiveIntensity = 0.9 + Math.sin(t * 3) * 0.25;
        }
    });
    const w = size.w * 0.95;
    return (
        <group position={[0, size.h + 0.05, 0]}>
            {/* Ticker board */}
            <group position={[0, 0.3, size.d * 0.18]}>
                <mesh castShadow>
                    <boxGeometry args={[w, 0.4, 0.08]} />
                    <meshStandardMaterial color="#0b1220" roughness={0.4} />
                </mesh>
                <mesh ref={tickerRef} position={[0, 0, 0.045]}>
                    <planeGeometry args={[w * 0.92, 0.26]} />
                    <meshStandardMaterial color="#052e16" emissive="#22c55e" emissiveIntensity={1} />
                </mesh>
                <Text font={SIGN_FONT} fontSize={0.16} position={[0, 0, 0.06]} color="#bbf7d0" anchorX="center" anchorY="middle">
                    ▲ FIN +2.4%
                </Text>
            </group>
            {/* Golden bull */}
            <group position={[0, 0.14, -size.d * 0.2]} rotation={[0, -0.6, 0]}>
                <mesh castShadow>
                    <boxGeometry args={[0.5, 0.24, 0.2]} />
                    <meshStandardMaterial color="#d4af37" metalness={0.85} roughness={0.3} />
                </mesh>
                <mesh position={[0.3, 0.1, 0]} castShadow>
                    <boxGeometry args={[0.18, 0.16, 0.16]} />
                    <meshStandardMaterial color="#d4af37" metalness={0.85} roughness={0.3} />
                </mesh>
                {/* horns */}
                {[-0.07, 0.07].map((z) => (
                    <mesh key={z} position={[0.38, 0.2, z]} rotation={[0, 0, 0.5]}>
                        <coneGeometry args={[0.025, 0.12, 6]} />
                        <meshStandardMaterial color="#fef3c7" metalness={0.6} roughness={0.3} />
                    </mesh>
                ))}
                {/* legs */}
                {[[-0.18, 0.08], [-0.18, -0.08], [0.16, 0.08], [0.16, -0.08]].map(([x, z], i) => (
                    <mesh key={i} position={[x, -0.18, z]}>
                        <cylinderGeometry args={[0.03, 0.03, 0.14, 6]} />
                        <meshStandardMaterial color="#b8962e" metalness={0.85} roughness={0.35} />
                    </mesh>
                ))}
                {/* plinth */}
                <mesh position={[0.05, -0.31, 0]} castShadow>
                    <boxGeometry args={[0.7, 0.1, 0.34]} />
                    <meshStandardMaterial color="#334155" roughness={0.7} />
                </mesh>
            </group>
        </group>
    );
}

// --- Mall: striped awning ------------------------------------------------------
function Awning({ size, color }: { size: BuildingSize; color: string }) {
    const w = size.w * 0.92;
    const stripes = 7;
    return (
        <group position={[0, Math.min(size.h * 0.3, 0.75), size.d / 2 + 0.16]} rotation={[0.5, 0, 0]}>
            {Array.from({ length: stripes }, (_, i) => (
                <mesh key={i} position={[(i - (stripes - 1) / 2) * (w / stripes), 0, 0]} castShadow>
                    <boxGeometry args={[w / stripes, 0.03, 0.42]} />
                    <meshStandardMaterial color={i % 2 === 0 ? color : '#f8fafc'} roughness={0.8} />
                </mesh>
            ))}
        </group>
    );
}

// --- Dealership: glass showroom with a display car -----------------------------
function Showroom({ size }: { size: BuildingSize }) {
    const { scene } = useGLTF(modelUrl('cars/sedan-sports.glb'));
    useMemo(() => { scene.traverse((c: any) => { if (c.isMesh) c.castShadow = true; }); }, [scene]);
    const spinRef = useRef<THREE.Group>(null);
    useFrame((_, dt) => { if (spinRef.current) spinRef.current.rotation.y += dt * 0.5; });
    return (
        <group position={[size.w / 2 + 0.55, 0, size.d * 0.15]}>
            {/* Rotating car on plinth */}
            <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.5, 0.55, 0.12, 18]} />
                <meshStandardMaterial color="#e2e8f0" roughness={0.5} />
            </mesh>
            <group ref={spinRef} position={[0, 0.24, 0]}>
                <Clone object={scene} scale={0.32} />
            </group>
            {/* Glass case */}
            <mesh position={[0, 0.55, 0]}>
                <boxGeometry args={[1.15, 1.0, 1.15]} />
                <meshStandardMaterial color="#bae6fd" transparent opacity={0.18} metalness={0.4} roughness={0.05} />
            </mesh>
            <mesh position={[0, 1.08, 0]} castShadow>
                <boxGeometry args={[1.2, 0.06, 1.2]} />
                <meshStandardMaterial color="#14b8a6" roughness={0.6} />
            </mesh>
        </group>
    );
}

// --- AI advisor: rooftop antenna + blinking beacon ------------------------------
function Antenna({ size }: { size: BuildingSize }) {
    const tipRef = useRef<any>(null);
    useFrame(({ clock }) => {
        if (tipRef.current) tipRef.current.material.emissiveIntensity = (Math.sin(clock.getElapsedTime() * 4) + 1.2) * 1.2;
    });
    return (
        <group position={[size.w * 0.2, size.h, -size.d * 0.15]}>
            <mesh castShadow>
                <cylinderGeometry args={[0.025, 0.045, 1.3, 8]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.4} />
            </mesh>
            {[0.35, 0.65].map((y, i) => (
                <mesh key={i} position={[0, y - 0.2, 0]}>
                    <cylinderGeometry args={[0.11 - i * 0.04, 0.11 - i * 0.04, 0.02, 8]} />
                    <meshStandardMaterial color="#cbd5e1" metalness={0.5} />
                </mesh>
            ))}
            <mesh ref={tipRef} position={[0, 0.7, 0]}>
                <sphereGeometry args={[0.055, 8, 8]} />
                <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.5} />
            </mesh>
        </group>
    );
}

// --- Quiz hall: graduation cap on the roof --------------------------------------
function GradCap({ size }: { size: BuildingSize }) {
    return (
        <group position={[0, size.h + 0.16, 0]} rotation={[0.08, 0.6, 0.06]}>
            <mesh castShadow>
                <cylinderGeometry args={[0.22, 0.24, 0.18, 12]} />
                <meshStandardMaterial color="#1e293b" roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.12, 0]} castShadow>
                <boxGeometry args={[0.72, 0.05, 0.72]} />
                <meshStandardMaterial color="#0f172a" roughness={0.7} />
            </mesh>
            {/* tassel */}
            <mesh position={[0.28, 0.02, 0.28]}>
                <cylinderGeometry args={[0.015, 0.015, 0.22, 6]} />
                <meshStandardMaterial color="#facc15" />
            </mesh>
            <mesh position={[0.28, -0.12, 0.28]}>
                <sphereGeometry args={[0.04, 6, 6]} />
                <meshStandardMaterial color="#facc15" />
            </mesh>
        </group>
    );
}

// --- Houses: fenced yard + driveway ----------------------------------------------
function Yard({ size }: { size: BuildingSize }) {
    const { scene: fence } = useGLTF(modelUrl('houses/fence-low.glb'));
    const { scene: driveway } = useGLTF(modelUrl('houses/driveway-short.glb'));
    const half = Math.max(size.w, size.d) / 2 + 0.55;
    const segs: { pos: [number, number, number]; rot: number }[] = [];
    const count = Math.ceil(half * 2);
    for (let i = 0; i < count; i++) {
        const off = -half + (i + 0.5) * ((half * 2) / count);
        segs.push({ pos: [off, 0, -half], rot: 0 });                 // back
        segs.push({ pos: [-half, 0, off], rot: Math.PI / 2 });       // left
        segs.push({ pos: [half, 0, off], rot: Math.PI / 2 });        // right
    }
    return (
        <group>
            {segs.map((s, i) => (
                <Clone key={i} object={fence} position={s.pos} rotation={[0, s.rot, 0]} scale={1.1} />
            ))}
            <Clone object={driveway} position={[size.w * 0.28, 0.004, half + 0.1]} scale={[1.1, 1, 1.4]} />
        </group>
    );
}

// --- Door path from entrance toward the street -----------------------------------
function DoorPath({ size }: { size: BuildingSize }) {
    const { scene } = useGLTF(modelUrl('houses/path-short.glb'));
    return (
        <Clone
            object={scene}
            position={[0, 0.005, size.d / 2 + 0.55]}
            scale={[1.2, 1, 1.6]}
        />
    );
}

export default function BuildingExtras({ config, size }: { config: BuildingConfig; size: BuildingSize }) {
    return (
        <group>
            {config.signText && <StorefrontSign text={config.signText} color={config.color} size={size} />}
            {config.type === 'interactive' && <DoorPath size={size} />}
            {config.extra === 'portico' && <Portico size={size} />}
            {config.extra === 'ticker' && <Ticker size={size} />}
            {config.extra === 'awning' && <Awning size={size} color={config.color} />}
            {config.extra === 'showroom' && <Showroom size={size} />}
            {config.extra === 'antenna' && <Antenna size={size} />}
            {config.extra === 'gradcap' && <GradCap size={size} />}
            {config.extra === 'yard' && <Yard size={size} />}
        </group>
    );
}
