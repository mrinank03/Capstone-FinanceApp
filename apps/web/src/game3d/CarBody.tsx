/**
 * Procedural car bodies for the dealership cars.
 *
 * The Car Kit models bake their paint into a shared colour-atlas texture, so
 * they cannot be repainted to a catalogue colour ("White Compact", "Gold
 * Hypercar"). These are built from simple boxes instead: one parametric body
 * with a preset per style, so each car gets its exact paint and its own
 * silhouette (a tall SUV, a long limo, a low wedge supercar, an open
 * convertible).
 *
 * Modelled long-axis along X with the nose at +X, then turned a quarter so it
 * faces +Z like the rest of the player's models (see Vehicle3D's old note).
 */

import type { CarStyle } from './cosmetics';

interface Shape {
    /** Body length, width, height and the height of its centre. */
    L: number; W: number; H: number; Y: number;
    /** Glass cabin length, height and fore/aft offset; 0 length = open top. */
    cabinL: number; cabinH: number; cabinX: number;
    wheelR: number; wheelX: number;
    spoiler?: 'small' | 'big';
    scoop?: boolean;
    roofRack?: boolean;
    grille?: boolean;
}

const SHAPES: Record<CarStyle, Shape> = {
    compact:     { L: 0.72, W: 0.42, H: 0.17, Y: 0.155, cabinL: 0.44, cabinH: 0.2, cabinX: -0.02, wheelR: 0.065, wheelX: 0.24 },
    hatchback:   { L: 0.8, W: 0.44, H: 0.16, Y: 0.15, cabinL: 0.5, cabinH: 0.19, cabinX: -0.08, wheelR: 0.07, wheelX: 0.27 },
    sedan:       { L: 0.92, W: 0.45, H: 0.15, Y: 0.15, cabinL: 0.44, cabinH: 0.19, cabinX: 0.0, wheelR: 0.07, wheelX: 0.3 },
    muscle:      { L: 0.98, W: 0.5, H: 0.17, Y: 0.16, cabinL: 0.36, cabinH: 0.15, cabinX: -0.1, wheelR: 0.085, wheelX: 0.32, scoop: true },
    coupe:       { L: 0.9, W: 0.46, H: 0.13, Y: 0.14, cabinL: 0.36, cabinH: 0.14, cabinX: -0.06, wheelR: 0.075, wheelX: 0.3, spoiler: 'small' },
    suv:         { L: 0.95, W: 0.5, H: 0.22, Y: 0.22, cabinL: 0.62, cabinH: 0.22, cabinX: -0.06, wheelR: 0.1, wheelX: 0.31, roofRack: true },
    luxury:      { L: 1.05, W: 0.5, H: 0.16, Y: 0.16, cabinL: 0.5, cabinH: 0.19, cabinX: -0.03, wheelR: 0.08, wheelX: 0.35, grille: true },
    sports:      { L: 0.95, W: 0.5, H: 0.12, Y: 0.13, cabinL: 0.34, cabinH: 0.12, cabinX: -0.05, wheelR: 0.075, wheelX: 0.32, spoiler: 'small' },
    convertible: { L: 0.95, W: 0.48, H: 0.14, Y: 0.14, cabinL: 0, cabinH: 0, cabinX: 0, wheelR: 0.075, wheelX: 0.31 },
    limo:        { L: 1.5, W: 0.5, H: 0.16, Y: 0.16, cabinL: 1.05, cabinH: 0.18, cabinX: -0.05, wheelR: 0.08, wheelX: 0.55, grille: true },
    supercar:    { L: 1.0, W: 0.54, H: 0.11, Y: 0.12, cabinL: 0.32, cabinH: 0.11, cabinX: -0.03, wheelR: 0.08, wheelX: 0.34, spoiler: 'big' },
    hypercar:    { L: 1.06, W: 0.56, H: 0.1, Y: 0.115, cabinL: 0.3, cabinH: 0.1, cabinX: 0.0, wheelR: 0.085, wheelX: 0.36, spoiler: 'big', scoop: true },
};

const GLASS = '#1e3a5f';
const TYRE = '#111827';
const RIM = '#cbd5e1';
const CHROME = '#e5e7eb';

export default function CarBody({
    style,
    color,
    metalness = 0.4,
    scale,
}: {
    style: CarStyle;
    color: string;
    metalness?: number;
    scale: number;
}) {
    const s = SHAPES[style];
    const top = s.Y + s.H / 2;
    const zSide = s.W / 2 + 0.005;
    const paint = <meshStandardMaterial color={color} metalness={metalness} roughness={0.3} />;

    return (
        <group scale={scale} rotation={[0, -Math.PI / 2, 0]}>
            {/* Lower body */}
            <mesh position={[0, s.Y, 0]} castShadow>
                <boxGeometry args={[s.L, s.H, s.W]} />
                {paint}
            </mesh>

            {s.cabinL > 0 ? (
                <>
                    {/* Glass cabin, with a painted roof on top */}
                    <mesh position={[s.cabinX, top + s.cabinH / 2, 0]} castShadow>
                        <boxGeometry args={[s.cabinL, s.cabinH, s.W * 0.88]} />
                        <meshStandardMaterial color={GLASS} metalness={0.7} roughness={0.15} />
                    </mesh>
                    <mesh position={[s.cabinX, top + s.cabinH + 0.012, 0]} castShadow>
                        <boxGeometry args={[s.cabinL * 0.92, 0.025, s.W * 0.9]} />
                        {paint}
                    </mesh>
                </>
            ) : (
                <>
                    {/* Open top: a raked windscreen and two seats */}
                    <mesh position={[0.08, top + 0.06, 0]} rotation={[0, 0, 0.5]}>
                        <boxGeometry args={[0.012, 0.13, s.W * 0.86]} />
                        <meshStandardMaterial color={GLASS} metalness={0.7} roughness={0.15} transparent opacity={0.8} />
                    </mesh>
                    {[-0.11, 0.11].map((z) => (
                        <mesh key={z} position={[-0.08, top + 0.05, z]}>
                            <boxGeometry args={[0.1, 0.1, 0.14]} />
                            <meshStandardMaterial color="#7c2d12" roughness={0.8} />
                        </mesh>
                    ))}
                </>
            )}

            {s.scoop && (
                <mesh position={[s.L * 0.22, top + 0.02, 0]}>
                    <boxGeometry args={[0.16, 0.04, 0.12]} />
                    <meshStandardMaterial color="#0f172a" />
                </mesh>
            )}
            {s.roofRack && (
                <mesh position={[s.cabinX, top + s.cabinH + 0.04, 0]}>
                    <boxGeometry args={[s.cabinL * 0.8, 0.02, s.W * 0.8]} />
                    <meshStandardMaterial color="#334155" />
                </mesh>
            )}
            {s.spoiler && (
                <>
                    <mesh position={[-s.L / 2 + 0.04, top + (s.spoiler === 'big' ? 0.09 : 0.05), 0]}>
                        <boxGeometry args={[0.08, 0.015, s.W * 0.95]} />
                        {paint}
                    </mesh>
                    {[-1, 1].map((side) => (
                        <mesh key={side} position={[-s.L / 2 + 0.04, top + (s.spoiler === 'big' ? 0.045 : 0.025), side * s.W * 0.35]}>
                            <boxGeometry args={[0.03, s.spoiler === 'big' ? 0.09 : 0.05, 0.015]} />
                            <meshStandardMaterial color="#111827" />
                        </mesh>
                    ))}
                </>
            )}
            {s.grille && (
                <mesh position={[s.L / 2 + 0.003, s.Y, 0]}>
                    <boxGeometry args={[0.01, s.H * 0.6, s.W * 0.5]} />
                    <meshStandardMaterial color={CHROME} metalness={0.9} roughness={0.15} />
                </mesh>
            )}

            {/* Wheels */}
            {[s.wheelX, -s.wheelX].flatMap((x) => [zSide, -zSide].map((z) => (
                <group key={`${x}:${z}`} position={[x, s.wheelR, z]} rotation={[Math.PI / 2, 0, 0]}>
                    <mesh>
                        <cylinderGeometry args={[s.wheelR, s.wheelR, 0.06, 12]} />
                        <meshStandardMaterial color={TYRE} roughness={0.9} />
                    </mesh>
                    <mesh position={[0, z > 0 ? 0.031 : -0.031, 0]}>
                        <cylinderGeometry args={[s.wheelR * 0.55, s.wheelR * 0.55, 0.004, 10]} />
                        <meshStandardMaterial color={RIM} metalness={0.8} roughness={0.2} />
                    </mesh>
                </group>
            )))}

            {/* Head and tail lights */}
            {[-1, 1].map((side) => (
                <group key={side}>
                    <mesh position={[s.L / 2, s.Y + s.H * 0.15, side * s.W * 0.32]}>
                        <boxGeometry args={[0.012, 0.035, 0.07]} />
                        <meshBasicMaterial color="#fef9c3" />
                    </mesh>
                    <mesh position={[-s.L / 2, s.Y + s.H * 0.15, side * s.W * 0.32]}>
                        <boxGeometry args={[0.012, 0.035, 0.07]} />
                        <meshBasicMaterial color="#ef4444" />
                    </mesh>
                </group>
            ))}
        </group>
    );
}
