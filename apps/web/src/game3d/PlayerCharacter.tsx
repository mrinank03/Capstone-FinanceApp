import { useRef, useMemo, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { gridToWorld, isWalkableWorld, isDrivableWorld } from './config';
import { jobWorld } from '../stores/activeJob';
import { PLAYER_SCALE, CAR_SCALE } from './traffic';
import { TELEPORT_EVENT } from './navigation';
import { playerPosition } from './playerPosition';
import { cameraModeState } from './cameraMode';
import { fuelState, depleteFuel, EMPTY_SPEED_FACTOR } from './fuelState';
import { VEHICLE_LOOKS } from './cosmetics';
import CarBody from './CarBody';
import { useCustomizationStore } from '../stores/customization';
import AvatarModel from './AvatarModel';

// Movement is in world units per second (frame-rate independent) and is resolved
// against the camera's own basis, so W is always "up the screen" no matter what
// angle the fixed camera sits at.
// Both ~30% slower than before (7.05 / 15.6): the city is small and it was
// crossed too quickly. Job allowances and speed checks in @fincraft/shared
// (CITY_WALK_SPEED, CITY_DRIVE_SPEED, DOG_WALK_SPEED) are tuned to these.
const WALK_SPEED = 5;
const DRIVE_SPEED = 11;
/** Top driving speed for the equipped car: its dealership speed boost on top of
 *  DRIVE_SPEED, cut back when the tank is empty. */
function carTopSpeed(speedBoost: number): number {
    const top = DRIVE_SPEED * (1 + speedBoost);
    return fuelState.fuel > 0 ? top : top * EMPTY_SPEED_FACTOR;
}
const MAX_STEP_DELTA = 0.05; // clamp so a backgrounded tab can't tunnel through walls
// Radians/second the vehicle's heading is allowed to change by. On foot the
// avatar snaps straight to its new heading every frame — a pedestrian
// pivoting on a dime reads fine — but the same instant snap on a car reads
// as spinning in place rather than steering, so driving caps how fast the
// heading can turn instead, giving the car an effective turning radius.
const VEHICLE_TURN_RATE = 2.4;
// How fast the car speeds up / slows down, in world-units/second^2. Driving
// used to just set position directly at a flat DRIVE_SPEED in whatever
// direction the camera implied — no ramp-up, no coasting, and A/D moved the
// car sideways relative to its own nose instead of steering it, which is why
// it read as an ice-rink drift rather than a car. Now W/S is throttle along
// the car's *own* heading and A/D is steering; VEHICLE_FRICTION is how fast
// it coasts back to a stop with no throttle held, rather than snapping to 0.
// Scaled with DRIVE_SPEED so it still reaches top speed in about the same time.
const VEHICLE_ACCEL = 18;
// Was 18 — releasing the throttle at top speed took the best part of a second
// to actually stop, which read as coasting on ice rather than a car with any
// rolling resistance. Scaled with DRIVE_SPEED, it still sheds top speed in
// ~0.46s, closer to engine braking than a genuine skid.
const VEHICLE_FRICTION = 24;
const VEHICLE_REVERSE_FACTOR = 0.4; // reverse tops out well below forward speed
// Fixed-camera (screen-relative) driving. The nose has to swing round to the
// pressed direction before the car goes anywhere useful, so it turns faster
// than tank steering does, keeps a little authority at rest so it can start
// turning from a standstill, and never drops below a crawl mid-U-turn.
// Snapping the heading instantly was tried and made the car uncontrollable.
const FIXED_TURN_RATE = 4.2;
const FIXED_MIN_TURN_SCALE = 0.4;
const FIXED_MIN_SPEED_FACTOR = 0.25;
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
    // Signed world-units/second along the vehicle's own heading. Only used
    // while driving — see the equippedVehicle branch in the frame loop below.
    const vehicleSpeed = useRef(0);

    const camera = useThree((s) => s.camera);
    const keys = useRef<Set<string>>(new Set());
    // Scratch vectors reused every frame to keep the loop allocation-free
    const forwardVec = useRef(new THREE.Vector3());
    const rightVec = useRef(new THREE.Vector3());
    const moveVec = useRef(new THREE.Vector3());

    const equippedVehicle = useMemo(() => (vehicle ? VEHICLE_LOOKS[vehicle] ?? null : null), [vehicle]);
    const equipVehicle = useCustomizationStore((s) => s.equipVehicle);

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

    // F hops out of the equipped vehicle — a one-shot action on keydown, not
    // part of the held-key set above, so it fires exactly once per press
    // rather than every frame the key stays down.
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key.toLowerCase() !== 'f' || !equippedVehicle) return;
            const el = document.activeElement;
            const isTyping = !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || (el as HTMLElement).isContentEditable);
            if (isTyping) return;
            equipVehicle(null);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [equippedVehicle, equipVehicle]);

    // Getting out shouldn't leave momentum sitting around for whenever the
    // player next gets back in — that would read as the new vehicle
    // lurching on its own the instant it's equipped.
    useEffect(() => {
        if (!equippedVehicle) vehicleSpeed.current = 0;
    }, [equippedVehicle]);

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

        const k = keys.current;
        const dt = Math.min(delta, MAX_STEP_DELTA);

        if (equippedVehicle && cameraModeState.mode === 'fixed') {
            // Fixed camera: WASD is screen-relative, like a top-down racer. W
            // drives up the screen, D to the right, and so on; diagonals work.
            // The chase cams below keep tank controls because there "forward"
            // already is the screen's up. A car still can't strafe, so instead
            // of moving sideways it turns its nose toward the pressed direction
            // at a capped rate and drives along its own heading — the same
            // movement and collision code as the other modes, below.
            const upInput = (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0);
            const rightInput = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0);
            const maxForward = carTopSpeed(equippedVehicle?.speedBoost ?? 0);

            let targetSpeed = 0;
            if (upInput !== 0 || rightInput !== 0) {
                camera.getWorldDirection(forwardVec.current);
                forwardVec.current.y = 0;
                forwardVec.current.normalize();
                rightVec.current.crossVectors(forwardVec.current, UP).normalize();
                moveVec.current
                    .copy(forwardVec.current)
                    .multiplyScalar(upInput)
                    .addScaledVector(rightVec.current, rightInput);

                const desired = Math.atan2(moveVec.current.x, moveVec.current.z);
                const heading = groupRef.current.rotation.y;
                // Shortest signed angle from where the nose points to where the
                // player wants to go, in (-PI, PI].
                const diff = Math.atan2(Math.sin(desired - heading), Math.cos(desired - heading));

                // Unlike tank steering this needs some authority at a standstill,
                // or pressing a direction the car isn't facing would do nothing.
                const turnScale = THREE.MathUtils.clamp(Math.abs(vehicleSpeed.current) / 1.2, FIXED_MIN_TURN_SCALE, 1);
                const maxTurn = FIXED_TURN_RATE * turnScale * dt;
                groupRef.current.rotation.y = heading + THREE.MathUtils.clamp(diff, -maxTurn, maxTurn);

                // Full speed once roughly lined up; slower the further off the
                // nose is, so a U-turn brakes into a tight arc rather than
                // swinging wide at top speed. Never below a crawl, so it always
                // makes progress round.
                targetSpeed = maxForward * THREE.MathUtils.clamp(Math.cos(diff), FIXED_MIN_SPEED_FACTOR, 1);
            }

            // Accelerate toward the target, shed speed at the coasting rate.
            const rate = vehicleSpeed.current < targetSpeed ? VEHICLE_ACCEL : VEHICLE_FRICTION;
            const stepToTarget = rate * dt;
            vehicleSpeed.current = vehicleSpeed.current < targetSpeed
                ? Math.min(targetSpeed, vehicleSpeed.current + stepToTarget)
                : Math.max(targetSpeed, vehicleSpeed.current - stepToTarget);
        } else if (equippedVehicle) {
            // Real car controls: W/S is throttle along the car's *own*
            // heading (not the camera), A/D steers. This is deliberately not
            // the on-foot scheme below — a car doesn't strafe.
            const throttleInput = (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0);
            const steerInput = (k.has('a') || k.has('arrowleft') ? 1 : 0) - (k.has('d') || k.has('arrowright') ? 1 : 0);

            // Running on empty slows the car rather than stopping it dead —
            // stalling outright could strand the player somewhere they can
            // never crawl back to the pump from.
            const maxForward = carTopSpeed(equippedVehicle?.speedBoost ?? 0);
            const maxReverse = maxForward * VEHICLE_REVERSE_FACTOR;

            if (throttleInput !== 0) {
                vehicleSpeed.current = THREE.MathUtils.clamp(
                    vehicleSpeed.current + throttleInput * VEHICLE_ACCEL * dt,
                    -maxReverse, maxForward,
                );
            } else {
                // Friction: coast back toward a stop instead of snapping to 0.
                const decay = VEHICLE_FRICTION * dt;
                vehicleSpeed.current = vehicleSpeed.current > 0
                    ? Math.max(0, vehicleSpeed.current - decay)
                    : Math.min(0, vehicleSpeed.current + decay);
            }

            // Steering scales down near a standstill, so the car doesn't spin
            // on the spot like a tank turret while parked — full authority by
            // 1.2 units/s (a fast walk) rather than 2, so it grips into a
            // turn sooner instead of feeling like it's easing in through mud.
            //
            // Reversing mirrors A/D, same as a real car: the back of the car
            // is what's leading while backing up, so turning the wheel left
            // swings the tail — and therefore the car's path — the opposite
            // way from what it does going forward. Math.sign(0) is 0, but
            // steerScale is already ~0 at a standstill, so the `|| 1`
            // fallback there never actually matters, just avoids a stray
            // multiply-by-zero.
            if (steerInput !== 0) {
                const steerScale = THREE.MathUtils.clamp(Math.abs(vehicleSpeed.current) / 1.2, 0, 1);
                const reverseMirror = Math.sign(vehicleSpeed.current) || 1;
                groupRef.current.rotation.y += steerInput * reverseMirror * VEHICLE_TURN_RATE * steerScale * dt;
            }
        }

        if (equippedVehicle) {
            // Both control schemes above only set heading and speed; moving,
            // fuel and collision are the same whichever camera is active.
            const heading = groupRef.current.rotation.y;
            const dx = Math.sin(heading) * vehicleSpeed.current * dt;
            const dz = Math.cos(heading) * vehicleSpeed.current * dt;

            if (Math.abs(vehicleSpeed.current) > 0.001) depleteFuel(Math.abs(vehicleSpeed.current) * dt);

            const t = targetPos.current;
            // Driving gets an extra half-unit of verge either side of the
            // tarmac (isDrivableWorld, config.ts) that walking doesn't — a
            // car clipping the very edge of the painted road shouldn't
            // hard-stop the way a pedestrian stepping off a kerb should.
            // Escape hatch — see the on-foot branch below for why.
            if (!isDrivableWorld(t.x, t.z)) {
                t.x += dx;
                t.z += dz;
            } else {
                // A blocked axis scrubs speed rather than just refusing the
                // move, so driving into a kerb reads as hitting something
                // instead of the car silently stopping mid-throttle.
                if (isDrivableWorld(t.x + dx, t.z)) t.x += dx; else vehicleSpeed.current *= 0.3;
                if (isDrivableWorld(t.x, t.z + dz)) t.z += dz; else vehicleSpeed.current *= 0.3;
            }
            isMoving.current = Math.abs(vehicleSpeed.current) > 0.01;
        } else {
            // On foot: WASD is read in screen space. The basis is rebuilt from
            // the camera each frame, so W walks "up the screen" for whatever
            // angle the fixed camera currently sits at — no hardcoded
            // isometric maths. A pedestrian genuinely can strafe, so this
            // stays a free 2D move rather than the car's throttle+steer.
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

                // A dog on the lead (side job) slows the player to its pace.
                const step = WALK_SPEED * jobWorld.walkSpeedFactor * dt;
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

                // Rotation snaps straight to the new heading — a pedestrian
                // pivoting on a dime looks fine, unlike the car above.
                const dir = targetPos.current.clone().sub(currentPos.current);
                if (dir.length() > 0.01) {
                    groupRef.current.rotation.y = Math.atan2(dir.x, dir.z);
                }
            } else {
                isMoving.current = false;
            }
        }

        currentPos.current.lerp(targetPos.current, 1 - Math.pow(0.88, dt * 60));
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
            groupRef.current.position.y *= Math.pow(0.9, dt * 60);
        }

        // Broadcast facing for the chase camera (CityCanvas), same reasoning
        // as the position above — read every frame, so a plain field beats a
        // React/zustand round trip.
        playerPosition.rot = groupRef.current.rotation.y;
        // The walk bob, so anything held in the hand (the dog's lead) bobs too.
        playerPosition.y = groupRef.current.position.y;
    });

    return (
        <group ref={groupRef}>
            {/* Driving replaces the character rather than adding to them, so the
                avatar is unmounted while a vehicle is equipped. */}
            {equippedVehicle
                ? <CarBody style={equippedVehicle.style} color={equippedVehicle.color} metalness={equippedVehicle.metalness} scale={VEHICLE_SCALE} />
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
