/**
 * Objective tracker — what the current level is asking for.
 *
 * Sits under the top bar and collapses to a single line once every objective is
 * done, at which point it becomes the button that opens the level quiz. The
 * player should never have to go looking for what to do next.
 */

import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Check, Circle, GraduationCap, Trophy } from 'lucide-react';
import { useProgressionStore } from '../../stores/progression';
import { useOverlayStore } from '../../stores/overlay';

export default function ObjectiveTracker() {
    const { progression, fetch, sync } = useProgressionStore();
    const { openOverlay } = useOverlayStore();
    const [collapsed, setCollapsed] = useState(false);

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
            <div className="absolute top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-auto">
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
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-auto w-[min(24rem,calc(100vw-1.5rem))]">
            <div className="rounded-2xl bg-slate-900/90 backdrop-blur-md border border-slate-600/40 shadow-xl overflow-hidden">
                {/* Header */}
                <button
                    onClick={() => setCollapsed((v) => !v)}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-slate-800/60 transition-colors cursor-pointer"
                >
                    <span className="shrink-0 w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center text-emerald-300 text-xs font-extrabold">
                        {progression.financeLevel}
                    </span>
                    <div className="min-w-0 flex-1 text-left">
                        <p className="text-white font-bold text-sm leading-tight truncate">
                            {progression.levelName}
                        </p>
                        <p className="text-[10px] text-slate-400 leading-tight truncate">
                            {objectivesComplete} of {objectivesTotal} objectives
                        </p>
                    </div>
                    {collapsed ? (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                        <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                </button>

                {/* Progress */}
                <div className="h-1 bg-slate-800">
                    <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-lime-400 transition-all duration-700"
                        style={{ width: `${pct}%` }}
                    />
                </div>

                {!collapsed && (
                    <div className="px-2 py-1.5 space-y-0.5 max-h-64 overflow-y-auto">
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
                                </div>
                            </div>
                        ))}
                    </div>
                )}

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
        </div>
    );
}
