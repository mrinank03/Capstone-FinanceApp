/**
 * Game Layout — full-screen 3D city + game-style HUD overlays.
 */

import { useCallback, useEffect, useState } from 'react';
import CityCanvas from '../game3d/CityCanvas';
import GameHUD from './hud/GameHUD';
import BottomBar from './hud/BottomBar';
import CameraModeHint from './hud/CameraModeHint';
import { usePhotoMode } from '../game3d/cameraMode';
import ActiveJobHUD from './hud/ActiveJobHUD';
import StatusPanels from './hud/StatusPanels';
import OverlayContainer from './overlays/OverlayContainer';
import ObjectiveTracker from './hud/ObjectiveTracker';
import LevelUpBanner from './hud/LevelUpBanner';
import AwaySummary from './hud/AwaySummary';
import NarratorPanel from './narrator/NarratorPanel';
import NarratorTriggers from './narrator/NarratorTriggers';
import Phone from './phone/Phone';
import FuelGauge from './hud/FuelGauge';
import Tutorial, { useHudVisible } from './tutorial/Tutorial';
import NavigationPointer from './hud/NavigationPointer';
import SalaryToast from './hud/SalaryToast';
import type { HudPiece } from './tutorial/steps';
import { usePropertyStore } from '../stores/properties';
import { useProgressionStore } from '../stores/progression';
import { useNarratorStore } from '../stores/narrator';

/**
 * Hides a HUD piece while the tutorial has not introduced it yet.
 *
 * The children stay mounted (GameHUD, for one, loads the game state), and the
 * wrapper itself is not positioned, so the pieces keep their own z-index.
 * `visibility` rather than pointer-events, because the pieces set
 * pointer-events-auto on themselves and would override an inherited `none`.
 */
function HudSlot({ piece, photo, children }: { piece: HudPiece; photo: boolean; children: React.ReactNode }) {
    // Photo mode (camera 4) clears the screen for a clean shot; the camera panel
    // stays so it can say how to get back.
    const visible = useHudVisible(piece) && (!photo || piece === 'camera');
    return (
        <div
            style={{
                opacity: visible ? 1 : 0,
                visibility: visible ? 'visible' : 'hidden',
                transition: 'opacity 0.5s ease, visibility 0.5s',
            }}
        >
            {children}
        </div>
    );
}

export default function GameLayout() {
    const [gameReady, setGameReady] = useState(false);
    const handleReady = useCallback(() => setGameReady(true), []);
    const photo = usePhotoMode();

    // The labels floating over buildings and the player are drei <Html> nodes
    // beside the canvas, outside this tree; index.css hides them on this class.
    useEffect(() => {
        document.body.classList.toggle('photo-mode', photo);
        return () => document.body.classList.remove('photo-mode');
    }, [photo]);
    const refreshProperties = usePropertyStore((s) => s.refresh);
    const fetchProgression = useProgressionStore((s) => s.fetch);
    const heartbeat = useProgressionStore((s) => s.heartbeat);
    const loadNarrators = useNarratorStore((s) => s.load);

    // Owned property decides which decorative houses are the player's, so the
    // city needs it before the buildings render their plaques.
    useEffect(() => { refreshProperties(); }, [refreshProperties]);

    /**
     * Heartbeat.
     *
     * The worker reads lastSeenAt to decide whether a player is online — online
     * time runs at one in-game day per real minute, away time at a tenth of that
     * — so a session that never checks in would be simulated as an absence while
     * the player sits watching the clock.
     *
     * The first beat is deliberately delayed: AwaySummary has to read
     * /api/user/away before lastSeenAt moves forward, or there is nothing left
     * to report.
     */
    useEffect(() => {
        const first = setTimeout(() => void heartbeat(), 1500);
        const interval = setInterval(() => void heartbeat(), 60000);
        return () => { clearTimeout(first); clearInterval(interval); };
    }, [heartbeat]);

    /**
     * Narrators and progression, loaded together.
     *
     * Fin's old corner welcome used to fire from here; the first-run tutorial
     * (components/tutorial) replaced it, and finishing that is what starts a new
     * player's game.
     */
    useEffect(() => {
        void loadNarrators();
        void fetchProgression();
    }, [loadNarrators, fetchProgression]);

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
                    {/* Each piece fades in as the first-run tutorial introduces it. */}
                    <HudSlot photo={photo} piece="top"><GameHUD /></HudSlot>
                    <HudSlot photo={photo} piece="objectives"><ObjectiveTracker /></HudSlot>
                    <HudSlot photo={photo} piece="camera"><CameraModeHint /></HudSlot>
                    <HudSlot photo={photo} piece="phone"><Phone /></HudSlot>
                    <HudSlot photo={photo} piece="status">
                        <ActiveJobHUD />
                        <StatusPanels />
                        <FuelGauge />
                    </HudSlot>
                    <HudSlot photo={photo} piece="bottom"><BottomBar /></HudSlot>
                </>
            )}

            {/* Overlay layer (z-30) */}
            <OverlayContainer />

            {/* Narration (z-45) — above overlays and the phone, because that is
                where most scripts are triggered from and both draw a full-screen
                backdrop. */}
            {gameReady && (
                <>
                    <NarratorTriggers />
                    <NarratorPanel />
                </>
            )}

            {/* Modal layer (z-50) — level-ups and the away summary sit above everything */}
            {gameReady && (
                <>
                    <LevelUpBanner />
                    <AwaySummary />
                </>
            )}
            {/* Free-roam route to the building picked in Navigation. */}
            {gameReady && !photo && <NavigationPointer />}
            {/* First-run tutorial (z-60): above everything it spotlights. */}
            {gameReady && <Tutorial />}
            {/* Going to work (z-80): the fade to black and "MONEY CREDITED". */}
            {gameReady && !photo && <SalaryToast />}
        </div>
    );
}
