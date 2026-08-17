/**
 * Task Notification — Clash-of-Clans-style popup that slides up from bottom-right
 * when a new finance task becomes available. Auto-dismisses after 4 seconds.
 */

import { useState, useEffect, useCallback } from 'react';
import { Coins, X } from 'lucide-react';
import { useOverlayStore } from '../../stores/overlay';

interface TaskNotif {
    id: number;
    emoji: string;
    title: string;
    reward: number;
}

let notifId = 0;

// Global function to push a notification from anywhere
const listeners: ((n: TaskNotif) => void)[] = [];
export function pushTaskNotification(emoji: string, title: string, reward: number) {
    const n: TaskNotif = { id: ++notifId, emoji, title, reward };
    listeners.forEach(fn => fn(n));
}

export default function TaskNotification() {
    const [notifications, setNotifications] = useState<TaskNotif[]>([]);
    const { openOverlay } = useOverlayStore();

    const addNotif = useCallback((n: TaskNotif) => {
        setNotifications(prev => [...prev, n]);
        // Auto dismiss after 4 seconds
        setTimeout(() => {
            setNotifications(prev => prev.filter(x => x.id !== n.id));
        }, 4000);
    }, []);

    useEffect(() => {
        listeners.push(addNotif);
        return () => {
            const idx = listeners.indexOf(addNotif);
            if (idx >= 0) listeners.splice(idx, 1);
        };
    }, [addNotif]);

    const dismiss = (id: number) => {
        setNotifications(prev => prev.filter(x => x.id !== id));
    };

    if (notifications.length === 0) return null;

    return (
        <div className="fixed bottom-20 right-4 z-40 flex flex-col gap-2 pointer-events-none">
            {notifications.map((n, i) => (
                <div
                    key={n.id}
                    className="pointer-events-auto flex items-center gap-3 bg-slate-900/95 backdrop-blur-md rounded-2xl border border-amber-500/40 shadow-2xl px-4 py-3 min-w-[280px] max-w-[340px] cursor-pointer hover:border-amber-400/70 transition-all"
                    style={{
                        animation: 'slideUpFadeIn 0.4s ease-out',
                        animationDelay: `${i * 100}ms`,
                    }}
                    onClick={() => {
                        dismiss(n.id);
                        openOverlay('job_center');
                    }}
                >
                    {/* Emoji badge */}
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-lg shrink-0 shadow-lg">
                        {n.emoji}
                    </div>

                    <div className="flex-1 min-w-0">
                        <p className="text-white text-sm font-bold leading-tight">New Task Available!</p>
                        <p className="text-slate-300 text-xs truncate mt-0.5">{n.title}</p>
                        <div className="flex items-center gap-1 mt-1">
                            <Coins className="w-3 h-3 text-amber-400" />
                            <span className="text-amber-400 text-xs font-bold">
                                +{(n.reward / 100).toFixed(0)} coins
                            </span>
                        </div>
                    </div>

                    <button
                        onClick={(e) => { e.stopPropagation(); dismiss(n.id); }}
                        className="text-slate-500 hover:text-white p-1 shrink-0"
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>
            ))}

            <style>{`
                @keyframes slideUpFadeIn {
                    from {
                        opacity: 0;
                        transform: translateY(20px) scale(0.95);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0) scale(1);
                    }
                }
            `}</style>
        </div>
    );
}
