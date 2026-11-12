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

import { useEffect } from 'react';
import { ChevronLeft, X, Lock } from 'lucide-react';
import { useProgressionStore } from '../../stores/progression';
import { useOverlayStore } from '../../stores/overlay';
import PhoneAppView from './PhoneApps';
import { CLOSE_PHONE_EVENT } from '../../stores/activeJob';
import { usePhoneStore } from '../../stores/phone';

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

/** iPhone outline for the launcher: rounded body, Dynamic Island, home indicator. */
function IPhoneGlyph() {
    return (
        <svg viewBox="0 0 24 24" className="w-8 h-8" fill="none" aria-hidden>
            <rect x="6" y="1.75" width="12" height="20.5" rx="3" fill="rgba(15,23,42,0.35)" stroke="currentColor" strokeWidth="1.6" />
            <rect x="10" y="3.6" width="4" height="1.3" rx="0.65" fill="currentColor" />
            <rect x="10.25" y="19.4" width="3.5" height="0.8" rx="0.4" fill="currentColor" opacity="0.85" />
        </svg>
    );
}

export default function Phone() {
    const { open, appId, setOpen, setAppId } = usePhoneStore();
    const progression = useProgressionStore((s) => s.progression);
    const level = progression?.financeLevel ?? 0;

    // A side job that moves into the city (the Café, the dog walk) closes the phone.
    useEffect(() => {
        const close = () => setOpen(false);
        window.addEventListener(CLOSE_PHONE_EVENT, close);
        return () => window.removeEventListener(CLOSE_PHONE_EVENT, close);
    }, [setOpen]);

    // Any panel opening (from an app's button, a building, the bottom bar)
    // puts the phone away, or the panel would open behind it.
    useEffect(() => useOverlayStore.subscribe((s, prev) => {
        if (s.activeOverlay && s.activeOverlay !== prev.activeOverlay) setOpen(false);
    }), [setOpen]);

    // P toggles the phone from anywhere in the city.
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key.toLowerCase() !== 'p' || e.repeat) return;
            // Leave Cmd/Ctrl+P (print) and friends to the browser.
            if (e.metaKey || e.ctrlKey || e.altKey) return;
            // Typing a "p" into a field (bank amount, profile name) is just typing.
            const el = document.activeElement as HTMLElement | null;
            if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
            // An open panel covers the Phone button too, so the key matches it.
            if (useOverlayStore.getState().activeOverlay) return;

            e.preventDefault();
            if (open) {
                setOpen(false);
            } else {
                // In free-look the mouse is captured; the phone needs a cursor.
                // CityCanvas notices the lock dropping and resumes on a city click.
                if (document.pointerLockElement) document.exitPointerLock();
                setOpen(true);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, setOpen]);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            if (appId) setAppId(null);
            else setOpen(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, appId, setOpen, setAppId]);

    const activeApp = appId ? PHONE_APPS.find((a) => a.id === appId) : null;

    return (
        <>
            {/* Launcher */}
            <button
                onClick={() => setOpen(true)}
                data-tutorial="phone-button"
                title="Phone (P)"
                aria-label="Phone (P)"
                // Compact app-icon launcher: an iPhone glyph on a rounded tile, P badge in the corner.
                className="absolute right-3 top-[7.25rem] z-20 pointer-events-auto w-14 h-14 rounded-2xl bg-gradient-to-b from-fuchsia-500 to-pink-600 border border-pink-200/70 shadow-xl text-white flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer"
            >
                <IPhoneGlyph />
                <kbd className="absolute -bottom-1.5 -right-1.5 w-5 h-5 rounded-md bg-slate-900 border border-white/40 flex items-center justify-center font-mono text-[10px] font-bold">
                    P
                </kbd>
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
                                                    data-tutorial={`phone-app-${app.id}`}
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
