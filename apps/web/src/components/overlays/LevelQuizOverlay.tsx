/**
 * The level quiz: the gate between curriculum levels, played full screen.
 *
 * The level's narrator introduces it, then the questions come one at a time.
 * Every pick is marked by the server the moment it is made: green if right, red
 * if wrong. A wrong pick costs one of three hearts, and the player stays on the
 * question until they find the right answer. Running out of hearts fails the
 * attempt and closes the quiz; it can be retried any time, with the options
 * shuffled again. Clearing every question passes the level.
 *
 * The shuffle and the answers stay on the server (POST /api/progression/quiz/
 * start and /answer); the client only sends which on-screen option was picked.
 */

import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Heart, X, Check, ChevronRight } from 'lucide-react';
import { api, formatCoins } from '../../services/api';
import { useProgressionStore } from '../../stores/progression';
import { useGameStore } from '../../stores/game';
import NarratorAvatar from '../narrator/NarratorAvatar';

interface Narrator { id?: string; name: string; role: string; color: string; avatar: string }
interface ShownQuestion { index: number; id: string; question: string; options: string[]; tried: number[] }
interface Start {
    level: number;
    title: string;
    narrator: Narrator;
    total: number;
    hearts: number;
    maxHearts: number;
    question: ShownQuestion;
}
interface PassResult {
    mistakes: number;
    rewarded: { coins: number; gems: number; xp: number } | null;
    nextLevel: { level: number; name: string; tagline: string; unlocks?: string[] } | null;
    progressionComplete: boolean;
}

type Phase = 'loading' | 'intro' | 'question' | 'failed' | 'passed' | 'error';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const FAIL_CLOSE_MS = 4500;

const KEYFRAMES = `
@keyframes quiz-shake { 0%,100% { transform: translateX(0); } 20% { transform: translateX(-8px); } 40% { transform: translateX(8px); } 60% { transform: translateX(-5px); } 80% { transform: translateX(5px); } }
@keyframes quiz-pop { 0% { transform: scale(0.96); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
@keyframes quiz-heart-lost { 0% { transform: scale(1); } 40% { transform: scale(1.5); } 100% { transform: scale(1); } }
`;

function Speech({ narrator, children }: { narrator: Narrator; children: React.ReactNode }) {
    return (
        <div className="flex items-start gap-3" style={{ animation: 'quiz-pop 0.3s ease-out both' }}>
            <div
                className="shrink-0 w-14 h-14 rounded-2xl flex items-center justify-center text-3xl border-2 shadow-lg overflow-hidden"
                style={{ background: `${narrator.color}26`, borderColor: `${narrator.color}aa` }}
            >
                <NarratorAvatar id={narrator.id} fallback={narrator.avatar} className="w-full h-full flex items-center justify-center" />
            </div>
            <div className="flex-1 rounded-2xl rounded-tl-sm bg-slate-900/95 border-2 px-4 py-3 shadow-xl" style={{ borderColor: `${narrator.color}80` }}>
                <p className="text-[11px] font-bold mb-0.5" style={{ color: narrator.color }}>{narrator.name} <span className="text-slate-500 font-semibold">· {narrator.role}</span></p>
                <div className="text-white text-[15px] leading-snug">{children}</div>
            </div>
        </div>
    );
}

export default function LevelQuizOverlay({ onClose }: { onClose: () => void }) {
    const [phase, setPhase] = useState<Phase>('loading');
    const [start, setStart] = useState<Start | null>(null);
    const [introLine, setIntroLine] = useState(0);
    const [question, setQuestion] = useState<ShownQuestion | null>(null);
    const [hearts, setHearts] = useState(3);
    const [wrong, setWrong] = useState<number[]>([]);
    const [right, setRight] = useState<number | null>(null);
    const [explanation, setExplanation] = useState<string | null>(null);
    const [pending, setPending] = useState<ShownQuestion | null>(null);
    const [shake, setShake] = useState(0);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [pass, setPass] = useState<PassResult | null>(null);
    const [failedAt, setFailedAt] = useState(0);

    const fetchProgression = useProgressionStore((s) => s.fetch);
    const setPendingLevelUp = useProgressionStore((s) => s.setPendingLevelUp);
    const refreshGameState = useGameStore((s) => s.refreshGameState);

    // A fresh attempt (and a fresh shuffle) every time the quiz is opened.
    useEffect(() => {
        api.post('/api/progression/quiz/start')
            .then((r) => {
                const d: Start = r.data.data;
                setStart(d);
                setQuestion(d.question);
                setHearts(d.hearts);
                setPhase('intro');
            })
            .catch((e) => {
                setError(e.response?.data?.error ?? 'Could not load the quiz.');
                setPhase('error');
            });
    }, []);

    const introLines = start ? [
        `Level ${start.level} quiz: ${start.title}. ${start.total} questions, one at a time.`,
        `You have ${start.maxHearts} hearts. Pick a wrong answer and you lose one — and you stay on that question until you find the right one.`,
        'Run out of hearts and the quiz ends. No harm done: come back and try again whenever you like. Ready?',
    ] : [];

    const pick = useCallback(async (position: number) => {
        if (!question || busy || right !== null || wrong.includes(position)) return;
        setBusy(true);
        try {
            const r = await api.post('/api/progression/quiz/answer', { position });
            const d = r.data.data;
            if (!d.correct) {
                setWrong((w) => [...w, position]);
                setHearts(d.hearts);
                setShake((n) => n + 1);
                if (d.failed) {
                    setFailedAt(d.reachedQuestion);
                    setTimeout(() => setPhase('failed'), 700);
                }
                return;
            }
            setRight(position);
            setExplanation(d.explanation);
            if (d.passed) {
                setPass(d);
                await Promise.all([fetchProgression(), refreshGameState()]);
                if (d.nextLevel) {
                    setPendingLevelUp({ level: d.nextLevel.level, name: d.nextLevel.name, tagline: d.nextLevel.tagline, unlocks: d.nextLevel.unlocks ?? [] });
                }
            } else {
                setPending(d.next);
            }
        } catch (e: any) {
            setError(e.response?.data?.error ?? 'Could not check that answer.');
            setPhase('error');
        } finally {
            setBusy(false);
        }
    }, [question, busy, right, wrong, fetchProgression, refreshGameState, setPendingLevelUp]);

    const advance = useCallback(() => {
        if (phase === 'intro') {
            if (introLine < introLines.length - 1) setIntroLine((i) => i + 1);
            else setPhase('question');
            return;
        }
        if (phase === 'question' && right !== null) {
            if (pass) { setPhase('passed'); return; }
            if (pending) {
                setQuestion(pending);
                setPending(null);
                setRight(null);
                setWrong([]);
                setExplanation(null);
            }
        }
    }, [phase, introLine, introLines.length, right, pass, pending]);

    // Failing closes the quiz on its own after a moment.
    useEffect(() => {
        if (phase !== 'failed') return;
        const t = setTimeout(onClose, FAIL_CLOSE_MS);
        return () => clearTimeout(t);
    }, [phase, onClose]);

    // Keys: Space/Enter to continue, A-D or 1-4 to pick, Escape to leave.
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') { onClose(); return; }
            if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); advance(); return; }
            if (phase !== 'question' || !question) return;
            const k = e.key.toUpperCase();
            const byLetter = LETTERS.indexOf(k);
            const byNumber = Number(e.key) - 1;
            const pos = byLetter >= 0 ? byLetter : byNumber;
            // Swallow it, so A/D do not also walk the player in the city behind.
            if (pos >= 0 && pos < question.options.length) { e.preventDefault(); e.stopImmediatePropagation(); void pick(pos); }
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [advance, onClose, phase, question, pick]);

    const narrator = start?.narrator ?? { id: 'fin', name: 'Fin', role: 'Your financial mentor', color: '#22c55e', avatar: '🦉' };

    const body = (() => {
        if (phase === 'loading') {
            return <div className="flex justify-center py-24"><div className="animate-spin rounded-full h-10 w-10 border-2 border-amber-400 border-t-transparent" /></div>;
        }
        if (phase === 'error') {
            return (
                <div className="space-y-4">
                    <Speech narrator={narrator}>{error}</Speech>
                    <button onClick={onClose} className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer">Close</button>
                </div>
            );
        }
        if (phase === 'intro' && start) {
            return (
                <div className="space-y-5" onClick={advance}>
                    <div className="text-center">
                        <p className="text-[11px] font-bold tracking-[0.3em] text-amber-300 uppercase">Level {start.level} quiz</p>
                        <p className="font-display font-black text-white text-3xl sm:text-4xl mt-1">{start.title}</p>
                    </div>
                    <Speech key={introLine} narrator={narrator}>{introLines[introLine]}</Speech>
                    <div className="flex items-center justify-between">
                        <div className="flex gap-1.5">
                            {introLines.map((_, i) => (
                                <span key={i} className="h-1.5 rounded-full transition-all" style={{ width: i === introLine ? 20 : 6, background: i === introLine ? narrator.color : '#475569' }} />
                            ))}
                        </div>
                        <button onClick={(e) => { e.stopPropagation(); advance(); }}
                            className="flex items-center gap-1 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 font-extrabold text-sm cursor-pointer">
                            {introLine < introLines.length - 1 ? 'Next' : 'Start the quiz'} <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            );
        }
        if (phase === 'failed') {
            return (
                <div className="space-y-5 text-center" style={{ animation: 'quiz-pop 0.35s ease-out both' }}>
                    <p className="font-display font-black italic text-4xl sm:text-5xl text-rose-400" style={{ textShadow: '0 3px 0 rgba(0,0,0,0.6)' }}>OUT OF HEARTS</p>
                    <p className="text-slate-300 text-sm">You reached question {failedAt} of {start?.total}.</p>
                    <Speech narrator={narrator}>That's the quiz over for now. Have another look around, and come back whenever you're ready — the answers will be shuffled.</Speech>
                    <button onClick={onClose} className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer">Close</button>
                    <p className="text-[11px] text-slate-500">Closing automatically…</p>
                </div>
            );
        }
        if (phase === 'passed' && pass && start) {
            return (
                <div className="space-y-5 text-center" style={{ animation: 'quiz-pop 0.35s ease-out both' }}>
                    <p className="font-display font-black italic text-4xl sm:text-5xl text-amber-300" style={{ textShadow: '0 3px 0 rgba(0,0,0,0.6), 0 0 24px rgba(251,191,36,0.35)' }}>QUIZ PASSED</p>
                    <p className="text-slate-300 text-sm">
                        All {start.total} questions{pass.mistakes === 0 ? ', no mistakes' : `, ${pass.mistakes} mistake${pass.mistakes === 1 ? '' : 's'}`}.
                    </p>
                    {pass.rewarded && (
                        <p className="text-emerald-400 font-bold">+{formatCoins(pass.rewarded.coins)} coins · +{pass.rewarded.gems} gems · +{pass.rewarded.xp} XP</p>
                    )}
                    <Speech narrator={narrator}>
                        {pass.progressionComplete
                            ? 'That is the whole progression. Everything is unlocked — well done.'
                            : pass.nextLevel
                                ? `Level ${pass.nextLevel.level} is open: ${pass.nextLevel.name}.`
                                : 'Passed again — good practice.'}
                    </Speech>
                    <button onClick={onClose} className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 font-extrabold cursor-pointer">Carry on</button>
                </div>
            );
        }
        if (phase === 'question' && question && start) {
            const done = right !== null;
            return (
                <div className="space-y-4">
                    <Speech key={question.id} narrator={narrator}>
                        <span className="font-semibold">{question.question}</span>
                    </Speech>

                    <div key={`opts-${question.id}-${shake}`} className="space-y-2" style={shake && wrong.length ? { animation: 'quiz-shake 0.4s ease-in-out' } : undefined}>
                        {question.options.map((option, i) => {
                            const isWrong = wrong.includes(i);
                            const isRight = right === i;
                            const style = isRight
                                ? 'bg-emerald-500/20 border-emerald-400 text-white'
                                : isWrong
                                    ? 'bg-rose-500/15 border-rose-500 text-rose-200'
                                    : done
                                        ? 'bg-slate-900/60 border-slate-800 text-slate-500'
                                        : 'bg-slate-900/80 border-slate-700 text-slate-100 hover:border-amber-300 hover:bg-slate-800';
                            return (
                                <button key={i} onClick={() => void pick(i)} disabled={busy || done || isWrong}
                                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 text-left transition-colors cursor-pointer disabled:cursor-default ${style}`}>
                                    <span className={`shrink-0 w-8 h-8 rounded-lg flex items-center justify-center font-black text-sm ${
                                        isRight ? 'bg-emerald-500 text-white' : isWrong ? 'bg-rose-500 text-white' : 'bg-slate-800 text-slate-300'
                                    }`}>
                                        {isRight ? <Check className="w-4 h-4" /> : isWrong ? <X className="w-4 h-4" /> : LETTERS[i]}
                                    </span>
                                    <span className="text-[15px] leading-snug">{option}</span>
                                </button>
                            );
                        })}
                    </div>

                    {wrong.length > 0 && !done && hearts > 0 && (
                        <p className="text-center text-[12px] text-rose-300">Not that one — you lost a heart. Try another.</p>
                    )}

                    {done && explanation && (
                        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/40 px-4 py-3" style={{ animation: 'quiz-pop 0.3s ease-out both' }}>
                            <p className="text-[11px] font-bold text-emerald-300 mb-0.5">✓ Correct</p>
                            <p className="text-[13px] text-emerald-50 leading-snug">{explanation}</p>
                        </div>
                    )}
                    {done && (
                        <button onClick={advance}
                            className="w-full flex items-center justify-center gap-1 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 font-extrabold cursor-pointer">
                            {pass ? 'See your result' : 'Next question'} <ChevronRight className="w-4 h-4" />
                        </button>
                    )}
                </div>
            );
        }
        return null;
    })();

    const showTop = start && (phase === 'question' || phase === 'failed');
    const progress = start && question ? (question.index + (right !== null ? 1 : 0)) / start.total : 0;

    return createPortal(
        <div className="fixed inset-0 z-[58] bg-slate-950/[0.97] backdrop-blur-md overflow-y-auto">
            <style>{KEYFRAMES}</style>
            <button onClick={onClose} title="Leave the quiz"
                className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer z-10">
                <X className="w-5 h-5" />
            </button>
            <div className="min-h-full flex flex-col items-center justify-center p-4">
                <div className="w-full max-w-xl">
                    {showTop && start && question && (
                        <div className="mb-5 space-y-2">
                            <div className="flex items-center justify-between">
                                <p className="text-[12px] font-bold text-slate-300">Question {Math.min(question.index + 1, start.total)} of {start.total}</p>
                                <div className="flex gap-1">
                                    {Array.from({ length: start.maxHearts }, (_, i) => (
                                        <Heart key={`${i}-${hearts}`}
                                            className={`w-6 h-6 ${i < hearts ? 'text-rose-500 fill-rose-500' : 'text-slate-700'}`}
                                            style={i === hearts ? { animation: 'quiz-heart-lost 0.4s ease-out' } : undefined} />
                                    ))}
                                </div>
                            </div>
                            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                                <div className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-500" style={{ width: `${progress * 100}%` }} />
                            </div>
                        </div>
                    )}
                    {body}
                </div>
            </div>
        </div>,
        document.body,
    );
}
