/**
 * Right rail — Shop / Vehicles (reference-style colored squares).
 *
 * Teleport used to live here. It has been replaced by the always-on building
 * compass at the top of the screen (see BuildingCompass), which points toward
 * each destination instead of jumping the player to it.
 */

import { ShoppingCart, Car } from 'lucide-react';
import { useOverlayStore } from '../../stores/overlay';

export default function RightRail() {
    const { openOverlay } = useOverlayStore();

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

        </div>
    );
}
