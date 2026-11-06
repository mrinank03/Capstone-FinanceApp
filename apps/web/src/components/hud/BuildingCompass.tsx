/**
 * Building compass — a persistent strip of destination markers across the top of
 * the screen. Each marker slides horizontally to sit above its building and
 * carries an arrow pointing toward it, so every destination is locatable at a
 * glance without a teleport list.
 *
 * The 3D scene republishes bearings every frame (BuildingMarkerTracker). Reading
 * that through React state at 60fps would re-render the whole strip, so this
 * polls on an interval and writes positions straight to the DOM instead; only
 * lock state, which changes rarely, goes through React.
 */

import { useEffect, useRef } from 'react';
import { Lock } from 'lucide-react';
import { useGameStore } from '../../stores/game';
import { useNavigationStore } from '../../stores/navigation';
import { BUILDING_CONFIG } from '../../game3d/config';
import { buildingMarkers } from '../../game3d/buildingMarkers';
import { onHudFrame } from '../../game3d/hudLoop';

const INTERACTIVE = BUILDING_CONFIG.filter((b) => b.type === 'interactive');

// The strip is inset from the window edges so a marker pinned hard left/right
// still shows its full pill rather than being clipped.
const EDGE_INSET_PX = 56;
const PILL_GAP_PX = 4;

export default function BuildingCompass() {
    const { gameState } = useGameStore();
    const hiddenMarkers = useNavigationStore((s) => s.hiddenMarkers);
    const level = gameState?.level ?? 1;
    const nodeRefs = useRef<Record<string, HTMLDivElement | null>>({});

    // Filtered by the Navigation panel in the right rail.
    const shown = INTERACTIVE.filter((b) => !hiddenMarkers.includes(b.id));

    useEffect(() => onHudFrame(() => {
        const width = window.innerWidth;
        const usable = width - EDGE_INSET_PX * 2;
        const pills: { node: HTMLDivElement; x: number; width: number }[] = [];

        for (const m of buildingMarkers.list) {
            const node = nodeRefs.current[m.id];
            if (!node) continue;

            // Off-screen destinations dim and pin to the edge; on-screen ones
            // read at full strength directly above the building.
            node.style.opacity = m.onScreen ? '1' : '0.55';

            const arrow = node.querySelector<HTMLElement>('[data-arrow]');
            if (arrow) arrow.style.transform = `rotate(${m.bearing}rad)`;

            const dist = node.querySelector<HTMLElement>('[data-dist]');
            if (dist) dist.textContent = `${Math.round(m.distance)}m`;

            pills.push({ node, x: EDGE_INSET_PX + m.screenX * usable, width: node.offsetWidth });
        }

        // Every off-screen marker pins to the same edge, so spread the row out:
        // push right past each neighbour, then back in from the right edge.
        pills.sort((a, b) => a.x - b.x);
        for (let i = 1; i < pills.length; i++) {
            const prev = pills[i - 1], pill = pills[i];
            pill.x = Math.max(pill.x, prev.x + (prev.width + pill.width) / 2 + PILL_GAP_PX);
        }
        for (let i = pills.length - 1; i >= 0; i--) {
            const next = pills[i + 1], pill = pills[i];
            const max = next ? next.x - (next.width + pill.width) / 2 - PILL_GAP_PX : width - EDGE_INSET_PX;
            pill.x = Math.min(pill.x, max);
        }
        for (const pill of pills) pill.node.style.transform = `translate(-50%, 0) translateX(${pill.x}px)`;
    }), []);

    return (
        <div className="absolute top-[5.25rem] left-0 right-0 h-8 z-20 pointer-events-none">
            {shown.map((b) => {
                const locked = (b.minLevel ?? 1) > level;
                return (
                    <div
                        key={b.id}
                        // Drop the key entirely on unmount (rather than leaving a
                        // null) so hiding a marker doesn't leave a dead entry the
                        // animation loop keeps skipping over.
                        ref={(el) => {
                            if (el) nodeRefs.current[b.id] = el;
                            else delete nodeRefs.current[b.id];
                        }}
                        className="absolute top-0 left-0 flex flex-col items-center gap-0.5 transition-opacity duration-200"
                        style={{ willChange: 'transform' }}
                    >
                        {/* Purely an indicator — you walk to buildings now, so this
                            deliberately isn't a shortcut that moves the player. */}
                        <div
                            className="flex items-center gap-1.5 px-2 py-1 rounded-full border shadow-lg backdrop-blur-sm whitespace-nowrap"
                            style={{
                                background: locked ? 'rgba(51,65,85,0.85)' : 'rgba(15,23,42,0.85)',
                                borderColor: locked ? '#64748b' : b.color,
                            }}
                        >
                            {locked ? (
                                <Lock className="w-3 h-3 text-slate-300 shrink-0" />
                            ) : (
                                <span
                                    data-arrow
                                    className="text-[10px] leading-none shrink-0"
                                    style={{ color: b.color, willChange: 'transform' }}
                                >
                                    ▲
                                </span>
                            )}
                            <span
                                className="text-[10px] font-bold"
                                style={{ color: locked ? '#cbd5e1' : 'white' }}
                            >
                                {b.name}
                            </span>
                            <span data-dist className="text-[9px] font-semibold text-slate-400" />
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
