import { Suspense, useState, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrthographicCamera, MapControls, Sky, Environment } from '@react-three/drei';
import { BUILDING_CONFIG, ROAD_CONFIG } from './config';
import Building3D from './Building3D';
import WorldGrid from './WorldGrid';
import Road3D from './Road3D';

export default function CityCanvas({ onReady }: { onReady: () => void }) {
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
        // Simulate load time for assets
        const timer = setTimeout(() => onReady(), 1000);
        return () => clearTimeout(timer);
    }, [onReady]);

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
                    <ambientLight intensity={0.4} />
                    <directionalLight 
                        castShadow 
                        position={[10, 20, 5]} 
                        intensity={1.5} 
                        shadow-mapSize={[2048, 2048]} 
                    />
                    <Environment preset="city" />

                    {/* World */}
                    <WorldGrid />

                    {/* Roads */}
                    {ROAD_CONFIG.map((road, i) => (
                        <Road3D key={`road-${i}`} col={road.col} row={road.row} url={road.url} />
                    ))}

                    {/* Buildings */}
                    {BUILDING_CONFIG.map(building => (
                        <Building3D key={building.id} config={building} />
                    ))}
                </Suspense>
            </Canvas>
        </div>
    );
}
