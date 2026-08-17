/**
 * Game Layout — full-screen 3D city + game-style HUD overlays.
 */

import { useCallback, useEffect, useState } from 'react';
import CityCanvas from '../game3d/CityCanvas';
import GameHUD from './hud/GameHUD';
import BottomBar from './hud/BottomBar';
import LeftRail from './hud/LeftRail';
import RightRail from './hud/RightRail';
import BuildingCompass from './hud/BuildingCompass';
import StatusPanels from './hud/StatusPanels';
import OverlayContainer from './overlays/OverlayContainer';
import { useCustomizationStore } from '../stores/customization';

export default function GameLayout() {
    const [gameReady, setGameReady] = useState(false);
    const handleReady = useCallback(() => setGameReady(true), []);
    const hydrateCosmetics = useCustomizationStore((s) => s.hydrate);

    // Cosmetics are server state now, so the avatar's real appearance has to be
    // fetched before the city renders it. Defaults show for the first frame.
    useEffect(() => { void hydrateCosmetics(); }, [hydrateCosmetics]);

    return (
        <div className="fixed inset-0 overflow-hidden bg-slate-900">
            {/* 3D canvas (z-0) */}
            <CityCanvas onReady={handleReady} />

            {/* Loading state */}
            {!gameReady && (
                <div className="absolute inset-0 z-50 bg-slate-900 flex items-center justify-center">
                    <div className="text-center">
                        <div className="animate-spin rounded-full h-16 w-16 border-4 border-amber-400 border-t-transparent mx-auto mb-4" />
                        <p className="text-amber-400 font-display font-bold text-xl">Building your city...</p>
                        <p className="text-slate-400 text-sm mt-2">Setting up your financial world</p>
                    </div>
                </div>
            )}

            {/* HUD layer (z-20) */}
            {gameReady && (
                <>
                    <GameHUD />
                    <BuildingCompass />
                    <LeftRail />
                    <RightRail />
                    <StatusPanels />
                    <BottomBar />
                </>
            )}

            {/* Overlay layer (z-30) */}
            <OverlayContainer />
        </div>
    );
}
