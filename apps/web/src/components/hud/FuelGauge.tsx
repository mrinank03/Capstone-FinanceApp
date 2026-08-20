/**
 * Fuel gauge for the equipped vehicle.
 *
 * Only shown while a vehicle is equipped — the gauge means nothing on foot.
 * Polls game3d/fuelState.ts on a rAF loop and writes straight into the DOM
 * rather than through React state, the same reasoning the old FPS monitor
 * used: the tank drains every frame while driving, and a readout that
 * re-rendered the HUD that often would cost more than it's worth.
 */

import { useEffect, useRef } from 'react';
import { Fuel } from 'lucide-react';
import { fuelState, FUEL_MAX } from '../../game3d/fuelState';
import { useCustomizationStore } from '../../stores/customization';

export default function FuelGauge() {
    const vehicle = useCustomizationStore((s) => s.vehicle);
    const barRef = useRef<HTMLDivElement>(null);
    const labelRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!vehicle) return;
        let frame = 0;
        const tick = () => {
            frame = requestAnimationFrame(tick);
            const pct = Math.max(0, Math.min(1, fuelState.fuel / FUEL_MAX));
            if (barRef.current) {
                barRef.current.style.width = `${pct * 100}%`;
                barRef.current.style.background =
                    pct > 0.5 ? '#4ade80' : pct > 0.2 ? '#facc15' : '#f87171';
            }
            if (labelRef.current) {
                labelRef.current.textContent = `${Math.round(pct * 100)}%`;
            }
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [vehicle]);

    if (!vehicle) return null;

    return (
        <div className="absolute left-3 bottom-40 z-30 pointer-events-none">
            <div className="rounded-lg bg-slate-900/85 backdrop-blur-md border border-slate-600/40 shadow-xl px-3 py-2 w-40">
                <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-1.5 text-slate-300 text-[11px] font-semibold uppercase tracking-wide">
                        <Fuel size={13} />
                        Fuel
                    </div>
                    <div ref={labelRef} className="font-mono text-[11px] tabular-nums text-slate-300">100%</div>
                </div>
                <div className="h-2 rounded-full bg-slate-700/70 overflow-hidden">
                    <div ref={barRef} className="h-full rounded-full transition-[width]" style={{ width: '100%', background: '#4ade80' }} />
                </div>
            </div>
        </div>
    );
}
