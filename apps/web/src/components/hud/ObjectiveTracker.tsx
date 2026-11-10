/**
 * Objective tracker — what the current level is asking for.
 *
 * A button on the left under the player card, showing how far through the level
 * they are. It opens down and to the right, and turns amber once the level quiz
 * is ready, so the player never has to go looking for what to do next.
 */

import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Check, Circle, GraduationCap, ListChecks, Trophy } from 'lucide-react';
import { useProgressionStore } from '../../stores/progression';
import { useOverlayStore } from '../../stores/overlay';

export default function ObjectiveTracker() {
    const { progression, fetch, sync } = useProgressionStore();
    const { openOverlay } = useOverlayStore();
    const [open, setOpen] = useState(false);

    useEffect(() => {
        void fetch();
        // State-driven objectives are satisfied by things the worker does as much
        // as by things the player does, so they need re-checking on a timer as
        // well as after each action.
        const id = setInterval(() => void sync(), 20000);
        return () => clearInterval(id);
    }, [fetch, sync]);

    if (!progression) return null;

    const { objectives, objectivesComplete, objectivesTotal, quizUnlocked, isComplete } = progression;
    const pct = objectivesTotal > 0 ? (objectivesComplete / objectivesTotal) * 100 : 0;

    // Level 8 is a rank, not a level to work through, so the tracker stops being
    // a to-do list and becomes the badge.
    if (isComplete) {
        return (
            <div data-tutorial="objectives" className="absolute top-[7.25rem] left-3 z-20 pointer-events-auto">
                <div className="flex items-center gap-2.5 px-4 py-2 rounded-2xl bg-gradient-to-r from-amber-500/90 to-orange-500/90 backdrop-blur-md border border-amber-300/60 shadow-xl">
                    <Trophy className="w-5 h-5 text-white shrink-0" />
                    <div className="leading-tight">
                        <p className="text-white font-bold text-sm">Level 8 — Graduated</p>
                        <p className="text-amber-100 text-[10px]">
                            Every level passed. The city is yours to run.
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div data-tutorial="objectives" className="absolute top-[7.25rem] left-3 z-20 pointer-events-auto w-[15.5rem]">
            <button
                onClick={() => setOpen((v) => !v)}
                className={`w-full h-12 flex items-center gap-2 px-3 rounded-2xl border shadow-xl text-white font-bold text-sm transition-all hover:scale-105 active:scale-95 cursor-pointer bg-gradient-to-r ${
                    quizUnlocked
                        ? 'from-amber-400 to-orange-500 border-amber-200/70'
                        : 'from-emerald-400 to-teal-600 border-emerald-200/70'
                }`}
            >
                <ListChecks className="w-5 h-5" />
                <span className="flex-1 text-left">{quizUnlocked ? 'Quiz ready' : 'Objectives'}</span>
                <span className="text-xs tabular-nums bg-black/20 rounded-full px-1.5 py-0.5">
                    {objectivesComplete}/{objectivesTotal}
                </span>
                {open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>

            {open && (
            <div className="absolute left-0 top-full mt-2 w-[min(20rem,calc(100vw-1.5rem))] rounded-2xl bg-slate-900/90 backdrop-blur-md border border-slate-600/40 shadow-xl overflow-hidden">
                <p className="px-3.5 pt-2 pb-1.5 text-white font-bold text-sm leading-tight">
                    Level {progression.financeLevel}: {progression.levelName}
                </p>

                {/* Progress */}
                <div className="h-1 bg-slate-800">
                    <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-lime-400 transition-all duration-700"
                        style={{ width: `${pct}%` }}
                    />
                </div>

                <div className="px-2 py-1.5 space-y-0.5 max-h-[min(20rem,calc(100vh-22rem))] overflow-y-auto">
                        {objectives.map((objective) => (
                            <div
                                key={objective.id}
                                className={`flex items-start gap-2 px-2 py-1.5 rounded-lg ${
                                    objective.complete ? 'opacity-55' : ''
                                }`}
                            >
                                {objective.complete ? (
                                    <Check className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                                ) : (
                                    <Circle className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                                )}
                                <div className="min-w-0">
                                    <p
                                        className={`text-[13px] font-semibold leading-tight ${
                                            objective.complete ? 'text-slate-400 line-through' : 'text-white'
                                        }`}
                                    >
                                        {objective.label}
                                    </p>
                                    {!objective.complete && (
                                        <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
                                            {objective.hint}
                                        </p>
                                    )}
                                    {!objective.complete && objective.progress && (
                                        <p className="text-[11px] text-amber-300 font-semibold leading-snug mt-0.5">
                                            {objective.progress}
                                        </p>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>

                {quizUnlocked && (
                    <button
                        onClick={() => openOverlay('level_quiz')}
                        className="w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white font-bold text-sm transition-colors cursor-pointer"
                    >
                        <GraduationCap className="w-4 h-4" />
                        {progression.quizPassed ? 'Retake the level quiz' : 'Take the level quiz'}
                    </button>
                )}
            </div>
            )}
        </div>
    );
}
