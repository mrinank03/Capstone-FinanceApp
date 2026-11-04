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
import CameraModeHint from './hud/CameraModeHint';
import { usePropertyStore } from '../stores/properties';
import { useProgressionStore } from '../stores/progression';
import { useNarratorStore } from '../stores/narrator';

export default function GameLayout() {
    const [gameReady, setGameReady] = useState(false);
    const handleReady = useCallback(() => setGameReady(true), []);
    const refreshProperties = usePropertyStore((s) => s.refresh);
    const fetchProgression = useProgressionStore((s) => s.fetch);
    const heartbeat = useProgressionStore((s) => s.heartbeat);
    const loadNarrators = useNarratorStore((s) => s.load);
    const sayOnce = useNarratorStore((s) => s.sayOnce);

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
     * Start the tutorial.
     *
     * A brand-new account is on financeLevel 0 with nothing read, so Fin opens
     * the game unprompted. `sayOnce` suppresses it afterwards.
     *
     * The two loads are awaited **in order, not in parallel**. `sayOnce` decides
     * whether a script has been read by looking at progression.seenDialogues, and
     * running them concurrently meant the check usually ran while progression was
     * still null — which reads as "never seen", so returning players were made to
     * sit through the welcome on every single reload.
     */
    useEffect(() => {
        let cancelled = false;

        void (async () => {
            await Promise.all([loadNarrators(), fetchProgression()]);
            if (!cancelled) sayOnce('l0_welcome');
        })();

        return () => { cancelled = true; };
    }, [loadNarrators, sayOnce, fetchProgression]);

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
                    <ObjectiveTracker />
                    <BuildingCompass />
                    <LeftRail />
                    <RightRail />
                    <Phone />
                    <ActiveJobHUD />
                    <StatusPanels />
                    <FuelGauge />
                    <CameraModeHint />
                    <BottomBar />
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
        </div>
    );
}
