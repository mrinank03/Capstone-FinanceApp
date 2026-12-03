/**
 * Camera panel, bottom-left, mirroring the date panel bottom-right. Collapsed it
 * names the active rig; opened it lists the keys: 1 for the fixed rig, 2 for the
 * auto-follow chase cam, 3 for the same chase cam plus GTA5-style mouse-look,
 * 4 for photo mode. In photo mode the panel shrinks to a pill that fades out,
 * so it is not in the screenshot.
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
    { mode: 'photo', key: '4', label: 'Photo mode' },
];

const PHOTO_HINT_MS = 3000;

export default function CameraModeHint() {
    const [open, setOpen] = useState(false);
    const [mode, setMode] = useState(cameraModeState.mode);
    const [cursor, setCursor] = useState(cameraModeState.cursor);

    useEffect(() => onHudFrame(() => {
        setMode(cameraModeState.mode);
        setCursor(cameraModeState.cursor);
    }), []);

    // The pill shows on entering photo mode, then gets out of the shot.
    const [photoHint, setPhotoHint] = useState(false);
    useEffect(() => {
        if (mode !== 'photo') return;
        setOpen(false);
        setPhotoHint(true);
        const t = setTimeout(() => setPhotoHint(false), PHOTO_HINT_MS);
        return () => clearTimeout(t);
    }, [mode]);

    const active = MODES.find((m) => m.mode === mode)!;

    if (mode === 'photo') {
        return (
            <div
                className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex items-center gap-2 px-4 py-2 rounded-full bg-slate-900/80 backdrop-blur-md border border-slate-600/40 shadow-xl text-xs font-bold text-white"
                style={{ opacity: photoHint ? 1 : 0, transition: 'opacity 0.8s ease' }}
            >
                <Camera className="w-4 h-4 text-sky-300" />
                Photo mode · scroll to zoom · press 1 to exit
            </div>
        );
    }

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
