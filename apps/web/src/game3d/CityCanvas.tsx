import { Suspense, useState, useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerspectiveCamera, Sky, Environment } from '@react-three/drei';
import { EffectComposer, N8AO, Bloom, SMAA, Vignette, HueSaturation, BrightnessContrast } from '@react-three/postprocessing';
import * as THREE from 'three';
import { BUILDING_CONFIG, ROAD_CONFIG, GREENERY_CONFIG } from './config';
import './assets'; // triggers GLB preloading
import Building3D from './Building3D';
import Terrain from './Terrain';
import Water from './Water';
import PalmTrees from './PalmTrees';
import Road3D from './Road3D';
import Greenery from './Greenery';
import Props from './Props';
import NPCs from './NPCs';
import PlayerCharacter from './PlayerCharacter';
import BuildingMarkerTracker from './BuildingMarkerTracker';
import { playerPosition } from './playerPosition';
import { cameraModeState } from './cameraMode';
import { useCustomizationStore } from '../stores/customization';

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
// GTA5-style chase camera — mode '2' (see cameraMode.ts; '1' is the fixed rig
// above). Unlike the fixed rig, this one rotates: its yaw tracks
// playerPosition.rot (the player/vehicle's own facing, written by
// PlayerCharacter every frame) instead of holding a locked world angle, so it
// swings around and settles in behind the car as it turns — GTA5's actual
// default camera, not a free-look orbit. It's also deliberately closer and
// lower than the fixed rig (CHASE_DISTANCE vs CAM_OFFSET's ~9.8 units out)
// for the "standing right behind the car" feel.
//
// The yaw is smoothed (shortest-path lerp) rather than snapped straight to
// the target: the player's own facing already updates instantly on input, so
// a camera that matched it 1:1 would whip around exactly as fast — smoothing
// only the camera is what gives it the trailing, slightly-behind-the-action
// feel a chase cam is supposed to have.
//
// PlayerCharacter needs no other changes for this: WASD is already resolved
// against whatever direction the live camera is facing (see the comment on
// CAM_OFFSET above), so a camera that has swung around to the car's new
// heading keeps "forward" meaning forward.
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
const CHASE_HEIGHT = 1.35;      // look-at height, a little above CAM_OFFSET's chest aim
const CHASE_PITCH = 0.28;       // fixed radians above horizontal — no free-look pitch
const CHASE_YAW_SMOOTH = 0.1;   // per-frame lerp fraction; lower = lazier trailing

function FollowCamera() {
    const camera = useThree((s) => s.camera);
    const domElement = useThree((s) => s.gl.domElement);
    const dolly = useRef(1);
    const chaseDistance = useRef(CHASE_DISTANCE_DEFAULT);
    // Starts at 0 — directly behind the player on +Z — matching the fixed
    // rig's own facing so the first switch into chase mode isn't a jump cut.
    const chaseYaw = useRef(0);

    // Wheel dollies the fixed rig, or adjusts chase distance — same input,
    // whichever mode is live reads it.
    useEffect(() => {
        const onWheel = (e: WheelEvent) => {
            e.preventDefault();
            if (cameraModeState.mode === 'chase') {
                chaseDistance.current = THREE.MathUtils.clamp(
                    chaseDistance.current * (e.deltaY > 0 ? 1.08 : 0.92),
                    CHASE_DISTANCE_MIN,
                    CHASE_DISTANCE_MAX,
                );
            } else {
                dolly.current = THREE.MathUtils.clamp(
                    dolly.current * (e.deltaY > 0 ? 1.08 : 0.92),
                    MIN_DOLLY,
                    MAX_DOLLY,
                );
            }
        };
        domElement.addEventListener('wheel', onWheel, { passive: false });
        return () => domElement.removeEventListener('wheel', onWheel);
    }, [domElement]);

    // '1' / '2' switch rigs. Guarded against typing into an overlay's inputs,
    // since '1'/'2' are also just digits.
    useEffect(() => {
        const isTyping = () => {
            const el = document.activeElement;
            return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || (el as HTMLElement).isContentEditable);
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (isTyping()) return;
            if (e.key === '1') cameraModeState.mode = 'fixed';
            else if (e.key === '2') cameraModeState.mode = 'chase';
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    // Snap to the player every frame. The player's own position is already
    // smoothed, so no extra easing is needed here — that keeps the framing rock
    // steady instead of floaty.
    useFrame(() => {
        if (cameraModeState.mode === 'chase') {
            // Shortest-path angle lerp: wrap the raw difference into (-PI, PI]
            // before scaling it down, so swinging from just-under-PI to
            // just-over-PI takes the short way round instead of spinning
            // almost a full turn the long way.
            const target = playerPosition.rot;
            const diff = THREE.MathUtils.euclideanModulo(target - chaseYaw.current + Math.PI, Math.PI * 2) - Math.PI;
            chaseYaw.current += diff * CHASE_YAW_SMOOTH;

            const d = chaseDistance.current;
            // Behind the player relative to their facing: subtract the
            // forward vector (sin yaw, cos yaw) rather than add it.
            camera.position.set(
                playerPosition.x - d * Math.sin(chaseYaw.current),
                CHASE_HEIGHT + d * Math.sin(CHASE_PITCH),
                playerPosition.z - d * Math.cos(chaseYaw.current),
            );
            camera.lookAt(playerPosition.x, CHASE_HEIGHT, playerPosition.z);
        } else {
            const d = dolly.current;
            camera.position.set(
                playerPosition.x + CAM_OFFSET.x * d,
                CAM_OFFSET.y * d,
                playerPosition.z + CAM_OFFSET.z * d,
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
const SUN_OFFSET = new THREE.Vector3(16, 24, 11);

function SunLight() {
    const lightRef = useRef<THREE.DirectionalLight>(null);
    const targetRef = useRef<THREE.Object3D>(null);

    useEffect(() => {
        if (lightRef.current && targetRef.current) {
            lightRef.current.target = targetRef.current;
        }
    }, []);

    useFrame(() => {
        const light = lightRef.current;
        const target = targetRef.current;
        if (!light || !target) return;
        target.position.set(playerPosition.x, 0, playerPosition.z);
        target.updateMatrixWorld();
        light.position.set(
            playerPosition.x + SUN_OFFSET.x,
            SUN_OFFSET.y,
            playerPosition.z + SUN_OFFSET.z,
        );
    });

    return (
        <>
            <object3D ref={targetRef} />
            <directionalLight
                ref={lightRef}
                castShadow
                intensity={2.5}
                color="#fff2d4"
                shadow-mapSize={[2048, 2048]}
                shadow-camera-left={-18}
                shadow-camera-right={18}
                shadow-camera-top={18}
                shadow-camera-bottom={-18}
                shadow-camera-near={1}
                shadow-camera-far={80}
                shadow-bias={-0.00018}
                shadow-normalBias={0.035}
            />
        </>
    );
}

// NOTE: a player-following <ContactShadows> plane used to live here. Because it
// rode along with the camera rig it read as a permanent dark blob sliding over
// the ground rather than as shadowing, so it has been removed. Real shadows
// still come from the directional sun above (which also follows the player, but
// casts genuine geometry shadows rather than tinting a disc of ground).

export default function CityCanvas({ onReady }: { onReady: () => void }) {
    const [mounted, setMounted] = useState(false);
    const bodyColor = useCustomizationStore((s) => s.bodyColor);
    const skinTone = useCustomizationStore((s) => s.skinTone);
    const pantsColor = useCustomizationStore((s) => s.pantsColor);
    const accessories = useCustomizationStore((s) => s.accessories);
    const equippedVehicle = useCustomizationStore((s) => s.vehicle);

    useEffect(() => {
        setMounted(true);
        const timer = setTimeout(() => onReady(), 1200);
        return () => clearTimeout(timer);
    }, [onReady]);

    if (!mounted) return null;

    return (
        <div className="w-full h-full bg-sky-200">
            <Canvas
                shadows
                dpr={[1, 2]}
                gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.0, antialias: true }}
            >
                <Suspense fallback={null}>
                    {/* Fixed third-person chase camera — locked angle, follows the player */}
                    <PerspectiveCamera
                        makeDefault
                        position={[CAM_OFFSET.x, CAM_OFFSET.y, CAM_OFFSET.z]}
                        fov={CAM_FOV}
                        near={0.5}
                        far={2000}
                    />
                    <FollowCamera />

                    {/* Sky, horizon & fog — ocean fades into the sky colour.
                        Sky sits well inside the camera's far plane so it isn't clipped. */}
                    <color attach="background" args={['#abdcf0']} />
                    <Sky distance={1200} sunPosition={[50, 32, 28]} turbidity={3} rayleigh={0.5} mieCoefficient={0.004} mieDirectionalG={0.8} />
                    {/* Pulled in from 62/140: at ground level the haze now reads as
                        real aerial depth and softens the island's edge. */}
                    <fog attach="fog" args={['#c6e4f4', 38, 105]} />

                    {/* Low ambient + strong warm sun = real contrast & grounded shadows */}
                    <ambientLight intensity={0.38} />
                    <hemisphereLight args={['#dceefb', '#5c7d4b', 0.42]} />
                    <SunLight />
                    <Environment preset="city" environmentIntensity={0.55} />


                    {/* World */}
                    <Terrain />
                    {/* Ocean beyond the coastline carved in config.ts's
                        LAND_SET — closes the map off with a beach and open
                        water instead of the forest that used to sit there. */}
                    <Water />
                    <PalmTrees />

                    {ROAD_CONFIG.map((tile, i) => <Road3D key={`road-${i}`} tile={tile} />)}
                    {GREENERY_CONFIG.map((g, i) => <Greenery key={`green-${i}`} config={g} />)}
                    {BUILDING_CONFIG.map(b => <Building3D key={b.id} config={b} />)}

                    {/* Feeds the HUD compass; renders nothing itself */}
                    <BuildingMarkerTracker />
                    <Props />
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

                    {/* Post-processing: ambient occlusion grounds the low-poly
                        geometry (the big realism win) + subtle bloom on lights. */}
                    <EffectComposer enableNormalPass multisampling={0}>
                        <N8AO aoRadius={1.7} intensity={2.1} distanceFalloff={1} halfRes color="black" />
                        <Bloom intensity={0.5} luminanceThreshold={0.85} luminanceSmoothing={0.2} mipmapBlur />
                        <HueSaturation saturation={0.14} />
                        <BrightnessContrast brightness={0.015} contrast={0.06} />
                        <SMAA />
                        <Vignette offset={0.36} darkness={0.26} eskil={false} />
                    </EffectComposer>
                </Suspense>
            </Canvas>
        </div>
    );
}
