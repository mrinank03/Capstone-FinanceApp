/**
 * A prompt that plays one of the narrators' scripts.
 *
 * Objectives of kind `acknowledge` are satisfied by *reading* a script, not by a
 * panel silently deciding the player has understood something. So this plays the
 * dialogue and lets NarratorPanel mark it seen when the player reaches the last
 * line — an early dismissal does not count.
 *
 * Once read, the button stays but goes quiet: the script is still there to
 * re-read, it just stops asking for attention.
 */

import { HelpCircle, Check } from 'lucide-react';
import { useNarratorStore } from '../../stores/narrator';
import { useProgressionStore } from '../../stores/progression';

export default function NarratorButton({
    dialogueId,
    label,
    className = '',
}: {
    dialogueId: string;
    label: string;
    className?: string;
}) {
    const say = useNarratorStore((s) => s.say);
    const seen = useProgressionStore((s) => s.hasSeenDialogue(dialogueId));

    return (
        <button
            onClick={() => say(dialogueId)}
            className={`flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                seen
                    ? 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'
                    : 'text-primary-600 dark:text-primary-400 hover:underline'
            } ${className}`}
        >
            {seen ? <Check className="w-3.5 h-3.5 shrink-0" /> : <HelpCircle className="w-3.5 h-3.5 shrink-0" />}
            <span className="text-left">{label}</span>
        </button>
    );
}
