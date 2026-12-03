import { Suspense, useState, useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerspectiveCamera, Environment, Stars } from '@react-three/drei';
import { EffectComposer, SMAA, Vignette, HueSaturation, BrightnessContrast } from '@react-three/postprocessing';
import * as THREE from 'three';
import { BUILDING_CONFIG, GREENERY_CONFIG } from './config';
import './assets'; // triggers GLB preloading
import Building3D from './Building3D';
import Terrain from './Terrain';
import Water from './Water';
import PalmTrees from './PalmTrees';
import BeachPeople from './BeachPeople';
import Roads from './Road3D';
import Greenery from './Greenery';
import Props from './Props';
import NPCs from './NPCs';
import PlayerCharacter from './PlayerCharacter';
import JobWorld from './JobWorld';
import { playerPosition } from './playerPosition';
import { cameraModeState, usePhotoMode } from './cameraMode';
import { tutorialWorld } from './tutorialWorld';
import TutorialBeacon from './TutorialBeacon';
import StreetLights from './StreetLights';
import { useCustomizationStore } from '../stores/customization';
import { useOverlayStore } from '../stores/overlay';
import { useGraphicsStore, GRAPHICS_PRESETS, FPS_CAP, SHADOW_EVERY } from '../stores/graphics';
import { useActiveJobStore } from '../stores/activeJob';

// -----------------------------------------------------------------------------
// Fixed third-person chase camera (GTA-style).
//
// This is a PERSPECTIVE camera deliberately: an orthographic one flattens the
// city into a board-game diorama no matter how far in you zoom. Perspective
// gives parallax and real depth, which is what sells "I am a character standing
// in a world" instead of "I am looking at a map".
//
// The rig never rotates — it holds a constant offset from the player and rides
// along, so the player stays centred and framed. CAM_OFFSET alone defines the
// viewing angle; PlayerCharacter rebuilds its WASD axes from the camera basis,
// so changing this vector automatically re-calibrates the controls to match.
// Shrink it to get closer/more intimate, grow it to see more city.
//
// The X component MUST stay 0. Roads are a single axis-aligned tile wide
// (see AVENUE_COLS/STREET_ROWS in config.ts), so "screen up" has to line up
// exactly with world -Z or every key press cuts diagonally across the grid
// instead of following a street. A nonzero X here (e.g. the old (7, 8.5, 7))
// looks like a natural isometric angle but is actually pointed 45 degrees off
// the road grid, which reads as "the character drifts diagonally" even when
// only one key is held. Tune height (Y) and distance (Z) freely; leave X put.
// -----------------------------------------------------------------------------
// Pulled in to 75% of the previous (0, 8.5, 9.9). That factor is not arbitrary:
// the cars were scaled to 75% at the same time, so shrinking the rig by the same
// amount puts them back at their old on-screen size while bringing the whole
// city closer. Distance 13.05 -> 9.79.
const CAM_OFFSET = new THREE.Vector3(0, 6.38, 7.43);
const CAM_FOV = 50;
const LOOK_AT_HEIGHT = 1.0; // aim at the character's chest, not their feet
const MIN_DOLLY = 0.5;      // wheel pulls the rig in/out along CAM_OFFSET
const MAX_DOLLY = 2.8;

// -----------------------------------------------------------------------------
// Two chase rigs on top of the fixed one (see cameraMode.ts):
//
//   '2' chase     — rotates to stay behind the player/vehicle's own facing
//                   (playerPosition.rot, written by PlayerCharacter every
//                   frame), no manual look. Settles in behind the car as it
//                   turns; never fought or overridden by the mouse.
//   '3' chaseFree — GTA5-style pointer-locked mouse-look. The mouse owns the
//                   camera's yaw outright; it is not an offset from the
//                   player's facing. On foot that facing comes from the camera
//                   (see below), so an offset fed back into itself and the view
//                   swung round to the walking direction on the first step.
//                   Now nothing moves the view but the mouse, except in a
//                   moving vehicle, which eases back behind the car once the
//                   mouse has been quiet for RECENTER_DELAY_MS.
//
// Both share CHASE_DISTANCE/CHASE_HEIGHT and the same closer, lower framing
// than the fixed rig (CAM_OFFSET's ~9.8 units out) for the "standing right
// behind the car" feel.
//
// The combined yaw is smoothed (shortest-path lerp) rather than snapped
// straight to its target in both modes: the player's own facing can change
// instantly on input, and smoothing only the camera is what gives it a
// trailing, slightly-behind-the-action feel instead of whipping around at
// the same rate the car turns.
//
// PlayerCharacter needs no changes for either: on-foot WASD is resolved
// against whatever direction the live camera is facing (see the comment on
// CAM_OFFSET above), so a camera that has swung around — by auto-follow or
// free-look — keeps "forward" meaning forward; driving is heading-relative
// throttle/steer (see PlayerCharacter.tsx), which neither chase rig ever
// touches, same as GTA5's camera never fighting the car's actual controls.
//
// Not implemented: collision pull-in when a wall gets between the camera and
// the player. A per-frame raycast against the whole scene is the standard
// fix, but this scene is large enough (every road tile, every building, every
// prop) that doing it blind — without being able to see the result and tune
// which objects it should even test against — risked trading a rare clipping
// glitch for a real per-frame cost. Worth adding once someone can eyeball it.
// -----------------------------------------------------------------------------
const CHASE_DISTANCE_DEFAULT = 4.4;
const CHASE_DISTANCE_MIN = 2.2;
const CHASE_DISTANCE_MAX = 8;
const CHASE_HEIGHT = 1.35;        // look-at height, a little above CAM_OFFSET's chest aim
const CHASE_PITCH_DEFAULT = 0.28; // radians above horizontal the camera settles to
const CHASE_PITCH_MIN = -0.3;     // free-look ceiling looking down at the roof
const CHASE_PITCH_MAX = 1.0;      // free-look floor looking up
const CHASE_YAW_SMOOTH = 0.1;     // lerp fraction per 60th of a second; lower = lazier trailing
const MOUSE_SENSITIVITY = 0.0028;
// How fast a free-look pitch eases back to level, in roughly "fraction lost per
// second", and the same for yaw swinging back behind a vehicle. If free-look
// ever reads as inverted, this is a one-line fix: negate MOUSE_SENSITIVITY
// (both axes at once) or flip just one of the two movementX/movementY lines
// below for a single-axis flip — impossible to be fully sure of the sign
// blind, so tuned to be easy to correct rather than assumed correct.
const RECENTER_RATE = 0.9;
const VEHICLE_RECENTER_RATE = 2;
const RECENTER_DELAY_MS = 1500;   // how long the mouse stays quiet before a car takes the view back
const RECENTER_MIN_SPEED = 0.5;   // world units/second; a parked car leaves the view alone

// -----------------------------------------------------------------------------
// '4' photo — one fixed, hand-picked aerial of the whole island, for a clean
// screenshot. It ignores the player entirely. Seen from the south-west, so the
// sun (SUN_OFFSET, from the south-east) lights the buildings from the side and
// their shadows give the blocks depth instead of being hidden behind them.
// CityCanvas pushes the fog and the far plane out while it is live, and
// SunLight widens its shadow box to cover the whole city.
// The wheel zooms along the view line.
// -----------------------------------------------------------------------------
const PHOTO_TARGET = new THREE.Vector3(0, 0, 4);
const PHOTO_YAW = -0.55;          // radians from due south, negative = towards the west
const PHOTO_PITCH = 0.62;         // radians above the horizon (~36 degrees)
const PHOTO_DISTANCE = 80;
const PHOTO_ZOOM_MIN = 0.45;
const PHOTO_ZOOM_MAX = 1.5;
const PHOTO_FAR = 400;
const PHOTO_FOG_NEAR = 120;
const PHOTO_FOG_FAR = 320;
const DEFAULT_FAR = 120;          // matches the PerspectiveCamera below

function FollowCamera() {
    const camera = useThree((s) => s.camera);
    const photoZoom = useRef(1);
    const domElement = useThree((s) => s.gl.domElement);
    const dolly = useRef(1);
    const chaseDistance = useRef(CHASE_DISTANCE_DEFAULT);
    // Starts at 0 — directly behind the player on +Z — matching the fixed
    // rig's own facing so the first switch into a chase mode isn't a jump cut.
    const chaseYaw = useRef(0);
    // Only ever nonzero after 'chaseFree'; mode 'chase' never writes to it, so
    // it eases back to 0 and stays there.
    const mousePitchOffset = useRef(0);
    const lastLookAt = useRef(0);
    const lastPos = useRef({ x: 0, z: 0 });

    // Wheel dollies the fixed rig, or adjusts chase distance — same input,
    // whichever mode is live reads it.
    useEffect(() => {
        const onWheel = (e: WheelEvent) => {
            e.preventDefault();
            if (cameraModeState.mode === 'photo') {
                photoZoom.current = THREE.MathUtils.clamp(
                    photoZoom.current * (e.deltaY > 0 ? 1.06 : 0.94),
                    PHOTO_ZOOM_MIN,
                    PHOTO_ZOOM_MAX,
                );
            } else if (cameraModeState.mode === 'fixed') {
                dolly.current = THREE.MathUtils.clamp(
                    dolly.current * (e.deltaY > 0 ? 1.08 : 0.92),
                    MIN_DOLLY,
                    MAX_DOLLY,
                );
            } else {
                chaseDistance.current = THREE.MathUtils.clamp(
                    chaseDistance.current * (e.deltaY > 0 ? 1.08 : 0.92),
                    CHASE_DISTANCE_MIN,
                    CHASE_DISTANCE_MAX,
                );
            }
        };
        domElement.addEventListener('wheel', onWheel, { passive: false });
        return () => domElement.removeEventListener('wheel', onWheel);
    }, [domElement]);

    // '1' / '2' / '3' switch rigs. Pointer lock drives 'chaseFree''s GTA5-style
    // mouse-look (not a click-and-drag orbit). Escape frees the cursor for the HUD
    // without leaving the mode, and a click on the city takes it back. 'chase'
    // never touches pointer lock, since it has nothing to read the mouse for.
    // Guarded against typing into an overlay's inputs, since these are also just
    // digits.
    useEffect(() => {
        const syncCursor = () => {
            const wantLock = cameraModeState.mode === 'chaseFree' && !cameraModeState.cursor;
            const locked = document.pointerLockElement === domElement;
            // The promise rejects alongside pointerlockerror, which handles it.
            if (wantLock && !locked) Promise.resolve(domElement.requestPointerLock()).catch(() => {});
            else if (!wantLock && locked) document.exitPointerLock();
        };
        const freeCursor = () => {
            if (cameraModeState.mode !== 'chaseFree') return;
            cameraModeState.cursor = true;
            syncCursor();
        };
        const isTyping = () => {
            const el = document.activeElement;
            return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || (el as HTMLElement).isContentEditable);
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (isTyping()) return;
            if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
                cameraModeState.mode = e.key === '1' ? 'fixed' : e.key === '2' ? 'chase' : e.key === '3' ? 'chaseFree' : 'photo';
                cameraModeState.cursor = false;
                syncCursor();
            }
        };
        // Clicking the city to resume should not also open the building under
        // the cursor, so the click that follows this press is swallowed.
        let resuming = false;
        const onPointerDown = () => {
            if (cameraModeState.mode !== 'chaseFree' || !cameraModeState.cursor) return;
            cameraModeState.cursor = false;
            resuming = true;
            syncCursor();
        };
        const onClick = (e: MouseEvent) => {
            if (!resuming) return;
            resuming = false;
            e.preventDefault();
            e.stopPropagation();
        };
        // Losing the lock in mode 3 (Escape, alt-tab, the browser's own UI) leaves
        // the camera where it is with the cursor free, and a click picks it back up.
        const onPointerLockChange = () => {
            if (document.pointerLockElement !== domElement && cameraModeState.mode === 'chaseFree') {
                cameraModeState.cursor = true;
                resuming = false;
            }
        };
        // Browsers refuse a re-lock for a moment after Escape.
        const onPointerLockError = () => {
            if (cameraModeState.mode === 'chaseFree') cameraModeState.cursor = true;
        };
        const onMouseMove = (e: MouseEvent) => {
            if (document.pointerLockElement !== domElement) return;
            chaseYaw.current -= e.movementX * MOUSE_SENSITIVITY;
            lastLookAt.current = performance.now();
            mousePitchOffset.current = THREE.MathUtils.clamp(
                mousePitchOffset.current + e.movementY * MOUSE_SENSITIVITY,
                CHASE_PITCH_MIN - CHASE_PITCH_DEFAULT,
                CHASE_PITCH_MAX - CHASE_PITCH_DEFAULT,
            );
        };
        // Any panel or full-screen job needs the mouse, so it gets the cursor back.
        const unsubscribeOverlay = useOverlayStore.subscribe((s) => { if (s.activeOverlay) freeCursor(); });
        const unsubscribeJob = useActiveJobStore.subscribe((s) => {
            if (s.phase === 'onsite' || s.phase === 'done') freeCursor();
        });
        window.addEventListener('keydown', onKeyDown);
        document.addEventListener('mousemove', onMouseMove);
        domElement.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('click', onClick, true);
        document.addEventListener('pointerlockchange', onPointerLockChange);
        document.addEventListener('pointerlockerror', onPointerLockError);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            document.removeEventListener('mousemove', onMouseMove);
            domElement.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('click', onClick, true);
            document.removeEventListener('pointerlockchange', onPointerLockChange);
            document.removeEventListener('pointerlockerror', onPointerLockError);
            unsubscribeOverlay();
            unsubscribeJob();
        };
    }, [domElement]);

    // Snap to the player every frame. The player's own position is already
    // smoothed, so no extra easing is needed here — that keeps the framing rock
    // steady instead of floaty.
    useFrame((_, delta) => {
        const mode = cameraModeState.mode;

        if (mode === 'photo') {
            const d = PHOTO_DISTANCE * photoZoom.current;
            const flat = d * Math.cos(PHOTO_PITCH);
            camera.position.set(
                PHOTO_TARGET.x + flat * Math.sin(PHOTO_YAW),
                PHOTO_TARGET.y + d * Math.sin(PHOTO_PITCH),
                PHOTO_TARGET.z + flat * Math.cos(PHOTO_YAW),
            );
            camera.lookAt(PHOTO_TARGET);
        } else if (mode === 'chase' || mode === 'chaseFree') {
            const dt = Math.min(delta, 0.1);

            const speed = Math.hypot(
                playerPosition.x - lastPos.current.x,
                playerPosition.z - lastPos.current.z,
            ) / Math.max(delta, 1e-3);
            lastPos.current.x = playerPosition.x;
            lastPos.current.z = playerPosition.z;

            const driving = !!useCustomizationStore.getState().vehicle && speed > RECENTER_MIN_SPEED;
            const mouseQuiet = performance.now() - lastLookAt.current > RECENTER_DELAY_MS;

            if (mode === 'chase' || (driving && mouseQuiet)) {
                mousePitchOffset.current -= mousePitchOffset.current * RECENTER_RATE * dt;

                // Shortest-path angle lerp: wrap the raw difference into (-PI, PI]
                // before scaling it down, so swinging from just-under-PI to
                // just-over-PI takes the short way round instead of spinning
                // almost a full turn the long way.
                const diff = THREE.MathUtils.euclideanModulo(playerPosition.rot - chaseYaw.current + Math.PI, Math.PI * 2) - Math.PI;
                chaseYaw.current += diff * (mode === 'chase'
                    ? 1 - Math.pow(1 - CHASE_YAW_SMOOTH, dt * 60)
                    : 1 - Math.exp(-VEHICLE_RECENTER_RATE * dt));
            }

            const pitch = CHASE_PITCH_DEFAULT + mousePitchOffset.current;
            const d = chaseDistance.current;
            // Behind the player relative to their facing: subtract the
            // forward vector (sin yaw, cos yaw) rather than add it.
            camera.position.set(
                playerPosition.x - d * Math.sin(chaseYaw.current),
                CHASE_HEIGHT + d * Math.sin(pitch),
                playerPosition.z - d * Math.cos(chaseYaw.current),
            );
            camera.lookAt(playerPosition.x, CHASE_HEIGHT, playerPosition.z);
        } else {
            // The tutorial's opening fly-over swings and pulls the rig back;
            // at rest (yaw 0, zoom 1) this is the plain fixed offset.
            const d = dolly.current * tutorialWorld.cameraZoom;
            const yaw = tutorialWorld.cameraYaw;
            const ox = CAM_OFFSET.x * Math.cos(yaw) + CAM_OFFSET.z * Math.sin(yaw);
            const oz = -CAM_OFFSET.x * Math.sin(yaw) + CAM_OFFSET.z * Math.cos(yaw);
            camera.position.set(
                playerPosition.x + ox * d,
                CAM_OFFSET.y * d,
                playerPosition.z + oz * d,
            );
            camera.lookAt(playerPosition.x, LOOK_AT_HEIGHT, playerPosition.z);
        }
    });

    return null;
}

// -----------------------------------------------------------------------------
// The sun rides with the player. A directional light's shadow frustum is a fixed
// box, so a world-anchored one only casts shadows near the origin — walk away
// and every shadow silently vanishes. Following the player keeps a tight, sharp
// frustum wherever the action is (and is cheaper than covering the whole map).
// -----------------------------------------------------------------------------
//
// Following the player also makes the shadow map crawl: a frustum sliding by
// less than one shadow texel re-rasterises every edge in it. So it moves in
// whole texels, measured along the light's own axes. That is also what makes it
// safe to skip shadow redraws on a slower preset, since static shadows no longer
// change between them. The player moves on regardless (SHADOW_MAX_DRIFT), or
// their own shadow would visibly trail them.
// -----------------------------------------------------------------------------
const SUN_OFFSET = new THREE.Vector3(16, 24, 11);
const SHADOW_HALF_SIZE = 18;
const SHADOW_MAX_DRIFT = 0.4;
// Photo mode: one shadow box over the whole island instead of the player's patch.
const PHOTO_SHADOW_HALF_SIZE = 46;
const PHOTO_SHADOW_FAR = 140;
const LIGHT_FORWARD = SUN_OFFSET.clone().negate().normalize();
const LIGHT_RIGHT = LIGHT_FORWARD.clone().cross(THREE.Object3D.DEFAULT_UP).normalize();
const LIGHT_UP = LIGHT_RIGHT.clone().cross(LIGHT_FORWARD);
const _focus = new THREE.Vector3();

function SunLight({ mapSize, color, intensity }: { mapSize: number; color: string; intensity: number }) {
    const gl = useThree((s) => s.gl);
    const frame = useRef(0);
    const lastDrawn = useRef({ x: 0, z: 0 });
    const lightRef = useRef<THREE.DirectionalLight>(null);
    const targetRef = useRef<THREE.Object3D>(null);

    useEffect(() => {
        if (lightRef.current && targetRef.current) {
            lightRef.current.target = targetRef.current;
        }
    }, []);

    useEffect(() => {
        gl.shadowMap.autoUpdate = false;
        gl.shadowMap.needsUpdate = true;
        return () => { gl.shadowMap.autoUpdate = true; };
    }, [gl]);

    useFrame(() => {
        const light = lightRef.current;
        const target = targetRef.current;
        if (!light || !target) return;

        const photo = cameraModeState.mode === 'photo';
        const half = photo ? PHOTO_SHADOW_HALF_SIZE : SHADOW_HALF_SIZE;
        const cam = light.shadow.camera;
        if (cam.right !== half) {
            cam.left = -half;
            cam.right = half;
            cam.top = half;
            cam.bottom = -half;
            cam.far = photo ? PHOTO_SHADOW_FAR : 80;
            cam.updateProjectionMatrix();
            gl.shadowMap.needsUpdate = true;
        }

        const texel = (half * 2) / Math.max(mapSize, 1);
        if (photo) _focus.set(PHOTO_TARGET.x, 0, PHOTO_TARGET.z);
        else _focus.set(playerPosition.x, 0, playerPosition.z);
        const u = _focus.dot(LIGHT_RIGHT);
        const v = _focus.dot(LIGHT_UP);
        _focus.addScaledVector(LIGHT_RIGHT, Math.round(u / texel) * texel - u);
        _focus.addScaledVector(LIGHT_UP, Math.round(v / texel) * texel - v);
        target.position.copy(_focus);
        target.updateMatrixWorld();
        light.position.copy(_focus).add(SUN_OFFSET);

        const drift = Math.hypot(playerPosition.x - lastDrawn.current.x, playerPosition.z - lastDrawn.current.z);
        if (++frame.current % SHADOW_EVERY === 0 || drift > SHADOW_MAX_DRIFT) {
            gl.shadowMap.needsUpdate = true;
            lastDrawn.current.x = playerPosition.x;
            lastDrawn.current.z = playerPosition.z;
        }
    });

    return (
        <>
            <object3D ref={targetRef} />
            <directionalLight
                ref={lightRef}
                castShadow={mapSize > 0}
                intensity={intensity}
                color={color}
                shadow-mapSize={[mapSize, mapSize]}
                shadow-camera-left={-SHADOW_HALF_SIZE}
                shadow-camera-right={SHADOW_HALF_SIZE}
                shadow-camera-top={SHADOW_HALF_SIZE}
                shadow-camera-bottom={-SHADOW_HALF_SIZE}
                shadow-camera-near={1}
                shadow-camera-far={80}
                shadow-bias={-0.00018}
                shadow-normalBias={0.035}
            />
        </>
    );
}

// -----------------------------------------------------------------------------
// Day and night looks. Night swaps the sky for stars and turns the sun into a
// cool, weaker moon; a warm lantern rides with the player so the street around
// them still reads. Emissive bits (street lamps, the lighthouse, signs) were
// already there and simply show up against the dark.
// -----------------------------------------------------------------------------
const LOOKS = {
    day: {
        background: '#c6e4f4', fog: '#c6e4f4', fogNear: 38, fogFar: 105, zenith: '#6fb6e6',
        ambient: 0.38, hemiSky: '#dceefb', hemiGround: '#5c7d4b', hemi: 0.42,
        sun: '#fff2d4', sunIntensity: 2.5, env: 0.55,
        saturation: 0.14, brightness: 0.015, contrast: 0.06, vignette: 0.26,
    },
    night: {
        background: '#0b1428', fog: '#0f1b33', fogNear: 30, fogFar: 100,
        ambient: 0.07, hemiSky: '#4a62a8', hemiGround: '#0d1320', hemi: 0.28,
        sun: '#9db4ff', sunIntensity: 0.55, env: 0.06,
        saturation: -0.05, brightness: -0.06, contrast: 0.12, vignette: 0.55,
    },
} as const;

/**
 * Daytime sky: a plain vertical gradient on a sphere that rides with the camera.
 * Its horizon is exactly the fog colour, so wherever the fogged sea meets the
 * sky there is no seam. drei's <Sky> had a near-white horizon of its own, and
 * whenever a zoomed-out camera saw past the fog it showed as a white strip.
 * Drawn first, without depth, so its small radius never hides anything.
 */
const SKY_VERTEX = `
varying vec3 vDir;
void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const SKY_FRAGMENT = `
uniform vec3 horizon;
uniform vec3 zenith;
varying vec3 vDir;
void main() {
    float t = smoothstep(0.0, 0.55, vDir.y);
    gl_FragColor = vec4(mix(horizon, zenith, t), 1.0);
    // Same output conversion as the fogged meshes, or the horizon would not
    // match the fog colour exactly.
    #include <colorspace_fragment>
}`;

function GradientSky({ horizon, zenith }: { horizon: string; zenith: string }) {
    const mesh = useRef<THREE.Mesh>(null);
    const uniforms = useRef({ horizon: { value: new THREE.Color() }, zenith: { value: new THREE.Color() } });
    uniforms.current.horizon.value.set(horizon);
    uniforms.current.zenith.value.set(zenith);
    useFrame(({ camera }) => {
        if (!mesh.current) return;
        mesh.current.position.copy(camera.position);
        mesh.current.updateMatrixWorld();
    });
    return (
        <mesh ref={mesh} renderOrder={-1} frustumCulled={false}>
            <sphereGeometry args={[10, 32, 16]} />
            <shaderMaterial
                uniforms={uniforms.current}
                vertexShader={SKY_VERTEX}
                fragmentShader={SKY_FRAGMENT}
                side={THREE.BackSide}
                depthWrite={false}
                depthTest={false}
                fog={false}
            />
        </mesh>
    );
}

/** Stars that travel with the camera, so the far plane never clips them. */
function NightSky() {
    const group = useRef<THREE.Group>(null);
    useFrame(({ camera }) => {
        group.current?.position.copy(camera.position);
    });
    return (
        <group ref={group}>
            <Stars radius={70} depth={25} count={2500} factor={3} saturation={0} fade speed={0.4} />
        </group>
    );
}

/** Warm light around the player at night. */
function PlayerLantern() {
    const light = useRef<THREE.PointLight>(null);
    useFrame(() => {
        light.current?.position.set(playerPosition.x, 3.2, playerPosition.z);
    });
    return <pointLight ref={light} color="#ffc070" intensity={12} distance={14} decay={1.4} />;
}

// NOTE: a player-following <ContactShadows> plane used to live here. Because it
// rode along with the camera rig it read as a permanent dark blob sliding over
// the ground rather than as shadowing, so it has been removed. Real shadows
// still come from the directional sun above (which also follows the player, but
// casts genuine geometry shadows rather than tinting a disc of ground).

// -----------------------------------------------------------------------------
// The canvas runs on frameloop="never" and this is the only thing that draws it.
// A game never goes idle, so uncapped it renders at the display's rate for as
// long as the tab is open. An open overlay stops it outright: the panel covers
// the city and the backdrop dims and blurs what is left, so nobody is watching.
//
// "demand" is not enough for a hard cap: anything that invalidates mid-frame
// starts R3F's own loop running alongside this one.
// -----------------------------------------------------------------------------
const FRAME_TOLERANCE_MS = 2; // rAF jitter, or a 60Hz display would skip to 20fps
const MAX_FRAME_STEP = 0.1;   // seconds; a stalled tab resumes, it does not leap

function FramePacer() {
    const advance = useThree((s) => s.advance);
    const size = useThree((s) => s.size);
    const paused = useOverlayStore((s) => s.activeOverlay !== null);
    // Game time rather than wall time, so a pause is not one enormous frame.
    const time = useRef(0);

    useEffect(() => {
        // Resizing clears the canvas, so even a paused one needs this frame.
        advance(time.current);
        if (paused) return;

        const interval = 1000 / FPS_CAP - FRAME_TOLERANCE_MS;
        let last = performance.now();
        let raf = 0;
        const tick = (now: number) => {
            raf = requestAnimationFrame(tick);
            if (now - last < interval) return;
            time.current += Math.min((now - last) / 1000, MAX_FRAME_STEP);
            last = now;
            advance(time.current);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [paused, size, advance]);

    return null;
}

export default function CityCanvas({ onReady }: { onReady: () => void }) {
    const [mounted, setMounted] = useState(false);
    const bodyColor = useCustomizationStore((s) => s.bodyColor);
    const skinTone = useCustomizationStore((s) => s.skinTone);
    const pantsColor = useCustomizationStore((s) => s.pantsColor);
    const accessories = useCustomizationStore((s) => s.accessories);
    const equippedVehicle = useCustomizationStore((s) => s.vehicle);
    const quality = useGraphicsStore((s) => s.quality);
    const preset = GRAPHICS_PRESETS[quality];
    const night = useGraphicsStore((s) => s.night);
    const look = night ? LOOKS.night : LOOKS.day;
    const photo = usePhotoMode();

    useEffect(() => {
        setMounted(true);
        const timer = setTimeout(() => onReady(), 1200);
        return () => clearTimeout(timer);
    }, [onReady]);

    if (!mounted) return null;

    return (
        <div className={`w-full h-full ${night ? 'bg-slate-950' : 'bg-sky-200'}`}>
            <Canvas
                className="city-canvas"
                shadows
                // EffectComposer switches tone mapping off for as long as it is
                // mounted, so `flat` is what the city has always been rendered
                // with, and it keeps Low (no composer) looking the same.
                flat
                dpr={preset.dpr}
                frameloop="never"
                // Nothing above the movers changes, and an auto-updating root
                // would force every frozen subtree to recompute regardless.
                onCreated={({ scene }) => { scene.matrixAutoUpdate = false; }}
            >
                <FramePacer />
                <Suspense fallback={null}>
                    {/* Fixed third-person chase camera — locked angle, follows the player */}
                    <PerspectiveCamera
                        makeDefault
                        position={[CAM_OFFSET.x, CAM_OFFSET.y, CAM_OFFSET.z]}
                        fov={CAM_FOV}
                        near={0.5}
                        far={photo ? PHOTO_FAR : DEFAULT_FAR}
                    />
                    <FollowCamera />

                    {/* Sky, horizon & fog — ocean fades into the sky colour. Fog
                        is solid by 105, so `far` stops just past it. Photo mode
                        pushes both out so the whole island is clear. */}
                    <color attach="background" args={[look.background]} />
                    {night ? (
                        <NightSky />
                    ) : (
                        <GradientSky horizon={LOOKS.day.fog} zenith={LOOKS.day.zenith} />
                    )}
                    {/* Pulled in from 62/140: at ground level the haze now reads as
                        real aerial depth and softens the island's edge. */}
                    <fog
                        attach="fog"
                        args={[look.fog, photo ? PHOTO_FOG_NEAR : look.fogNear, photo ? PHOTO_FOG_FAR : look.fogFar]}
                    />

                    {/* Low ambient + strong warm sun = real contrast & grounded shadows */}
                    <ambientLight intensity={look.ambient} />
                    <hemisphereLight args={[look.hemiSky, look.hemiGround, look.hemi]} />
                    <SunLight key={`sun-${quality}`} mapSize={preset.shadowMapSize} color={look.sun} intensity={look.sunIntensity} />
                    {night && <PlayerLantern />}
                    {/* Same HDR as drei's "city" preset, served locally: the githack CDN now redirects and the browser fetch fails, which crashes the whole canvas. */}
                    <Environment files="/assets/hdri/potsdamer_platz_1k.hdr" environmentIntensity={look.env} />


                    {/* World */}
                    <Terrain />
                    {/* Ocean beyond the coastline carved in config.ts's
                        LAND_SET — closes the map off with a beach and open
                        water instead of the forest that used to sit there. */}
                    <Water />
                    <PalmTrees />
                    <BeachPeople />

                    <Roads />
                    {GREENERY_CONFIG.map((g, i) => <Greenery key={`green-${i}`} config={g} />)}
                    {BUILDING_CONFIG.map(b => <Building3D key={b.id} config={b} />)}

                    {/* Side-job beacon, the dog, and the arrive-here checks */}
                    <JobWorld />
                    {/* First-run tutorial's "go here" beacon */}
                    <TutorialBeacon />
                    <Props />
                    <StreetLights night={night} />
                    <NPCs />

                    <PlayerCharacter
                        startCol={20}
                        startRow={19}
                        bodyColor={bodyColor}
                        skinTone={skinTone}
                        pantsColor={pantsColor}
                        accessories={accessories}
                        vehicle={equippedVehicle}
                    />

                    {/* Colour grade, antialiasing and a vignette. AO and bloom are
                        gone on purpose: AO alone needed a second full geometry
                        pass, and together they kept a fanless laptop too hot. */}
                    {preset.postFx && (
                        <EffectComposer multisampling={0}>
                            <HueSaturation saturation={look.saturation} />
                            <BrightnessContrast brightness={look.brightness} contrast={look.contrast} />
                            <SMAA />
                            <Vignette offset={0.36} darkness={look.vignette} eskil={false} />
                        </EffectComposer>
                    )}
                </Suspense>
            </Canvas>
        </div>
    );
}
