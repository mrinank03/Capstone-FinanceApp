/**
 * Side quests.
 *
 * A scenario, a set of choices with no "correct" one marked, and a real
 * consequence applied to the player's balance before any explanation appears.
 * The branches the player did not take are only revealed afterwards — showing
 * them up front would turn a decision into a quiz question.
 */

import { useEffect, useState } from 'react';
import { Target, Check, AlertCircle, RotateCcw, Gamepad2, Lock } from 'lucide-react';
import { api, formatCoins } from '../../services/api';
import { useGameStore } from '../../stores/game';
import { useProgressionStore } from '../../stores/progression';
import { useNarratorStore } from '../../stores/narrator';
import MiniGamePlayer from './MiniGamePlayer';
import NarratorAvatar from '../narrator/NarratorAvatar';

const QUALITY_STYLE: Record<string, { label: string; classes: string }> = {
    good: { label: 'Sound call', classes: 'bg-emerald-50 dark:bg-emerald-900/25 border-emerald-300 dark:border-emerald-700' },
    mixed: { label: 'Defensible', classes: 'bg-amber-50 dark:bg-amber-900/25 border-amber-300 dark:border-amber-700' },
    poor: { label: 'Costly', classes: 'bg-rose-50 dark:bg-rose-900/25 border-rose-300 dark:border-rose-700' },
};

export default function SideQuestOverlay({ onClose: _onClose }: { onClose: () => void }) {
    const [tab, setTab] = useState<'scenarios' | 'games'>('scenarios');
    const [games, setGames] = useState<any>(null);
    const [activeGame, setActiveGame] = useState<string | null>(null);
    const [data, setData] = useState<any>(null);
    const [active, setActive] = useState<any>(null);
    const [outcome, setOutcome] = useState<any>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const refreshGameState = useGameStore((s) => s.refreshGameState);
    const sync = useProgressionStore((s) => s.sync);
    const narrators = useNarratorStore((s) => s.narrators);

    const load = () => {
        api.get('/api/quests').then((r) => setData(r.data.data)).catch(() => setData(null));
        api.get('/api/minigames').then((r) => setGames(r.data.data)).catch(() => setGames(null));
    };
    useEffect(load, []);

    const choose = async (choiceId: string) => {
        if (!active) return;
        setBusy(true);
        setError(null);
        try {
            const response = await api.post(`/api/quests/${active.id}`, { choiceId });
            setOutcome(response.data.data);
            await Promise.all([refreshGameState(), sync()]);
            load();
        } catch (e: any) {
            setError(e.response?.data?.error ?? 'Could not record that choice.');
        } finally {
            setBusy(false);
        }
    };

    if (!data) {
        return (
            <div className="flex justify-center py-16">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary-500 border-t-transparent" />
            </div>
        );
    }

    if (!data.unlocked) {
        return (
            <div className="text-center py-12">
                <Target className="w-10 h-10 mx-auto text-slate-400" />
                <p className="mt-3 text-slate-600 dark:text-slate-300">
                    Side quests unlock at Level {data.unlocksAtLevel}.
                </p>
            </div>
        );
    }

    // ---------- Outcome ----------
    if (outcome && active) {
        const style = QUALITY_STYLE[outcome.outcome.quality] ?? QUALITY_STYLE.mixed;
        const speaker = narrators[outcome.narrator];

        return (
            <div className="space-y-4">
                <div className={`rounded-2xl border p-4 ${style.classes}`}>
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        {style.label}
                    </p>
                    <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed mt-1">
                        {outcome.outcome.text}
                    </p>
                    <div className="flex gap-3 mt-2 text-xs font-bold">
                        {outcome.outcome.cashChange !== 0 && (
                            <span className={outcome.outcome.cashChange > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                                {outcome.outcome.cashChange > 0 ? '+' : '−'}
                                {formatCoins(Math.abs(outcome.outcome.cashChange))}
                            </span>
                        )}
                        {outcome.outcome.xp > 0 && <span className="text-sky-600 dark:text-sky-400">+{outcome.outcome.xp} XP</span>}
                        {outcome.outcome.gems > 0 && <span className="text-cyan-600 dark:text-cyan-400">+{outcome.outcome.gems} gems</span>}
                        {!outcome.rewarded && (
                            <span className="text-slate-500 dark:text-slate-400 font-normal">Replay — no reward</span>
                        )}
                    </div>
                </div>

                {/* The road not taken */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 overflow-hidden">
                    <div className="px-3 py-2 bg-slate-50 dark:bg-slate-900 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        The other options
                    </div>
                    {outcome.allOutcomes.map((o: any) => (
                        <div
                            key={o.id}
                            className="flex items-center gap-2 px-3 py-2 border-t border-slate-100 dark:border-slate-700"
                        >
                            {o.chosen ? (
                                <Check className="w-3.5 h-3.5 text-primary-500 shrink-0" />
                            ) : (
                                <span className="w-3.5 shrink-0" />
                            )}
                            <span className={`text-sm flex-1 ${o.chosen ? 'font-semibold text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'}`}>
                                {o.label}
                            </span>
                            <span
                                className={`text-[10px] font-bold uppercase shrink-0 ${
                                    o.quality === 'good' ? 'text-emerald-500'
                                    : o.quality === 'poor' ? 'text-rose-500'
                                    : 'text-amber-500'
                                }`}
                            >
                                {o.quality}
                            </span>
                        </div>
                    ))}
                </div>

                {/* The lesson */}
                <div className="rounded-xl bg-slate-100 dark:bg-slate-800 p-3 flex items-start gap-2.5">
                    <NarratorAvatar id={outcome.narrator} fallback={speaker?.avatar ?? '💬'} className="text-xl shrink-0 w-8 h-8 rounded-lg" />
                    <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">{outcome.lesson}</p>
                </div>

                <button
                    onClick={() => { setOutcome(null); setActive(null); }}
                    className="w-full py-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white font-bold cursor-pointer"
                >
                    Back to quests
                </button>
            </div>
        );
    }

    // ---------- Playing one ----------
    if (active) {
        const speaker = narrators[active.narrator];
        return (
            <div className="space-y-4">
                <button
                    onClick={() => setActive(null)}
                    className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                    ← All quests
                </button>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
                    <div className="flex items-center gap-2.5">
                        <NarratorAvatar id={active.narrator} fallback={speaker?.avatar ?? '💬'} className="text-2xl shrink-0 w-10 h-10 rounded-xl" />
                        <div>
                            <p className="font-display font-bold text-slate-900 dark:text-white">{active.title}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">{active.category}</p>
                        </div>
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed mt-3">{active.scenario}</p>
                </div>

                <div className="space-y-2">
                    {active.choices.map((choice: any) => (
                        <button
                            key={choice.id}
                            disabled={busy}
                            onClick={() => choose(choice.id)}
                            className="w-full text-left px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-medium hover:border-primary-400 hover:bg-primary-50/50 dark:hover:bg-primary-900/20 disabled:opacity-50 transition-colors cursor-pointer"
                        >
                            {choice.label}
                        </button>
                    ))}
                </div>

                {error && (
                    <p className="flex items-center gap-1.5 text-xs text-rose-500">
                        <AlertCircle className="w-3.5 h-3.5" /> {error}
                    </p>
                )}
            </div>
        );
    }

    // ---------- Mini-games ----------
    if (tab === 'games') {
        if (activeGame) {
            return (
                <MiniGamePlayer
                    gameId={activeGame}
                    onBack={() => { setActiveGame(null); load(); }}
                />
            );
        }

        return (
            <div className="space-y-3">
                <Tabs tab={tab} setTab={setTab} />

                <div className="rounded-2xl bg-violet-50 dark:bg-violet-900/25 border border-violet-200 dark:border-violet-800 p-4">
                    <div className="flex items-center gap-2">
                        <Gamepad2 className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                        <p className="font-display font-bold text-slate-900 dark:text-white">Mini-games</p>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                        Short and repeatable. Play them as often as you like — they pay out the first
                        time you pass and after that they are practice.
                    </p>
                </div>

                {!games?.unlocked ? (
                    <p className="text-center text-sm text-slate-500 dark:text-slate-400 py-8">
                        Mini-games unlock at Level {games?.unlocksAtLevel ?? 1}.
                    </p>
                ) : (
                    <>
                        {games.games.map((g: any) => (
                            <button
                                key={g.id}
                                onClick={() => setActiveGame(g.id)}
                                className="w-full text-left rounded-xl border p-3 transition-colors cursor-pointer hover:border-violet-400 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                            >
                                <div className="flex items-start gap-3">
                                    <span
                                        className="w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0"
                                        style={{ background: `${g.color}26`, border: `1.5px solid ${g.color}` }}
                                    >
                                        {g.icon}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2">
                                            <p className="font-bold text-slate-900 dark:text-white text-sm">{g.name}</p>
                                            {g.best?.passed && (
                                                <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                            )}
                                        </div>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                                            {g.blurb}
                                        </p>
                                        <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                                            {g.best
                                                ? `Best ${g.best.score}/${g.best.total} · played ${g.best.plays}×`
                                                : `${g.passMark} of ${g.totalRounds} to pass`}
                                        </p>
                                    </div>
                                </div>
                            </button>
                        ))}

                        {games.locked?.map((g: any) => (
                            <div
                                key={g.id}
                                className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3 opacity-60"
                            >
                                <span className="w-11 h-11 rounded-xl bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-xl shrink-0">
                                    {g.icon}
                                </span>
                                <div className="min-w-0">
                                    <p className="font-bold text-slate-700 dark:text-slate-300 text-sm">{g.name}</p>
                                    <p className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                                        <Lock className="w-3 h-3" /> Unlocks at Level {g.minLevel}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </>
                )}
            </div>
        );
    }

    // ---------- Scenario list ----------
    return (
        <div className="space-y-3">
            <Tabs tab={tab} setTab={setTab} />

            <div className="rounded-2xl bg-orange-50 dark:bg-orange-900/25 border border-orange-200 dark:border-orange-800 p-4">
                <div className="flex items-center gap-2">
                    <Target className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                    <p className="font-display font-bold text-slate-900 dark:text-white">Side quests</p>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                    Optional. There is no right answer marked — you make a call, it costs or earns you
                    something real, and then you find out what it taught you. {data.completedCount} played
                    so far.
                </p>
            </div>

            {data.quests.length === 0 ? (
                <p className="text-center text-sm text-slate-500 dark:text-slate-400 py-8">
                    Nothing available at your level yet.
                </p>
            ) : (
                data.quests.map((quest: any) => (
                    <button
                        key={quest.id}
                        onClick={() => { setActive(quest); setOutcome(null); }}
                        className="w-full text-left rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 hover:border-orange-400 transition-colors cursor-pointer"
                    >
                        <div className="flex items-start justify-between gap-2">
                            <p className="font-bold text-slate-900 dark:text-white text-sm">{quest.title}</p>
                            {quest.completed && (
                                <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                                    {quest.replayable ? <RotateCcw className="w-3 h-3" /> : <Check className="w-3 h-3" />}
                                    {quest.replayable ? 'REPLAY' : 'DONE'}
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug mt-1">{quest.scenario}</p>
                    </button>
                ))
            )}
        </div>
    );
}

function Tabs({
    tab,
    setTab,
}: {
    tab: 'scenarios' | 'games';
    setTab: (t: 'scenarios' | 'games') => void;
}) {
    return (
        <div className="flex gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            {(['scenarios', 'games'] as const).map((t) => (
                <button
                    key={t}
                    onClick={() => setTab(t)}
                    className={`flex-1 py-2 rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                        tab === t
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow'
                            : 'text-slate-500 dark:text-slate-400'
                    }`}
                >
                    {t === 'scenarios' ? 'Scenarios' : 'Mini-games'}
                </button>
            ))}
        </div>
    );
}
