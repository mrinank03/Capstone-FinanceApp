/**
 * Achievements Overlay — the badge wall.
 *
 * Wired to GET /api/achievements, which evaluates the catalogue server-side and
 * credits any gems earned as a side effect of loading. Unearned entries show
 * their hint so the player knows what to aim for; earned ones swap it for the
 * lesson, which is the part actually worth teaching.
 */

import { useEffect, useState } from 'react';
import { Trophy, Lock, Gem, Loader2 } from 'lucide-react';
import { api } from '../../services/api';
import { useGameStore } from '../../stores/game';

interface AchievementRow {
    id: string;
    name: string;
    hint: string;
    lesson: string;
    tier: 'bronze' | 'silver' | 'gold';
    gems: number;
    earned: boolean;
    unlockedAt: string | null;
    justEarned: boolean;
}

const TIER_COLOR: Record<AchievementRow['tier'], string> = {
    bronze: '#b45309',
    silver: '#94a3b8',
    gold: '#f59e0b',
};

export default function AchievementsOverlay({ onClose: _onClose }: { onClose: () => void }) {
    const { refreshGameState } = useGameStore();
    const [rows, setRows] = useState<AchievementRow[]>([]);
    const [earnedCount, setEarnedCount] = useState(0);
    const [gemsAwarded, setGemsAwarded] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const res = await api.get('/api/achievements');
                const data = res.data?.data ?? res.data;
                if (cancelled) return;
                setRows(data.achievements ?? []);
                setEarnedCount(data.earnedCount ?? 0);
                setGemsAwarded(data.gemsAwarded ?? 0);
                // Gems may have just been credited, so pull the balance again.
                if ((data.gemsAwarded ?? 0) > 0) refreshGameState();
            } catch {
                if (!cancelled) setError('Could not load achievements.');
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => { cancelled = true; };
    }, [refreshGameState]);

    return (
        <div className="p-5 space-y-4 text-slate-900 dark:text-white">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Trophy className="w-6 h-6 text-amber-500 dark:text-amber-400" />
                    <h2 className="text-xl font-display font-bold">Achievements</h2>
                </div>
                {!loading && (
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                        {earnedCount} / {rows.length}
                    </span>
                )}
            </div>

            {gemsAwarded > 0 && (
                <div className="rounded-xl bg-cyan-50 dark:bg-cyan-500/15 border border-cyan-300 dark:border-cyan-400/40 p-3 flex items-center gap-2">
                    <Gem className="w-4 h-4 text-cyan-600 dark:text-cyan-300 shrink-0" />
                    <p className="text-sm text-cyan-700 dark:text-cyan-200">
                        You earned <span className="font-bold">{gemsAwarded} gems</span> from new achievements.
                    </p>
                </div>
            )}

            {loading && (
                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-sm py-6 justify-center">
                    <Loader2 className="w-4 h-4 animate-spin" /> Checking your progress…
                </div>
            )}

            {error && !loading && <p className="text-sm text-rose-600 dark:text-rose-300 py-4 text-center">{error}</p>}

            <div className="space-y-2">
                {rows.map((a) => (
                    <div
                        key={a.id}
                        className={`rounded-xl border p-3 flex items-start gap-3 transition-colors ${
                            a.earned
                                ? 'bg-slate-100 dark:bg-slate-800/70 border-slate-300 dark:border-slate-500/50'
                                : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700/40'
                        }`}
                    >
                        <div
                            className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                            style={{
                                background: a.earned ? `${TIER_COLOR[a.tier]}33` : 'rgba(51,65,85,0.5)',
                                border: `1.5px solid ${a.earned ? TIER_COLOR[a.tier] : '#475569'}`,
                            }}
                        >
                            {a.earned
                                ? <Trophy className="w-4 h-4" style={{ color: TIER_COLOR[a.tier] }} />
                                : <Lock className="w-4 h-4 text-slate-400 dark:text-slate-500" />}
                        </div>

                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                                <p className={`font-bold text-sm ${a.earned ? '' : 'text-slate-500 dark:text-slate-400'}`}>
                                    {a.name}
                                </p>
                                {a.justEarned && (
                                    <span className="text-[9px] font-bold bg-emerald-500 text-slate-900 dark:text-white rounded-full px-1.5 py-0.5">
                                        NEW
                                    </span>
                                )}
                            </div>
                            <p className={`text-[11px] mt-0.5 ${a.earned ? 'text-slate-600 dark:text-slate-300' : 'text-slate-400 dark:text-slate-500'}`}>
                                {a.earned ? a.lesson : a.hint}
                            </p>
                        </div>

                        <span className="flex items-center gap-1 text-[11px] font-semibold text-cyan-600 dark:text-cyan-300 shrink-0 tabular-nums">
                            <Gem className="w-3 h-3" /> {a.gems}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}
