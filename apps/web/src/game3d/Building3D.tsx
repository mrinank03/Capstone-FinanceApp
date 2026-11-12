import { useRef, useMemo, useState, useEffect } from 'react';
import { Html, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { Lock } from 'lucide-react';
import * as THREE from 'three';
import { plotFor, BuildingConfig } from './config';
import { modelUrl } from './assets';
import { playerPosition } from './playerPosition';
import BuildingExtras from './BuildingExtras';
import Frozen from './Frozen';
import { useGameStore } from '../stores/game';
import { useOverlayStore } from '../stores/overlay';
import { usePropertyStore, propertyForBuilding } from '../stores/properties';
import { useTutorialStore } from '../stores/tutorial';
import { useGraphicsStore } from '../stores/graphics';
import { useNarratorStore } from '../stores/narrator';
import { formatCoins } from '../services/api';

// World units from the player at which a building opens up into a full plaque.
// Everything further away collapses to a small pin, so the screen isn't buried
// under a wall of floating cards. Hysteresis stops flicker right on the edge.
const NEAR_RADIUS = 11;
const NEAR_EXIT_RADIUS = 13;

// See-through behaviour when a building sits between the camera and the player.
// The chase camera orbits with the player (see CAM_OFFSET in CityCanvas), so
// "which side occludes" isn't fixed — it has to be tested against the camera's
// actual live position every frame, not assumed from a fixed viewing angle.
const FADE_OPACITY = 0.2;    // how transparent an occluding building becomes

/** Clearance left between a building and the kerb, in world units. */
const PLOT_MARGIN = 0.3;

/*
 * Night emissive mask.
 *
 * Every building and house model is coloured from one 512x512 palette atlas
 * (16 swatches across, 4 bands down, each swatch 32x128). Glass is always the
 * light-blue swatch pair in band 1, columns 10-11, so lighting that region
 * lights every window without touching the models. The rest of the atlas is
 * kept at a low fraction of its own colour, which is the faint wall glow.
 */
const ATLAS_SWATCH_W = 1 / 16;
const ATLAS_BAND_H = 1 / 4;
const GLASS = { col0: 10, col1: 12, band: 1 };
const WINDOW_LIGHT = '#ffcf7a';
const WALL_GLOW = 0.12;
const nightMasks = new Map<string, THREE.Texture>();

function nightMask(map: THREE.Texture): THREE.Texture {
    const cached = nightMasks.get(map.uuid);
    if (cached) return cached;
    const img = map.image as CanvasImageSource & { width: number; height: number };
    const w = img.width;
    const h = img.height;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext('2d')!;
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    g.globalAlpha = WALL_GLOW;
    g.drawImage(img, 0, 0, w, h);
    g.globalAlpha = 1;
    g.fillStyle = WINDOW_LIGHT;
    g.fillRect(
        GLASS.col0 * ATLAS_SWATCH_W * w,
        GLASS.band * ATLAS_BAND_H * h,
        (GLASS.col1 - GLASS.col0) * ATLAS_SWATCH_W * w,
        ATLAS_BAND_H * h,
    );
    const tex = new THREE.CanvasTexture(canvas);
    // Match the source so the mask lines up texel for texel.
    tex.flipY = map.flipY;
    tex.colorSpace = map.colorSpace;
    tex.wrapS = map.wrapS;
    tex.wrapT = map.wrapT;
    tex.magFilter = map.magFilter;
    tex.minFilter = map.minFilter;
    tex.channel = map.channel;
    nightMasks.set(map.uuid, tex);
    return tex;
}

/** Raycast that never hits, used while a building is faded out of the way. */
const NO_RAYCAST = () => {};
const FADE_SPEED = 0.15;     // lerp factor per 60th of a second, so it dissolves rather than snaps
const OCCLUSION_PADDING = 0.3; // world-unit slack around the box, so grazing hits still fade

// Reused scratch objects — allocated once, not per building per frame.
const _camToPlayer = new THREE.Vector3();
const _box = new THREE.Box3();

export default function Building3D({ config }: { config: BuildingConfig }) {
    const groupRef = useRef<THREE.Group>(null);
    const bumpRef = useRef(0);
    const { gameState } = useGameStore();

    /**
     * Buildings sit at the centre of their plot, not at the centre of the tile
     * they are registered on.
     *
     * The avenues are 7 columns apart and the streets 6 rows, so the middle of a
     * block lands on a half-tile. Every building was therefore half a unit off
     * centre, which pushed all 33 of them over the kerb on one side.
     */
    const plot = useMemo(() => plotFor(config.col, config.row), [config.col, config.row]);
    const [x, z] = [plot.cx, plot.cz];
    const isLocked = config.minLevel ? (gameState?.level || 1) < config.minLevel : false;

    // A decorative house becomes the player's the moment a property claims its
    // slot, which is what makes a purchase visible out in the city.
    const owned = usePropertyStore((s) => s.owned);
    const ownedProperty = propertyForBuilding(config.id, owned);
    const { openOverlay } = useOverlayStore();
    const requestedScale = config.scale ?? 1;

    const [hovered, setHovered] = useState(false);
    const [near, setNear] = useState(false);
    const nearRef = useRef(false);
    const opacityRef = useRef(1);
    /** Whether this building is currently letting clicks through. */
    const clickThroughRef = useRef(false);

    const { scene } = useGLTF(modelUrl(config.model));

    const { model, height, size, materials, meshes, scale } = useMemo(() => {
        const clone = scene.clone(true);
        // Materials are cloned per building instance, so fading one building's
        // materials never bleeds into another building sharing the same source
        // GLTF material.
        const mats: THREE.Material[] = [];
        const ms: THREE.Mesh[] = [];
        clone.traverse((child: any) => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
                child.material = child.material.clone();
                mats.push(child.material);
                ms.push(child);
            }
        });
        const box = new THREE.Box3().setFromObject(clone);
        const rawW = box.max.x - box.min.x;
        const rawH = box.max.y - box.min.y;
        const rawD = box.max.z - box.min.z;

        // A quarter turn swaps which way the model faces across the plot.
        const quarter = Math.round((config.rotation ?? 0) / (Math.PI / 2)) & 3;
        const acrossX = quarter === 1 || quarter === 3 ? rawD : rawW;
        const acrossZ = quarter === 1 || quarter === 3 ? rawW : rawD;

        /**
         * Shrink to fit the plot.
         *
         * Scales were hand-set against an older, narrower road. Widening the
         * carriageway to 3 units left blocks 4.0 x 3.0 while the standard
         * building was 4.4 x 4.4, so every one of them spilled onto the tarmac.
         * Clamping here rather than editing 33 numbers means the fit survives the
         * next time the road or the grid changes — a building can ask for any
         * scale it likes and simply gets the largest one its plot allows.
         */
        const fitted = Math.min(
            requestedScale,
            (plot.w - PLOT_MARGIN) / acrossX,
            (plot.d - PLOT_MARGIN) / acrossZ,
        );

        // Height is free — nothing above the plot to bump into — so a landmark
        // that cannot get wider can still get taller.
        const tall = config.heightScale ?? 1;
        const s = { w: rawW * fitted, h: rawH * fitted * tall, d: rawD * fitted };
        return {
            model: clone,
            height: s.h,
            size: s,
            materials: mats,
            meshes: ms,
            scale: [fitted, fitted * tall, fitted] as [number, number, number],
        };
    }, [scene, requestedScale, plot.w, plot.d, config.rotation, config.heightScale]);

    // Night: windows light up warm, the rest of the building glows faintly from
    // its own texture so walls and signs still read against the dark. Both come
    // from one emissive mask built off the shared colormap (nightMask below).
    // Landmarks burn a little brighter than filler blocks. Ground pools of light
    // around each plot come from StreetLights.tsx.
    const night = useGraphicsStore((s) => s.night);
    useEffect(() => {
        const glow = config.type === 'interactive' ? 1 : 0.75;
        for (const m of materials) {
            const mat = m as THREE.MeshStandardMaterial;
            if (!mat.isMeshStandardMaterial) continue;
            if (!mat.userData.dayEmissive) {
                mat.userData.dayEmissive = {
                    color: mat.emissive.clone(),
                    map: mat.emissiveMap,
                    intensity: mat.emissiveIntensity,
                };
            }
            const day = mat.userData.dayEmissive;
            const nextMap = night ? (mat.map ? nightMask(mat.map) : day.map) : day.map;
            if (nextMap !== mat.emissiveMap) mat.needsUpdate = true;
            if (night) {
                mat.emissive.set('#ffffff');
                mat.emissiveMap = nextMap;
                mat.emissiveIntensity = glow;
            } else {
                mat.emissive.copy(day.color);
                mat.emissiveMap = day.map;
                mat.emissiveIntensity = day.intensity;
            }
        }
    }, [night, materials, config.type]);

    /**
     * Open this building.
     *
     * Shared by the 3D mesh and the floating plaque. The plaque is DOM rather
     * than geometry, so its event object is a React synthetic one and this must
     * not assume a three.js intersection — hence no reliance on anything beyond
     * stopPropagation.
     */
    const openBuilding = (e?: { stopPropagation?: () => void }) => {
        e?.stopPropagation?.();

        if (ownedProperty) {
            openOverlay('properties');
            bumpRef.current = 1;
            return;
        }
        if (config.type !== 'interactive' || isLocked) return;
        bumpRef.current = 1;
        window.dispatchEvent(new CustomEvent('fincraft:building_clicked', {
            detail: { buildingId: config.id, buildingType: config.type, mechanic: config.mechanic },
        }));
    };

    const handleClick = (e: any) => openBuilding(e);

    const interactive = (config.type === 'interactive' && !isLocked) || !!ownedProperty;

    useFrame(({ camera }, dt) => {
        if (!groupRef.current) return;
        // Click-bump animation
        if (bumpRef.current > 0.001) {
            groupRef.current.position.y = Math.sin(bumpRef.current * Math.PI) * 0.4;
            bumpRef.current = Math.max(0, bumpRef.current - 3.6 * dt);
        } else {
            groupRef.current.position.y = 0;
        }

        // --- See-through when this building hides the player -----------------
        // Build the building's world-space bounding box, then measure how close
        // the camera->player segment passes to it. The camera follows the player
        // around, so this has to be a real geometric test against the live
        // camera rather than a fixed "buildings in front are the ones at greater
        // Z" rule, which only held for a stationary camera.
        _box.min.set(x - size.w / 2, 0, z - size.d / 2);
        _box.max.set(x + size.w / 2, height, z + size.d / 2);

        _camToPlayer.set(
            playerPosition.x - camera.position.x,
            // Aim at the character's torso, matching the camera's own look target,
            // so a low wall the player is visible over doesn't count as occluding.
            1.0 - camera.position.y,
            playerPosition.z - camera.position.z,
        );
        const segLen = _camToPlayer.length();
        let occluding = false;
        if (segLen > 1e-4) {
            _camToPlayer.divideScalar(segLen); // normalise in place -> direction

            // Slab method: find the segment's overlap interval with the AABB.
            let tMin = 0;
            let tMax = segLen;
            const o = camera.position;
            const pad = OCCLUSION_PADDING;
            const lo = [_box.min.x - pad, _box.min.y - pad, _box.min.z - pad];
            const hi = [_box.max.x + pad, _box.max.y + pad, _box.max.z + pad];
            const org = [o.x, o.y, o.z];
            const dir = [_camToPlayer.x, _camToPlayer.y, _camToPlayer.z];

            for (let i = 0; i < 3 && tMin <= tMax; i++) {
                if (Math.abs(dir[i]) < 1e-8) {
                    // Segment is parallel to this slab: miss unless it starts inside.
                    if (org[i] < lo[i] || org[i] > hi[i]) { tMin = 1; tMax = 0; }
                    continue;
                }
                let t1 = (lo[i] - org[i]) / dir[i];
                let t2 = (hi[i] - org[i]) / dir[i];
                if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
                if (t1 > tMin) tMin = t1;
                if (t2 < tMax) tMax = t2;
            }
            // An overlap that ends before the player means the building really is
            // in front of them rather than behind.
            occluding = tMin <= tMax && tMax > 0 && tMin < segLen;
        }

        /**
         * A building fading out of the way must also stop catching clicks.
         *
         * Fading only changed material opacity, so the wall you were looking
         * through still swallowed the raycast and the building you could plainly
         * see behind it was unclickable. Setting `raycast` on the wrapping group
         * would not help — the raycaster walks into children regardless of what
         * the parent says — so each mesh is switched individually.
         */
        if (occluding !== clickThroughRef.current) {
            clickThroughRef.current = occluding;
            for (const mesh of meshes) {
                mesh.raycast = occluding ? NO_RAYCAST : (THREE.Mesh.prototype.raycast as typeof mesh.raycast);
            }
        }

        const goal = occluding ? FADE_OPACITY : 1;
        const cur = opacityRef.current;
        if (Math.abs(cur - goal) > 0.004) {
            const next = cur + (goal - cur) * (1 - Math.pow(1 - FADE_SPEED, dt * 60));
            opacityRef.current = next;
            for (const m of materials) {
                const mat = m as THREE.MeshStandardMaterial;
                mat.transparent = next < 0.999;
                mat.opacity = next;
                // Keep writing depth while essentially opaque, drop it once see-
                // through so the player reads cleanly through the wall.
                mat.depthWrite = next > 0.99;
            }
        }

        if (config.type === 'interactive') {
            // Player proximity, with a wider exit radius so a building sitting
            // right on the boundary doesn't strobe between plaque and pin.
            const dx = playerPosition.x - x;
            const dz = playerPosition.z - z;
            const distSq = dx * dx + dz * dz;
            const threshold = nearRef.current ? NEAR_EXIT_RADIUS : NEAR_RADIUS;
            const isNear = distSq < threshold * threshold;
            if (isNear !== nearRef.current) {
                nearRef.current = isNear;
                setNear(isNear);
            }
        }
    });

    const showPlaque = hovered || near;
    // A guide or narrator is talking: keep the city's name tags out of the way.
    const tutorialTalking = useTutorialStore((s) => s.active && s.phase === 'lines');
    const narratorTalking = useNarratorStore((s) => Boolean(s.active));
    const hideTags = tutorialTalking || narratorTalking;

    return (
        <group position={[x, 0, z]}>
            <group
                ref={groupRef}
                scale={scale}
                rotation={[0, config.rotation ?? 0, 0]}
                onClick={handleClick}
                onPointerOver={() => {
                    if (config.type === 'interactive' || ownedProperty) setHovered(true);
                    if (interactive) document.body.style.cursor = 'pointer';
                }}
                onPointerOut={() => {
                    setHovered(false);
                    document.body.style.cursor = 'default';
                }}
            >
                <Frozen><primitive object={model} /></Frozen>
            </group>

            {config.feature === 'smokestacks' && <Smokestacks height={height} />}
            {(config.signText || config.extra) && <BuildingExtras config={config} size={size} />}

            {/* Owned property plaque — same shape as the landmark plaques so it
                reads as part of the city rather than as UI pinned over it. */}
            {ownedProperty && !hideTags && (
                <Html position={[0, height + 0.7, 0]} center zIndexRange={[15, 0]}>
                    <div
                        onClick={openBuilding}
                        className="rounded-lg shadow-xl whitespace-nowrap text-center overflow-hidden"
                        style={{
                            pointerEvents: 'auto',
                            cursor: 'pointer',
                            background: 'rgba(6,78,59,0.92)',
                            border: '2px solid #34d399',
                            boxShadow: '0 4px 14px rgba(0,0,0,0.35), 0 0 10px #34d39955',
                        }}
                    >
                        <div className="px-3 pt-1 font-extrabold text-[13px] tracking-wide text-white">
                            {ownedProperty.name}
                        </div>
                        <div className="px-3 pb-1 text-[9px] font-semibold text-emerald-300">
                            {ownedProperty.passiveIncome
                                ? `+${formatCoins(ownedProperty.passiveIncome)} / month`
                                : 'Owned'}
                        </div>
                    </div>
                </Html>
            )}

            {/* Roblox-style plaque with tagline; collapses to a pin when far out */}
            {config.type === 'interactive' && !hideTags && (
                // Capped below the HUD's z-20, or labels float over its panels.
                <Html position={[0, height + 0.7, 0]} center zIndexRange={[15, 0]}>
                    {/* The nametag is a hit target in its own right, not decoration
                        floating over one: clicking the label opens the building
                        just as clicking the walls does. The handler sits on this
                        inner element rather than on <Html>, because that wrapper
                        is positioned by drei and does not reliably carry either
                        pointer-events or the click through to the content. */}
                    {showPlaque ? (
                        <div
                            onClick={openBuilding}
                            onPointerOver={() => { setHovered(true); if (interactive) document.body.style.cursor = 'pointer'; }}
                            onPointerOut={() => { setHovered(false); document.body.style.cursor = 'default'; }}
                            className="rounded-lg shadow-xl whitespace-nowrap text-center overflow-hidden"
                            style={{
                                pointerEvents: 'auto',
                                cursor: isLocked ? 'not-allowed' : 'pointer',
                                background: isLocked ? 'rgba(51,65,85,0.92)' : 'rgba(15,23,42,0.92)',
                                border: `2px solid ${isLocked ? '#64748b' : config.color}`,
                                boxShadow: `0 4px 14px rgba(0,0,0,0.35), 0 0 10px ${isLocked ? 'transparent' : config.color + '55'}`,
                            }}
                        >
                            <div className="px-3 pt-1 font-extrabold text-[13px] tracking-wide" style={{ color: isLocked ? '#cbd5e1' : 'white' }}>
                                {isLocked ? (
                                    <span className="inline-flex items-center gap-1.5">
                                        <Lock className="w-3.5 h-3.5" /> Level {config.minLevel} Required
                                    </span>
                                ) : config.name}
                            </div>
                            {!isLocked && config.tagline && (
                                <div className="px-3 pb-1 text-[9px] font-semibold" style={{ color: config.color }}>
                                    {config.tagline}
                                </div>
                            )}
                            {isLocked && <div className="pb-1" />}
                        </div>
                    ) : (
                        <div
                            onClick={openBuilding}
                            onPointerOver={() => { setHovered(true); if (interactive) document.body.style.cursor = 'pointer'; }}
                            onPointerOut={() => { setHovered(false); document.body.style.cursor = 'default'; }}
                            className="rounded-full shadow-md flex items-center justify-center"
                            style={{
                                pointerEvents: 'auto',
                                cursor: isLocked ? 'not-allowed' : 'pointer',
                                width: 18, height: 18,
                                background: isLocked ? '#64748b' : config.color,
                                border: '2px solid rgba(255,255,255,0.9)',
                            }}
                        >
                            {isLocked
                                ? <Lock style={{ width: 9, height: 9, color: 'white' }} />
                                : <span style={{ width: 5, height: 5, borderRadius: 9, background: 'rgba(255,255,255,0.95)' }} />}
                        </div>
                    )}
                </Html>
            )}
        </group>
    );
}

// Animated smoke puff rising from a stack
function SmokePuff({ x, z, topY, phase }: { x: number; z: number; topY: number; phase: number }) {
    const meshRef = useRef<THREE.Mesh>(null);
    const matRef = useRef<THREE.MeshStandardMaterial>(null);
    useFrame(({ clock }) => {
        const t = (clock.getElapsedTime() * 0.35 + phase) % 1; // 0..1 cycle
        if (meshRef.current) {
            meshRef.current.position.set(x + t * 0.25, topY + t * 1.3, z + t * 0.15);
            const s = 0.12 + t * 0.3;
            meshRef.current.scale.setScalar(s);
        }
        if (matRef.current) matRef.current.opacity = 0.5 * (1 - t);
    });
    return (
        <mesh ref={meshRef}>
            <sphereGeometry args={[1, 8, 8]} />
            <meshStandardMaterial ref={matRef} color="#d7dde3" transparent opacity={0.4} depthWrite={false} />
        </mesh>
    );
}

// Procedural smokestacks for the factory (with rising smoke)
function Smokestacks({ height }: { height: number }) {
    const positions: [number, number, number][] = [[-0.5, 0, -0.4], [0.5, 0, -0.5]];
    return (
        <group>
            {positions.map((p, i) => {
                const stackTop = height * 0.6 + 0.4 + (height * 1.2 + 0.8) / 2;
                return (
                    <group key={i}>
                        <mesh position={[p[0], height * 0.6 + 0.4, p[2]]} castShadow>
                            <cylinderGeometry args={[0.18, 0.22, height * 1.2 + 0.8, 10]} />
                            <meshStandardMaterial color="#9aa3ad" roughness={0.9} />
                        </mesh>
                        {[0, 0.33, 0.66].map((phase, j) => (
                            <SmokePuff key={j} x={p[0]} z={p[2]} topY={stackTop} phase={phase + i * 0.15} />
                        ))}
                    </group>
                );
            })}
        </group>
    );
}
