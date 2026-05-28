import { Suspense, useState, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrthographicCamera, MapControls, Sky, Environment } from '@react-three/drei';
import { BUILDING_CONFIG, ROAD_CONFIG, GREENERY_CONFIG } from './config';
import Building3D from './Building3D';
import WorldGrid from './WorldGrid';
import Road3D from './Road3D';
import Greenery from './Greenery';
import PlayerCharacter from './PlayerCharacter';

export default function CityCanvas({ onReady }: { onReady: () => void }) {
    const [mounted, setMounted] = useState(false);
    const [equippedVehicle, setEquippedVehicle] = useState<string | null>(null);

    useEffect(() => {
        setMounted(true);
        const timer = setTimeout(() => onReady(), 1000);
        return () => clearTimeout(timer);
    }, [onReady]);

    // Listen for vehicle equip events from the Dealership overlay
    useEffect(() => {
        const handler = (e: Event) => {
            const detail = (e as CustomEvent).detail;
            setEquippedVehicle(detail.vehicleId);
        };
        window.addEventListener('fincraft:vehicle_equipped', handler);
        return () => window.removeEventListener('fincraft:vehicle_equipped', handler);
    }, []);

    if (!mounted) return null;

    return (
        <div className="w-full h-full bg-sky-200">
            <Canvas shadows dpr={[1, 2]}>
                <Suspense fallback={null}>
                    {/* Isometric Camera setup */}
                    <OrthographicCamera 
                        makeDefault 
                        position={[20, 20, 20]} 
                        zoom={30}
                        near={-100}
                        far={200}
                    />
                    
                    {/* Controls */}
                    <MapControls 
                        enableRotate={false} 
                        enableDamping 
                        dampingFactor={0.05} 
                        minZoom={15} 
                        maxZoom={60} 
                    />

                    {/* Lighting & Environment */}
                    <Sky sunPosition={[100, 20, 100]} turbidity={0.1} rayleigh={0.5} />
                    <ambientLight intensity={0.5} />
                    <directionalLight 
                        castShadow 
                        position={[15, 25, 10]} 
                        intensity={1.2} 
                        shadow-mapSize={[2048, 2048]} 
                    />
                    <Environment preset="city" />

                    {/* World */}
                    <WorldGrid />

                    {/* Roads */}
                    {ROAD_CONFIG.map((road, i) => (
                        <Road3D key={`road-${i}`} col={road.col} row={road.row} url={road.url} rotation={road.rotation} />
                    ))}

                    {/* Greenery */}
                    {GREENERY_CONFIG.map((g, i) => (
                        <Greenery key={`green-${i}`} config={g} />
                    ))}

                    {/* Buildings */}
                    {BUILDING_CONFIG.map(building => (
                        <Building3D key={building.id} config={building} />
                    ))}

                    {/* Player Character */}
                    <PlayerCharacter
                        startCol={10}
                        startRow={10}
                        bodyColor="#60a5fa"
                        accessories={['crown', 'red-cape']}
                        vehicle={equippedVehicle}
                    />
                </Suspense>
            </Canvas>
        </div>
    );
}
