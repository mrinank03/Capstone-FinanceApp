/**
 * Camera panel, bottom-left, mirroring the date panel bottom-right. Collapsed it
 * names the active rig; opened it lists the keys: 1 for the fixed rig, 2 for the
 * auto-follow chase cam, 3 for the same chase cam plus GTA5-style mouse-look.
 * Polls cameraModeState on the HUD loop and only re-renders when it changes,
 * since the value lives in a plain singleton the 3D loop owns.
 */

import { useEffect, useState } from 'react';
import { Camera, ChevronUp, ChevronDown } from 'lucide-react';
import { cameraModeState, type CameraMode } from '../../game3d/cameraMode';
import { onHudFrame } from '../../game3d/hudLoop';

const MODES: { mode: CameraMode; key: string; label: string }[] = [
    { mode: 'fixed', key: '1', label: 'Fixed' },
    { mode: 'chase', key: '2', label: 'Chase' },
    { mode: 'chaseFree', key: '3', label: 'Free-look' },
];

export default function CameraModeHint() {
    const [open, setOpen] = useState(false);
    const [mode, setMode] = useState(cameraModeState.mode);
    const [cursor, setCursor] = useState(cameraModeState.cursor);

    useEffect(() => onHudFrame(() => {
        setMode(cameraModeState.mode);
        setCursor(cameraModeState.cursor);
    }), []);

    const active = MODES.find((m) => m.mode === mode)!;

    return (
        <div className="absolute bottom-3 left-3 z-20 pointer-events-auto w-[15.5rem]">
            {open && (
                <div className="absolute left-0 bottom-full mb-2 w-full rounded-2xl bg-slate-900/90 backdrop-blur-md border border-slate-600/40 shadow-xl p-1.5">
                    {MODES.map((m) => (
                        <div
                            key={m.mode}
                            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-bold ${
                                m.mode === mode ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400'
                            }`}
                        >
                            <span className="w-5 h-5 rounded-md bg-slate-800 text-slate-200 flex items-center justify-center font-mono text-[10px]">
                                {m.key}
                            </span>
                            {m.label}
                        </div>
                    ))}
                    {mode === 'chaseFree' && (
                        <p className="px-2.5 pt-1 pb-0.5 text-[10px] text-slate-400">
                            {cursor ? 'Click the city to look' : 'Esc frees the cursor'}
                        </p>
                    )}
                </div>
            )}
            <button
                onClick={() => setOpen((v) => !v)}
                className="w-full h-[3.75rem] flex items-center gap-2 px-4 rounded-2xl bg-slate-900/85 backdrop-blur-md border border-slate-600/40 shadow-xl cursor-pointer hover:bg-slate-800/90 transition-colors"
            >
                <Camera className="w-5 h-5 text-sky-300 shrink-0" />
                <div className="text-left min-w-0 flex-1">
                    <p className="text-[9px] text-slate-400 leading-tight">Camera</p>
                    <p className="text-white text-base font-extrabold leading-tight truncate">{active.label}</p>
                </div>
                {open ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronUp className="w-4 h-4 text-slate-400" />}
            </button>
        </div>
    );
}
