/**
 * Small reminder that the camera is togglable — 1 for the fixed rig, 2 for
 * the auto-follow chase cam, 3 for the same chase cam plus GTA5-style
 * mouse-look. Polls cameraModeState on a rAF loop and writes straight into
 * the DOM rather than through React state, same reasoning as FuelGauge: the
 * underlying value can change every frame the player is mouse-looking, so
 * React state here would be paying for renders nothing on screen actually
 * needs.
 */

import { useEffect, useRef } from 'react';
import { cameraModeState } from '../../game3d/cameraMode';

export default function CameraModeHint() {
    const fixedRef = useRef<HTMLSpanElement>(null);
    const chaseRef = useRef<HTMLSpanElement>(null);
    const chaseFreeRef = useRef<HTMLSpanElement>(null);

    useEffect(() => {
        let frame = 0;
        let lastMode: string | null = null;
        const tick = () => {
            frame = requestAnimationFrame(tick);
            if (cameraModeState.mode === lastMode) return;
            lastMode = cameraModeState.mode;
            const active = 'text-emerald-400 font-bold';
            const inactive = 'text-slate-500';
            if (fixedRef.current) fixedRef.current.className = lastMode === 'fixed' ? active : inactive;
            if (chaseRef.current) chaseRef.current.className = lastMode === 'chase' ? active : inactive;
            if (chaseFreeRef.current) chaseFreeRef.current.className = lastMode === 'chaseFree' ? active : inactive;
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, []);

    return (
        <div className="absolute right-3 top-3 z-30 pointer-events-none">
            <div className="rounded-lg bg-slate-900/70 backdrop-blur-md border border-slate-600/30 px-2.5 py-1 font-mono text-[10px] tracking-wide">
                <span ref={fixedRef} className="text-emerald-400 font-bold">1 Fixed</span>
                <span className="text-slate-600 mx-1.5">·</span>
                <span ref={chaseRef} className="text-slate-500">2 Chase</span>
                <span className="text-slate-600 mx-1.5">·</span>
                <span ref={chaseFreeRef} className="text-slate-500">3 Free-look</span>
            </div>
        </div>
    );
}
