/**
 * The full-screen part of going to work: fade to black, fade back, then a
 * centred "MONEY CREDITED" message in the style of an open-world game's
 * "mission passed" screen. Driven entirely by stores/work.ts; mounted once in
 * GameLayout above everything else.
 */

import { formatCoins } from '../../services/api';
import { useWorkStore, FADE_MS } from '../../stores/work';

const KEYFRAMES = `
@keyframes work-title { 0% { opacity: 0; letter-spacing: 0.5em; transform: scale(1.2); } 100% { opacity: 1; letter-spacing: 0.06em; transform: scale(1); } }
@keyframes work-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
@keyframes work-out { 0%, 82% { opacity: 1; } 100% { opacity: 0; } }
@keyframes work-to-black { from { opacity: 0; } to { opacity: 1; } }
@keyframes work-from-black { from { opacity: 1; } to { opacity: 0; } }
`;

export default function WorkSequence() {
    const phase = useWorkStore((s) => s.phase);
    const result = useWorkStore((s) => s.result);
    const error = useWorkStore((s) => s.error);
    if (phase === 'idle') return null;

    // Keyframes rather than a transition, so the fade runs from the first frame
    // the curtain exists.
    const curtain =
        phase === 'fadeOut' ? { animation: `work-to-black ${FADE_MS}ms ease-in-out both` }
            : phase === 'dark' ? { opacity: 1 }
                : phase === 'fadeIn' ? { animation: `work-from-black ${FADE_MS}ms ease-in-out both` }
                    : { opacity: 0 };

    return (
        <div className={`fixed inset-0 z-[80] ${phase === 'credited' ? 'pointer-events-none' : 'pointer-events-auto'}`}>
            <style>{KEYFRAMES}</style>
            {/* The curtain: slowly to black, hold, slowly back. */}
            <div className="absolute inset-0 bg-black" style={curtain} />
            {phase === 'dark' && (
                <p className="absolute inset-0 flex items-center justify-center text-slate-400 text-sm tracking-[0.3em] uppercase" style={{ animation: 'work-rise 0.6s ease-out both' }}>
                    A month of work…
                </p>
            )}

            {phase === 'credited' && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none" style={{ animation: 'work-out 3.8s ease-in both' }}>
                    <div
                        className="w-full py-7 text-center"
                        style={{ background: 'linear-gradient(90deg, transparent, rgba(0,0,0,0.78) 20%, rgba(0,0,0,0.78) 80%, transparent)' }}
                    >
                        {result ? (
                            <>
                                <p
                                    className="font-display font-black italic text-5xl sm:text-7xl"
                                    style={{
                                        color: '#fbbf24',
                                        textShadow: '0 4px 0 rgba(0,0,0,0.7), 0 0 2px rgba(0,0,0,0.9), 0 0 28px rgba(251,191,36,0.35)',
                                        animation: 'work-title 0.7s cubic-bezier(.2,.9,.3,1.2) both',
                                    }}
                                >
                                    MONEY CREDITED
                                </p>
                                <p className="mt-3 font-display font-black text-3xl sm:text-4xl text-emerald-400 tabular-nums"
                                    style={{ textShadow: '0 3px 0 rgba(0,0,0,0.6)', animation: 'work-rise 0.4s ease-out 0.45s both' }}>
                                    +{formatCoins(result.net)}
                                </p>
                                <p className="mt-2 text-slate-200 text-sm font-semibold" style={{ animation: 'work-rise 0.4s ease-out 0.65s both' }}>
                                    {result.job.icon} {result.job.title} · month {result.month} salary
                                    <span className="text-slate-400"> · {formatCoins(result.gross)} gross − {formatCoins(result.tax)} tax</span>
                                </p>
                            </>
                        ) : (
                            <p className="font-display font-black italic text-3xl sm:text-5xl text-rose-400" style={{ animation: 'work-title 0.6s ease-out both' }}>
                                {error ?? 'Not paid'}
                            </p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
