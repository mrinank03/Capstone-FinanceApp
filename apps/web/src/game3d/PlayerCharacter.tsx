import { useRef, useMemo, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { gridToWorld, isWalkableWorld } from './config';
import { PLAYER_SCALE, CAR_SCALE } from './traffic';
import { TELEPORT_EVENT } from './navigation';
import { playerPosition } from './playerPosition';
import AvatarModel from './AvatarModel';

// Movement is in world units per second (frame-rate independent) and is resolved
// against the camera's own basis, so W is always "up the screen" no matter what
// angle the fixed camera sits at.
const WALK_SPEED = 9.4;
const DRIVE_SPEED = 15.6;
const MAX_STEP_DELTA = 0.05; // clamp so a backgrounded tab can't tunnel through walls
const UP = new THREE.Vector3(0, 1, 0);

// The player's car is the same size as the traffic. Kenney cars render 1.148
// units long (2.55 raw * CAR_SCALE 0.45) and this car's body box is 0.9 long at
// scale 1, so 1.275 matches them exactly. Keep in step with CAR_SCALE in Props.
// The player's car is the same kit model as the traffic, so it uses the same
// scale rather than a hand-tuned one that has to be kept in step by hand.
const VEHICLE_SCALE = 1.275 * (CAR_SCALE / 0.45);
// Same size as the crowd. Pedestrians in NPCs render between 0.536 and 0.655,
// averaging 0.596, and the avatar was left at 1.0 — a head taller than everyone
// else. Matching the mean puts the player in the same population; the name tag
// is what marks them out, not their height.
// The player stands exactly as tall as a car, like everyone else — see
// PLAYER_SCALE in traffic.ts. Their avatar is a taller model than a crowd NPC,
// so it needs its own scale to land on the same height.
const AVATAR_SCALE = PLAYER_SCALE;

// Name-tag height. The car is much lower than the standing avatar, so the tag
// has to drop with it or it floats untethered above the roof.
const NAMETAG_HEIGHT_ON_FOOT = 1.05; // just above the 0.787-tall avatar
const NAMETAG_HEIGHT_DRIVING = 0.95; // just above the 0.65-tall car

// Vehicle colours (id -> paint). Geometry is procedural below.
const VEHICLE_DEFS: Record<string, { color: string; name: string }> = {
    'red-sedan':    { color: '#ef4444', name: 'Red Sedan' },
    'blue-suv':     { color: '#3b82f6', name: 'Blue SUV' },
    'gold-sports':  { color: '#f59e0b', name: 'Gold Sports Car' },
    'green-truck':  { color: '#22c55e', name: 'Green Truck' },
    'purple-limo':  { color: '#8b5cf6', name: 'Purple Limo' },
    'black-super':  { color: '#1e293b', name: 'Black Supercar' },
};

// Procedural 3D car. When a vehicle is equipped the player *becomes* the car —
// the avatar is hidden and this is drawn centred on the player's position
// rather than parked alongside them.
function Vehicle3D({ color }: { color: string }) {
    return (
        // The body is modelled long-axis along X with the headlights at +X, but
        // the group's yaw is computed as atan2(dir.x, dir.z), which orients a
        // +Z-facing model. Without this quarter turn the car drives sideways.
        <group scale={VEHICLE_SCALE} rotation={[0, -Math.PI / 2, 0]}>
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

    const camera = useThree((s) => s.camera);
    const keys = useRef<Set<string>>(new Set());
    // Scratch vectors reused every frame to keep the loop allocation-free
    const forwardVec = useRef(new THREE.Vector3());
    const rightVec = useRef(new THREE.Vector3());
    const moveVec = useRef(new THREE.Vector3());

    const equippedVehicle = useMemo(() => (vehicle ? VEHICLE_DEFS[vehicle] : null), [vehicle]);

    // Track raw key state only — the movement itself is resolved in the frame
    // loop below so it stays in sync with the camera and the render rate.
    useEffect(() => {
        const handleDown = (e: KeyboardEvent) => keys.current.add(e.key.toLowerCase());
        const handleUp = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
        // Dropping focus mid-stride would otherwise leave a key stuck down
        const clearAll = () => keys.current.clear();

        window.addEventListener('keydown', handleDown);
        window.addEventListener('keyup', handleUp);
        window.addEventListener('blur', clearAll);
        return () => {
            window.removeEventListener('keydown', handleDown);
            window.removeEventListener('keyup', handleUp);
            window.removeEventListener('blur', clearAll);
        };
    }, []);

    // Teleport (from the HUD teleport rail): jump to a road tile instantly
    useEffect(() => {
        const handler = (e: Event) => {
            const { col, row } = (e as CustomEvent).detail as { col: number; row: number };
            const [x, z] = gridToWorld(col, row);
            targetPos.current.set(x, 0, z);
            currentPos.current.set(x, 0, z);
        };
        window.addEventListener(TELEPORT_EVENT, handler);
        return () => window.removeEventListener(TELEPORT_EVENT, handler);
    }, []);

    // Movement + animation
    useFrame((_, delta) => {
        if (!groupRef.current) return;

        // WASD is read in screen space. The basis is rebuilt from the camera
        // each frame, so W walks "up the screen" for whatever angle CAM_OFFSET
        // currently puts the fixed camera at — no hardcoded isometric maths.
        const k = keys.current;
        const fwdInput =
            (k.has('w') || k.has('arrowup') ? 1 : 0) -
            (k.has('s') || k.has('arrowdown') ? 1 : 0);
        const rightInput =
            (k.has('d') || k.has('arrowright') ? 1 : 0) -
            (k.has('a') || k.has('arrowleft') ? 1 : 0);

        if (fwdInput !== 0 || rightInput !== 0) {
            camera.getWorldDirection(forwardVec.current);
            forwardVec.current.y = 0;
            forwardVec.current.normalize();
            rightVec.current.crossVectors(forwardVec.current, UP).normalize();

            // Normalised so diagonals aren't faster than the cardinals
            moveVec.current
                .copy(forwardVec.current)
                .multiplyScalar(fwdInput)
                .addScaledVector(rightVec.current, rightInput)
                .normalize();

            const step =
                (equippedVehicle ? DRIVE_SPEED : WALK_SPEED) *
                Math.min(delta, MAX_STEP_DELTA);
            const dx = moveVec.current.x * step;
            const dz = moveVec.current.z * step;

            const t = targetPos.current;

            // Escape hatch. Collision only ever allows a step ONTO a walkable
            // tile, so standing on a non-walkable one rejects every direction and
            // traps the player for good — which is what happened when oversized
            // building meshes swallowed their neighbouring road tiles. If we ever
            // find ourselves off the network, ignore collision and let the move
            // through; it walks us back out instead of locking up.
            if (!isWalkableWorld(t.x, t.z)) {
                t.x += dx;
                t.z += dz;
            } else {
                // Per-axis collision so the player slides along the road network
                if (isWalkableWorld(t.x + dx, t.z)) t.x += dx;
                if (isWalkableWorld(t.x, t.z + dz)) t.z += dz;
            }
            isMoving.current = true;
        } else {
            isMoving.current = false;
        }

        currentPos.current.lerp(targetPos.current, 0.12);
        groupRef.current.position.x = currentPos.current.x;
        groupRef.current.position.z = currentPos.current.z;

        // Broadcast position for proximity-aware building labels
        playerPosition.x = currentPos.current.x;
        playerPosition.z = currentPos.current.z;

        // Walk bob is a footstep cue — a car doing it would look like it is
        // bouncing down the street, so vehicles stay planted.
        if (isMoving.current && !equippedVehicle) {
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
            {/* Driving replaces the character rather than adding to them, so the
                avatar is unmounted while a vehicle is equipped. */}
            {equippedVehicle
                ? <Vehicle3D color={equippedVehicle.color} />
                : (
                    <group scale={AVATAR_SCALE}>
                        <AvatarModel
                            bodyColor={bodyColor}
                            skinTone={skinTone}
                            pantsColor={pantsColor}
                            accessories={accessories}
                        />
                    </group>
                )}

            {/* Player name tag — rides on the shared group, so it tracks whichever
                of the two is currently being rendered. */}
            <Html
                position={[0, equippedVehicle ? NAMETAG_HEIGHT_DRIVING : NAMETAG_HEIGHT_ON_FOOT, 0]}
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
