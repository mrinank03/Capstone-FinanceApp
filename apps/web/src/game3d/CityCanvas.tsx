import { Suspense, useState, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrthographicCamera, MapControls, Sky, Environment, ContactShadows } from '@react-three/drei';
import { EffectComposer, N8AO, Bloom, SMAA, Vignette, HueSaturation, BrightnessContrast } from '@react-three/postprocessing';
import * as THREE from 'three';
import { BUILDING_CONFIG, ROAD_CONFIG, GREENERY_CONFIG } from './config';
import './assets'; // triggers GLB preloading
import Building3D from './Building3D';
import Terrain from './Terrain';
import Water from './Water';
import Road3D from './Road3D';
import Greenery from './Greenery';
import Props from './Props';
import NPCs from './NPCs';
import PlayerCharacter from './PlayerCharacter';
import { gridToWorld } from './config';
import { useCustomizationStore } from '../stores/customization';

// Pans the camera to the teleport destination (player jump handled by PlayerCharacter).
function TeleportCameraSync() {
    const controls = useThree((s) => s.controls) as any;
    const camera = useThree((s) => s.camera);
    useEffect(() => {
        const handler = (e: Event) => {
            const { col, row } = (e as CustomEvent).detail as { col: number; row: number };
            if (!controls?.target) return;
            const [x, z] = gridToWorld(col, row);
            const dx = x - controls.target.x;
            const dz = z - controls.target.z;
            controls.target.x = x; controls.target.z = z;
            camera.position.x += dx; camera.position.z += dz;
        };
        window.addEventListener('fincraft:teleport', handler);
        return () => window.removeEventListener('fincraft:teleport', handler);
    }, [controls, camera]);
    return null;
}

// Keeps the camera panned within the island so you can't drift into empty ocean.
function CameraClamp() {
    const controls = useThree((s) => s.controls) as any;
    const camera = useThree((s) => s.camera);
    useFrame(() => {
        if (!controls?.target) return;
        const t = controls.target;
        const cx = Math.max(-20, Math.min(20, t.x));
        const cz = Math.max(-18, Math.min(18, t.z));
        const dx = cx - t.x, dz = cz - t.z;
        if (dx !== 0 || dz !== 0) {
            t.x = cx; t.z = cz;
            camera.position.x += dx; camera.position.z += dz; // translate both to keep iso offset
        }
    });
    return null;
}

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
                    {/* Isometric orthographic camera */}
                    <OrthographicCamera makeDefault position={[30, 28, 30]} zoom={30} near={-300} far={600} />
                    <MapControls makeDefault enableRotate={false} enableDamping dampingFactor={0.05} minZoom={14} maxZoom={95} target={[0, 0, 0]} />
                    <CameraClamp />
                    <TeleportCameraSync />

                    {/* Sky, horizon & fog — ocean fades into the sky colour */}
                    <color attach="background" args={['#abdcf0']} />
                    <Sky sunPosition={[50, 32, 28]} turbidity={3} rayleigh={0.5} mieCoefficient={0.004} mieDirectionalG={0.8} />
                    <fog attach="fog" args={['#c6e4f4', 62, 140]} />

                    {/* Low ambient + strong warm sun = real contrast & grounded shadows */}
                    <ambientLight intensity={0.38} />
                    <hemisphereLight args={['#dceefb', '#5c7d4b', 0.42]} />
                    <directionalLight
                        castShadow
                        position={[42, 56, 26]}
                        intensity={2.5}
                        color="#fff2d4"
                        shadow-mapSize={[4096, 4096]}
                        shadow-camera-left={-32}
                        shadow-camera-right={32}
                        shadow-camera-top={30}
                        shadow-camera-bottom={-30}
                        shadow-camera-near={1}
                        shadow-camera-far={170}
                        shadow-bias={-0.00018}
                        shadow-normalBias={0.035}
                    />
                    <Environment preset="city" environmentIntensity={0.55} />

                    {/* Soft contact shadows ground every object (cheap AO substitute) */}
                    <ContactShadows
                        position={[0, 0.02, 2]}
                        scale={72}
                        resolution={512}
                        far={14}
                        blur={2.6}
                        opacity={0.4}
                        color="#1c2a16"
                    />

                    {/* World */}
                    <Terrain />
                    <Water />

                    {ROAD_CONFIG.map((tile, i) => <Road3D key={`road-${i}`} tile={tile} />)}
                    {GREENERY_CONFIG.map((g, i) => <Greenery key={`green-${i}`} config={g} />)}
                    {BUILDING_CONFIG.map(b => <Building3D key={b.id} config={b} />)}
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
