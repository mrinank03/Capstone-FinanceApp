/**
 * Plays one mini-game.
 *
 * Three shapes, one component, because they share everything that matters — the
 * brief, the submit, the marked results and the lesson. Only the middle bit
 * differs: sliders for a budget, two buttons per item for a judgement, a choice
 * of options for a match.
 *
 * The panel never knows the answers. It posts what the player picked and renders
 * whatever the server marks, which is also why there is no "check" button that
 * works offline.
 */

import { useEffect, useState } from 'react';
import { ArrowLeft, Check, X, Trophy, RotateCcw } from 'lucide-react';
import { api, formatCoins } from '../../services/api';
import { useGameStore } from '../../stores/game';

interface Bucket { id: string; label: string; hint: string }
interface Item { id: string; text: string; source: string }
interface Round { id: string; prompt: string; options: string[] }

interface Game {
    id: string;
    name: string;
    kind: 'allocate' | 'judge' | 'match';
    icon: string;
    color: string;
    brief: string;
    passMark: number;
    totalRounds: number;
    reward: { coins: number; gems: number; xp: number };
    income?: number;
    buckets?: Bucket[];
    items?: Item[];
    rounds?: Round[];
}

export default function MiniGamePlayer({ gameId, onBack }: { gameId: string; onBack: () => void }) {
    const [game, setGame] = useState<Game | null>(null);
    const [answers, setAnswers] = useState<Record<string, number | boolean>>({});
    const [result, setResult] = useState<any>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const refreshGameState = useGameStore((s) => s.refreshGameState);

    useEffect(() => {
        api.get(`/api/minigames/${gameId}`)
            .then((r) => {
                const g: Game = r.data.data;
                setGame(g);
                // A budget starts evenly split rather than at zero, so the player
                // is adjusting a real proposal instead of building one from nothing.
                if (g.kind === 'allocate' && g.buckets) {
                    const even = Math.floor(100 / g.buckets.length);
                    setAnswers(Object.fromEntries(g.buckets.map((b) => [b.id, even])));
                }
            })
            .catch((e) => setError(e.response?.data?.error ?? 'Could not load this game.'));
    }, [gameId]);

    const submit = async () => {
        if (!game) return;
        setBusy(true);
        setError(null);
        try {
            const response = await api.post(`/api/minigames/${game.id}`, { answers });
            setResult(response.data.data);
            await refreshGameState();
        } catch (e: any) {
            setError(e.response?.data?.error ?? 'Could not submit.');
        } finally {
            setBusy(false);
        }
    };

    const replay = () => {
        setResult(null);
        if (game?.kind === 'allocate' && game.buckets) {
            const even = Math.floor(100 / game.buckets.length);
            setAnswers(Object.fromEntries(game.buckets.map((b) => [b.id, even])));
        } else {
            setAnswers({});
        }
    };

    if (error && !game) {
        return (
            <div className="text-center py-10">
                <p className="text-slate-600 dark:text-slate-300">{error}</p>
                <button onClick={onBack} className="mt-3 text-sm font-semibold text-primary-600 dark:text-primary-400 cursor-pointer">
                    Back
                </button>
            </div>
        );
    }

    if (!game) {
        return (
            <div className="flex justify-center py-16">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary-500 border-t-transparent" />
            </div>
        );
    }

    const answered =
        game.kind === 'allocate'
            ? game.totalRounds
            : Object.keys(answers).length;
    const ready = answered >= game.totalRounds;

    // ---------------- Results ----------------
    if (result) {
        return (
            <div className="space-y-4">
                <div
                    className={`rounded-2xl p-5 text-center border ${
                        result.passed
                            ? 'bg-emerald-50 dark:bg-emerald-900/25 border-emerald-300 dark:border-emerald-700'
                            : 'bg-amber-50 dark:bg-amber-900/25 border-amber-300 dark:border-amber-700'
                    }`}
                >
                    {result.passed ? (
                        <Trophy className="w-9 h-9 mx-auto text-emerald-500" />
                    ) : (
                        <RotateCcw className="w-9 h-9 mx-auto text-amber-500" />
                    )}
                    <p className="mt-2 text-xl font-display font-bold text-slate-900 dark:text-white">
                        {result.score} of {result.total}
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                        {result.passed
                            ? 'Passed.'
                            : `You need ${result.passMark}. Read the notes and go again — it costs nothing.`}
                    </p>
                    {result.rewarded && (
                        <p className="mt-1 text-sm font-bold text-emerald-600 dark:text-emerald-400">
                            +{formatCoins(result.rewarded.coins)} · +{result.rewarded.gems} gems · +{result.rewarded.xp} XP
                        </p>
                    )}
                </div>

                <div className="space-y-2">
                    {result.rounds.map((r: any) => (
                        <div
                            key={r.id}
                            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3"
                        >
                            <div className="flex items-start gap-2">
                                {r.correct ? (
                                    <Check className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                                ) : (
                                    <X className="w-4 h-4 text-rose-500 mt-0.5 shrink-0" />
                                )}
                                <div className="min-w-0">
                                    {r.expected && !r.correct && (
                                        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                            Answer: {r.expected}
                                        </p>
                                    )}
                                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                                        {r.explanation}
                                    </p>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="rounded-xl bg-slate-100 dark:bg-slate-800 p-3">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
                        The point
                    </p>
                    <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">{result.lesson}</p>
                </div>

                <div className="flex gap-2">
                    <button
                        onClick={replay}
                        className="flex-1 py-2.5 rounded-xl font-bold text-white transition-colors cursor-pointer"
                        style={{ background: game.color }}
                    >
                        Play again
                    </button>
                    <button
                        onClick={onBack}
                        className="flex-1 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white font-bold cursor-pointer"
                    >
                        Back
                    </button>
                </div>
            </div>
        );
    }

    // ---------------- Playing ----------------
    return (
        <div className="space-y-4">
            <button
                onClick={onBack}
                className="flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
                <ArrowLeft className="w-3.5 h-3.5" /> All games
            </button>

            <div
                className="rounded-2xl border p-4"
                style={{ background: `${game.color}1a`, borderColor: `${game.color}66` }}
            >
                <div className="flex items-center gap-2">
                    <span className="text-2xl">{game.icon}</span>
                    <p className="font-display font-bold text-slate-900 dark:text-white">{game.name}</p>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">{game.brief}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {game.passMark} of {game.totalRounds} to pass
                </p>
            </div>

            {/* ---- allocate ---- */}
            {game.kind === 'allocate' && game.buckets && (
                <>
                    {(() => {
                        const total = game.buckets.reduce((s, b) => s + Number(answers[b.id] ?? 0), 0);
                        return (
                            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3">
                                <div className="flex items-baseline justify-between">
                                    <span className="text-sm text-slate-600 dark:text-slate-300">
                                        Income to split
                                    </span>
                                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                                        {formatCoins(game.income ?? 0)}
                                    </span>
                                </div>
                                <div className="flex items-baseline justify-between mt-1">
                                    <span className="text-sm text-slate-600 dark:text-slate-300">Allocated</span>
                                    <span
                                        className={`font-bold tabular-nums ${
                                            total === 100
                                                ? 'text-emerald-600 dark:text-emerald-400'
                                                : 'text-amber-600 dark:text-amber-400'
                                        }`}
                                    >
                                        {total}%
                                    </span>
                                </div>
                                {total !== 100 && (
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                                        You are marked on the proportions, so this does not have to land on 100 —
                                        but a budget that does not add up is one you will not follow.
                                    </p>
                                )}
                            </div>
                        );
                    })()}

                    {game.buckets.map((bucket) => {
                        const value = Number(answers[bucket.id] ?? 0);
                        return (
                            <div key={bucket.id} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3">
                                <div className="flex items-baseline justify-between">
                                    <p className="text-sm font-bold text-slate-900 dark:text-white">{bucket.label}</p>
                                    <span className="text-sm font-bold tabular-nums" style={{ color: game.color }}>
                                        {value}% · {formatCoins(Math.round(((game.income ?? 0) * value) / 100))}
                                    </span>
                                </div>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">{bucket.hint}</p>
                                <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    step={5}
                                    value={value}
                                    onChange={(e) =>
                                        setAnswers((a) => ({ ...a, [bucket.id]: parseInt(e.target.value, 10) }))
                                    }
                                    className="w-full mt-2 cursor-pointer"
                                    style={{ accentColor: game.color }}
                                />
                            </div>
                        );
                    })}
                </>
            )}

            {/* ---- judge ---- */}
            {game.kind === 'judge' && game.items?.map((item) => {
                const said = answers[item.id];
                return (
                    <div key={item.id} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            {item.source}
                        </p>
                        <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed mt-1">{item.text}</p>
                        <div className="flex gap-2 mt-2.5">
                            <button
                                onClick={() => setAnswers((a) => ({ ...a, [item.id]: false }))}
                                className={`flex-1 py-2 rounded-lg text-sm font-bold border transition-colors cursor-pointer ${
                                    said === false
                                        ? 'bg-emerald-500 border-emerald-500 text-white'
                                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-400'
                                }`}
                            >
                                Legitimate
                            </button>
                            <button
                                onClick={() => setAnswers((a) => ({ ...a, [item.id]: true }))}
                                className={`flex-1 py-2 rounded-lg text-sm font-bold border transition-colors cursor-pointer ${
                                    said === true
                                        ? 'bg-rose-500 border-rose-500 text-white'
                                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-rose-400'
                                }`}
                            >
                                Scam
                            </button>
                        </div>
                    </div>
                );
            })}

            {/* ---- match ---- */}
            {game.kind === 'match' && game.rounds?.map((round, index) => (
                <div key={round.id} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                        {index + 1}. {round.prompt}
                    </p>
                    <div className="mt-2 space-y-1.5">
                        {round.options.map((option, optionIndex) => (
                            <button
                                key={optionIndex}
                                onClick={() => setAnswers((a) => ({ ...a, [round.id]: optionIndex }))}
                                className={`w-full text-left px-3 py-2 rounded-lg text-sm border transition-colors cursor-pointer ${
                                    answers[round.id] === optionIndex
                                        ? 'text-white font-semibold'
                                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                                }`}
                                style={
                                    answers[round.id] === optionIndex
                                        ? { background: game.color, borderColor: game.color }
                                        : undefined
                                }
                            >
                                {option}
                            </button>
                        ))}
                    </div>
                </div>
            ))}

            {error && <p className="text-xs text-rose-500">{error}</p>}

            <button
                onClick={submit}
                disabled={!ready || busy}
                className="w-full py-3 rounded-xl font-bold text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                style={{ background: game.color }}
            >
                {busy ? 'Marking…' : ready ? 'Submit' : `${game.totalRounds - answered} left`}
            </button>
        </div>
    );
}
