/**
 * The in-game phone.
 *
 * The split the whole UI rests on: the city is where you *do* things, the phone
 * is where you *look* at them. Anything information-heavy belongs here rather
 * than as another readout bolted onto the HUD.
 *
 * Apps appear as the curriculum unlocks them, so a Level 0 player sees two icons
 * instead of eight. Locked apps are still drawn, greyed, with the level that
 * opens them — knowing what is coming is part of the progression.
 */

import { useEffect, useState } from 'react';
import { ChevronLeft, Smartphone, X, Lock } from 'lucide-react';
import { useProgressionStore } from '../../stores/progression';
import PhoneAppView from './PhoneApps';
import { CLOSE_PHONE_EVENT } from '../../stores/activeJob';
import { useGraphicsStore, GraphicsQuality } from '../../stores/graphics';

export interface PhoneAppDef {
    id: string;
    name: string;
    icon: string;
    color: string;
    description: string;
    minLevel: number;
}

/** Mirrors PHONE_APPS in @fincraft/shared. */
export const PHONE_APPS: PhoneAppDef[] = [
    { id: 'finances', name: 'Finances', icon: '💰', color: '#22c55e', description: 'Income, expenses, cash and net worth', minLevel: 0 },
    { id: 'quests', name: 'Quests', icon: '🎯', color: '#f97316', description: 'Your objectives and side quests', minLevel: 0 },
    { id: 'jobs', name: 'Gigs', icon: '💼', color: '#eab308', description: 'Side jobs from employers around the city', minLevel: 0 },
    { id: 'banking', name: 'Banking', icon: '🏦', color: '#3b82f6', description: 'Savings, deposits, loans and cards', minLevel: 1 },
    { id: 'news', name: 'News', icon: '📰', color: '#64748b', description: 'What is moving the market and the city', minLevel: 1 },
    { id: 'realestate', name: 'Property', icon: '🏘️', color: '#a855f7', description: 'What you own and what it earns', minLevel: 3 },
    { id: 'tax', name: 'Tax', icon: '🧾', color: '#ef4444', description: 'Your slabs, your bill, your effective rate', minLevel: 4 },
    { id: 'stocks', name: 'Market', icon: '📈', color: '#f59e0b', description: 'Prices, holdings and charts', minLevel: 5 },
    { id: 'advisor', name: 'Advisor', icon: '🤖', color: '#06b6d4', description: 'Feedback on the decisions you made', minLevel: 7 },
];

const QUALITIES: { id: GraphicsQuality; label: string }[] = [
    { id: 'low', label: 'Low' },
    { id: 'medium', label: 'Medium' },
];

function GraphicsPicker() {
    const quality = useGraphicsStore((s) => s.quality);
    const setQuality = useGraphicsStore((s) => s.setQuality);
    return (
        <div className="mx-4 mb-4 flex items-center gap-2 rounded-xl bg-slate-800/70 p-1.5">
            <span className="pl-1.5 text-[10px] font-bold text-slate-400">Graphics</span>
            <div className="ml-auto flex gap-1">
                {QUALITIES.map((q) => (
                    <button
                        key={q.id}
                        onClick={() => setQuality(q.id)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-colors ${
                            quality === q.id ? 'bg-emerald-500 text-white' : 'text-slate-300 hover:bg-slate-700'
                        }`}
                    >
                        {q.label}
                    </button>
                ))}
            </div>
        </div>
    );
}

export default function Phone() {
    const [open, setOpen] = useState(false);
    const [appId, setAppId] = useState<string | null>(null);
    const progression = useProgressionStore((s) => s.progression);
    const level = progression?.financeLevel ?? 0;

    // A side job that moves into the city (the Café, the dog walk) closes the phone.
    useEffect(() => {
        const close = () => { setOpen(false); setAppId(null); };
        window.addEventListener(CLOSE_PHONE_EVENT, close);
        return () => window.removeEventListener(CLOSE_PHONE_EVENT, close);
    }, []);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            if (appId) setAppId(null);
            else setOpen(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, appId]);

    const activeApp = appId ? PHONE_APPS.find((a) => a.id === appId) : null;

    return (
        <>
            {/* Launcher */}
            <button
                onClick={() => setOpen(true)}
                title="Phone"
                className="absolute right-3 top-24 z-20 pointer-events-auto w-14 h-14 rounded-2xl bg-gradient-to-b from-slate-700 to-slate-900 border border-slate-500/60 shadow-xl flex flex-col items-center justify-center text-slate-200 hover:text-white hover:scale-105 transition-all cursor-pointer"
            >
                <Smartphone className="w-6 h-6" />
                <span className="text-[8.5px] font-bold mt-0.5">PHONE</span>
            </button>

            {!open ? null : (
                <div className="absolute inset-0 z-40 pointer-events-auto">
                    <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setOpen(false)} />

                    {/* Handset */}
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 w-[min(22rem,calc(100vw-2rem))] h-[min(40rem,calc(100vh-4rem))] animate-slideInRight">
                        <div className="h-full rounded-[2rem] bg-slate-950 border-4 border-slate-700 shadow-2xl flex flex-col overflow-hidden">
                            {/* Status bar */}
                            <div className="flex items-center justify-between px-5 py-2 bg-slate-900 text-slate-400 text-[10px] font-semibold shrink-0">
                                <span>FinCraft</span>
                                <span className="w-16 h-1.5 rounded-full bg-slate-700" />
                                <span>Lv {level}</span>
                            </div>

                            {/* Title bar */}
                            <div className="flex items-center gap-2 px-3 py-2.5 border-b border-slate-800 shrink-0">
                                {activeApp ? (
                                    <>
                                        <button
                                            onClick={() => setAppId(null)}
                                            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                                        >
                                            <ChevronLeft className="w-4 h-4" />
                                        </button>
                                        <span className="text-lg">{activeApp.icon}</span>
                                        <span className="font-display font-bold text-white text-sm">{activeApp.name}</span>
                                    </>
                                ) : (
                                    <span className="font-display font-bold text-white text-sm pl-2">Apps</span>
                                )}
                                <button
                                    onClick={() => setOpen(false)}
                                    className="ml-auto p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>

                            {/* Body */}
                            <div className="flex-1 overflow-y-auto">
                                {activeApp ? (
                                    <PhoneAppView appId={activeApp.id} />
                                ) : (
                                    <>
                                    <div className="grid grid-cols-3 gap-3 p-4">
                                        {PHONE_APPS.map((app) => {
                                            const locked = app.minLevel > level;
                                            return (
                                                <button
                                                    key={app.id}
                                                    disabled={locked}
                                                    onClick={() => setAppId(app.id)}
                                                    title={locked ? `Unlocks at Level ${app.minLevel}` : app.description}
                                                    className={`relative flex flex-col items-center gap-1.5 p-2 rounded-2xl transition-all ${
                                                        locked
                                                            ? 'opacity-40 cursor-not-allowed'
                                                            : 'hover:scale-105 cursor-pointer'
                                                    }`}
                                                >
                                                    <span
                                                        className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl shadow-lg"
                                                        style={{ background: `${app.color}2e`, border: `1.5px solid ${app.color}` }}
                                                    >
                                                        {app.icon}
                                                    </span>
                                                    <span className="text-[10px] font-bold text-slate-200 leading-tight text-center">
                                                        {app.name}
                                                    </span>
                                                    {locked && (
                                                        <span className="absolute top-0 right-0 flex items-center gap-0.5 text-[8px] font-bold bg-slate-800 text-slate-300 rounded-full px-1.5 py-0.5 border border-slate-600">
                                                            <Lock className="w-2 h-2" />
                                                            {app.minLevel}
                                                        </span>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    <GraphicsPicker />
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
