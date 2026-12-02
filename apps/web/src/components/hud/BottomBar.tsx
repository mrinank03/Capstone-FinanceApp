/**
 * Bottom Bar — the one menu for the whole game, grouped by what the player is
 * doing: goals, money, the city, then information.
 *
 * A button only appears once the player can use it. That means passing two
 * gates: the curriculum level that unlocks its panel, and the XP level that opens
 * its building, the same one the building's own plaque asks for.
 */

import {
    Building2,
    ChevronRight,
    GraduationCap,
    Home,
    LogOut,
    Monitor,
    Moon,
    Repeat,
    Settings,
    Sun,
    ShoppingBag,
    Trophy,
} from 'lucide-react';
import { Fragment, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/auth';
import { useGameStore } from '../../stores/game';
import { useGraphicsStore, type GraphicsQuality } from '../../stores/graphics';
import { useTutorialStore } from '../../stores/tutorial';

const QUALITIES: { id: GraphicsQuality; label: string; hint: string }[] = [
    { id: 'low', label: 'Low', hint: 'No shadows or effects. Smoothest on older laptops.' },
    { id: 'medium', label: 'Medium', hint: 'Shadows and colour effects. The default.' },
];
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
//
// Only actions with no home on the phone live here. Side quests, the bank and
// loans, stocks and holdings, property and the advisor each have a phone app
// that opens the same panel (Quests, Banking, Market, Property, Advisor), so
// they were removed from the bar to stop it duplicating the phone.
const GROUPS: BottomBarItem[][] = [
    [
        { id: 'quiz', icon: GraduationCap, label: 'Quiz', overlayId: 'quiz', gateBuildingId: 'quiz' },
        { id: 'sip', icon: Repeat, label: 'SIP', overlayId: 'sip' },
    ],
    [
        { id: 'home', icon: Home, label: 'Home', overlayId: 'house', buildingId: 'house' },
        // City Mall is the Style Studio building (BUILDING_CONFIG id 'shop'), so this
        // both opens the overlay and walks the player to the mall itself.
        { id: 'mall', icon: ShoppingBag, label: 'City Mall', overlayId: 'shop', buildingId: 'shop' },
        { id: 'business', icon: Building2, label: 'Business', overlayId: 'business', buildingId: 'business' },
    ],
    [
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
    const [graphicsOpen, setGraphicsOpen] = useState(false);
    const quality = useGraphicsStore((s) => s.quality);
    const setQuality = useGraphicsStore((s) => s.setQuality);
    const night = useGraphicsStore((s) => s.night);
    const setNight = useGraphicsStore((s) => s.setNight);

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
                                data-tutorial={`bar-${item.id}`}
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
                        <div className="absolute right-0 bottom-full mb-2 w-56 rounded-xl bg-slate-900/95 backdrop-blur-md border border-slate-600/50 shadow-2xl p-1.5">
                            {/* Graphics lives here rather than on the phone: it is a
                                setting for the game, not something in the player's life. */}
                            <button
                                onClick={() => setGraphicsOpen((v) => !v)}
                                aria-expanded={graphicsOpen}
                                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-slate-200 hover:bg-slate-700/60 transition-colors cursor-pointer"
                            >
                                <Monitor className="w-4 h-4" /> Graphics
                                <span className="ml-auto text-xs font-bold text-emerald-400">
                                    {QUALITIES.find((q) => q.id === quality)?.label}
                                </span>
                                <ChevronRight className={`w-4 h-4 text-slate-400 transition-transform ${graphicsOpen ? 'rotate-90' : ''}`} />
                            </button>
                            {graphicsOpen && (
                                <div className="mx-1 mb-1 mt-0.5 space-y-1 rounded-lg bg-slate-800/70 p-1">
                                    {QUALITIES.map((q) => (
                                        <button
                                            key={q.id}
                                            onClick={() => setQuality(q.id)}
                                            className={`w-full flex items-start gap-2 px-2.5 py-1.5 rounded-md text-left transition-colors cursor-pointer ${
                                                quality === q.id ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-300 hover:bg-slate-700/70'
                                            }`}
                                        >
                                            <span
                                                className={`mt-1 w-2.5 h-2.5 rounded-full border shrink-0 ${
                                                    quality === q.id ? 'bg-emerald-400 border-emerald-400' : 'border-slate-500'
                                                }`}
                                            />
                                            <span>
                                                <span className="block text-xs font-bold">{q.label}</span>
                                                <span className="block text-[10px] text-slate-400 leading-snug">{q.hint}</span>
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            )}
                            <button
                                onClick={() => setNight(!night)}
                                aria-pressed={night}
                                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-slate-200 hover:bg-slate-700/60 transition-colors cursor-pointer"
                            >
                                {night ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />} Night mode
                                <span className={`ml-auto text-xs font-bold ${night ? 'text-indigo-300' : 'text-slate-500'}`}>
                                    {night ? 'On' : 'Off'}
                                </span>
                            </button>
                            <button
                                onClick={() => {
                                    setSettingsOpen(false);
                                    useTutorialStore.getState().start(0, true);
                                }}
                                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-slate-200 hover:bg-slate-700/60 transition-colors cursor-pointer"
                            >
                                <GraduationCap className="w-4 h-4" /> Replay tutorial
                            </button>
                            <div className="my-1 h-px bg-slate-700/70" />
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
