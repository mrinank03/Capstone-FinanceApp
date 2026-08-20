// TEMPORARY — debug aid for map/layout work. Delete alongside mouseCoords.ts
// and MouseCoordsProbe.tsx when the layout is settled.
//
// Polls the pointer singleton on an animation frame rather than subscribing to
// state, so following the cursor never re-renders the HUD. Toggle with F3.

import { useEffect, useRef, useState } from 'react';
import { mouseCoords } from '../../game3d/mouseCoords';
import { isRoad, isUnderRoad, isWalkable, isLand } from '../../game3d/config';

export default function CoordReadout() {
    const [visible, setVisible] = useState(true);
    const boxRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'F3') { e.preventDefault(); setVisible((v) => !v); }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    useEffect(() => {
        if (!visible) return;
        let frame = 0;

        const tick = () => {
            frame = requestAnimationFrame(tick);
            const el = boxRef.current;
            if (!el) return;

            if (!mouseCoords.over) {
                el.textContent = 'pointer off map';
                return;
            }

            const { x, z, col, row } = mouseCoords;
            const flags = [
                isRoad(col, row) && 'road',
                !isRoad(col, row) && isUnderRoad(col, row) && 'under-road',
                isWalkable(col, row) ? 'walkable' : 'blocked',
                isLand(col, row) ? 'land' : 'water',
            ].filter(Boolean).join(' · ');

            el.textContent =
                `world  x ${x.toFixed(2)}  z ${z.toFixed(2)}\n` +
                `tile   col ${col}  row ${row}\n` +
                flags;
        };

        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [visible]);

    if (!visible) return null;

    return (
        <div className="absolute left-3 bottom-40 z-30 pointer-events-none">
            <div
                ref={boxRef}
                className="rounded-lg bg-black/80 border border-lime-400/50 px-3 py-2 font-mono text-[11px] leading-relaxed text-lime-300 whitespace-pre tabular-nums shadow-xl"
            />
            <p className="mt-1 text-[9px] font-mono text-lime-400/60">F3 to hide</p>
        </div>
    );
}
