/**
 * Job Center — gigs.
 *
 * The mini-game is unchanged; what it *means* is completely different. Before,
 * the gig list, the rewards and the cooldowns were all local constants, and
 * finishing a gig showed "+₹50" and called `refreshGameState()` — with no API
 * call anywhere. Nothing was ever paid.
 *
 * Now the catalog comes from GET /api/work/gigs, a run is opened server-side, and
 * the reward is paid on POST .../claim only if the server agrees the run was
 * plausible. The client no longer knows or decides what a gig is worth.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { Clock, Coins, Zap, CheckCircle, AlertCircle, Lightbulb } from 'lucide-react';
import { useGameStore } from '../../stores/game';
import { api, formatMoney } from '../../services/api';

interface Gig {
    id: string;
    title: string;
    emoji: string;
    description: string;
    reward: number;
    xp: number;
    tapsRequired: number;
    timeLimitSec: number;
    cooldownSec: number;
    teaches: string;
    cooldownRemainingSec: number;
}

interface RunState {
    runId: string;
    gig: Gig;
    taps: number;
    timeLeft: number;
    phase: 'running' | 'submitting' | 'failed';
}

interface Payout {
    reward: number;
    xpEarned: number;
    teaches: string;
}

export default function JobCenterOverlay({ onClose: _onClose }: { onClose: () => void }) {
    const { refreshGameState } = useGameStore();
    const [gigs, setGigs] = useState<Gig[]>([]);
    const [loading, setLoading] = useState(true);
    const [run, setRun] = useState<RunState | null>(null);
    const [payout, setPayout] = useState<Payout | null>(null);
    const [error, setError] = useState('');
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const loadGigs = useCallback(async () => {
        try {
            const { data } = await api.get('/api/work/gigs');
            setGigs(data.data);
        } catch {
            setError('Could not load the gig board.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { void loadGigs(); }, [loadGigs]);

    // Local cooldown countdown. The server is still the authority — it re-checks
    // on start — this only keeps the buttons honest between fetches.
    useEffect(() => {
        const id = setInterval(() => {
            setGigs((prev) => prev.map((g) => ({
                ...g,
                cooldownRemainingSec: Math.max(0, g.cooldownRemainingSec - 1),
            })));
        }, 1000);
        return () => clearInterval(id);
    }, []);

    useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

    const claim = useCallback(async (state: RunState) => {
        if (timerRef.current) clearInterval(timerRef.current);

        try {
            const { data } = await api.post(`/api/work/gigs/${state.gig.id}/claim`, {
                runId: state.runId,
                taps: state.taps,
            });
            setPayout({
                reward: data.data.reward,
                xpEarned: data.data.xpEarned,
                teaches: data.data.teaches,
            });
            setRun(null);
            // The balance actually moved this time, so pull it.
            await refreshGameState();
            await loadGigs();
        } catch (err) {
            setError(messageFrom(err, 'That run was refused.'));
            setRun(null);
            await loadGigs();
        }
    }, [refreshGameState, loadGigs]);

    const startGig = useCallback(async (gig: Gig) => {
        setError('');
        try {
            const { data } = await api.post(`/api/work/gigs/${gig.id}/start`);
            setRun({
                runId: data.data.runId,
                gig,
                taps: 0,
                timeLeft: gig.timeLimitSec,
                phase: 'running',
            });

            timerRef.current = setInterval(() => {
                setRun((prev) => {
                    if (!prev || prev.phase !== 'running') return prev;
                    if (prev.timeLeft <= 1) {
                        if (timerRef.current) clearInterval(timerRef.current);
                        return { ...prev, timeLeft: 0, phase: 'failed' };
                    }
                    return { ...prev, timeLeft: prev.timeLeft - 1 };
                });
            }, 1000);
        } catch (err) {
            setError(messageFrom(err, 'Could not start that gig.'));
        }
    }, []);

    const handleTap = useCallback(() => {
        setRun((prev) => {
            if (!prev || prev.phase !== 'running') return prev;
            const taps = prev.taps + 1;
            if (taps >= prev.gig.tapsRequired) {
                // Claim outside the updater so this stays a pure state transition.
                void claim({ ...prev, taps });
                return { ...prev, taps, phase: 'submitting' };
            }
            return { ...prev, taps };
        });
    }, [claim]);

    // ---- Payout screen ----
    if (payout) {
        return (
            <div className="text-center space-y-6 py-8">
                <div className="w-20 h-20 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center mx-auto">
                    <CheckCircle className="w-10 h-10 text-emerald-500" />
                </div>
                <h3 className="text-2xl font-display font-bold text-slate-900 dark:text-white">
                    Paid! 🎉
                </h3>
                <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-4 space-y-1">
                    <div className="flex items-center justify-center gap-2">
                        <Coins className="w-6 h-6 text-amber-500" />
                        <span className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                            +{formatMoney(payout.reward)}
                        </span>
                    </div>
                    <p className="text-xs text-slate-500">+{payout.xpEarned} XP</p>
                </div>
                {payout.teaches && (
                    <p className="flex items-start gap-2 text-left text-sm text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3">
                        <Lightbulb className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                        {payout.teaches}
                    </p>
                )}
                <button onClick={() => setPayout(null)} className="btn-primary w-full py-3">
                    Back to Jobs
                </button>
            </div>
        );
    }

    // ---- Active run ----
    if (run) {
        const progress = (run.taps / run.gig.tapsRequired) * 100;
        const outOfTime = run.phase === 'failed';

        return (
            <div className="space-y-6 py-4">
                <div className="text-center">
                    <span className="text-4xl">{run.gig.emoji}</span>
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-2">{run.gig.title}</h3>
                </div>

                <div className="flex items-center justify-center gap-2">
                    <Clock className="w-5 h-5 text-rose-500" />
                    <span className={`text-2xl font-mono font-bold ${
                        run.timeLeft <= 3 ? 'text-rose-500 animate-pulse' : 'text-slate-700 dark:text-slate-200'
                    }`}>
                        {run.timeLeft}s
                    </span>
                </div>

                <div>
                    <div className="flex justify-between text-sm mb-1">
                        <span className="text-slate-500">{run.taps}/{run.gig.tapsRequired} taps</span>
                        <span className="text-slate-500">{Math.round(progress)}%</span>
                    </div>
                    <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-gradient-to-r from-emerald-400 to-emerald-600 rounded-full transition-all duration-100"
                            style={{ width: `${Math.min(100, progress)}%` }}
                        />
                    </div>
                </div>

                {outOfTime ? (
                    <div className="space-y-3 text-center">
                        <p className="text-rose-500 font-semibold">Time ran out — no pay for this one.</p>
                        <button onClick={() => setRun(null)} className="btn-secondary w-full py-3">
                            Back to Jobs
                        </button>
                    </div>
                ) : (
                    <>
                        <button
                            onClick={handleTap}
                            disabled={run.phase === 'submitting'}
                            className="w-full py-8 bg-gradient-to-br from-amber-400 to-amber-600 hover:from-amber-500 hover:to-amber-700 disabled:opacity-60 text-white text-2xl font-bold rounded-2xl shadow-xl active:scale-95 transition-transform select-none"
                        >
                            {run.phase === 'submitting' ? 'Getting paid…' : '👆 TAP!'}
                        </button>
                        <p className="text-center text-sm text-slate-400">
                            Finish before the timer runs out to get paid.
                        </p>
                    </>
                )}
            </div>
        );
    }

    // ---- Gig board ----
    return (
        <div className="space-y-4">
            <p className="text-slate-500 dark:text-slate-400 text-sm">
                Pick up a gig to earn real money. Each one pays into your account when you finish it.
            </p>

            {error && (
                <div className="flex items-start gap-2 bg-rose-50 dark:bg-rose-900/20 text-rose-600 rounded-xl p-3 text-sm">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    {error}
                </div>
            )}

            {loading ? (
                <div className="flex justify-center py-10">
                    <div className="animate-spin rounded-full h-8 w-8 border-2 border-amber-500 border-t-transparent" />
                </div>
            ) : gigs.map((gig) => {
                const onCooldown = gig.cooldownRemainingSec > 0;

                return (
                    <div
                        key={gig.id}
                        className="card p-5 border border-slate-200 dark:border-slate-700 hover:border-amber-300 dark:hover:border-amber-600 transition-colors"
                    >
                        <div className="flex items-start gap-4">
                            <div className="w-14 h-14 bg-amber-100 dark:bg-amber-900/30 rounded-xl flex items-center justify-center text-2xl flex-shrink-0">
                                {gig.emoji}
                            </div>
                            <div className="flex-1 min-w-0">
                                <h4 className="font-bold text-slate-900 dark:text-white">{gig.title}</h4>
                                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">{gig.description}</p>
                                <div className="flex items-center gap-3 mt-2 text-xs flex-wrap">
                                    <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold">
                                        <Coins className="w-3.5 h-3.5" />
                                        +{formatMoney(gig.reward)}
                                    </span>
                                    <span className="flex items-center gap-1 text-slate-500">
                                        <Zap className="w-3.5 h-3.5" />
                                        {gig.tapsRequired} taps
                                    </span>
                                    <span className="flex items-center gap-1 text-slate-500">
                                        <Clock className="w-3.5 h-3.5" />
                                        {gig.timeLimitSec}s
                                    </span>
                                </div>
                            </div>
                            <button
                                onClick={() => void startGig(gig)}
                                disabled={onCooldown}
                                className={`flex-shrink-0 px-4 py-2 rounded-xl font-medium text-sm transition-all ${
                                    onCooldown
                                        ? 'bg-slate-200 dark:bg-slate-700 text-slate-400 cursor-not-allowed'
                                        : 'bg-gradient-to-r from-amber-500 to-amber-600 text-white hover:from-amber-600 hover:to-amber-700 active:scale-95 cursor-pointer'
                                }`}
                            >
                                {onCooldown ? `${gig.cooldownRemainingSec}s` : 'Start'}
                            </button>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

function messageFrom(error: unknown, fallback: string): string {
    const response = (error as { response?: { data?: { error?: string } } }).response;
    return response?.data?.error ?? fallback;
}
