/**
 * Small building blocks shared by every side-job screen: the phone-sized games
 * (JobGames, SteppedGames) and the full-screen city tasks (CityTasks).
 */

import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { ActiveJobListing } from '../../stores/activeJob';

export interface GameProps {
    round: any;
    onSubmit: (answers: Record<string, unknown>) => void;
    busy: boolean;
    /** Step-based jobs: apply one commitment on the server, get the reveal back. */
    step?: (action: Record<string, unknown>) => Promise<{ reveal: any; done: boolean }>;
    runId?: string;
    job?: ActiveJobListing;
}

export function SubmitButton({ disabled, busy, label = 'Finish shift', onClick, tone = 'amber' }: {
    disabled?: boolean; busy: boolean; label?: string; onClick: () => void; tone?: 'amber' | 'emerald' | 'rose' | 'slate';
}) {
    const colours = {
        amber: 'bg-amber-500 hover:bg-amber-400 text-slate-900',
        emerald: 'bg-emerald-500 hover:bg-emerald-400 text-slate-900',
        rose: 'bg-rose-500 hover:bg-rose-400 text-white',
        slate: 'bg-slate-700 hover:bg-slate-600 text-white',
    }[tone];
    return (
        <button
            onClick={onClick}
            disabled={disabled || busy}
            className={`w-full py-3 rounded-xl font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400 ${colours}`}
        >
            {busy ? 'Working…' : label}
        </button>
    );
}

export function Step({ index, total }: { index: number; total: number }) {
    return (
        <div className="flex gap-1 mb-3">
            {Array.from({ length: total }, (_, i) => (
                <span key={i} className={`h-1 flex-1 rounded-full ${i < index ? 'bg-amber-400' : i === index ? 'bg-amber-200' : 'bg-slate-700'}`} />
            ))}
        </div>
    );
}

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
    return <div className={`rounded-xl bg-slate-900 border border-slate-800 p-3 ${className}`}>{children}</div>;
}

export function Label({ children }: { children: React.ReactNode }) {
    return <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-1">{children}</p>;
}

export function Choice({ selected, onClick, children, tone = 'amber', disabled }: {
    selected: boolean; onClick: () => void; children: React.ReactNode; tone?: 'amber' | 'emerald' | 'rose'; disabled?: boolean;
}) {
    const on = tone === 'emerald' ? 'border-emerald-400 bg-emerald-500/15' : tone === 'rose' ? 'border-rose-400 bg-rose-500/15' : 'border-amber-400 bg-amber-500/15';
    return (
        <button
            onClick={onClick}
            disabled={disabled}
            className={`w-full text-left px-3 py-2 rounded-lg border text-[13px] transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${selected ? `${on} text-white` : 'border-slate-700 bg-slate-800/60 text-slate-300 hover:border-slate-500'}`}
        >
            {children}
        </button>
    );
}

/** − n + control for whole-number quantities. */
export function Counter({ value, onChange, min = 0, max = Infinity }: {
    value: number; onChange: (v: number) => void; min?: number; max?: number;
}) {
    return (
        <div className="flex items-center gap-1 shrink-0">
            <button onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min}
                className="w-7 h-7 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer disabled:opacity-30">
                <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="w-7 text-center text-white font-bold tabular-nums">{value}</span>
            <button onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max}
                className="w-7 h-7 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer disabled:opacity-30">
                <Plus className="w-3.5 h-3.5" />
            </button>
        </div>
    );
}

export function Row({ label, value, tone }: { label: React.ReactNode; value: React.ReactNode; tone?: 'pos' | 'neg' | 'muted' }) {
    const cls = tone === 'pos' ? 'text-emerald-400' : tone === 'neg' ? 'text-rose-400' : tone === 'muted' ? 'text-slate-400' : 'text-white';
    return (
        <div className="flex justify-between gap-3 text-[12px] py-0.5">
            <span className="text-slate-400">{label}</span>
            <span className={`font-bold tabular-nums ${cls}`}>{value}</span>
        </div>
    );
}

export function ErrorNote({ error }: { error: string | null }) {
    if (!error) return null;
    return <p className="text-[12px] text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">{error}</p>;
}

/** One-item-at-a-time flow used by most jobs. */
export function useStepper<T>(count: number, initial: T) {
    const [index, setIndex] = useState(0);
    const [values, setValues] = useState<T[]>(() => Array.from({ length: count }, () => initial));
    const set = (v: T) => setValues((prev) => prev.map((x, i) => (i === index ? v : x)));
    return { index, setIndex, values, set, value: values[index], last: index === count - 1 };
}

/** Wraps a step call with busy/error state, for the step-based games. */
export function useStepCall(step: GameProps['step']) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const run = async (action: Record<string, unknown>) => {
        if (!step) throw new Error('This job has no steps');
        setBusy(true);
        setError(null);
        try {
            return await step(action);
        } catch (e: any) {
            const d = e?.response?.data;
            setError((typeof d?.error === 'string' ? d.error : d?.message) ?? 'Something went wrong.');
            return null;
        } finally {
            setBusy(false);
        }
    };
    return { run, busy, error };
}

/** The income-tax bands, with the one an amount falls in highlighted. */
export function SlabTable({ slabs, highlight, format }: {
    slabs: { from: number; to: number | null; rate: number }[]; highlight?: number[]; format: (c: number) => string;
}) {
    return (
        <div className="rounded-lg border border-slate-800 overflow-hidden text-[11px]">
            {slabs.map((s) => {
                const hit = highlight?.some((h) => h >= s.from && (s.to === null || h < s.to));
                return (
                    <div key={s.from} className={`flex justify-between px-2 py-1 ${hit ? 'bg-amber-500/15 text-amber-200' : 'text-slate-400'}`}>
                        <span>{format(s.from)} – {s.to === null ? 'and above' : format(s.to)}</span>
                        <span className="font-bold">{Math.round(s.rate * 100)}%</span>
                    </div>
                );
            })}
        </div>
    );
}
