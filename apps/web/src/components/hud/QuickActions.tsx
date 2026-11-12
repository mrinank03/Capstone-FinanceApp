/**
 * Shop / Vehicles / Navigation, the last group in the bottom bar.
 *
 * Teleport used to live in the Navigation slot. It was replaced by the always-on
 * building compass at the top of the screen, which was later removed too. Navigation
 * now picks one destination, and the yellow beacon and arrow guide the player
 * there on foot (NavigationPointer).
 */

import { useState } from 'react';
import { ShoppingCart, Car, Compass, Lock, X } from 'lucide-react';
import { useOverlayStore } from '../../stores/overlay';
import { useGameStore } from '../../stores/game';
import { useNavigationStore } from '../../stores/navigation';
import { BUILDING_CONFIG } from '../../game3d/config';

const INTERACTIVE = BUILDING_CONFIG.filter((b) => b.type === 'interactive');

export default function QuickActions({ buttonClass }: { buttonClass: string }) {
    const { openOverlay } = useOverlayStore();
    const { gameState } = useGameStore();
    const { target, setTarget } = useNavigationStore();
    const [navOpen, setNavOpen] = useState(false);
    const level = gameState?.level ?? 1;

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
                            <span className="text-xs font-bold text-slate-300">Navigate to</span>
                            <button onClick={() => setNavOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {target && (
                            <button
                                onClick={() => setTarget(null)}
                                className="mx-2 mb-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-700/70 text-slate-200 hover:bg-slate-600 cursor-pointer"
                            >
                                Stop navigating
                            </button>
                        )}

                        <div className="space-y-0.5 max-h-72 overflow-y-auto">
                            {INTERACTIVE.map((b) => {
                                const locked = (b.minLevel ?? 1) > level;
                                const picked = target === b.id;
                                return (
                                    <button
                                        key={b.id}
                                        // One destination at a time; picking the current one again stops the route.
                                        onClick={() => {
                                            setTarget(picked ? null : b.id);
                                            setNavOpen(false);
                                        }}
                                        className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-sm text-slate-200 hover:bg-slate-700/70 cursor-pointer transition-colors ${picked ? 'bg-slate-700/70' : ''}`}
                                    >
                                        {/* Radio */}
                                        <span
                                            className="w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center"
                                            style={{ borderColor: picked ? b.color : '#64748b' }}
                                        >
                                            {picked && <span className="w-2 h-2 rounded-full" style={{ background: b.color }} />}
                                        </span>
                                        <span className="truncate">{b.name}</span>
                                        {/* Locked buildings can still be routed to — you see where to
                                            go once the level requirement is met. */}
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
