/**
 * Bottom Bar — Game navigation icons
 * Allows quick access to buildings and overlays from the bottom of the screen
 */

import {
    Briefcase,
    Map,
    Home,
    TrendingUp,
    Building2,
    Trophy,
    ShoppingBag,
} from 'lucide-react';
import { useOverlayStore } from '../../stores/overlay';
import { dispatchGameEvent, GAME_EVENTS } from '../../game3d/events';

interface BottomBarItem {
    id: string;
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    overlayId?: string;
    buildingId?: string;
}

const ITEMS: BottomBarItem[] = [
    { id: 'backpack', icon: Briefcase, label: 'Jobs', overlayId: 'job_center', buildingId: 'job_center' },
    { id: 'map', icon: Map, label: 'Map', buildingId: '__center__' },
    { id: 'home', icon: Home, label: 'Home', overlayId: 'house', buildingId: 'player_house' },
    { id: 'stocks', icon: TrendingUp, label: 'Stocks', overlayId: 'stock_market', buildingId: 'stock_market' },
    { id: 'shop', icon: ShoppingBag, label: 'Shop', overlayId: 'shop', buildingId: 'shop' },
    { id: 'business', icon: Building2, label: 'Biz', overlayId: 'business', buildingId: 'business_center' },
    { id: 'achievements', icon: Trophy, label: 'Awards' },
];

export default function BottomBar() {
    const { openOverlay, activeOverlay } = useOverlayStore();

    const handleClick = (item: BottomBarItem) => {
        if (item.id === 'map') {
            // Center camera on map
            dispatchGameEvent(GAME_EVENTS.FOCUS_BUILDING, { buildingId: 'stock_market' });
            return;
        }

        if (item.overlayId) {
            openOverlay(item.overlayId, item.buildingId);
        }

        if (item.buildingId && item.buildingId !== '__center__') {
            dispatchGameEvent(GAME_EVENTS.FOCUS_BUILDING, { buildingId: item.buildingId });
        }
    };

    return (
        <div className="absolute bottom-0 left-0 right-0 z-20 pointer-events-none">
            <div className="flex justify-center p-3">
                <div className="pointer-events-auto bg-slate-900/85 backdrop-blur-md rounded-2xl px-2 py-2 flex items-center gap-1 border border-slate-700/50 shadow-2xl">
                    {ITEMS.map(item => (
                        <button
                            key={item.id}
                            onClick={() => handleClick(item)}
                            className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl transition-all duration-200 min-w-[52px] ${
                                activeOverlay === item.overlayId
                                    ? 'bg-primary-500/30 text-primary-300'
                                    : 'text-slate-400 hover:text-white hover:bg-slate-700/60'
                            }`}
                        >
                            <item.icon className="w-5 h-5" />
                            <span className="text-[10px] font-medium leading-tight">{item.label}</span>
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
}
