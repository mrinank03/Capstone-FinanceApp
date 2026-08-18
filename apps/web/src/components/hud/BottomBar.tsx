/**
 * Bottom Bar — central game navigation (reference-style).
 */

import {
    Backpack,
    Map,
    Home,
    TrendingUp,
    Building2,
    Trophy,
    Landmark,
} from 'lucide-react';
import { useState } from 'react';
import { useOverlayStore } from '../../stores/overlay';
import { goToBuilding } from '../../game3d/navigation';
import MiniMap from './MiniMap';

interface BottomBarItem {
    id: string;
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    overlayId?: string;
    buildingId?: string;
}

// buildingId values must match ids in BUILDING_CONFIG or navigation warns.
const ITEMS: BottomBarItem[] = [
    // Backpack used to open the Job Center, duplicating the Tasks rail button.
    // Owned cosmetics and vehicles live in the Style Studio, so it points there.
    { id: 'backpack', icon: Backpack, label: 'Backpack', overlayId: 'shop' },
    { id: 'map', icon: Map, label: 'Map' },
    { id: 'home', icon: Home, label: 'Home', overlayId: 'house', buildingId: 'house' },
    { id: 'stocks', icon: TrendingUp, label: 'Stocks', overlayId: 'stock_market', buildingId: 'stock_market' },
    { id: 'bank', icon: Landmark, label: 'Bank', overlayId: 'bank', buildingId: 'bank' },
    { id: 'business', icon: Building2, label: 'Business', overlayId: 'business', buildingId: 'business' },
    { id: 'achievements', icon: Trophy, label: 'Achievements', overlayId: 'achievements' },
];

export default function BottomBar() {
    const { openOverlay, activeOverlay } = useOverlayStore();
    const [mapOpen, setMapOpen] = useState(false);

    const handleClick = (item: BottomBarItem) => {
        // Map opens the mini-map. It used to teleport the player to the middle of
        // the city, which moved them somewhere they had not asked to go.
        if (item.id === 'map') {
            setMapOpen(true);
            return;
        }
        if (item.overlayId) openOverlay(item.overlayId, item.buildingId);
        // Walking the player there also brings the fixed camera along.
        if (item.buildingId) goToBuilding(item.buildingId);
    };

    return (
        <>
        {mapOpen && <MiniMap onClose={() => setMapOpen(false)} />}
        <div className="absolute bottom-0 left-0 right-0 z-20 pointer-events-none">
            <div className="flex justify-center p-3">
                <div className="pointer-events-auto bg-slate-900/90 backdrop-blur-md rounded-2xl px-2 py-1.5 flex items-center gap-0.5 border border-slate-600/40 shadow-2xl">
                    {ITEMS.map(item => (
                        <button
                            key={item.id}
                            onClick={() => handleClick(item)}
                            className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl transition-all duration-200 min-w-[58px] cursor-pointer ${
                                activeOverlay === item.overlayId
                                    ? 'bg-primary-500/30 text-primary-300 scale-105'
                                    : 'text-slate-400 hover:text-white hover:bg-slate-700/60 hover:scale-105'
                            }`}
                        >
                            <item.icon className="w-5 h-5" />
                            <span className="text-[9px] font-bold leading-tight">{item.label}</span>
                        </button>
                    ))}
                </div>
            </div>
        </div>
        </>
    );
}
