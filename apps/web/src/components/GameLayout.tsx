/**
 * Game Layout — full-screen 3D city + game-style HUD overlays.
 */

import { useState } from 'react';
import CityCanvas from '../game3d/CityCanvas';
import GameHUD from './hud/GameHUD';
import BottomBar from './hud/BottomBar';
import LeftRail from './hud/LeftRail';
import RightRail from './hud/RightRail';
import StatusPanels from './hud/StatusPanels';
import TaskNotification from './hud/TaskNotification';
import OverlayContainer from './overlays/OverlayContainer';

export default function GameLayout() {
    const [gameReady, setGameReady] = useState(false);

    return (
        <div className="fixed inset-0 overflow-hidden bg-slate-900">
            {/* 3D canvas (z-0) */}
            <CityCanvas onReady={() => setGameReady(true)} />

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
                    <LeftRail />
                    <RightRail />
                    <StatusPanels />
                    <BottomBar />
                    <TaskNotification />
                </>
            )}

            {/* Overlay layer (z-30) */}
            <OverlayContainer />
        </div>
    );
}
