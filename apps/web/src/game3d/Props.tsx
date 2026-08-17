import { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF, Clone, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import {
    gridToWorld, MAP_W, MAP_H, CITY_TOP_ROW, AVENUE_COLS, STREET_ROWS,
    PROPS_CONFIG, CARS_CONFIG, DRIVING_CARS, PropConfig, isRoad,
} from './config';
import { modelUrl } from './assets';
import {
    claimLane, releaseLane, releaseAll, lanesFor, LANE_OFFSETS, canEnter, greenAxis,
} from './traffic';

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
                <mesh key={i} position={[x, 0.55, 0.05]} castShadow>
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
                <mesh key={i} position={[(i - 2) * 0.21, 1.12, 0.05]} rotation={[0.35, 0, 0]} castShadow>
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
// These used to slide along one fixed lane and wrap around, which meant they
// never turned and could drive straight through pedestrians. They now walk the
// grid tile-by-tile like the NPCs do: at every junction they pick uniformly from
// the available directions, and they reserve the tile ahead through the shared
// traffic grid so they queue behind other agents instead of overlapping them.
// ---------------------------------------------------------------------------
const CAR_DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function DrivingCar({ cfg, index }: { cfg: typeof DRIVING_CARS[number]; index: number }) {
    const ref = useRef<THREE.Group>(null);
    const { scene } = useGLTF(modelUrl(cfg.model));
    useMemo(() => { scene.traverse((c: any) => { if (c.isMesh) c.castShadow = true; }); }, [scene]);

    const agentId = `car-${index}`;

    const drive = useRef((() => {
        // Start on this car's configured lane, offset along it so the five cars
        // don't all set off from the same end of the map.
        const col = cfg.axis === 'v' ? cfg.lane : Math.min(MAP_W - 2, CITY_TOP_ROW + cfg.offset);
        const row = cfg.axis === 'v' ? Math.min(MAP_H - 2, CITY_TOP_ROW + cfg.offset) : cfg.lane;
        let dir: [number, number] = cfg.axis === 'v' ? [0, 1] : [1, 0];

        // Nudge along until a road tile with a free lane turns up, and make sure
        // the heading faces actual road — otherwise the car never gets going.
        let c = col, r = row, lane = lanesFor(dir)[0];
        for (let i = 0; i < Math.max(MAP_W, MAP_H); i++) {
            const tc = cfg.axis === 'v' ? col : col + i;
            const tr = cfg.axis === 'v' ? row + i : row;
            if (!isRoad(tc, tr)) continue;
            const valid = CAR_DIRS.filter(([dc, dr]) => isRoad(tc + dc, tr + dr));
            if (valid.length === 0) continue;
            const d = valid.find(([dc, dr]) => dc === dir[0] && dr === dir[1]) ?? valid[0];
            const lanes = lanesFor(d);
            const l = lanes[index % lanes.length];
            if (claimLane(tc, tr, l, agentId)) { c = tc; r = tr; dir = d; lane = l; break; }
        }
        return { col: c, row: r, dir, lane, t: 0 };
    })());

    useEffect(() => () => releaseAll(agentId), [agentId]);

    useFrame(({ clock }, dt) => {
        const d = drive.current;
        d.t += dt * cfg.speed * 0.5; // tiles per second

        while (d.t >= 1) {
            const from = { col: d.col, row: d.row, lane: d.lane };
            const next = { col: d.col + d.dir[0], row: d.row + d.dir[1] };

            // Map edge: turn now rather than stalling against it forever.
            if (!isRoad(next.col, next.row)) {
                const opts = CAR_DIRS.filter(([dc, dr]) => isRoad(d.col + dc, d.row + dr));
                if (opts.length === 0) { d.t = 1; break; }
                d.dir = opts[Math.floor(Math.random() * opts.length)];
                continue;
            }

            // Red light at the junction ahead — hold at the stop line.
            if (!canEnter(next.col, next.row, d.dir, clock.elapsedTime)) {
                d.t = 1;
                break;
            }

            // Take either lane on our side; if both are taken, queue behind.
            const lanes = lanesFor(d.dir);
            let got = -1;
            for (const l of lanes) {
                if (claimLane(next.col, next.row, l, agentId)) { got = l; break; }
            }
            if (got < 0) { d.t = 1; break; }

            d.t -= 1;
            d.col = next.col;
            d.row = next.row;
            d.lane = got;
            releaseLane(from.col, from.row, from.lane, agentId);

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
        // Interpolate toward the next tile, sitting in the reserved lane.
        const off = LANE_OFFSETS[d.lane];
        const px = x1 + (x2 - x1) * d.t - d.dir[1] * off;
        const pz = z1 + (z2 - z1) * d.t + d.dir[0] * off;
        ref.current.position.set(px, CAR_LIFT, pz);
        ref.current.rotation.y = Math.atan2(x2 - x1, z2 - z1);
    });

    return <group ref={ref}><Clone object={scene} scale={CAR_SCALE} /></group>;
}

// ---------------------------------------------------------------------------
// Traffic lights — one signal head per signalled junction, driven by the same
// shared clock the cars read, so what you see always matches what they obey.
// ---------------------------------------------------------------------------
const SIGNAL_GREEN = new THREE.Color('#22c55e');
const SIGNAL_RED = new THREE.Color('#ef4444');
const SIGNAL_OFF = new THREE.Color('#3f2a2a');

function TrafficLights() {
    const nsRef = useRef<THREE.InstancedMesh>(null);
    const ewRef = useRef<THREE.InstancedMesh>(null);

    // One signal per junction, offset to the corner so it sits on the kerb.
    const junctions = useMemo(() => {
        const out: [number, number][] = [];
        for (const c of AVENUE_COLS) {
            for (const r of STREET_ROWS) {
                const [x, z] = gridToWorld(c, r);
                out.push([x, z]);
            }
        }
        return out;
    }, []);

    useFrame(({ clock }) => {
        const vGreen = greenAxis(clock.elapsedTime) === 'v';
        // North/south head shows green when the vertical axis is open; the
        // east/west head shows the complement, so they are never both green.
        for (const [mesh, isGreen] of [[nsRef.current, vGreen], [ewRef.current, !vGreen]] as const) {
            if (!mesh) continue;
            const mat = mesh.material as THREE.MeshStandardMaterial;
            mat.color.copy(isGreen ? SIGNAL_GREEN : SIGNAL_RED);
            mat.emissive.copy(isGreen ? SIGNAL_GREEN : SIGNAL_OFF);
        }
    });

    const dummy = useMemo(() => new THREE.Object3D(), []);
    const place = (mesh: THREE.InstancedMesh | null, dx: number, dz: number) => {
        if (!mesh) return;
        junctions.forEach(([x, z], i) => {
            dummy.position.set(x + dx, 1.15, z + dz);
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
    };

    useEffect(() => {
        place(nsRef.current, 0.45, 0.45);
        place(ewRef.current, -0.45, -0.45);
    }, [junctions]);

    return (
        <group>
            {/* Poles */}
            {junctions.map(([x, z], i) => (
                <group key={`pole-${i}`}>
                    <mesh position={[x + 0.45, 0.55, z + 0.45]} castShadow>
                        <cylinderGeometry args={[0.035, 0.045, 1.1, 6]} />
                        <meshStandardMaterial color="#334155" roughness={0.8} />
                    </mesh>
                    <mesh position={[x - 0.45, 0.55, z - 0.45]} castShadow>
                        <cylinderGeometry args={[0.035, 0.045, 1.1, 6]} />
                        <meshStandardMaterial color="#334155" roughness={0.8} />
                    </mesh>
                </group>
            ))}
            {/* Lamp heads: one facing each axis */}
            <instancedMesh ref={nsRef} args={[undefined, undefined, junctions.length]}>
                <sphereGeometry args={[0.11, 10, 10]} />
                <meshStandardMaterial emissiveIntensity={1.6} toneMapped={false} />
            </instancedMesh>
            <instancedMesh ref={ewRef} args={[undefined, undefined, junctions.length]}>
                <sphereGeometry args={[0.11, 10, 10]} />
                <meshStandardMaterial emissiveIntensity={1.6} toneMapped={false} />
            </instancedMesh>
        </group>
    );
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
            {DRIVING_CARS.map((c, i) => <DrivingCar key={`drive-${i}`} cfg={c} index={i} />)}

            {/* Signals at every avenue x street crossing */}
            <TrafficLights />

            {/* Sky */}
            <Clouds />
        </group>
    );
}
