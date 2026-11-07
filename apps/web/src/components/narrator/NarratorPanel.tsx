/**
 * The narrator panel — Fin, Benny, Milo or Rex, bottom-left.
 *
 * One line at a time with a click-to-advance, rather than a wall of text: the
 * game teaches by making something happen and then explaining it, and a
 * paragraph the player scrolls past is the failure mode this is built to avoid.
 *
 * Reading a script to its last line is what marks it seen and completes any
 * `acknowledge` objective attached to it, so the advance control is the whole
 * interaction.
 *
 * It sits at z-45: above the overlay layer (z-30) and the phone (z-40), below the
 * level-up and away modals (z-50). Most scripts are triggered from inside an
 * overlay or a phone app, and those draw a full-screen backdrop — at the same
 * z-index as the overlay the narrator was painted over by the very panel that
 * summoned it.
 */

import { useEffect } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { useNarratorStore } from '../../stores/narrator';

export default function NarratorPanel() {
    const { active, lineIndex, narrators, next, dismiss, load } = useNarratorStore();

    useEffect(() => {
        void load();
    }, [load]);

    // Space and Enter advance, Escape closes. The 3D city listens for WASD, so
    // these deliberately avoid movement keys.
    useEffect(() => {
        if (!active) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                next();
            } else if (e.key === 'Escape') {
                dismiss();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [active, next, dismiss]);

    if (!active) return null;

    const line = active.lines[lineIndex];
    if (!line) return null;

    const speaker = narrators[line.speaker];
    const isLast = lineIndex === active.lines.length - 1;
    const accent = speaker?.color ?? '#22c55e';

    return (
        <div data-tutorial="narrator-panel" className="absolute bottom-24 left-3 z-[45] w-[min(30rem,calc(100vw-1.5rem))] pointer-events-auto animate-fadeIn">
            <div
                className="rounded-2xl bg-slate-900/95 backdrop-blur-md border-2 shadow-2xl overflow-hidden"
                style={{ borderColor: `${accent}80` }}
            >
                {/* Speaker */}
                <div
                    className="flex items-center gap-3 px-4 py-2.5"
                    style={{ background: `linear-gradient(90deg, ${accent}33, transparent)` }}
                >
                    <div
                        className="w-11 h-11 rounded-xl flex items-center justify-center text-2xl shadow-md shrink-0"
                        style={{ background: `${accent}26`, border: `2px solid ${accent}` }}
                    >
                        {speaker?.avatar ?? '💬'}
                    </div>
                    <div className="min-w-0">
                        <p className="font-display font-bold text-white leading-tight">
                            {speaker?.name ?? 'Narrator'}
                        </p>
                        <p className="text-[11px] text-slate-400 leading-tight truncate">
                            {speaker?.role ?? active.title}
                        </p>
                    </div>
                    <button
                        onClick={dismiss}
                        title="Close"
                        className="ml-auto p-1.5 rounded-lg text-slate-500 hover:text-white hover:bg-slate-700/60 transition-colors cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Line */}
                <div className="px-4 pb-3">
                    <p className="text-slate-100 text-[15px] leading-relaxed min-h-[3.5rem]">{line.text}</p>

                    <div className="flex items-center justify-between mt-2">
                        {/* Progress pips */}
                        <div className="flex items-center gap-1">
                            {active.lines.map((_, i) => (
                                <span
                                    key={i}
                                    className="h-1.5 rounded-full transition-all"
                                    style={{
                                        width: i === lineIndex ? '1.25rem' : '0.375rem',
                                        background: i <= lineIndex ? accent : '#475569',
                                    }}
                                />
                            ))}
                        </div>

                        <button
                            onClick={next}
                            className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl font-bold text-sm text-slate-900 shadow-md transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                            style={{ background: accent }}
                        >
                            {isLast ? 'Got it' : 'Next'}
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
