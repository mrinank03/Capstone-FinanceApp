/**
 * Left rail — vertical quick-access buttons.
 *
 * Every entry is gated by the curriculum level that unlocks its panel, and a
 * locked button still opens: OverlayContainer draws a screen explaining which
 * level opens it. A button that does nothing reads as broken, and seeing what is
 * coming is part of the progression.
 */

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    ClipboardList, Briefcase, GraduationCap, Compass, Target, Landmark, Repeat,
    Settings, LogOut, Lock, ListTodo,
} from 'lucide-react';
import { useOverlayStore } from '../../stores/overlay';
import { useProgressionStore, overlayMinLevel } from '../../stores/progression';
import { useAuthStore } from '../../stores/auth';

interface RailItem {
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    overlayId: string;
}

const ITEMS: RailItem[] = [
    { id: 'objectives',label: 'Objectives',   icon: ListTodo,      overlayId: 'objectives' },
    { id: 'tasks',     label: 'Tasks',        icon: ClipboardList, overlayId: 'job_center' },
    // Holdings opens the portfolio (stocks + fixed deposits), not the house.
    { id: 'holdings',  label: 'Holdings',     icon: Briefcase,     overlayId: 'portfolio' },
    // These two always opened the quiz and the AI advisor; only the labels were
    // borrowed from a generic RPG rail and never matched what they actually do.
    { id: 'quiz',      label: 'Quiz',         icon: GraduationCap, overlayId: 'quiz' },
    { id: 'advice',    label: 'Advice',       icon: Compass,       overlayId: 'advisor' },
    // Daily Reward was a "coming soon" button with nothing behind it — no panel,
    // no route, no model. Side quests are the optional-content slot the level
    // design actually calls for, so the rail points at those instead.
    { id: 'quests',    label: 'Side Quests',  icon: Target,        overlayId: 'side_quest' },
    { id: 'loans',     label: 'Loans',        icon: Landmark,      overlayId: 'loans' },
    { id: 'sip',       label: 'SIP',          icon: Repeat,        overlayId: 'sip' },
];

export default function LeftRail() {
    const { openOverlay, activeOverlay } = useOverlayStore();
    const financeLevel = useProgressionStore((s) => s.progression?.financeLevel ?? 0);
    const { logout } = useAuthStore();
    const navigate = useNavigate();
    const [settingsOpen, setSettingsOpen] = useState(false);

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    return (
        <div className="absolute left-3 top-24 z-20 pointer-events-none flex flex-col gap-2">
            {ITEMS.map((item) => {
                const required = overlayMinLevel(item.overlayId);
                const locked = required > financeLevel;
                return (
                    <button
                        key={item.id}
                        onClick={() => openOverlay(item.overlayId)}
                        title={locked ? `Unlocks at Level ${required}` : item.label}
                        className={`pointer-events-auto relative w-14 py-2 rounded-xl border shadow-lg flex flex-col items-center gap-0.5 transition-all cursor-pointer backdrop-blur-md ${
                            activeOverlay === item.overlayId
                                ? 'bg-primary-500/40 border-primary-400/60 text-white'
                                : locked
                                ? 'bg-slate-900 border-slate-700/50 text-slate-500 hover:text-slate-300'
                                : 'bg-slate-900 border-slate-600/40 text-slate-300 hover:text-white hover:bg-slate-800 hover:scale-105'
                        }`}
                    >
                        <item.icon className="w-5 h-5" />
                        <span className="text-[8.5px] font-bold leading-tight text-center px-0.5">{item.label}</span>
                        {locked && (
                            <span className="absolute -top-1.5 -right-1.5 flex items-center gap-0.5 text-[7px] font-bold bg-slate-700 text-slate-300 rounded-full px-1 py-0.5 shadow border border-slate-600">
                                <Lock className="w-2 h-2" />
                                {required}
                            </span>
                        )}
                    </button>
                );
            })}

            {/* Settings + popover */}
            <div className="relative pointer-events-auto">
                <button
                    onClick={() => setSettingsOpen((v) => !v)}
                    title="Settings"
                    className={`w-14 py-2 rounded-xl border shadow-lg flex flex-col items-center gap-0.5 transition-all cursor-pointer backdrop-blur-md ${
                        settingsOpen
                            ? 'bg-slate-700/90 border-slate-500/60 text-white'
                            : 'bg-slate-900 border-slate-600/40 text-slate-300 hover:text-white hover:bg-slate-800'
                    }`}
                >
                    <Settings className="w-5 h-5" />
                    <span className="text-[8.5px] font-bold">Settings</span>
                </button>

                {settingsOpen && (
                    <div className="absolute left-16 top-0 w-44 rounded-xl bg-slate-900 border border-slate-600/50 shadow-2xl p-1.5 space-y-1">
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
