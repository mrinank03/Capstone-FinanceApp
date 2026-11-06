/**
 * Shop / Vehicles / Navigation, the last group in the bottom bar.
 *
 * Teleport used to live in the Navigation slot. It was replaced by the always-on
 * building compass at the top of the screen (see BuildingCompass); Navigation
 * now controls which of those markers the compass draws, rather than jumping the
 * player anywhere.
 */

import { useState } from 'react';
import { ShoppingCart, Car, Compass, Lock, X, Check } from 'lucide-react';
import { useOverlayStore } from '../../stores/overlay';
import { useGameStore } from '../../stores/game';
import { useNavigationStore } from '../../stores/navigation';
import { BUILDING_CONFIG } from '../../game3d/config';

const INTERACTIVE = BUILDING_CONFIG.filter((b) => b.type === 'interactive');
const ALL_IDS = INTERACTIVE.map((b) => b.id);

export default function QuickActions({ buttonClass }: { buttonClass: string }) {
    const { openOverlay } = useOverlayStore();
    const { gameState } = useGameStore();
    const { hiddenMarkers, toggleMarker, showAll, hideAll } = useNavigationStore();
    const [navOpen, setNavOpen] = useState(false);
    const level = gameState?.level ?? 1;

    const visibleCount = ALL_IDS.length - hiddenMarkers.length;

    const btn = `${buttonClass} hover:bg-slate-700/60 hover:scale-105`;

    return (
        <>
            <button onClick={() => openOverlay('shop')} className={`${btn} text-amber-400`}>
                <ShoppingCart className="w-5 h-5" />
                <span className="text-[9px] font-bold leading-tight">Shop</span>
            </button>

            <button onClick={() => openOverlay('dealership')} className={`${btn} text-sky-400`}>
                <Car className="w-5 h-5" />
                <span className="text-[9px] font-bold leading-tight">Vehicles</span>
            </button>

            <div className="relative">
                <button onClick={() => setNavOpen((v) => !v)} className={`${btn} text-violet-400`}>
                    <Compass className="w-5 h-5" />
                    <span className="text-[9px] font-bold leading-tight">Navigation</span>
                </button>

                {navOpen && (
                    <div className="absolute right-0 bottom-full mb-2 w-60 rounded-2xl bg-slate-900/95 backdrop-blur-md border border-slate-600/50 shadow-2xl p-2">
                        <div className="flex items-center justify-between px-2 pb-1">
                            <span className="text-xs font-bold text-slate-300">Show markers</span>
                            <button onClick={() => setNavOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="flex items-center gap-1.5 px-2 pb-1.5">
                            <button
                                onClick={showAll}
                                className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-700/70 text-slate-200 hover:bg-slate-600 cursor-pointer"
                            >
                                All
                            </button>
                            <button
                                onClick={() => hideAll(ALL_IDS)}
                                className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-700/70 text-slate-200 hover:bg-slate-600 cursor-pointer"
                            >
                                None
                            </button>
                            <span className="ml-auto text-[10px] text-slate-400">
                                {visibleCount}/{ALL_IDS.length}
                            </span>
                        </div>

                        <div className="space-y-0.5 max-h-72 overflow-y-auto">
                            {INTERACTIVE.map((b) => {
                                const locked = (b.minLevel ?? 1) > level;
                                const visible = !hiddenMarkers.includes(b.id);
                                return (
                                    <button
                                        key={b.id}
                                        onClick={() => toggleMarker(b.id)}
                                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-sm text-slate-200 hover:bg-slate-700/70 cursor-pointer transition-colors"
                                    >
                                        {/* Checkbox */}
                                        <span
                                            className="w-4 h-4 rounded border shrink-0 flex items-center justify-center"
                                            style={{
                                                background: visible ? b.color : 'transparent',
                                                borderColor: visible ? b.color : '#64748b',
                                            }}
                                        >
                                            {visible && <Check className="w-3 h-3 text-white" />}
                                        </span>
                                        <span className={`truncate ${visible ? '' : 'text-slate-500'}`}>{b.name}</span>
                                        {/* Locked buildings can still be tracked — the marker shows
                                            where to go once the level requirement is met. */}
                                        {locked && <Lock className="w-3 h-3 ml-auto shrink-0 text-slate-500" />}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}
