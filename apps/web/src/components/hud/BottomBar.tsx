/**
 * Bottom Bar — central game navigation (reference-style).
 */

import {
    ShoppingBag,
    Store,
    Map,
    Home,
    TrendingUp,
    Building2,
    Trophy,
    Landmark,
    Lock,
} from 'lucide-react';
import { useState } from 'react';
import { useOverlayStore } from '../../stores/overlay';
import { useProgressionStore, overlayMinLevel } from '../../stores/progression';
import { goToBuilding } from '../../game3d/navigation';
import MiniMap from './MiniMap';

interface BottomBarItem {
    id: string;
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    overlayId?: string;
    buildingId?: string;
    locked?: boolean;
}

// buildingId values must match ids in BUILDING_CONFIG or navigation warns.
const ITEMS: BottomBarItem[] = [
    // Property now means the estate agency — real property with a purchase
    // price, a loan, rent and tax — rather than the shop's property-category
    // items, which were a passive-income cosmetic and could not carry any of
    // that. The old store is still reachable from the mall.
    { id: 'property', icon: Store, label: 'Property', overlayId: 'properties' },
    // City Mall is the Style Studio building (BUILDING_CONFIG id 'shop'), so this
    // both opens the overlay and walks the player to the mall itself.
    { id: 'mall', icon: ShoppingBag, label: 'City Mall', overlayId: 'shop', buildingId: 'shop' },
    { id: 'map', icon: Map, label: 'Map' },
    { id: 'home', icon: Home, label: 'Home', overlayId: 'house', buildingId: 'house' },
    { id: 'stocks', icon: TrendingUp, label: 'Stocks', overlayId: 'stock_market', buildingId: 'stock_market' },
    { id: 'bank', icon: Landmark, label: 'Bank', overlayId: 'bank', buildingId: 'bank' },
    { id: 'business', icon: Building2, label: 'Business', overlayId: 'business', buildingId: 'business' },
    // Achievements were marked "coming soon" while the panel already existed and
    // was already registered in OverlayContainer. The flag was the only thing
    // stopping it opening.
    { id: 'achievements', icon: Trophy, label: 'Achievements', overlayId: 'achievements' },
];

export default function BottomBar() {
    const { openOverlay, activeOverlay } = useOverlayStore();
    const financeLevel = useProgressionStore((s) => s.progression?.financeLevel ?? 0);
    const [mapOpen, setMapOpen] = useState(false);

    const lockedAt = (item: BottomBarItem) =>
        item.overlayId ? overlayMinLevel(item.overlayId) : 0;

    const handleClick = (item: BottomBarItem) => {
        // Map opens the mini-map. It used to teleport the player to the middle of
        // the city, which moved them somewhere they had not asked to go.
        if (item.id === 'map') {
            setMapOpen(true);
            return;
        }
        // A locked panel still opens and explains itself; OverlayContainer draws
        // the lock screen. Refusing to open reads as a broken button.
        if (item.overlayId) openOverlay(item.overlayId, item.buildingId);
        if (item.buildingId && lockedAt(item) <= financeLevel) goToBuilding(item.buildingId);
    };

    return (
        <>
        {mapOpen && <MiniMap onClose={() => setMapOpen(false)} />}
        <div className="absolute bottom-0 left-0 right-0 z-20 pointer-events-none">
            <div className="flex justify-center p-3">
                <div className="pointer-events-auto bg-slate-900 rounded-2xl px-2 py-1.5 flex items-center gap-0.5 border border-slate-600/40 shadow-2xl">
                    {ITEMS.map(item => {
                        const required = lockedAt(item);
                        const locked = required > financeLevel;
                        return (
                            <button
                                key={item.id}
                                onClick={() => handleClick(item)}
                                title={locked ? `Unlocks at Level ${required}` : item.label}
                                className={`relative flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl transition-all duration-200 min-w-[58px] cursor-pointer ${
                                    locked
                                        ? 'text-slate-600 hover:text-slate-400'
                                        : activeOverlay === item.overlayId
                                        ? 'bg-primary-500/30 text-primary-300 scale-105'
                                        : 'text-slate-400 hover:text-white hover:bg-slate-700/60 hover:scale-105'
                                }`}
                            >
                                <item.icon className="w-5 h-5" />
                                <span className="text-[9px] font-bold leading-tight whitespace-nowrap">{item.label}</span>
                                {locked && (
                                    <span className="absolute -top-1 -right-0.5 flex items-center gap-0.5 text-[7px] font-bold bg-slate-700 text-slate-300 rounded-full px-1 py-0.5 shadow border border-slate-600">
                                        <Lock className="w-2 h-2" />
                                        {required}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
        </>
    );
}
