/**
 * Bottom Bar — the one menu for the whole game, grouped by what the player is
 * doing: goals, money, the city, then information.
 *
 * A button only appears once the player can use it. That means passing two
 * gates: the curriculum level that unlocks its panel, and the XP level that opens
 * its building, the same one the building's own plaque asks for.
 */

import {
    Briefcase,
    Building2,
    Compass,
    GraduationCap,
    Home,
    Landmark,
    LogOut,
    Repeat,
    Settings,
    ShoppingBag,
    Store,
    Target,
    TrendingUp,
    Trophy,
    Wallet,
} from 'lucide-react';
import { Fragment, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/auth';
import { useGameStore } from '../../stores/game';
import { useOverlayStore } from '../../stores/overlay';
import { useProgressionStore, overlayMinLevel } from '../../stores/progression';
import { BUILDING_CONFIG } from '../../game3d/config';
import { goToBuilding } from '../../game3d/navigation';
import QuickActions from './QuickActions';

interface BottomBarItem {
    id: string;
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    overlayId?: string;
    buildingId?: string;
    /** A building that gates this button without the button walking there. */
    gateBuildingId?: string;
}

// buildingId values must match ids in BUILDING_CONFIG or navigation warns.
const GROUPS: BottomBarItem[][] = [
    [
        // These two always opened the quiz and the AI advisor; only the labels were
        // borrowed from a generic RPG rail and never matched what they actually do.
        { id: 'quiz', icon: GraduationCap, label: 'Quiz', overlayId: 'quiz', gateBuildingId: 'quiz' },
        // Daily Reward was a "coming soon" button with nothing behind it — no panel,
        // no route, no model. Side quests are the optional-content slot the level
        // design actually calls for, so the rail points at those instead.
        { id: 'quests', icon: Target, label: 'Side Quests', overlayId: 'side_quest' },
    ],
    [
        { id: 'bank', icon: Landmark, label: 'Bank', overlayId: 'bank', buildingId: 'bank' },
        { id: 'loans', icon: Wallet, label: 'Loans', overlayId: 'loans' },
        { id: 'sip', icon: Repeat, label: 'SIP', overlayId: 'sip' },
        { id: 'stocks', icon: TrendingUp, label: 'Stocks', overlayId: 'stock_market', buildingId: 'stock_market' },
        // Holdings opens the portfolio (stocks + fixed deposits), not the house.
        { id: 'holdings', icon: Briefcase, label: 'Holdings', overlayId: 'portfolio' },
    ],
    [
        { id: 'home', icon: Home, label: 'Home', overlayId: 'house', buildingId: 'house' },
        // Property now means the estate agency — real property with a purchase
        // price, a loan, rent and tax — rather than the shop's property-category
        // items, which were a passive-income cosmetic and could not carry any of
        // that.
        { id: 'property', icon: Store, label: 'Property', overlayId: 'properties' },
        // City Mall is the Style Studio building (BUILDING_CONFIG id 'shop'), so this
        // both opens the overlay and walks the player to the mall itself.
        { id: 'mall', icon: ShoppingBag, label: 'City Mall', overlayId: 'shop', buildingId: 'shop' },
        { id: 'business', icon: Building2, label: 'Business', overlayId: 'business', buildingId: 'business' },
    ],
    [
        { id: 'advice', icon: Compass, label: 'Advice', overlayId: 'advisor' },
        // Achievements were marked "coming soon" while the panel already existed and
        // was already registered in OverlayContainer. The flag was the only thing
        // stopping it opening.
        { id: 'achievements', icon: Trophy, label: 'Achievements', overlayId: 'achievements' },
    ],
];

const buttonBase = 'relative flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl transition-all duration-200 min-w-[52px] cursor-pointer';

export default function BottomBar() {
    const { openOverlay, activeOverlay } = useOverlayStore();
    const financeLevel = useProgressionStore((s) => s.progression?.financeLevel ?? 0);
    const xpLevel = useGameStore((s) => s.gameState?.level ?? 1);
    const { logout } = useAuthStore();
    const navigate = useNavigate();
    const [settingsOpen, setSettingsOpen] = useState(false);

    const isUnlocked = (item: BottomBarItem) => {
        const buildingId = item.buildingId ?? item.gateBuildingId;
        const building = BUILDING_CONFIG.find((b) => b.id === buildingId);
        return (item.overlayId ? overlayMinLevel(item.overlayId) : 0) <= financeLevel
            && (building?.minLevel ?? 0) <= xpLevel;
    };

    const handleClick = (item: BottomBarItem) => {
        if (item.overlayId) openOverlay(item.overlayId, item.buildingId);
        if (item.buildingId) goToBuilding(item.buildingId);
    };

    const groups = GROUPS.map((group) => group.filter(isUnlocked)).filter((group) => group.length > 0);

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    return (
        <>
        {/* Centred on the screen, with the width of both corner panels kept clear. */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none w-max max-w-[calc(100vw-34rem)]">
            <div className="pointer-events-auto bg-slate-900/90 backdrop-blur-md rounded-2xl px-2 py-1.5 flex flex-wrap items-center justify-center gap-0.5 border border-slate-600/40 shadow-2xl">
                {groups.map((group, index) => (
                    <Fragment key={group[0].id}>
                        {index > 0 && <div className="w-px h-8 bg-slate-700 mx-0.5" />}
                        {group.map((item) => (
                            <button
                                key={item.id}
                                onClick={() => handleClick(item)}
                                title={item.label}
                                className={`${buttonBase} ${
                                    activeOverlay === item.overlayId
                                        ? 'bg-primary-500/30 text-primary-300 scale-105'
                                        : 'text-slate-400 hover:text-white hover:bg-slate-700/60 hover:scale-105'
                                }`}
                            >
                                <item.icon className="w-5 h-5" />
                                <span className="text-[9px] font-bold leading-tight whitespace-nowrap">{item.label}</span>
                            </button>
                        ))}
                    </Fragment>
                ))}

                <div className="w-px h-8 bg-slate-700 mx-0.5" />
                <QuickActions buttonClass={buttonBase} />
                <div className="w-px h-8 bg-slate-700 mx-0.5" />

                {/* Settings + popover */}
                <div className="relative">
                    <button
                        onClick={() => setSettingsOpen((v) => !v)}
                        title="Settings"
                        className={`${buttonBase} ${
                            settingsOpen ? 'bg-slate-700/90 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-700/60'
                        }`}
                    >
                        <Settings className="w-5 h-5" />
                        <span className="text-[9px] font-bold leading-tight">Settings</span>
                    </button>

                    {settingsOpen && (
                        <div className="absolute right-0 bottom-full mb-2 w-44 rounded-xl bg-slate-900/95 backdrop-blur-md border border-slate-600/50 shadow-2xl p-1.5">
                            <button
                                onClick={handleLogout}
                                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-rose-300 hover:bg-rose-500/20 transition-colors cursor-pointer"
                            >
                                <LogOut className="w-4 h-4" /> Logout
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
        </>
    );
}
