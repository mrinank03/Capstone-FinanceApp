/**
 * Mini-map — a top-down plan of the island showing where the player is.
 *
 * Drawn to a canvas rather than built from DOM nodes: the island is ~1600 tiles,
 * and one <div> per tile would be a lot of layout for something this small. The
 * terrain, roads and buildings never move, so they are painted once to an
 * offscreen canvas and blitted each frame; only the player marker is redrawn.
 *
 * Position comes from the same playerPosition singleton the 3D scene writes to,
 * so the marker stays in step with the world without React re-rendering.
 */

import { useEffect, useRef } from 'react';
import { X, Navigation } from 'lucide-react';
import {
    MAP_W, MAP_H, ROAD_CONFIG, BUILDING_CONFIG, isLand, worldToGrid,
} from '../../game3d/config';
import { playerPosition } from '../../game3d/playerPosition';

const SIZE = 260;           // on-screen size of the map, px
const PX = SIZE / MAP_W;    // pixels per tile

const COL_WATER = '#1d4f6b';
const COL_LAND = '#4a7c3f';
const COL_ROAD = '#5b6570';
const COL_BUILDING = '#cbd5e1';
const COL_INTERACTIVE = '#f59e0b';

export default function MiniMap({ onClose }: { onClose: () => void }) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const baseRef = useRef<HTMLCanvasElement | null>(null);

    // Paint the static layers once.
    useEffect(() => {
        const base = document.createElement('canvas');
        base.width = MAP_W * PX;
        base.height = MAP_H * PX;
        const b = base.getContext('2d');
        if (!b) return;

        // Terrain
        for (let c = 0; c < MAP_W; c++) {
            for (let r = 0; r < MAP_H; r++) {
                b.fillStyle = isLand(c, r) ? COL_LAND : COL_WATER;
                b.fillRect(c * PX, r * PX, PX, PX);
            }
        }
        // Roads
        b.fillStyle = COL_ROAD;
        for (const t of ROAD_CONFIG) b.fillRect(t.col * PX, t.row * PX, PX, PX);

        // Buildings — interactive ones highlighted, since those are destinations.
        for (const bd of BUILDING_CONFIG) {
            b.fillStyle = bd.type === 'interactive' ? COL_INTERACTIVE : COL_BUILDING;
            const s = PX * 1.6;
            b.fillRect(bd.col * PX - (s - PX) / 2, bd.row * PX - (s - PX) / 2, s, s);
        }

        baseRef.current = base;
    }, []);

    // Blit the base and draw the player each frame.
    useEffect(() => {
        let raf = 0;
        const tick = () => {
            const canvas = canvasRef.current;
            const base = baseRef.current;
            if (canvas && base) {
                const ctx = canvas.getContext('2d');
                if (ctx) {
                    ctx.clearRect(0, 0, canvas.width, canvas.height);
                    ctx.drawImage(base, 0, 0);

                    const [pc, pr] = worldToGrid(playerPosition.x, playerPosition.z);
                    const cx = (pc + 0.5) * PX;
                    const cy = (pr + 0.5) * PX;

                    // Halo so the dot stays visible over any terrain colour
                    ctx.beginPath();
                    ctx.arc(cx, cy, PX * 2.2, 0, Math.PI * 2);
                    ctx.fillStyle = 'rgba(56,189,248,0.25)';
                    ctx.fill();

                    ctx.beginPath();
                    ctx.arc(cx, cy, Math.max(2.5, PX * 0.9), 0, Math.PI * 2);
                    ctx.fillStyle = '#38bdf8';
                    ctx.fill();
                    ctx.lineWidth = 1.5;
                    ctx.strokeStyle = 'white';
                    ctx.stroke();
                }
            }
            raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, []);

    return (
        <div className="absolute inset-0 z-30 flex items-center justify-center pointer-events-auto">
            {/* Click-away backdrop */}
            <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />

            <div className="relative rounded-2xl bg-slate-900/95 border border-slate-600/50 shadow-2xl p-4">
                <div className="flex items-center justify-between mb-3">
                    <h3 className="flex items-center gap-1.5 text-sm font-bold text-white">
                        <Navigation className="w-4 h-4 text-sky-300" /> City Map
                    </h3>
                    <button
                        onClick={onClose}
                        className="text-slate-400 hover:text-white cursor-pointer"
                        title="Close"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <canvas
                    ref={canvasRef}
                    width={MAP_W * PX}
                    height={MAP_H * PX}
                    className="rounded-lg block"
                    style={{ imageRendering: 'pixelated' }}
                />

                <div className="flex items-center gap-3 mt-3 text-[10px] text-slate-400">
                    <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-sky-400" /> You
                    </span>
                    <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-sm" style={{ background: COL_INTERACTIVE }} /> Places to visit
                    </span>
                    <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-sm" style={{ background: COL_ROAD }} /> Roads
                    </span>
                </div>
            </div>
        </div>
    );
}
