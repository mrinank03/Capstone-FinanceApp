import { Suspense, useState, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrthographicCamera, MapControls, Sky, Environment } from '@react-three/drei';
import * as THREE from 'three';
import { BUILDING_CONFIG, ROAD_CONFIG, GREENERY_CONFIG } from './config';
import './assets'; // triggers GLB preloading
import Building3D from './Building3D';
import Terrain from './Terrain';
import Water from './Water';
import Road3D from './Road3D';
import Greenery from './Greenery';
import Props from './Props';
import PlayerCharacter from './PlayerCharacter';

export default function CityCanvas({ onReady }: { onReady: () => void }) {
    const [mounted, setMounted] = useState(false);
    const [equippedVehicle, setEquippedVehicle] = useState<string | null>(null);

    useEffect(() => {
        setMounted(true);
        const timer = setTimeout(() => onReady(), 1200);
        return () => clearTimeout(timer);
    }, [onReady]);

    useEffect(() => {
        const handler = (e: Event) => setEquippedVehicle((e as CustomEvent).detail.vehicleId);
        window.addEventListener('fincraft:vehicle_equipped', handler);
        return () => window.removeEventListener('fincraft:vehicle_equipped', handler);
    }, []);

    if (!mounted) return null;

    return (
        <div className="w-full h-full bg-sky-200">
            <Canvas
                shadows
                dpr={[1, 2]}
                gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05, antialias: true }}
            >
                <Suspense fallback={null}>
                    {/* Isometric orthographic camera */}
                    <OrthographicCamera makeDefault position={[28, 26, 28]} zoom={26} near={-200} far={400} />
                    <MapControls enableRotate={false} enableDamping dampingFactor={0.05} minZoom={12} maxZoom={70} target={[0, 0, 1]} />

                    {/* Sky, fog & lighting */}
                    <Sky sunPosition={[60, 25, 40]} turbidity={2} rayleigh={0.6} mieCoefficient={0.005} />
                    <fog attach="fog" args={['#cfe8ff', 60, 140]} />
                    <ambientLight intensity={0.55} />
                    <hemisphereLight args={['#cfe8ff', '#6b8e5a', 0.5]} />
                    <directionalLight
                        castShadow
                        position={[35, 45, 25]}
                        intensity={1.45}
                        color="#fff4e0"
                        shadow-mapSize={[2048, 2048]}
                        shadow-camera-left={-30}
                        shadow-camera-right={30}
                        shadow-camera-top={30}
                        shadow-camera-bottom={-30}
                        shadow-camera-near={0.5}
                        shadow-camera-far={150}
                        shadow-bias={-0.0004}
                    />
                    <Environment preset="city" />

                    {/* World */}
                    <Terrain />
                    <Water />

                    {ROAD_CONFIG.map((tile, i) => <Road3D key={`road-${i}`} tile={tile} />)}
                    {GREENERY_CONFIG.map((g, i) => <Greenery key={`green-${i}`} config={g} />)}
                    {BUILDING_CONFIG.map(b => <Building3D key={b.id} config={b} />)}
                    <Props />

                    <PlayerCharacter
                        startCol={12}
                        startRow={12}
                        bodyColor="#60a5fa"
                        accessories={['crown', 'red-cape']}
                        vehicle={equippedVehicle}
                    />
                </Suspense>
            </Canvas>
        </div>
    );
}
