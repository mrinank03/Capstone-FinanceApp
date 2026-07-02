/**
 * Left rail — vertical quick-access buttons (reference-style):
 * Tasks, Inventory, Skills, Quests, Daily Reward, Settings.
 */

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    ClipboardList, Briefcase, GraduationCap, Compass, CalendarDays, Settings, LogOut, LayoutDashboard,
} from 'lucide-react';
import { useOverlayStore } from '../../stores/overlay';
import { useAuthStore } from '../../stores/auth';

interface RailItem {
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    overlayId?: string;
    soon?: boolean;
}

const ITEMS: RailItem[] = [
    { id: 'tasks',     label: 'Tasks',        icon: ClipboardList, overlayId: 'job_center' },
    { id: 'inventory', label: 'Inventory',    icon: Briefcase,     overlayId: 'house' },
    { id: 'skills',    label: 'Skills',       icon: GraduationCap, overlayId: 'quiz' },
    { id: 'quests',    label: 'Quests',       icon: Compass,       overlayId: 'advisor' },
    { id: 'daily',     label: 'Daily Reward', icon: CalendarDays,  soon: true },
];

export default function LeftRail() {
    const { openOverlay, activeOverlay } = useOverlayStore();
    const { logout } = useAuthStore();
    const navigate = useNavigate();
    const [settingsOpen, setSettingsOpen] = useState(false);

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    return (
        <div className="absolute left-3 top-24 z-20 pointer-events-none flex flex-col gap-2">
            {ITEMS.map((item) => (
                <button
                    key={item.id}
                    onClick={() => item.overlayId && openOverlay(item.overlayId)}
                    disabled={item.soon}
                    title={item.soon ? 'Coming soon' : item.label}
                    className={`pointer-events-auto relative w-14 py-2 rounded-xl border shadow-lg flex flex-col items-center gap-0.5 transition-all cursor-pointer ${
                        activeOverlay === item.overlayId
                            ? 'bg-primary-500/40 border-primary-400/60 text-white'
                            : item.soon
                            ? 'bg-slate-900/70 border-slate-700/50 text-slate-500 cursor-not-allowed'
                            : 'bg-slate-900/85 border-slate-600/40 text-slate-300 hover:text-white hover:bg-slate-800/95 hover:scale-105'
                    } backdrop-blur-md`}
                >
                    <item.icon className="w-5 h-5" />
                    <span className="text-[8.5px] font-bold leading-tight text-center px-0.5">{item.label}</span>
                    {item.soon && (
                        <span className="absolute -top-1.5 -right-1.5 text-[7px] font-bold bg-amber-500 text-white rounded-full px-1 py-0.5 shadow">
                            SOON
                        </span>
                    )}
                </button>
            ))}

            {/* Settings + popover */}
            <div className="relative pointer-events-auto">
                <button
                    onClick={() => setSettingsOpen((v) => !v)}
                    title="Settings"
                    className={`w-14 py-2 rounded-xl border shadow-lg flex flex-col items-center gap-0.5 transition-all cursor-pointer backdrop-blur-md ${
                        settingsOpen
                            ? 'bg-slate-700/90 border-slate-500/60 text-white'
                            : 'bg-slate-900/85 border-slate-600/40 text-slate-300 hover:text-white hover:bg-slate-800/95'
                    }`}
                >
                    <Settings className="w-5 h-5" />
                    <span className="text-[8.5px] font-bold">Settings</span>
                </button>

                {settingsOpen && (
                    <div className="absolute left-16 top-0 w-44 rounded-xl bg-slate-900/95 backdrop-blur-md border border-slate-600/50 shadow-2xl p-1.5 space-y-1">
                        <button
                            onClick={() => navigate('/classic')}
                            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-slate-200 hover:bg-slate-700/70 transition-colors cursor-pointer"
                        >
                            <LayoutDashboard className="w-4 h-4" /> Classic Mode
                        </button>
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
    );
}
