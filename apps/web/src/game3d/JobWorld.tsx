// The in-city half of side jobs: destination beacons, the dog, the parcel
// stack, and the proximity checks that move a job from one phase to the next.
//
// Everything here runs in the frame loop and talks to the HUD through the
// jobWorld singleton plus the occasional store transition, so walking around
// never re-renders React.

import { useRef, type ComponentRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { BUILDING_CONFIG, gridToWorld, plotFor } from './config';
import { playerPosition } from './playerPosition';
import { PLAYER_SCALE } from './traffic';
import { useActiveJobStore, jobWorld, type JobTarget } from '../stores/activeJob';
import { useCustomizationStore } from '../stores/customization';

/** Matches WALK_SPEED in PlayerCharacter. */
const PLAYER_WALK_SPEED = 5;
const PICKUP_RADIUS = 2.5;
const DROPOFF_RADIUS = 2.5;
/** Generous, so a car can deliver without stopping dead on the spot. */
const DELIVERY_RADIUS = 3;
/** Close enough to a gig, a tenant's door or an event, on foot or by car. */
const ROUTE_RADIUS = 3;
/** How far behind the player the dog trots. */
const DOG_FOLLOW_GAP = 1.1;
// ---- The lead ----
// It runs from the player's right hand to the dog's collar. Points are in the
// avatar's and dog's local space (AvatarModel's hand sits at x -0.28, y 0.48,
// which is the right hand for a model facing +Z) and are rotated into the world
// each frame.
const HAND_LOCAL = { x: -0.28 * PLAYER_SCALE, y: 0.48 * PLAYER_SCALE, z: 0.04 };
const COLLAR_LOCAL = { x: 0, y: 0.44, z: 0.24 };
/** Rope length. A little longer than the follow gap, so it hangs slightly slack. */
const LEASH_LENGTH = DOG_FOLLOW_GAP + 0.35;
const LEASH_SEGMENTS = 16;
const LEASH_COLOR = '#dc2626';

/** Enough beacons for the biggest job (Express: 4 stops). */
const BEACON_POOL = 4;

function buildingTarget(buildingId: string) {
    const b = BUILDING_CONFIG.find((x) => x.id === buildingId);
    if (!b) return null;
    const p = plotFor(b.col, b.row);
    // Close enough once standing on the pavement in front of the plot.
    return { x: p.cx, z: p.cz, radius: Math.max(p.w, p.d) / 2 + 2 };
}

function spotWorld(spot: { col: number; row: number }) {
    const [x, z] = gridToWorld(spot.col, spot.row);
    return { x, z };
}

const near = (t: { x: number; z: number }, r: number) => Math.hypot(t.x - playerPosition.x, t.z - playerPosition.z) < r;

/** Low-poly dog — a few boxes, in keeping with the rest of the city. */
function Dog({ groupRef }: { groupRef: React.RefObject<THREE.Group> }) {
    const fur = '#a16207';
    const dark = '#422006';
    return (
        <group ref={groupRef} visible={false}>
            <mesh position={[0, 0.32, 0]} castShadow>
                <boxGeometry args={[0.28, 0.24, 0.55]} />
                <meshStandardMaterial color={fur} />
            </mesh>
            <mesh position={[0, 0.5, 0.32]} castShadow>
                <boxGeometry args={[0.24, 0.22, 0.24]} />
                <meshStandardMaterial color={fur} />
            </mesh>
            <mesh position={[0, 0.46, 0.46]} castShadow>
                <boxGeometry args={[0.12, 0.1, 0.1]} />
                <meshStandardMaterial color={dark} />
            </mesh>
            {[-0.09, 0.09].map((x) => (
                <mesh key={x} position={[x, 0.65, 0.3]} castShadow>
                    <boxGeometry args={[0.06, 0.12, 0.06]} />
                    <meshStandardMaterial color={dark} />
                </mesh>
            ))}
            {[[-0.1, 0.18], [0.1, 0.18], [-0.1, -0.18], [0.1, -0.18]].map(([x, z]) => (
                <mesh key={`${x},${z}`} position={[x, 0.1, z]} castShadow>
                    <boxGeometry args={[0.07, 0.2, 0.07]} />
                    <meshStandardMaterial color={fur} />
                </mesh>
            ))}
            <mesh position={[0, 0.45, -0.32]} rotation={[0.7, 0, 0]} castShadow>
                <boxGeometry args={[0.05, 0.05, 0.22]} />
                <meshStandardMaterial color={fur} />
            </mesh>
        </group>
    );
}

/** Parcels carried above the player's head, one box per undelivered stop. */
function ParcelStack({ groupRef }: { groupRef: React.RefObject<THREE.Group> }) {
    return (
        <group ref={groupRef} visible={false}>
            {Array.from({ length: BEACON_POOL }, (_, i) => (
                <mesh key={i} position={[0, i * 0.24, 0]} rotation={[0, i * 0.35, 0]} castShadow>
                    <boxGeometry args={[0.38, 0.22, 0.3]} />
                    <meshStandardMaterial color={i % 2 ? '#b45309' : '#d97706'} />
                </mesh>
            ))}
        </group>
    );
}

function Beacon({ groupRef }: { groupRef: (g: THREE.Group | null) => void }) {
    return (
        <group ref={groupRef} visible={false}>
            {/* Light pillar */}
            <mesh position={[0, 3, 0]}>
                <cylinderGeometry args={[0.35, 0.35, 6, 16, 1, true]} />
                <meshBasicMaterial transparent opacity={0.28} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
            {/* Ground ring */}
            <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.9, 1.2, 32]} />
                <meshBasicMaterial transparent opacity={0.8} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
        </group>
    );
}

export default function JobWorld() {
    const beacons = useRef<(THREE.Group | null)[]>([]);
    const dog = useRef<THREE.Group>(null);
    const parcels = useRef<THREE.Group>(null);
    const leash = useRef<ComponentRef<typeof Line>>(null);
    // Reused every frame: LEASH_SEGMENTS + 1 points, xyz each.
    const leashPoints = useRef(new Float32Array((LEASH_SEGMENTS + 1) * 3));
    const lastPos = useRef<{ x: number; z: number } | null>(null);
    const t = useRef(0);

    useFrame((_, dt) => {
        t.current += dt;
        const { job, phase, round, delivered, arrive, setPhase, markDelivered, route, routeDone, routeOrdered, arriveStop } = useActiveJobStore.getState();
        const inVehicle = Boolean(useCustomizationStore.getState().vehicle);
        jobWorld.inVehicle = inVehicle;

        let targets: JobTarget[] = [];
        let speed = 1;

        // ---------------- Phase logic ----------------
        if (job && phase === 'travel' && job.location) {
            const b = buildingTarget(job.location.buildingId);
            if (b) {
                targets = [{ id: 'travel', ...b, label: job.location.name.replace(/^the /, ''), color: job.color }];
                if (near(b, b.radius)) {
                    targets = [];
                    arrive();
                }
            }
        } else if (job && round && phase === 'delivering') {
            const stops = round.stops as { col: number; row: number; label: string; emoji: string }[];
            stops.forEach((s, i) => {
                if (delivered.includes(i)) return;
                const p = spotWorld(s);
                targets.push({ id: `stop${i}`, ...p, radius: DELIVERY_RADIUS, label: `${s.emoji} ${s.label}`, color: job.color });
                if (near(p, DELIVERY_RADIUS)) markDelivered(i);
            });
        } else if (job && phase === 'route') {
            // Route jobs: an ordered route shows only the next stop (the week's
            // gigs come one day at a time); an unordered one shows them all.
            const open = route.filter((r) => !routeDone.includes(r.id));
            const shown = routeOrdered ? open.slice(0, 1) : open;
            for (const stop of shown) {
                const p = spotWorld(stop);
                targets.push({ id: `route:${stop.id}`, ...p, radius: ROUTE_RADIUS, label: `${stop.emoji} ${stop.label}`, color: job.color });
            }
            const reached = shown.find((stop) => near(spotWorld(stop), ROUTE_RADIUS));
            if (reached) {
                targets = [];
                arriveStop(reached.id);
            }
        } else if (job && round && (phase === 'to_pickup' || phase === 'walking' || phase === 'to_dropoff')) {
            const pickup = spotWorld(round.pickup);
            const dropoff = spotWorld(round.dropoff);

            if (phase === 'to_pickup') {
                targets = [{ id: 'pickup', ...pickup, radius: PICKUP_RADIUS, label: `${round.dog.emoji} ${round.dog.name}`, color: job.color }];
                if (near(pickup, PICKUP_RADIUS) && !inVehicle) {
                    jobWorld.walked = 0;
                    lastPos.current = { x: playerPosition.x, z: playerPosition.z };
                    setPhase('walking');
                }
            } else {
                // The lead speed comes from the server's round so the client walks
                // no faster than the server's "too fast" check allows.
                speed = (round.walkSpeed ?? 5) / PLAYER_WALK_SPEED;
                // Odometer: on foot only, and a single-frame jump (respawn,
                // teleport) is ignored rather than counted.
                const prev = lastPos.current ?? { x: playerPosition.x, z: playerPosition.z };
                const step = Math.hypot(playerPosition.x - prev.x, playerPosition.z - prev.z);
                if (!inVehicle && step < 1.5) jobWorld.walked += step;
                lastPos.current = { x: playerPosition.x, z: playerPosition.z };

                if (phase === 'walking') {
                    if (jobWorld.walked >= round.distance) setPhase('to_dropoff');
                } else {
                    targets = [{ id: 'dropoff', ...dropoff, radius: DROPOFF_RADIUS, label: `Drop-off · ${round.dropoff.label}`, color: job.color }];
                    if (near(dropoff, DROPOFF_RADIUS)) {
                        targets = [];
                        speed = 1;
                        setPhase('done');
                    }
                }
            }
        }

        jobWorld.targets = targets;
        jobWorld.walkSpeedFactor = speed;
        const distances: Record<string, number> = {};
        let nearestId: string | null = null;
        for (const tg of targets) {
            distances[tg.id] = Math.hypot(tg.x - playerPosition.x, tg.z - playerPosition.z);
            if (nearestId === null || distances[tg.id] < distances[nearestId]) nearestId = tg.id;
        }
        jobWorld.distances = distances;
        jobWorld.nearestId = nearestId;

        // ---------------- Beacons ----------------
        const pulse = 0.85 + Math.sin(t.current * 3) * 0.15;
        beacons.current.forEach((g, i) => {
            if (!g) return;
            const tg = targets[i];
            g.visible = Boolean(tg);
            if (!tg) return;
            g.position.set(tg.x, 0, tg.z);
            g.scale.set(pulse, 1, pulse);
            g.traverse((o) => {
                const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
                if (m && 'color' in m) m.color.set(tg.color);
            });
        });

        // ---------------- Parcels ----------------
        const box = parcels.current;
        if (box) {
            const left = phase === 'delivering' && round ? round.stops.length - delivered.length : 0;
            box.visible = left > 0 && !inVehicle;
            if (box.visible) {
                box.position.set(playerPosition.x, 1.75 + Math.abs(Math.sin(t.current * 8)) * 0.03, playerPosition.z);
                box.rotation.y = playerPosition.rot;
                box.children.forEach((c, i) => { c.visible = i < left; });
            }
        }

        // ---------------- Dog ----------------
        const d = dog.current;
        if (d) {
            const showDog = round && job?.kind === 'dog_walker' && phase && ['to_pickup', 'walking', 'to_dropoff', 'done'].includes(phase);
            d.visible = Boolean(showDog);
            if (showDog) {
                if (phase === 'to_pickup') {
                    const p = spotWorld(round.pickup);
                    d.position.set(p.x + 0.6, 0, p.z);
                    d.rotation.y = Math.sin(t.current) * 0.4;
                } else if (phase !== 'done') {
                    // Trot behind the player, facing the way they are going.
                    const behindX = playerPosition.x - Math.sin(playerPosition.rot) * DOG_FOLLOW_GAP;
                    const behindZ = playerPosition.z - Math.cos(playerPosition.rot) * DOG_FOLLOW_GAP;
                    const k = Math.min(1, dt * 6);
                    const nx = d.position.x + (behindX - d.position.x) * k;
                    const nz = d.position.z + (behindZ - d.position.z) * k;
                    const mx = nx - d.position.x, mz = nz - d.position.z;
                    if (Math.hypot(mx, mz) > 0.002) d.rotation.y = Math.atan2(mx, mz);
                    // A little bounce while moving.
                    d.position.set(nx, Math.abs(Math.sin(t.current * 12)) * 0.04 * Math.min(1, Math.hypot(mx, mz) * 40), nz);
                }
            }
        }

        // ---------------- Lead ----------------
        // Only while the dog is actually on it: not before pickup, not once it
        // has been handed back, and not if the player has hopped into a car.
        const line = leash.current;
        if (line) {
            const onLead = Boolean(
                d?.visible && job?.kind === 'dog_walker' && (phase === 'walking' || phase === 'to_dropoff') && !inVehicle
            );
            line.visible = onLead;
            if (onLead && d) {
                // Rotate a local offset by a yaw into world space (three's Y rotation).
                const toWorld = (o: { x: number; y: number; z: number }, px: number, py: number, pz: number, yaw: number) => {
                    const c = Math.cos(yaw), s = Math.sin(yaw);
                    return { x: px + o.x * c + o.z * s, y: py + o.y, z: pz - o.x * s + o.z * c };
                };
                const hand = toWorld(HAND_LOCAL, playerPosition.x, playerPosition.y, playerPosition.z, playerPosition.rot);
                const collar = toWorld(COLLAR_LOCAL, d.position.x, d.position.y, d.position.z, d.rotation.y);

                // Slack rope hangs; a taut one is nearly straight. A parabola is
                // close enough to a catenary at this length, and the sag eases
                // smoothly as the dog catches up or falls behind.
                const span = Math.hypot(collar.x - hand.x, collar.y - hand.y, collar.z - hand.z);
                const sag = 0.03 + Math.max(0, LEASH_LENGTH - span) * 0.55;

                const pts = leashPoints.current;
                for (let i = 0; i <= LEASH_SEGMENTS; i++) {
                    const f = i / LEASH_SEGMENTS;
                    pts[i * 3] = hand.x + (collar.x - hand.x) * f;
                    // Never dips through the pavement, however slack it gets.
                    pts[i * 3 + 1] = Math.max(0.02, hand.y + (collar.y - hand.y) * f - sag * 4 * f * (1 - f));
                    pts[i * 3 + 2] = hand.z + (collar.z - hand.z) * f;
                }
                line.geometry.setPositions(pts);
            }
        }
    });

    return (
        <>
            {Array.from({ length: BEACON_POOL }, (_, i) => (
                <Beacon key={i} groupRef={(g) => { beacons.current[i] = g; }} />
            ))}
            <Dog groupRef={dog} />
            {/* Initial points are placeholders; the frame loop rewrites them
                and sets `visible` before the first draw. Do not pass
                visible={false} here: drei's Line forwards extra props to its
                material too, and that hid the material for good while the
                loop only ever toggled the object.
                frustumCulled off because the bounding sphere is computed from
                these placeholders, not from where the lead really is. */}
            <Line
                ref={leash}
                points={Array.from({ length: LEASH_SEGMENTS + 1 }, (_, i) => [i * 0.01, 0, 0] as [number, number, number])}
                color={LEASH_COLOR}
                lineWidth={3.5}
                frustumCulled={false}
            />
            <ParcelStack groupRef={parcels} />
        </>
    );
}
