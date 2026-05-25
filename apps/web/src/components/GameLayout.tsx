/**
 * Game Layout — Full-screen game view with Phaser canvas + React HUD overlays
 * Replaces the standard Layout for the /game route
 */

import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/auth';
import CityCanvas from '../game3d/CityCanvas';
import GameHUD from './hud/GameHUD';
import BottomBar from './hud/BottomBar';
import OverlayContainer from './overlays/OverlayContainer';

export default function GameLayout() {
    const [gameReady, setGameReady] = useState(false);
    const { logout } = useAuthStore();
    const navigate = useNavigate();

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    return (
        <div className="fixed inset-0 overflow-hidden bg-slate-900">
            {/* Phaser Canvas (z-0) */}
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

            {/* HUD Layer (z-20) */}
            {gameReady && (
                <>
                    <GameHUD />
                    <BottomBar />

                    {/* Logout button — top-right corner, small */}
                    <div className="absolute top-3 right-3 z-20 pointer-events-none">
                        {/* Space reserved by HUD, logout sits below */}
                    </div>

                    {/* Settings / Logout floating button */}
                    <button
                        onClick={handleLogout}
                        className="absolute bottom-20 right-3 z-20 w-10 h-10 bg-slate-900/70 backdrop-blur-sm rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800/90 transition-all border border-slate-700/50"
                        title="Logout"
                    >
                        <LogOut className="w-4 h-4" />
                    </button>
                </>
            )}

            {/* Overlay Layer (z-30) */}
            <OverlayContainer />
        </div>
    );
}
