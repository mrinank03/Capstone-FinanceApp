import { useEffect } from 'react';
import { Check, Circle, GraduationCap, Trophy } from 'lucide-react';
import { useProgressionStore } from '../../stores/progression';
import { useOverlayStore } from '../../stores/overlay';

export default function ObjectivesOverlay({ onClose }: { onClose: () => void }) {
    const { progression, fetch, sync } = useProgressionStore();
    const { openOverlay } = useOverlayStore();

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
            <div className="flex flex-col items-center justify-center h-full text-center px-6">
                <Trophy className="w-16 h-16 text-amber-500 mb-4" />
                <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Level 8 — Graduated</h3>
                <p className="text-slate-500 dark:text-slate-400">
                    Every level passed. The city is yours to run.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-5 border border-slate-200 dark:border-slate-700">
                <div className="flex items-center gap-4 mb-4">
                    <span className="shrink-0 w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400 text-xl font-extrabold">
                        {progression.financeLevel}
                    </span>
                    <div>
                        <h3 className="font-bold text-lg text-slate-900 dark:text-white">{progression.levelName}</h3>
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                            {objectivesComplete} of {objectivesTotal} objectives
                        </p>
                    </div>
                </div>

                <div className="h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden mb-6">
                    <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-lime-400 transition-all duration-700"
                        style={{ width: `${pct}%` }}
                    />
                </div>

                <div className="space-y-3">
                    {objectives.map((objective) => (
                        <div
                            key={objective.id}
                            className={`flex items-start gap-3 p-3 rounded-xl border ${
                                objective.complete 
                                    ? 'bg-slate-100 dark:bg-slate-800/40 border-transparent opacity-60' 
                                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-600 shadow-sm'
                            }`}
                        >
                            {objective.complete ? (
                                <Check className="w-5 h-5 text-emerald-500 mt-0.5 shrink-0" />
                            ) : (
                                <Circle className="w-5 h-5 text-slate-400 mt-0.5 shrink-0" />
                            )}
                            <div>
                                <p className={`font-semibold leading-tight ${objective.complete ? 'text-slate-500 dark:text-slate-400 line-through' : 'text-slate-900 dark:text-white'}`}>
                                    {objective.label}
                                </p>
                                {!objective.complete && (
                                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                                        {objective.hint}
                                    </p>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {quizUnlocked && (
                <button
                    onClick={() => {
                        onClose();
                        openOverlay('level_quiz');
                    }}
                    className="w-full py-4 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white rounded-xl font-bold text-lg shadow-lg hover:shadow-xl transition-all hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-3"
                >
                    <GraduationCap className="w-6 h-6" />
                    {progression.quizPassed ? 'Retake the level quiz' : 'Take the level quiz'}
                </button>
            )}
        </div>
    );
}
