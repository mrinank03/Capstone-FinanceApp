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
import { ChevronRight } from 'lucide-react';
import { useNarratorStore } from '../../stores/narrator';
import { useTutorialStore } from '../../stores/tutorial';
import SpeechScene, { SpeechPips } from './SpeechScene';

export default function NarratorPanel() {
    const { active, lineIndex, narrators, next, dismiss, load } = useNarratorStore();
    const tutorialActive = useTutorialStore((s) => s.active);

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
        <SpeechScene
            speakerId={line.speaker}
            name={speaker?.name ?? 'Narrator'}
            role={speaker?.role ?? active.title}
            color={accent}
            fallback={speaker?.avatar ?? '💬'}
            // The tutorial (z-60) dims and click-blocks everything outside its
            // spotlight. A line it did not ask for (a level-up intro still on
            // screen, an objective's follow-up) would sit under that, unreadable,
            // and anything queued behind it would never get its turn — so while
            // the tutorial runs, narration goes on top of it.
            className={tutorialActive ? 'z-[65]' : 'z-[45]'}
            dataTutorial="narrator-panel"
            onClick={next}
            onClose={dismiss}
            footer={
                <>
                    <SpeechPips count={active.lines.length} index={lineIndex} color={accent} />
                    <span className="ml-auto text-[11px] text-slate-500 hidden sm:inline">Click or press Space</span>
                    <span
                        className="flex items-center gap-1 px-4 py-1.5 rounded-xl text-sm font-bold text-white shadow"
                        style={{ background: accent }}
                    >
                        {isLast ? 'Got it' : 'Next'}
                        <ChevronRight className="w-4 h-4" />
                    </span>
                </>
            }
        >
            {line.text}
        </SpeechScene>
    );
}
