import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF, Clone, Html, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import {
    gridToWorld, MAP_W, MAP_H, CITY_TOP_ROW,
    PROPS_CONFIG, DRIVING_CARS, PropConfig, isRoad,
} from './config';
import { modelUrl } from './assets';
import { leftOffset, CAR_SCALE } from './traffic';
import { playerPosition } from './playerPosition';
import { fuelState, FUEL_MAX, refillFuel } from './fuelState';
import { useCustomizationStore } from '../stores/customization';
import { useGameStore } from '../stores/game';
import { api, formatCoins } from '../services/api';

// Sized against people rather than against the tile grid. A pedestrian is 1.056
// units tall (avatar model 1.32 at the 0.8 mean NPC scale) and a real car reaches
// about 0.83 of an adult's height; at 0.45 these reach 0.62, up from 0.38 before,
// so a car now comes up to roughly waist height instead of looking like a toy.
//
// It stops short of true scale because the road is only one tile wide: a fully
// realistic car would be 0.90 units across and leave no room for two directions
// of traffic. 0.45 keeps it at 0.675 wide, which fits a lane either side of the
// centre line.
//
// CAR_LIFT is derived from this, so ride height follows automatically.
// CAR_SCALE lives in traffic.ts alongside the road cross-section it is derived
// from: car width is whatever the 0.2x / 1x / 0.4x / 1x / 0.2x lane spec allows
// on a 2-unit road, and everything else follows from that.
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

// McDonald's logo, drawn once onto a canvas texture: tall pointed golden
// arches standing on a red trapezoid sign with "McDonald's" in white, like the
// real roadside sign. A texture rather than geometry, because the arches'
// parabolic shape and the lettering can't be built convincingly from boxes.
function makeMcdonaldsLogo(): THREE.CanvasTexture {
    const W = 1024, H = 720;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d')!;

    // Red sign, wider at the top, with a darker rim.
    const panelTop = 430, panelBottom = 700;
    const trap = () => {
        g.beginPath();
        g.moveTo(70, panelTop); g.lineTo(954, panelTop);
        g.lineTo(890, panelBottom); g.lineTo(134, panelBottom);
        g.closePath();
    };
    trap();
    g.fillStyle = '#7f1d1d'; g.fill();
    g.save();
    g.translate(W / 2, (panelTop + panelBottom) / 2); g.scale(0.975, 0.93); g.translate(-W / 2, -(panelTop + panelBottom) / 2);
    trap();
    const red = g.createLinearGradient(0, panelTop, 0, panelBottom);
    red.addColorStop(0, '#e1251b'); red.addColorStop(1, '#c41a12');
    g.fillStyle = red; g.fill();
    g.restore();

    // Golden arches: two tall, pointed arches whose inner legs meet.
    const arch = (cx: number, w: number, top: number, base: number) => {
        g.beginPath();
        g.moveTo(cx - w / 2, base);
        g.bezierCurveTo(cx - w / 2, base - (base - top) * 0.95, cx - w * 0.14, top, cx, top);
        g.bezierCurveTo(cx + w * 0.14, top, cx + w / 2, base - (base - top) * 0.95, cx + w / 2, base);
        g.stroke();
    };
    const gold = g.createLinearGradient(170, 0, 850, 0);
    gold.addColorStop(0, '#ffd42a'); gold.addColorStop(0.5, '#ffc72c'); gold.addColorStop(1, '#f5b400');
    g.lineCap = 'butt';
    // Soft shadow edge first, then the face of the arches.
    g.strokeStyle = '#c98a00'; g.lineWidth = 104;
    arch(352, 330, 64, 475); arch(672, 330, 64, 475);
    g.strokeStyle = gold; g.lineWidth = 88;
    arch(352, 330, 64, 475); arch(672, 330, 64, 475);

    // Lettering
    g.fillStyle = '#ffffff';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 132px "Arial Rounded MT Bold", "Arial Black", Arial, sans-serif';
    g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowOffsetY = 5; g.shadowBlur = 6;
    g.fillText("McDonald's", W / 2, 590, 760);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

/** The logo as a two-sided sign: one plane each way so neither side reads mirrored. */
function McdonaldsLogo({ position, width }: { position: [number, number, number]; width: number }) {
    const tex = useMemo(makeMcdonaldsLogo, []);
    useEffect(() => () => tex.dispose(), [tex]);
    const size: [number, number] = [width, width * (720 / 1024)];
    return (
        <group position={position}>
            {[0, Math.PI].map((ry) => (
                <mesh key={ry} rotation={[0, ry, 0]} position={[0, 0, ry ? -0.006 : 0.006]}>
                    <planeGeometry args={size} />
                    <meshStandardMaterial map={tex} transparent alphaTest={0.3} roughness={0.45} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.25} />
                </mesh>
            ))}
        </group>
    );
}

/** A fast-food stand with a tall roadside McDonald's sign. */
function Mcdonalds({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
    return (
        <group position={position} rotation={[0, rotation, 0]}>
            {/* Building: red walls, yellow trim band, flat roof */}
            <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
                <boxGeometry args={[2.2, 1.1, 1.8]} />
                <meshStandardMaterial color="#c81e1e" roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.28, 0]} castShadow>
                <boxGeometry args={[2.22, 0.22, 1.82]} />
                <meshStandardMaterial color="#ffc72c" roughness={0.6} />
            </mesh>
            <mesh position={[0, 1.13, 0]} castShadow receiveShadow>
                <boxGeometry args={[2.34, 0.08, 1.94]} />
                <meshStandardMaterial color="#e2e8f0" roughness={0.8} />
            </mesh>
            {/* Order window */}
            <mesh position={[0, 0.6, 0.91]}>
                <boxGeometry args={[0.7, 0.5, 0.03]} />
                <meshStandardMaterial color="#bfe3f5" transparent opacity={0.6} metalness={0.4} roughness={0.15} />
            </mesh>
            {/* Logo on the roof edge, over the order window */}
            <McdonaldsLogo position={[0, 1.42, 0.92]} width={0.8} />

            {/* Roadside sign: tall pole with the logo on top */}
            <mesh position={[1.5, 1.2, 0]} castShadow>
                <cylinderGeometry args={[0.06, 0.07, 2.4, 10]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.5} roughness={0.5} />
            </mesh>
            <McdonaldsLogo position={[1.5, 2.85, 0]} width={1.4} />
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

// --- Petrol pump: island, pump body, digital display, nozzle, canopy roof --------
// World-unit radius the "press E" prompt appears within. Loose enough that
// pulling up alongside the pump in a car (which is wider than a pedestrian)
// still counts as "there".
const REFUEL_RADIUS = 2.4;
// Fuel costs 1.00 for every percent of the tank that is missing (arrive at 23%,
// pay 77). Mirrors refillCost in apps/api/src/routes/fuel.ts — the server is
// the one that charges; this is only for the prompt's own copy.
const FUEL_PRICE_PER_PERCENT = 100;
const refillCost = (fuel01: number) =>
    (100 - Math.floor(Math.min(100, Math.max(0, fuel01 * 100)))) * FUEL_PRICE_PER_PERCENT;

// ---------------------------------------------------------------------------
// Petrol station
//
// A full forecourt rather than a lone pump: asphalt apron with painted bays,
// a raised island with two modern dispensers and safety bollards, a canopy on
// four columns with a red fascia and glowing downlights, a small mini-mart
// with a lit shopfront, a fuel price board, an air & water stand and planters.
// No brand marks. Everything is in the station's local frame: the island runs
// along X, the shop sits behind it at -Z, and the road side is +Z.
// ---------------------------------------------------------------------------

const STATION_RED = '#d72d2d';
const STATION_WHITE = '#f4f6f8';

/** Digital fuel price board, drawn once to a canvas. */
function makePriceBoard(): THREE.CanvasTexture {
    const W = 256, H = 448;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d')!;
    g.fillStyle = '#0b1220';
    g.fillRect(0, 0, W, H);
    // Header
    g.fillStyle = STATION_RED;
    g.fillRect(0, 0, W, 92);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 54px "Arial Black", Arial, sans-serif';
    g.fillText('FUEL', W / 2, 50);
    // Price rows
    const rows: [string, string, string][] = [
        ['UNLEADED', '1.05', '#fbbf24'],
        ['PREMIUM', '1.19', '#fbbf24'],
        ['DIESEL', '0.98', '#fbbf24'],
        ['EV CHARGE', '0.42', '#4ade80'],
    ];
    rows.forEach(([label, price, colour], i) => {
        const y = 128 + i * 82;
        g.fillStyle = '#1e293b';
        g.fillRect(14, y - 4, W - 28, 70);
        g.fillStyle = '#cbd5e1';
        g.textAlign = 'left';
        g.font = 'bold 22px Arial, sans-serif';
        g.fillText(label, 26, y + 16);
        g.fillStyle = colour;
        g.textAlign = 'right';
        g.font = 'bold 40px "Courier New", monospace';
        g.shadowColor = colour; g.shadowBlur = 10;
        g.fillText(price, W - 26, y + 44);
        g.shadowBlur = 0;
    });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

function PriceTotem({ position }: { position: [number, number, number] }) {
    const tex = useMemo(makePriceBoard, []);
    useEffect(() => () => tex.dispose(), [tex]);
    const w = 0.5, h = w * (448 / 256);
    const cy = 0.32 + h / 2;
    return (
        <group position={position}>
            {/* Plinth and frame */}
            <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.66, 0.32, 0.26]} />
                <meshStandardMaterial color="#374151" roughness={0.8} />
            </mesh>
            <mesh position={[0, cy, 0]} castShadow>
                <boxGeometry args={[w + 0.08, h + 0.08, 0.16]} />
                <meshStandardMaterial color="#1f2937" metalness={0.4} roughness={0.5} />
            </mesh>
            <mesh position={[0, cy + h / 2 + 0.07, 0]} castShadow>
                <boxGeometry args={[w + 0.12, 0.08, 0.2]} />
                <meshStandardMaterial color={STATION_RED} roughness={0.5} />
            </mesh>
            {[0, Math.PI].map((ry) => (
                <mesh key={ry} rotation={[0, ry, 0]} position={[0, cy, ry ? -0.082 : 0.082]}>
                    <planeGeometry args={[w, h]} />
                    <meshStandardMaterial map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.55} roughness={0.4} />
                </mesh>
            ))}
        </group>
    );
}

/** One modern dispenser: white cabinet, red header, lit screen, a nozzle and hose each side. */
function FuelDispenser({ position }: { position: [number, number, number] }) {
    return (
        <group position={position}>
            {/* Plinth */}
            <mesh position={[0, 0.03, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.5, 0.06, 0.34]} />
                <meshStandardMaterial color="#4b5563" roughness={0.8} />
            </mesh>
            {/* Cabinet */}
            <mesh position={[0, 0.5, 0]} castShadow>
                <boxGeometry args={[0.42, 0.88, 0.26]} />
                <meshStandardMaterial color={STATION_WHITE} roughness={0.35} metalness={0.1} />
            </mesh>
            {/* Red side panels */}
            {[-1, 1].map((sx) => (
                <mesh key={sx} position={[sx * 0.215, 0.5, 0]} castShadow>
                    <boxGeometry args={[0.02, 0.88, 0.27]} />
                    <meshStandardMaterial color={STATION_RED} roughness={0.4} />
                </mesh>
            ))}
            {/* Header with a light strip */}
            <mesh position={[0, 1.02, 0]} castShadow>
                <boxGeometry args={[0.46, 0.16, 0.3]} />
                <meshStandardMaterial color={STATION_RED} roughness={0.4} />
            </mesh>
            {[-1, 1].map((sz) => (
                <mesh key={sz} position={[0, 1.02, sz * 0.152]}>
                    <boxGeometry args={[0.38, 0.03, 0.005]} />
                    <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={1.2} />
                </mesh>
            ))}
            {/* Screens and keypads, front and back */}
            {[-1, 1].map((sz) => (
                <group key={sz} position={[0, 0, sz * 0.132]} rotation={[0, sz > 0 ? 0 : Math.PI, 0]}>
                    <mesh position={[0, 0.74, 0]}>
                        <boxGeometry args={[0.3, 0.18, 0.012]} />
                        <meshStandardMaterial color="#0b1220" emissive="#22d3ee" emissiveIntensity={0.55} />
                    </mesh>
                    <mesh position={[0, 0.55, 0]}>
                        <boxGeometry args={[0.14, 0.1, 0.012]} />
                        <meshStandardMaterial color="#1f2937" />
                    </mesh>
                    <mesh position={[0, 0.3, 0]}>
                        <boxGeometry args={[0.3, 0.2, 0.008]} />
                        <meshStandardMaterial color="#e5e7eb" roughness={0.3} metalness={0.5} />
                    </mesh>
                </group>
            ))}
            {/* Nozzles in holsters, and hoses looping down beside the cabinet */}
            {[-1, 1].map((sx) => (
                <group key={sx} position={[sx * 0.25, 0, 0]}>
                    <mesh position={[0, 0.62, 0.06]} castShadow>
                        <boxGeometry args={[0.06, 0.16, 0.08]} />
                        <meshStandardMaterial color="#111827" />
                    </mesh>
                    <mesh position={[0, 0.66, 0.11]} rotation={[0.5, 0, 0]}>
                        <cylinderGeometry args={[0.012, 0.012, 0.1, 6]} />
                        <meshStandardMaterial color="#9ca3af" metalness={0.8} roughness={0.3} />
                    </mesh>
                    <mesh position={[0, 0.48, 0.02]} rotation={[0, Math.PI / 2, Math.PI]}>
                        <torusGeometry args={[0.13, 0.014, 6, 18, Math.PI]} />
                        <meshStandardMaterial color="#111827" roughness={0.7} />
                    </mesh>
                </group>
            ))}
        </group>
    );
}

function SafetyBollard({ position }: { position: [number, number, number] }) {
    return (
        <group position={position}>
            {[0, 1, 2, 3].map((i) => (
                <mesh key={i} position={[0, 0.06 + i * 0.09, 0]} castShadow>
                    <cylinderGeometry args={[0.045, 0.045, 0.09, 10]} />
                    <meshStandardMaterial color={i % 2 ? '#111827' : '#facc15'} roughness={0.6} />
                </mesh>
            ))}
            <mesh position={[0, 0.41, 0]}>
                <sphereGeometry args={[0.045, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshStandardMaterial color="#facc15" roughness={0.6} />
            </mesh>
        </group>
    );
}

function StationPlanter({ position, w = 0.5 }: { position: [number, number, number]; w?: number }) {
    return (
        <group position={position}>
            <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
                <boxGeometry args={[w, 0.24, 0.3]} />
                <meshStandardMaterial color="#57534e" roughness={0.9} />
            </mesh>
            {[-w / 4, w / 4].map((x, i) => (
                <mesh key={i} position={[x, 0.36, 0]} castShadow>
                    <sphereGeometry args={[0.15 + i * 0.02, 10, 8]} />
                    <meshStandardMaterial color={i ? '#15803d' : '#16a34a'} roughness={0.9} />
                </mesh>
            ))}
        </group>
    );
}

/** Small convenience store behind the pumps, with a lit glass front. */
function MiniMart({ position }: { position: [number, number, number] }) {
    const W = 1.35, D = 0.75, H = 0.95;
    return (
        <group position={position}>
            {/* Walls */}
            <mesh position={[0, H / 2, 0]} castShadow receiveShadow>
                <boxGeometry args={[W, H, D]} />
                <meshStandardMaterial color="#e7e5e4" roughness={0.8} />
            </mesh>
            {/* Base course */}
            <mesh position={[0, 0.06, 0]} castShadow>
                <boxGeometry args={[W + 0.02, 0.12, D + 0.02]} />
                <meshStandardMaterial color="#57534e" roughness={0.9} />
            </mesh>
            {/* Glass shopfront (lit from inside) and door */}
            <mesh position={[-0.18, 0.5, D / 2 + 0.006]}>
                <boxGeometry args={[0.8, 0.62, 0.012]} />
                <meshStandardMaterial color="#bfdbfe" emissive="#fde68a" emissiveIntensity={0.55} transparent opacity={0.85} metalness={0.3} roughness={0.1} />
            </mesh>
            {[-0.58, -0.18, 0.22].map((x) => (
                <mesh key={x} position={[x, 0.5, D / 2 + 0.014]}>
                    <boxGeometry args={[0.03, 0.64, 0.012]} />
                    <meshStandardMaterial color="#374151" />
                </mesh>
            ))}
            <mesh position={[0.43, 0.42, D / 2 + 0.008]}>
                <boxGeometry args={[0.36, 0.72, 0.014]} />
                <meshStandardMaterial color="#1e3a5f" emissive="#fde68a" emissiveIntensity={0.25} metalness={0.4} roughness={0.2} />
            </mesh>
            {/* Roof and red fascia with a white stripe */}
            <mesh position={[0, H + 0.04, 0]} castShadow>
                <boxGeometry args={[W + 0.12, 0.08, D + 0.12]} />
                <meshStandardMaterial color={STATION_WHITE} roughness={0.6} />
            </mesh>
            <mesh position={[0, H - 0.06, D / 2 + 0.04]} castShadow>
                <boxGeometry args={[W + 0.12, 0.16, 0.06]} />
                <meshStandardMaterial color={STATION_RED} roughness={0.5} />
            </mesh>
            <mesh position={[0, H - 0.06, D / 2 + 0.072]}>
                <boxGeometry args={[W + 0.12, 0.025, 0.005]} />
                <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.6} />
            </mesh>
            {/* Rooftop AC unit */}
            <mesh position={[-0.3, H + 0.16, -0.1]} castShadow>
                <boxGeometry args={[0.36, 0.16, 0.3]} />
                <meshStandardMaterial color="#9ca3af" metalness={0.5} roughness={0.5} />
            </mesh>
        </group>
    );
}

/** Air & water stand for the forecourt. */
function AirStand({ position }: { position: [number, number, number] }) {
    return (
        <group position={position}>
            <mesh position={[0, 0.36, 0]} castShadow>
                <boxGeometry args={[0.2, 0.72, 0.16]} />
                <meshStandardMaterial color="#2563eb" roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.6, 0.082]}>
                <boxGeometry args={[0.12, 0.08, 0.005]} />
                <meshStandardMaterial color="#0b1220" emissive="#38bdf8" emissiveIntensity={0.7} />
            </mesh>
            <mesh position={[0.1, 0.32, 0.05]} rotation={[Math.PI / 2, 0, Math.PI / 2]}>
                <torusGeometry args={[0.1, 0.012, 6, 18, Math.PI * 1.5]} />
                <meshStandardMaterial color="#111827" />
            </mesh>
        </group>
    );
}

function GasPump({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
    const [near, setNear] = useState(false);
    const [busy, setBusy] = useState(false);
    const [fuelPct, setFuelPct] = useState(() => fuelState.fuel / FUEL_MAX);
    const vehicle = useCustomizationStore((s) => s.vehicle);
    const gameState = useGameStore((s) => s.gameState);
    const refreshGameState = useGameStore((s) => s.refreshGameState);

    // Proximity + the gauge reading both change every frame while the player
    // is nearby, but only the *boolean* needs to trigger a re-render — the
    // percentage just needs to be fresh by the time the prompt reads it.
    useFrame(() => {
        const dx = playerPosition.x - position[0];
        const dz = playerPosition.z - position[2];
        const isNear = dx * dx + dz * dz < REFUEL_RADIUS * REFUEL_RADIUS;
        if (isNear !== near) setNear(isNear);
        if (isNear) setFuelPct(fuelState.fuel / FUEL_MAX);
    });

    const canRefuel = near && !!vehicle && fuelPct < 0.999 && !busy;

    useEffect(() => {
        if (!canRefuel) return;
        const onKey = async (e: KeyboardEvent) => {
            if (e.key.toLowerCase() !== 'e') return;
            const cost = refillCost(fuelState.fuel / FUEL_MAX);
            if (cost <= 0 || (gameState?.cash ?? 0) < cost) return;
            setBusy(true);
            try {
                await api.post('/api/fuel/refill', { fuelPercent: (fuelState.fuel / FUEL_MAX) * 100 });
                refillFuel();
                setFuelPct(1);
                await refreshGameState();
            } catch {
                // Insufficient funds (raced by another spend) or a network
                // hiccup — the prompt just stays up so the player can retry.
            } finally {
                setBusy(false);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [canRefuel, gameState, refreshGameState]);

    const cost = refillCost(fuelPct);
    const affordable = (gameState?.cash ?? 0) >= cost;

    return (
        <group position={position} rotation={[0, rotation, 0]}>
            {near && vehicle && (
                <Html position={[0, 2.6, 0]} center zIndexRange={[15, 0]} distanceFactor={6}>
                    <div
                        className="rounded-lg px-3 py-1.5 text-center whitespace-nowrap shadow-xl"
                        style={{
                            background: 'rgba(15,23,42,0.9)',
                            border: `1px solid ${affordable ? '#4ade80' : '#f87171'}`,
                            color: 'white',
                            fontFamily: 'inherit',
                            fontSize: '13px',
                            pointerEvents: 'none',
                        }}
                    >
                        {fuelPct >= 0.999
                            ? <span className="font-bold text-emerald-400">Tank full</span>
                            : busy
                                ? 'Refuelling…'
                                : affordable
                                    ? <><span className="font-bold">E</span> to fill {100 - Math.floor(fuelPct * 100)}% — {formatCoins(cost)}</>
                                    : <span className="text-red-400">Need {formatCoins(cost)} to refuel</span>}
                    </div>
                </Html>
            )}
            {/* Forecourt apron with painted bay lines */}
            <mesh position={[0, 0.012, 0.15]} receiveShadow>
                <boxGeometry args={[3.7, 0.024, 3.3]} />
                <meshStandardMaterial color="#4b5563" roughness={0.95} />
            </mesh>
            {[-1.6, 1.6].map((x) => (
                <mesh key={x} position={[x, 0.026, 0.55]}>
                    <boxGeometry args={[0.05, 0.004, 1.9]} />
                    <meshStandardMaterial color="#f8fafc" roughness={0.8} />
                </mesh>
            ))}
            {[-0.62, 0.62].map((z) => (
                <mesh key={z} position={[0, 0.026, z]}>
                    <boxGeometry args={[2.9, 0.004, 0.04]} />
                    <meshStandardMaterial color="#facc15" roughness={0.8} />
                </mesh>
            ))}

            {/* Pumps and canopy sit left of centre so the shop shows beside them */}
            <group position={[-0.4, 0, 0]}>
            {/* Raised island with two dispensers and bollards at each end */}
            <mesh position={[0, 0.07, 0]} receiveShadow castShadow>
                <boxGeometry args={[2.1, 0.14, 0.62]} />
                <meshStandardMaterial color="#d6d3d1" roughness={0.9} />
            </mesh>
            {/* Yellow kerb edges */}
            {[-1, 1].map((sz) => (
                <mesh key={`kz${sz}`} position={[0, 0.07, sz * 0.315]}>
                    <boxGeometry args={[2.12, 0.142, 0.03]} />
                    <meshStandardMaterial color="#facc15" roughness={0.7} />
                </mesh>
            ))}
            {[-1, 1].map((sx) => (
                <mesh key={`kx${sx}`} position={[sx * 1.055, 0.07, 0]}>
                    <boxGeometry args={[0.03, 0.142, 0.64]} />
                    <meshStandardMaterial color="#facc15" roughness={0.7} />
                </mesh>
            ))}
            <FuelDispenser position={[-0.52, 0.14, 0]} />
            <FuelDispenser position={[0.52, 0.14, 0]} />
            <SafetyBollard position={[-1.0, 0.14, 0]} />
            <SafetyBollard position={[1.0, 0.14, 0]} />

            {/* Canopy: four columns, deck, red fascia with a white stripe, and
                glowing downlight panels underneath */}
            {[[-1.2, -0.5], [1.2, -0.5], [-1.2, 0.5], [1.2, 0.5]].map(([x, z]) => (
                <group key={`${x}:${z}`} position={[x, 0, z]}>
                    <mesh position={[0, 1.06, 0]} castShadow>
                        <boxGeometry args={[0.1, 2.0, 0.1]} />
                        <meshStandardMaterial color={STATION_WHITE} roughness={0.4} metalness={0.2} />
                    </mesh>
                    <mesh position={[0, 0.2, 0]} castShadow>
                        <boxGeometry args={[0.15, 0.36, 0.15]} />
                        <meshStandardMaterial color={STATION_RED} roughness={0.5} />
                    </mesh>
                </group>
            ))}
            <mesh position={[0, 2.12, 0]} castShadow receiveShadow>
                <boxGeometry args={[2.9, 0.14, 1.65]} />
                <meshStandardMaterial color={STATION_WHITE} roughness={0.5} />
            </mesh>
            <mesh position={[0, 2.1, 0]} castShadow>
                <boxGeometry args={[2.96, 0.24, 1.71]} />
                <meshStandardMaterial color={STATION_RED} roughness={0.45} />
            </mesh>
            <mesh position={[0, 2.16, 0]}>
                <boxGeometry args={[2.975, 0.035, 1.725]} />
                <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.5} />
            </mesh>
            <mesh position={[0, 2.24, 0]} castShadow>
                <boxGeometry args={[2.8, 0.04, 1.55]} />
                <meshStandardMaterial color="#e5e7eb" roughness={0.7} />
            </mesh>
            {[[-0.85, -0.38], [0, -0.38], [0.85, -0.38], [-0.85, 0.38], [0, 0.38], [0.85, 0.38]].map(([x, z]) => (
                <mesh key={`l${x}:${z}`} position={[x, 1.975, z]}>
                    <boxGeometry args={[0.46, 0.012, 0.3]} />
                    <meshStandardMaterial color="#fffbeb" emissive="#fff4d6" emissiveIntensity={1.4} />
                </mesh>
            ))}

            </group>

            {/* Mini-mart at the back right, beside the canopy */}
            <MiniMart position={[1.15, 0.024, -1.1]} />
            <StationPlanter position={[0.25, 0.024, -1.45]} w={0.42} />

            {/* Price board at the road corner, air & water by the shop */}
            <PriceTotem position={[-1.55, 0.024, 1.35]} />
            <AirStand position={[-1.55, 0.024, -1.35]} />
            <StationPlanter position={[1.55, 0.024, 1.4]} w={0.4} />
        </group>
    );
}

// --- Market stall: striped canopy + counter ---------------------------------
function Stall({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
    const colors = ['#ef4444', '#f8fafc'];
    return (
        <group position={position} rotation={[0, rotation, 0]}>
            {/* Counter */}
            <mesh position={[0, 0.28, 0]} castShadow>
                <boxGeometry args={[0.9, 0.45, 0.5]} />
                <meshStandardMaterial color="#a16207" roughness={0.8} />
            </mesh>
            {/* Goods */}
            {[-0.25, 0.05, 0.3].map((x, i) => (
                <mesh key={i} position={[x, 0.55, 0.05]}>
                    <boxGeometry args={[0.18, 0.1, 0.24]} />
                    <meshStandardMaterial color={['#f59e0b', '#22c55e', '#ef4444'][i]} />
                </mesh>
            ))}
            {/* Posts */}
            {[-0.42, 0.42].map((x) => (
                <mesh key={x} position={[x, 0.55, -0.2]}>
                    <cylinderGeometry args={[0.025, 0.025, 1.1, 6]} />
                    <meshStandardMaterial color="#78716c" />
                </mesh>
            ))}
            {/* Striped canopy */}
            {Array.from({ length: 5 }, (_, i) => (
                <mesh key={i} position={[(i - 2) * 0.21, 1.12, 0.05]} rotation={[0.35, 0, 0]}>
                    <boxGeometry args={[0.21, 0.03, 0.75]} />
                    <meshStandardMaterial color={colors[i % 2]} roughness={0.8} />
                </mesh>
            ))}
        </group>
    );
}

// --- Bus stop: shelter + sign -------------------------------------------------
function BusStop({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
    return (
        <group position={position} rotation={[0, rotation, 0]}>
            {/* Shelter posts */}
            {[-0.45, 0.45].map((x) => (
                <mesh key={x} position={[x, 0.55, -0.15]}>
                    <cylinderGeometry args={[0.03, 0.03, 1.1, 6]} />
                    <meshStandardMaterial color="#475569" metalness={0.5} />
                </mesh>
            ))}
            {/* Glass back */}
            <mesh position={[0, 0.6, -0.22]}>
                <boxGeometry args={[1.0, 0.8, 0.03]} />
                <meshStandardMaterial color="#bae6fd" transparent opacity={0.35} />
            </mesh>
            {/* Roof */}
            <mesh position={[0, 1.14, -0.08]} castShadow>
                <boxGeometry args={[1.15, 0.05, 0.55]} />
                <meshStandardMaterial color="#0ea5e9" roughness={0.6} />
            </mesh>
            {/* Bench */}
            <mesh position={[0, 0.32, -0.12]} castShadow>
                <boxGeometry args={[0.85, 0.05, 0.25]} />
                <meshStandardMaterial color="#a16207" />
            </mesh>
            {/* Sign pole */}
            <mesh position={[0.7, 0.6, 0.1]}>
                <cylinderGeometry args={[0.025, 0.025, 1.2, 6]} />
                <meshStandardMaterial color="#475569" />
            </mesh>
            <mesh position={[0.7, 1.18, 0.1]}>
                <boxGeometry args={[0.26, 0.18, 0.03]} />
                <meshStandardMaterial color="#facc15" />
            </mesh>
        </group>
    );
}

// --- Fire hydrant ---------------------------------------------------------------
function Hydrant({ position }: { position: [number, number, number] }) {
    return (
        <group position={position}>
            <mesh position={[0, 0.14, 0]} castShadow>
                <cylinderGeometry args={[0.07, 0.09, 0.28, 8]} />
                <meshStandardMaterial color="#dc2626" roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.3, 0]}>
                <sphereGeometry args={[0.06, 8, 8]} />
                <meshStandardMaterial color="#dc2626" roughness={0.6} />
            </mesh>
            {[-0.08, 0.08].map((x) => (
                <mesh key={x} position={[x, 0.16, 0]} rotation={[0, 0, Math.PI / 2]}>
                    <cylinderGeometry args={[0.03, 0.03, 0.06, 6]} />
                    <meshStandardMaterial color="#fbbf24" />
                </mesh>
            ))}
        </group>
    );
}

// --- Mailbox ---------------------------------------------------------------------
function Mailbox({ position }: { position: [number, number, number] }) {
    return (
        <group position={position}>
            <mesh position={[0, 0.25, 0]}>
                <cylinderGeometry args={[0.02, 0.02, 0.5, 6]} />
                <meshStandardMaterial color="#78716c" />
            </mesh>
            <mesh position={[0, 0.55, 0]} castShadow>
                <boxGeometry args={[0.16, 0.14, 0.26]} />
                <meshStandardMaterial color="#3b82f6" roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.55, 0.14]}>
                <boxGeometry args={[0.12, 0.1, 0.02]} />
                <meshStandardMaterial color="#1e3a8a" />
            </mesh>
        </group>
    );
}

// --- Industrial crates (kit box model, stacked) -----------------------------------
function Crates({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
    const { scene } = useGLTF(modelUrl('cars/box.glb'));
    useMemo(() => { scene.traverse((c: any) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); }, [scene]);
    return (
        <group position={position} rotation={[0, rotation, 0]}>
            <Clone object={scene} position={[-0.18, 0, 0]} scale={0.5} />
            <Clone object={scene} position={[0.22, 0, 0.12]} scale={0.5} rotation={[0, 0.6, 0]} />
            <Clone object={scene} position={[0, 0.34, 0.05]} scale={0.45} rotation={[0, 0.3, 0]} />
        </group>
    );
}

// --- Street planter (kit model) -----------------------------------------------------
function Planter({ position }: { position: [number, number, number] }) {
    const { scene } = useGLTF(modelUrl('houses/planter.glb'));
    useMemo(() => { scene.traverse((c: any) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); }, [scene]);
    return <Clone object={scene} position={position} scale={1.6} />;
}

// ---------------------------------------------------------------------------
// Driving cars navigating the road grid
//
// They walk the grid tile-by-tile like the NPCs, picking uniformly from the
// available directions at each junction, and they never stop: no tile
// reservations and no signal gate, so traffic keeps flowing and simply passes
// through anything in the way. Opposing headings sit on opposite sides of the
// road, which hides most of the overlap.
// ---------------------------------------------------------------------------
const CAR_DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// Beyond this a car is a few fogged pixels. It keeps driving, just undrawn.
const CAR_DRAW_RADIUS = 50;

function DrivingCar({ cfg }: { cfg: typeof DRIVING_CARS[number] }) {
    const ref = useRef<THREE.Group>(null);
    const { scene } = useGLTF(modelUrl(cfg.model));
    useMemo(() => { scene.traverse((c: any) => { if (c.isMesh) c.castShadow = true; }); }, [scene]);

    const drive = useRef((() => {
        // Start on this car's configured lane, offset along it so the five cars
        // don't all set off from the same end of the map.
        const col = cfg.axis === 'v' ? cfg.lane : Math.min(MAP_W - 2, CITY_TOP_ROW + cfg.offset);
        const row = cfg.axis === 'v' ? Math.min(MAP_H - 2, CITY_TOP_ROW + cfg.offset) : cfg.lane;
        let dir: [number, number] = cfg.axis === 'v' ? [0, 1] : [1, 0];

        // Nudge along the seed lane until a road tile turns up whose heading faces
        // actual road.
        let c = -1, r = -1;
        for (let i = 0; i < Math.max(MAP_W, MAP_H); i++) {
            const tc = cfg.axis === 'v' ? col : col + i;
            const tr = cfg.axis === 'v' ? row + i : row;
            if (!isRoad(tc, tr)) continue;
            const valid = CAR_DIRS.filter(([dc, dr]) => isRoad(tc + dc, tr + dr));
            if (valid.length === 0) continue;
            c = tc;
            r = tr;
            dir = valid.find(([dc, dr]) => dc === dir[0] && dr === dir[1]) ?? valid[0];
            break;
        }

        // The lane scan can come up empty — a seed row or column that never meets
        // a connected road tile. It used to fall back to the seed coordinates
        // themselves, which parked the car on a rooftop or in the sea with no
        // valid heading, and it never moved again. Sweep the whole grid instead;
        // any drivable tile is better than a stranded one.
        if (c < 0) {
            outer: for (let tr = 0; tr < MAP_H; tr++) {
                for (let tc = 0; tc < MAP_W; tc++) {
                    if (!isRoad(tc, tr)) continue;
                    const valid = CAR_DIRS.filter(([dc, dr]) => isRoad(tc + dc, tr + dr));
                    if (valid.length === 0) continue;
                    c = tc; r = tr; dir = valid[0];
                    break outer;
                }
            }
        }

        return { col: c, row: r, dir, t: 0 };
    })());

    useFrame((_, dt) => {
        const d = drive.current;
        // No drivable tile anywhere: leave the car hidden rather than sitting
        // motionless in the middle of the map.
        if (d.col < 0) { if (ref.current) ref.current.visible = false; return; }
        d.t += dt * cfg.speed * 0.5; // tiles per second

        while (d.t >= 1) {
            const next = { col: d.col + d.dir[0], row: d.row + d.dir[1] };

            // Map edge or a dead end: turn rather than stalling against it.
            if (!isRoad(next.col, next.row)) {
                const opts = CAR_DIRS.filter(([dc, dr]) => isRoad(d.col + dc, d.row + dr));
                if (opts.length === 0) {
                    // Nothing connected at all. This used to pin `t` at 1 and
                    // `break`, which froze the car permanently — every frame
                    // re-entered the same branch and bailed. Reversing always
                    // leaves somewhere to go, because the car drove in from
                    // behind it.
                    d.dir = [-d.dir[0], -d.dir[1]];
                    d.t = 0;
                    break;
                }
                d.dir = opts[Math.floor(Math.random() * opts.length)];
                continue;
            }

            d.t -= 1;
            d.col = next.col;
            d.row = next.row;

            // Equal probability across every connected road except a U-turn.
            const options = CAR_DIRS.filter(([dc, dr]) =>
                !(dc === -d.dir[0] && dr === -d.dir[1]) && isRoad(d.col + dc, d.row + dr));
            if (options.length > 0) {
                d.dir = options[Math.floor(Math.random() * options.length)];
            } else {
                d.dir = [-d.dir[0], -d.dir[1]];
            }
        }

        if (!ref.current) return;
        const [x1, z1] = gridToWorld(d.col, d.row);
        const [x2, z2] = gridToWorld(d.col + d.dir[0], d.row + d.dir[1]);
        // Interpolate toward the next tile, keeping left of this heading so
        // oncoming traffic passes on the other side rather than through us.
        const [offX, offZ] = leftOffset(d.dir);
        const px = x1 + (x2 - x1) * d.t + offX;
        const pz = z1 + (z2 - z1) * d.t + offZ;
        ref.current.position.set(px, CAR_LIFT, pz);
        ref.current.rotation.y = Math.atan2(x2 - x1, z2 - z1);

        const fromPlayerX = px - playerPosition.x;
        const fromPlayerZ = pz - playerPosition.z;
        ref.current.visible = fromPlayerX * fromPlayerX + fromPlayerZ * fromPlayerZ < CAR_DRAW_RADIUS * CAR_DRAW_RADIUS;
    });

    return <group ref={ref}><Clone object={scene} scale={CAR_SCALE} /></group>;
}

// ---------------------------------------------------------------------------
// Cartoon clouds drifting high above the city
// ---------------------------------------------------------------------------
const CLOUD_SPECS = [
    { z: -16, y: 22, speed: 0.55, scale: 1.3, seed: 1 },
    { z: -5,  y: 25, speed: 0.4,  scale: 1.6, seed: 2 },
    { z: 6,   y: 23, speed: 0.65, scale: 1.1, seed: 3 },
    { z: 15,  y: 26, speed: 0.35, scale: 1.7, seed: 4 },
    { z: -10, y: 27, speed: 0.5,  scale: 1.4, seed: 5 },
];

function CloudPuff({ spec }: { spec: typeof CLOUD_SPECS[number] }) {
    const ref = useRef<THREE.Group>(null);
    useFrame((_, dt) => {
        if (!ref.current) return;
        ref.current.position.x += dt * spec.speed;
        if (ref.current.position.x > 45) ref.current.position.x = -45;
    });
    const blobs = useMemo(() => [
        { p: [0, 0, 0] as [number, number, number], s: 1 },
        { p: [0.9, -0.1, 0.2] as [number, number, number], s: 0.7 },
        { p: [-0.85, -0.15, -0.1] as [number, number, number], s: 0.65 },
        { p: [0.3, 0.3, -0.2] as [number, number, number], s: 0.6 },
    ], []);
    return (
        <group ref={ref} position={[-45 + spec.seed * 17, spec.y, spec.z]} scale={spec.scale}>
            {blobs.map((b, i) => (
                <mesh key={i} position={b.p} scale={[b.s * 1.5, b.s * 0.8, b.s]}>
                    <sphereGeometry args={[1, 10, 10]} />
                    <meshStandardMaterial color="#ffffff" transparent opacity={0.88} roughness={1} />
                </mesh>
            ))}
        </group>
    );
}

function Clouds() {
    return <group>{CLOUD_SPECS.map((s, i) => <CloudPuff key={i} spec={s} />)}</group>;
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
        case 'stall':       return <Stall key={i} position={pos} rotation={p.rotation} />;
        case 'busstop':     return <BusStop key={i} position={pos} rotation={p.rotation} />;
        case 'hydrant':     return <Hydrant key={i} position={pos} />;
        case 'mailbox':     return <Mailbox key={i} position={pos} />;
        case 'crates':      return <Crates key={i} position={pos} rotation={p.rotation} />;
        case 'planter':     return <Planter key={i} position={pos} />;
        case 'gas-pump':    return <GasPump key={i} position={pos} rotation={p.rotation} />;
        case 'mcdonalds':   return <Mcdonalds key={i} position={pos} rotation={p.rotation} />;
        default: return null;
    }
}

export default function Props() {
    return (
        <group>
            {PROPS_CONFIG.map(renderProp)}

            {/* Traffic. Every car in the city drives — there are no parked ones,
                because a third of the vehicles standing still reads as broken
                rather than calm. */}
            {DRIVING_CARS.map((c, i) => <DrivingCar key={`drive-${i}`} cfg={c} />)}

            {/* No traffic signals, and no signal gate in the driving logic. Cars
                pass through one another and through pedestrians instead: a car
                that waits can wait forever, and a frozen junction is a far worse
                artefact than a moment of overlap. Opposing headings sit on
                opposite sides of the road, which hides most of it. */}

            {/* Sky */}
            <Clouds />
        </group>
    );
}
