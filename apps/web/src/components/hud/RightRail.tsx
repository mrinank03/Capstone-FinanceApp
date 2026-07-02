/**
 * Right rail — Shop / Vehicles / Teleport (reference-style colored squares).
 * Teleport opens a destination list and jumps the player (and camera) to the
 * road tile next to the chosen building.
 */

import { useState } from 'react';
import { ShoppingCart, Car, MapPin, Lock, X } from 'lucide-react';
import { useOverlayStore } from '../../stores/overlay';
import { useGameStore } from '../../stores/game';
import { BUILDING_CONFIG, nearestRoadTile } from '../../game3d/config';

const INTERACTIVE = BUILDING_CONFIG.filter((b) => b.type === 'interactive');

export default function RightRail() {
    const { openOverlay } = useOverlayStore();
    const { gameState } = useGameStore();
    const [teleportOpen, setTeleportOpen] = useState(false);
    const level = gameState?.level ?? 1;

    const teleportTo = (col: number, row: number) => {
        const [rc, rr] = nearestRoadTile(col, row);
        window.dispatchEvent(new CustomEvent('fincraft:teleport', { detail: { col: rc, row: rr } }));
        setTeleportOpen(false);
    };

    const btn = 'pointer-events-auto w-16 py-2.5 rounded-2xl shadow-xl flex flex-col items-center gap-1 text-white font-bold transition-all hover:scale-105 active:scale-95 cursor-pointer border';

    return (
        <div className="absolute right-3 top-1/2 -translate-y-1/4 z-20 pointer-events-none flex flex-col gap-2.5 items-end">
            <button onClick={() => openOverlay('shop')} className={`${btn} bg-gradient-to-b from-amber-400 to-orange-500 border-orange-300/60`}>
                <ShoppingCart className="w-6 h-6" />
                <span className="text-[9px] tracking-wide">SHOP</span>
            </button>

            <button onClick={() => openOverlay('dealership')} className={`${btn} bg-gradient-to-b from-sky-400 to-blue-600 border-sky-300/60`}>
                <Car className="w-6 h-6" />
                <span className="text-[9px] tracking-wide">VEHICLES</span>
            </button>

            <div className="relative pointer-events-auto">
                <button onClick={() => setTeleportOpen((v) => !v)} className={`${btn} bg-gradient-to-b from-violet-400 to-purple-600 border-violet-300/60`}>
                    <MapPin className="w-6 h-6" />
                    <span className="text-[9px] tracking-wide">TELEPORT</span>
                </button>

                {teleportOpen && (
                    <div className="absolute right-20 top-1/2 -translate-y-1/2 w-56 rounded-2xl bg-slate-900/95 backdrop-blur-md border border-slate-600/50 shadow-2xl p-2">
                        <div className="flex items-center justify-between px-2 pb-1.5">
                            <span className="text-xs font-bold text-slate-300">Teleport to…</span>
                            <button onClick={() => setTeleportOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="space-y-0.5 max-h-72 overflow-y-auto">
                            {INTERACTIVE.map((b) => {
                                const locked = (b.minLevel ?? 1) > level;
                                return (
                                    <button
                                        key={b.id}
                                        onClick={() => !locked && teleportTo(b.col, b.row)}
                                        disabled={locked}
                                        className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-sm transition-colors ${
                                            locked
                                                ? 'text-slate-500 cursor-not-allowed'
                                                : 'text-slate-200 hover:bg-slate-700/70 cursor-pointer'
                                        }`}
                                    >
                                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: locked ? '#64748b' : b.color }} />
                                        <span className="truncate">{b.name}</span>
                                        {locked && <Lock className="w-3 h-3 ml-auto shrink-0" />}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
