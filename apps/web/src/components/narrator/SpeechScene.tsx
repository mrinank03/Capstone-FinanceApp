/**
 * How a narrator talks on screen, everywhere: the character standing at the
 * left edge, a speech bubble beside them. Shared by the tutorial director and
 * the in-game narrator panel so a line reads the same whichever one raised it.
 *
 * Only the bubble takes clicks; the figure lets them through to the city and
 * HUD underneath. `dataTutorial` goes on the figure-plus-bubble group, not the
 * full-width row, so a tutorial spotlight frames the character instead of
 * cutting a hole across the whole screen.
 */

import { X } from 'lucide-react';
import { narratorPortrait } from './NarratorAvatar';

const KEYFRAMES = `
@keyframes narrator-in { 0% { transform: translateX(-40%); opacity: 0; } 100% { transform: translateX(0); opacity: 1; } }
@keyframes bubble-in { 0% { transform: scale(0.9); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
`;

export default function SpeechScene({
    speakerId,
    name,
    role,
    color,
    fallback,
    placement = 'bottom',
    className = '',
    dataTutorial,
    onClick,
    onClose,
    children,
    footer,
}: {
    speakerId: string;
    name: string;
    role: string;
    color: string;
    fallback: string;
    /** Top when whatever the player should look at sits low on screen. */
    placement?: 'top' | 'bottom';
    className?: string;
    dataTutorial?: string;
    onClick?: () => void;
    onClose?: () => void;
    children: React.ReactNode;
    footer: React.ReactNode;
}) {
    const portrait = narratorPortrait(speakerId);
    const top = placement === 'top';

    return (
        <div className={`absolute inset-x-0 flex px-2 sm:px-4 pointer-events-none ${top ? 'top-3 items-start' : 'bottom-0 items-end'} ${className}`}>
            <style>{KEYFRAMES}</style>
            <div data-tutorial={dataTutorial} className={`flex gap-2 max-w-full ${top ? 'items-start' : 'items-end'}`}>
                {portrait ? (
                    <img
                        key={speakerId}
                        src={portrait}
                        alt={name}
                        draggable={false}
                        className={`shrink-0 w-auto max-w-[38vw] object-contain select-none drop-shadow-[0_12px_24px_rgba(0,0,0,0.55)] ${
                            top ? 'h-[min(30vh,14rem)]' : 'h-[min(46vh,24rem)]'
                        }`}
                        style={{ animation: 'narrator-in 0.45s cubic-bezier(.2,.9,.3,1.2) both' }}
                    />
                ) : (
                    <div
                        key={speakerId}
                        className={`shrink-0 w-24 h-24 rounded-3xl flex items-center justify-center text-6xl shadow-xl ${top ? '' : 'mb-8'}`}
                        style={{ background: `linear-gradient(160deg, ${color}66, ${color}22)`, animation: 'narrator-in 0.45s ease-out both' }}
                    >
                        {fallback}
                    </div>
                )}

                <div
                    role="button"
                    tabIndex={-1}
                    onClick={onClick}
                    className={`relative min-w-0 w-[min(36rem,calc(62vw-2.5rem))] pointer-events-auto cursor-pointer select-none rounded-3xl bg-[#fffaf0] border-4 shadow-2xl px-5 pt-6 pb-4 ${
                        top ? 'mt-8' : portrait ? 'mb-[min(20vh,10rem)]' : 'mb-10'
                    }`}
                    style={{ borderColor: color, animation: 'bubble-in 0.25s ease-out both' }}
                >
                    {/* Tail pointing back at the speaker */}
                    <span
                        className="absolute -left-[13px] top-10 w-5 h-5 rotate-45 bg-[#fffaf0] border-l-4 border-b-4"
                        style={{ borderColor: color }}
                    />
                    {/* Name banner */}
                    <span
                        className="absolute -top-4 left-5 px-3 py-1 rounded-xl font-display font-extrabold text-sm text-white shadow-md"
                        style={{ background: color }}
                    >
                        {name}
                        <span className="ml-2 text-[11px] font-semibold text-white/80">{role}</span>
                    </span>
                    {onClose && (
                        <button
                            onClick={(e) => { e.stopPropagation(); onClose(); }}
                            title="Close"
                            className="absolute top-2 right-2 p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-200 transition-colors cursor-pointer"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    )}
                    <div className="text-[15px] sm:text-base font-semibold text-slate-800 leading-relaxed min-h-[3.2em]">{children}</div>
                    <div className="mt-3 flex items-center gap-3">{footer}</div>
                </div>
            </div>
        </div>
    );
}

/** Line-progress dots for the bubble footer. */
export function SpeechPips({ count, index, color }: { count: number; index: number; color: string }) {
    return (
        <div className="flex gap-1">
            {Array.from({ length: count }, (_, i) => (
                <span
                    key={i}
                    className={`h-1.5 rounded-full transition-all ${i === index ? 'w-5' : 'w-1.5 bg-slate-300'}`}
                    style={i === index ? { background: color } : undefined}
                />
            ))}
        </div>
    );
}
