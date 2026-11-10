/**
 * First-run tutorial: the director and everything it draws.
 *
 * Modelled on the classic mobile-strategy opening: a guide speaks in short
 * beats; the screen dims except for one spotlighted target with a pointing
 * hand; only that target takes input; every step is a real action that changes
 * real game state; and it ends by handing over control with a goal.
 *
 * Gating, in three layers:
 *   - Keys: a capture-phase listener on window runs before every other key
 *     handler in the game and swallows anything the step does not allow.
 *   - Clicks: four transparent blockers surround the spotlight's hole, so only
 *     the target is clickable. World steps leave the city clickable instead.
 *   - Panels: any overlay the step does not list is closed the moment it opens.
 *
 * The step list is steps.ts; state is stores/tutorial.ts.
 *
 * The same director runs the per-level guides (levelGuides.ts): once the
 * first-run tutorial is done, reaching a level with an unseen guide starts it
 * — when nothing else needs the screen (no level-up banner, panel or job).
 * Guides can be skipped.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Gem, Sparkles, X } from 'lucide-react';
import { TUTORIAL_STEPS, ALL_HUD, buildingSpot, type HudPiece, type StepContext, type TutorialStep } from './steps';
import { guideFor } from './levelGuides';
import { useActiveJobStore } from '../../stores/activeJob';
import { usePhoneStore } from '../../stores/phone';
import { useTutorialStore } from '../../stores/tutorial';
import { useGameStore } from '../../stores/game';
import { useOverlayStore } from '../../stores/overlay';
import { useNarratorStore } from '../../stores/narrator';
import { useProgressionStore } from '../../stores/progression';
import { useProfileStore } from '../../stores/profile';
import { tutorialWorld } from '../../game3d/tutorialWorld';
import { cameraModeState } from '../../game3d/cameraMode';

const SPOT_PAD = 8;
const TYPE_SPEED = 55; // characters per second
const INTRO_TITLE_MS = 3200;
/** Fin speaks once the title has faded, not over it. */
const INTRO_CARD_DELAY_MS = INTRO_TITLE_MS + 700;
const INTRO_FLY_MS = 6500;
const BEACON_COLOR = '#fbbf24';

const SPEAKERS = {
    fin: { name: 'Fin', role: 'Your financial mentor', fallback: '🦉', color: '#10b981' },
    benny: { name: 'Benny', role: 'Your banker', fallback: '🏦', color: '#3b82f6' },
    milo: { name: 'Milo', role: 'Your investing guide', fallback: '🦊', color: '#f59e0b' },
};

/** The script that is running: the first-run tutorial, or a level's guide. */
function stepsOf(guide: number | null): TutorialStep[] {
    return guide === null ? TUTORIAL_STEPS : guideFor(guide) ?? [];
}

type Rect = { x: number; y: number; w: number; h: number };

/** Whether a HUD piece should be showing right now. Everything shows outside the tutorial. */
export function useHudVisible(piece: HudPiece): boolean {
    return useTutorialStore((s) => {
        if (!s.active) return true;
        const step = stepsOf(s.guide)[s.step];
        return (step?.hud ?? ALL_HUD).includes(piece);
    });
}

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

// ---------------------------------------------------------------------------
// Dialogue card
// ---------------------------------------------------------------------------

function DialogueCard({
    step,
    lineIndex,
    placement,
    onContinue,
    revealAll,
    typingRef,
}: {
    step: TutorialStep;
    lineIndex: number;
    placement: 'top' | 'bottom';
    onContinue: () => void;
    /** Bumped by the parent when Space/Enter is pressed mid-typing. */
    revealAll: number;
    /** Kept current so the parent's key handler knows whether Space finishes typing or moves on. */
    typingRef: React.MutableRefObject<boolean>;
}) {
    const line = step.lines[lineIndex];
    const narrators = useNarratorStore((s) => s.narrators);
    const speaker = SPEAKERS[line.speaker];
    const avatar = narrators[line.speaker]?.avatar ?? speaker.fallback;
    const color = narrators[line.speaker]?.color ?? speaker.color;
    const [shown, setShown] = useState(0);
    // Set when the player skips the typing; the animation must stop for good,
    // or its next frame would rewind the text it just revealed.
    const revealed = useRef(false);

    // Type the line out; restart on every new line.
    useEffect(() => {
        revealed.current = false;
        setShown(0);
        typingRef.current = line.text.length > 0;
        const start = performance.now();
        let raf = 0;
        const tick = (now: number) => {
            if (revealed.current) return;
            const n = Math.min(line.text.length, Math.floor(((now - start) / 1000) * TYPE_SPEED));
            setShown(n);
            typingRef.current = n < line.text.length;
            if (n < line.text.length) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [line.text]);

    const reveal = () => {
        revealed.current = true;
        typingRef.current = false;
        setShown(line.text.length);
    };
    const typing = shown < line.text.length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { if (revealAll) reveal(); }, [revealAll]);

    const isLast = lineIndex === step.lines.length - 1;
    const label = !isLast ? 'Next' : step.done ? "Let's go" : 'Got it';

    return (
        <div
            className={`absolute left-1/2 -translate-x-1/2 w-[min(40rem,calc(100vw-2rem))] pointer-events-auto animate-fadeIn ${
                placement === 'top' ? 'top-6' : 'bottom-8'
            }`}
        >
            <div
                role="button"
                tabIndex={-1}
                onClick={() => (typing ? reveal() : onContinue())}
                className="relative flex items-stretch gap-4 rounded-3xl bg-slate-900/95 backdrop-blur-md border-2 shadow-2xl p-4 cursor-pointer select-none"
                style={{ borderColor: color }}
            >
                <div
                    className="shrink-0 w-20 h-20 rounded-2xl flex items-center justify-center text-5xl shadow-lg"
                    style={{ background: `linear-gradient(160deg, ${color}55, ${color}22)` }}
                >
                    {avatar}
                </div>
                <div className="min-w-0 flex-1 flex flex-col">
                    <p className="font-display font-extrabold text-white leading-tight">
                        {speaker.name}
                        <span className="ml-2 text-xs font-semibold text-slate-400">{speaker.role}</span>
                    </p>
                    <p className="mt-1.5 text-[15px] text-slate-100 leading-relaxed min-h-[3.2em]">
                        {line.text.slice(0, shown)}
                        {typing && <span className="inline-block w-1.5 h-4 ml-0.5 align-middle bg-slate-300 animate-pulse" />}
                    </p>
                    <div className="mt-2 flex items-center gap-3">
                        <div className="flex gap-1">
                            {step.lines.map((_, i) => (
                                <span
                                    key={i}
                                    className={`h-1.5 rounded-full transition-all ${i === lineIndex ? 'w-5' : 'w-1.5 bg-slate-600'}`}
                                    style={i === lineIndex ? { background: color } : undefined}
                                />
                            ))}
                        </div>
                        <span className="ml-auto text-[11px] text-slate-500">Click or press Space</span>
                        <span
                            className={`px-4 py-1.5 rounded-xl text-sm font-bold text-white transition-opacity ${typing ? 'opacity-40' : 'opacity-100'}`}
                            style={{ background: color }}
                        >
                            {label} ›
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}

// ---------------------------------------------------------------------------
// Widgets
// ---------------------------------------------------------------------------

function IntroTitle() {
    const [visible, setVisible] = useState(true);
    useEffect(() => {
        const t = setTimeout(() => setVisible(false), INTRO_TITLE_MS);
        return () => clearTimeout(t);
    }, []);
    return (
        <div
            className={`absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-slate-950 via-slate-950/85 to-slate-900/30 transition-opacity duration-1000 ${
                visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
        >
            <p className="text-6xl sm:text-7xl font-display font-extrabold text-white tracking-tight drop-shadow-lg animate-fadeIn">
                Fin<span className="text-amber-400">Craft</span>
            </p>
            <p className="mt-3 text-lg text-slate-300 animate-fadeIn">Your city. Your money. Your call.</p>
        </div>
    );
}

const KEY_ROWS = [[{ k: 'w', label: 'W' }], [{ k: 'a', label: 'A' }, { k: 's', label: 'S' }, { k: 'd', label: 'D' }]];
const ARROW_ALIAS: Record<string, string> = { arrowup: 'w', arrowleft: 'a', arrowdown: 's', arrowright: 'd' };

function WasdWidget({ progress }: { progress: number }) {
    const [held, setHeld] = useState<Set<string>>(new Set());
    useEffect(() => {
        const norm = (e: KeyboardEvent) => ARROW_ALIAS[e.key.toLowerCase()] ?? e.key.toLowerCase();
        const down = (e: KeyboardEvent) => setHeld((h) => new Set(h).add(norm(e)));
        const up = (e: KeyboardEvent) => setHeld((h) => { const n = new Set(h); n.delete(norm(e)); return n; });
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
    }, []);
    return (
        <div className="absolute left-1/2 -translate-x-1/2 bottom-10 flex flex-col items-center gap-2 animate-fadeIn">
            {KEY_ROWS.map((row, i) => (
                <div key={i} className="flex gap-2">
                    {row.map(({ k, label }) => (
                        <span
                            key={k}
                            className={`w-14 h-14 rounded-xl border-b-4 flex items-center justify-center font-mono text-xl font-extrabold transition-all ${
                                held.has(k)
                                    ? 'bg-emerald-400 border-emerald-600 text-slate-900 translate-y-0.5'
                                    : 'bg-slate-800/90 border-slate-950 text-white'
                            }`}
                        >
                            {label}
                        </span>
                    ))}
                </div>
            ))}
            <div className="mt-2 w-56 h-2.5 rounded-full bg-slate-800/90 overflow-hidden border border-slate-600/60">
                <div className="h-full bg-gradient-to-r from-emerald-500 to-lime-400 transition-[width] duration-200" style={{ width: `${progress * 100}%` }} />
            </div>
        </div>
    );
}

function CompleteCard({ onDone }: { onDone: () => void }) {
    const reward = useTutorialStore((s) => s.reward);
    const replay = useTutorialStore((s) => s.replay);
    const guide = useTutorialStore((s) => s.guide);
    return (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm pointer-events-auto animate-fadeIn">
            <div className="w-[min(26rem,calc(100vw-2rem))] rounded-3xl bg-slate-900 border-2 border-amber-400/70 shadow-2xl p-6 text-center">
                <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-lg">
                    <Sparkles className="w-8 h-8 text-white" />
                </div>
                <h2 className="mt-4 text-2xl font-display font-extrabold text-white">
                    {guide !== null ? `Level ${guide}: over to you` : replay ? 'Tutorial replayed' : "You're all set!"}
                </h2>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                    {guide !== null
                        ? `Work through your Level ${guide} list — it is always in the Objectives panel — then pass the quiz to move up. Your new gigs are waiting in the Gigs app.`
                        : replay
                            ? 'That is the whole tour. Back to it.'
                            : 'The city clock starts now: payday, bills and interest all begin. Finish your Level 0 list and pass the quiz to move up.'}
                </p>
                {reward && (
                    <div className="mt-4 flex items-center justify-center gap-2">
                        <span className="flex items-center gap-1.5 rounded-xl bg-cyan-500/15 border border-cyan-400/40 px-3 py-1.5 text-cyan-300 font-bold">
                            <Gem className="w-4 h-4" /> +{reward.gems}
                        </span>
                        <span className="rounded-xl bg-emerald-500/15 border border-emerald-400/40 px-3 py-1.5 text-emerald-300 font-bold">
                            +{reward.xp} XP
                        </span>
                    </div>
                )}
                <button
                    onClick={onDone}
                    className="mt-5 w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 py-3 text-slate-900 font-display font-extrabold text-lg cursor-pointer transition-colors"
                >
                    Start playing
                </button>
            </div>
        </div>
    );
}

// ---------------------------------------------------------------------------
// Director
// ---------------------------------------------------------------------------

export default function Tutorial() {
    const { active, replay, guide, step: stepIndex, line, phase } = useTutorialStore();
    const gameState = useGameStore((s) => s.gameState);
    const steps = stepsOf(guide);
    const step = active ? steps[stepIndex] ?? null : null;
    const progression = useProgressionStore((s) => s.progression);
    const pendingLevelUp = useProgressionStore((s) => s.pendingLevelUp);
    const activeOverlay = useOverlayStore((s) => s.activeOverlay);
    const jobRunning = useActiveJobStore((s) => Boolean(s.job));
    const phoneOpen = usePhoneStore((s) => s.open);
    // Guides already started (or skipped) this session, so a slow server write
    // cannot start the same one twice.
    const guidesStarted = useRef<Set<number>>(new Set());

    const [rect, setRect] = useState<Rect | null>(null);
    const [prompt, setPrompt] = useState('');
    const [progress, setProgress] = useState(0);
    const [arrow, setArrow] = useState<{ x: number; y: number; onScreen: boolean } | null>(null);
    const [revealAll, setRevealAll] = useState(0);
    const ctx = useRef<StepContext>({});
    const stepStarted = useRef(0);
    const missingSince = useRef<number | null>(null);
    const started = useRef(false);
    const typingRef = useRef(false);
    // False while the intro title is still up; the first card waits for it.
    const [introReady, setIntroReady] = useState(false);

    // ---- Start on a fresh account, resuming at the saved step ----
    useEffect(() => {
        if (started.current || !gameState) return;
        started.current = true;
        if (gameState.tutorialDone) return;
        const resumeAt = Math.min(gameState.tutorialStep ?? 0, TUTORIAL_STEPS.length - 1);
        useTutorialStore.getState().start(resumeAt, false);
    }, [gameState]);

    // ---- Level guides: start the current level's guide once, when the screen is free ----
    useEffect(() => {
        if (active || !gameState?.tutorialDone || !progression) return;
        const level = progression.financeLevel;
        if (!guideFor(level) || guidesStarted.current.has(level)) return;
        if (progression.seenDialogues.includes(`guide_l${level}`)) return;
        // Wait for the level-up banner, any open panel, the phone and any job.
        if (pendingLevelUp || activeOverlay || phoneOpen || jobRunning) return;
        guidesStarted.current.add(level);
        useTutorialStore.getState().start(0, false, level);
    }, [active, gameState?.tutorialDone, progression, pendingLevelUp, activeOverlay, phoneOpen, jobRunning]);

    // ---- Entering a step ----
    useEffect(() => {
        if (!step) return;
        stepStarted.current = performance.now();
        ctx.current = {};
        missingSince.current = null;
        cameraModeState.mode = 'fixed';
        cameraModeState.cursor = false;
        // Let go of any key held across the step change, or the player keeps
        // walking under a dialogue card. PlayerCharacter clears its keys on blur.
        window.dispatchEvent(new Event('blur'));
        step.enter?.();
        setIntroReady(step.widget !== 'intro');
        const introTimer = step.widget === 'intro' ? setTimeout(() => setIntroReady(true), INTRO_CARD_DELAY_MS) : undefined;
        if (step.lines.length === 0) {
            if (step.done) useTutorialStore.getState().beginAction();
        }
        if (step.widget === 'complete') void useTutorialStore.getState().complete();
        return () => clearTimeout(introTimer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [active, stepIndex]);

    // ---- Leaving the tutorial: put the world back ----
    useEffect(() => {
        if (active) return;
        tutorialWorld.target = null;
        tutorialWorld.cameraYaw = 0;
        tutorialWorld.cameraZoom = 1;
    }, [active]);

    const finishStep = () => {
        const s = useTutorialStore.getState();
        if (s.step + 1 < stepsOf(s.guide).length) s.goTo(s.step + 1);
    };

    const continueLines = () => {
        if (!step) return;
        const s = useTutorialStore.getState();
        if (s.nextLine(step.lines.length)) return;
        if (step.done) s.beginAction();
        else finishStep();
    };

    const finishTutorial = async () => {
        const s = useTutorialStore.getState();
        // A guide is marked seen whether it was finished or skipped.
        if (s.guide !== null && step?.widget !== 'complete') void s.complete();
        s.close();
        await Promise.all([
            useGameStore.getState().refreshGameState(),
            useProgressionStore.getState().fetch(),
            useProfileStore.getState().fetch(),
        ]);
    };

    // ---- Key gate (capture phase: runs before every other key handler) ----
    useEffect(() => {
        if (!active || !step) return;
        const onKey = (e: KeyboardEvent) => {
            const key = e.key.toLowerCase();
            // Developer escape hatch only; there is no skip for players.
            if (import.meta.env.DEV && e.shiftKey && key === 'escape') {
                e.preventDefault();
                e.stopImmediatePropagation();
                useTutorialStore.getState().goTo(stepsOf(useTutorialStore.getState().guide).length - 1);
                return;
            }
            if (step.widget === 'complete') {
                if (key === 'enter') void finishTutorial();
                e.preventDefault();
                e.stopImmediatePropagation();
                return;
            }
            if (phase === 'lines' && step.lines.length > 0) {
                e.preventDefault();
                e.stopImmediatePropagation();
                if ((key === ' ' || key === 'enter') && !e.repeat && introReady) {
                    // First press finishes the typing, the next one moves on.
                    if (typingRef.current) setRevealAll((n) => n + 1);
                    else continueLines();
                }
                return;
            }
            if (step.keys?.includes(key) && !e.metaKey && !e.ctrlKey && !e.altKey) return;
            e.preventDefault();
            e.stopImmediatePropagation();
        };
        window.addEventListener('keydown', onKey, { capture: true });
        return () => window.removeEventListener('keydown', onKey, { capture: true });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [active, step, phase, line, introReady]);

    // ---- Panel gate ----
    useEffect(() => {
        if (!active || !step) return;
        const check = (overlay: string | null) => {
            if (overlay && !(step.overlays ?? []).includes(overlay)) useOverlayStore.getState().closeOverlay();
        };
        check(useOverlayStore.getState().activeOverlay);
        return useOverlayStore.subscribe((s) => check(s.activeOverlay));
    }, [active, step]);

    // ---- Frame loop: spotlight rect, beacon, prompt, intro camera, done() ----
    useEffect(() => {
        if (!active || !step) return;
        let raf = 0;
        const tick = () => {
            raf = requestAnimationFrame(tick);
            const now = performance.now();

            // Intro fly-over: swing round and pull in to the normal framing.
            if (step.widget === 'intro') {
                const t = Math.min(1, (now - stepStarted.current) / INTRO_FLY_MS);
                const k = easeInOut(t);
                tutorialWorld.cameraYaw = (1 - k) * 1.9;
                tutorialWorld.cameraZoom = 1 + (1 - k) * 1.8;
            } else if (tutorialWorld.cameraYaw !== 0 || tutorialWorld.cameraZoom !== 1) {
                tutorialWorld.cameraYaw = 0;
                tutorialWorld.cameraZoom = 1;
            }

            // Beacon: shown from the first line, so "see that light?" is true.
            const spot = step.world ? buildingSpot(step.world) : null;
            tutorialWorld.target = spot ? { x: spot.x, z: spot.z, color: BEACON_COLOR } : null;
            if (spot) {
                const sc = tutorialWorld.screen;
                setArrow((a) =>
                    a && Math.abs(a.x - sc.x) < 1 && Math.abs(a.y - sc.y) < 1 && a.onScreen === sc.onScreen ? a : { ...sc }
                );
            } else {
                setArrow((a) => (a ? null : a));
            }

            // Spotlight rect, re-measured every frame because panels slide in.
            if (step.spotlight) {
                const el = document.querySelector(`[data-tutorial="${step.spotlight}"]`);
                const r = el?.getBoundingClientRect();
                if (r && r.width > 0) {
                    missingSince.current = null;
                    const next = { x: r.left - SPOT_PAD, y: r.top - SPOT_PAD, w: r.width + SPOT_PAD * 2, h: r.height + SPOT_PAD * 2 };
                    setRect((p) =>
                        p && Math.abs(p.x - next.x) < 0.5 && Math.abs(p.y - next.y) < 0.5 && Math.abs(p.w - next.w) < 0.5 && Math.abs(p.h - next.h) < 0.5 ? p : next
                    );
                } else {
                    setRect((p) => (p ? null : p));
                    // Self-heal: if the target has gone (a panel got closed under
                    // us), put the world back the way the step expects.
                    if (missingSince.current === null) missingSince.current = now;
                    else if (now - missingSince.current > 1500) {
                        missingSince.current = now;
                        step.enter?.();
                    }
                }
            } else {
                setRect((p) => (p ? null : p));
            }

            const s = useTutorialStore.getState();
            if (s.phase === 'action' && step.done) {
                const p = typeof step.prompt === 'function' ? step.prompt(ctx.current) : step.prompt ?? '';
                setPrompt((old) => (old === p ? old : p));
                if (step.progress) {
                    const pr = step.progress(ctx.current);
                    setProgress((old) => (Math.abs(old - pr) < 0.01 ? old : pr));
                }
                if (step.done(ctx.current)) finishStep();
            }
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [active, step]);

    const placement = useMemo<'top' | 'bottom'>(() => {
        if (!rect) return 'bottom';
        return rect.y + rect.h / 2 > window.innerHeight * 0.5 ? 'top' : 'bottom';
    }, [rect]);

    if (!active || !step) return null;

    const inLines = phase === 'lines' && step.lines.length > 0;
    const inAction = phase === 'action' || step.lines.length === 0;
    const worldAction = inAction && !!step.world;
    const showSpot = !!rect && (inAction || !!step.spotlight);
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Pointing hand: under the target, or above it when the target is low.
    const handBelow = rect ? rect.y + rect.h + 70 < vh : true;

    return (
        <div className="absolute inset-0 z-[60] pointer-events-none">
            {/* ---- Dim + click blockers ---- */}
            {showSpot && rect ? (
                <>
                    {/* The dim is one box-shadow around the hole; the hole itself is clear.
                        No CSS transition: the rect is re-measured every frame already,
                        and easing a full-screen shadow lagged a sliding panel by a second. */}
                    <div
                        className="absolute rounded-2xl ring-4 ring-amber-300/90"
                        style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h, boxShadow: '0 0 0 200vmax rgba(2,6,23,0.62)' }}
                    >
                        {/* Pulses in brightness only; a scaling ping drew a stray oval. */}
                        <div className="absolute -inset-1 rounded-2xl ring-4 ring-amber-200 animate-pulse" />
                    </div>
                    {/* Four blockers around the hole. While a line is being read the hole is blocked too. */}
                    <div className="absolute pointer-events-auto" style={{ left: 0, top: 0, width: vw, height: Math.max(0, rect.y) }} />
                    <div className="absolute pointer-events-auto" style={{ left: 0, top: rect.y + rect.h, width: vw, height: Math.max(0, vh - rect.y - rect.h) }} />
                    <div className="absolute pointer-events-auto" style={{ left: 0, top: rect.y, width: Math.max(0, rect.x), height: rect.h }} />
                    <div className="absolute pointer-events-auto" style={{ left: rect.x + rect.w, top: rect.y, width: Math.max(0, vw - rect.x - rect.w), height: rect.h }} />
                    {inLines && <div className="absolute pointer-events-auto" style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }} />}
                    {inAction && (
                        <div
                            className="absolute text-4xl animate-bounce drop-shadow-lg"
                            style={{
                                left: rect.x + rect.w / 2 - 18,
                                top: handBelow ? rect.y + rect.h + 6 : rect.y - 54,
                            }}
                        >
                            {handBelow ? '👆' : '👇'}
                        </div>
                    )}
                </>
            ) : worldAction ? null : (
                // No target: everything is blocked. Lightly dimmed while someone talks.
                <div
                    className={`absolute inset-0 pointer-events-auto transition-colors duration-500 ${
                        inLines && step.widget !== 'intro' ? 'bg-slate-950/35' : 'bg-transparent'
                    }`}
                />
            )}

            {/* ---- World beacon arrow ---- */}
            {arrow && (
                arrow.onScreen ? (
                    <div className="absolute text-4xl animate-bounce drop-shadow-lg" style={{ left: arrow.x - 18, top: arrow.y - 70 }}>
                        👇
                    </div>
                ) : (
                    <div
                        className="absolute w-14 h-14 -ml-7 -mt-7 rounded-full bg-amber-400 shadow-xl border-4 border-white flex items-center justify-center animate-pulse"
                        style={{ left: arrow.x, top: arrow.y }}
                    >
                        <span
                            className="text-2xl font-black text-slate-900"
                            style={{ transform: `rotate(${Math.atan2(arrow.y - vh / 2, arrow.x - vw / 2)}rad)` }}
                        >
                            ➜
                        </span>
                    </div>
                )
            )}

            {/* ---- Widgets ---- */}
            {step.widget === 'intro' && <IntroTitle />}
            {step.widget === 'wasd' && inAction && <WasdWidget progress={progress} />}
            {step.widget === 'complete' && <CompleteCard onDone={() => void finishTutorial()} />}

            {/* ---- Prompt during the action phase ---- */}
            {inAction && step.done && prompt && (
                <div className="absolute left-1/2 -translate-x-1/2 top-24 animate-fadeIn">
                    <div className="flex items-center gap-2 rounded-2xl bg-slate-900/95 border-2 border-amber-400/80 shadow-2xl px-5 py-3">
                        <span className="text-2xl">🦉</span>
                        <span className="font-display font-bold text-white">{prompt}</span>
                    </div>
                </div>
            )}

            {/* ---- Dialogue ---- */}
            {inLines && introReady && (
                <DialogueCard
                    step={step}
                    lineIndex={line}
                    placement={step.widget === 'intro' ? 'bottom' : placement}
                    onContinue={continueLines}
                    revealAll={revealAll}
                    typingRef={typingRef}
                />
            )}

            {/* ---- Replays and level guides can be left; the first run cannot ---- */}
            {(replay || guide !== null) && step.widget !== 'complete' && (
                <button
                    onClick={() => void finishTutorial()}
                    className="absolute top-4 right-4 pointer-events-auto flex items-center gap-1.5 rounded-xl bg-slate-900/90 border border-slate-600 px-3 py-2 text-sm font-bold text-slate-200 hover:bg-slate-800 cursor-pointer"
                >
                    <X className="w-4 h-4" /> {guide !== null ? 'Skip guide' : 'Exit replay'}
                </button>
            )}
        </div>
    );
}
