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
    Lock,
} from 'lucide-react';
import { useOverlayStore } from '../../stores/overlay';
import { dispatchGameEvent, GAME_EVENTS } from '../../game3d/events';

interface BottomBarItem {
    id: string;
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    overlayId?: string;
    buildingId?: string;
    locked?: boolean;
}

const ITEMS: BottomBarItem[] = [
    { id: 'backpack', icon: Backpack, label: 'Backpack', overlayId: 'inventory' },
    { id: 'map', icon: Map, label: 'Map', buildingId: '__center__', locked: true },
    { id: 'home', icon: Home, label: 'Home', overlayId: 'house', buildingId: 'player_house' },
    { id: 'stocks', icon: TrendingUp, label: 'Stocks', overlayId: 'stock_market', buildingId: 'stock_market' },
    { id: 'bank', icon: Landmark, label: 'Bank', overlayId: 'bank', buildingId: 'bank' },
    { id: 'business', icon: Building2, label: 'Business', overlayId: 'business', buildingId: 'business_center' },
    { id: 'achievements', icon: Trophy, label: 'Achievements', overlayId: 'achievements' },
];

export default function BottomBar() {
    const { openOverlay, activeOverlay } = useOverlayStore();

    const handleClick = (item: BottomBarItem) => {
        if (item.locked) return;
        if (item.id === 'map') {
            dispatchGameEvent(GAME_EVENTS.FOCUS_BUILDING, { buildingId: 'stock_market' });
            return;
        }
        if (item.overlayId) openOverlay(item.overlayId, item.buildingId);
        if (item.buildingId && item.buildingId !== '__center__') {
            dispatchGameEvent(GAME_EVENTS.FOCUS_BUILDING, { buildingId: item.buildingId });
        }
    };

    return (
        <div className="absolute bottom-0 left-0 right-0 z-20 pointer-events-none">
            <div className="flex justify-center p-3">
                <div className="pointer-events-auto bg-slate-900/90 backdrop-blur-md rounded-2xl px-2 py-1.5 flex items-center gap-0.5 border border-slate-600/40 shadow-2xl">
                    {ITEMS.map(item => (
                        <button
                            key={item.id}
                            onClick={() => handleClick(item)}
                            disabled={item.locked}
                            className={`relative flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl transition-all duration-200 min-w-[58px] ${
                                item.locked
                                    ? 'text-slate-600 cursor-not-allowed opacity-60'
                                    : activeOverlay === item.overlayId
                                    ? 'bg-primary-500/30 text-primary-300 scale-105 cursor-pointer'
                                    : 'text-slate-400 hover:text-white hover:bg-slate-700/60 hover:scale-105 cursor-pointer'
                            }`}
                        >
                            {item.locked ? <Lock className="w-5 h-5" /> : <item.icon className="w-5 h-5" />}
                            <span className="text-[9px] font-bold leading-tight">{item.label}</span>
                            {item.locked && (
                                <span className="absolute -top-1.5 -right-0.5 text-[6px] font-bold bg-slate-600 text-slate-300 rounded-full px-1 py-0.5 leading-none">
                                    SOON
                                </span>
                            )}
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
}
