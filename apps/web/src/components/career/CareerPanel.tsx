/**
 * Job Centre: the player's career.
 *
 * Two large tiles:
 *   - Work: collect this month's salary. Once per in-game month. The screen
 *     fades to black and back, then "MONEY CREDITED" (stores/work.ts). Nothing
 *     to play.
 *   - Job listings: every career job (packages/shared/src/careers.ts), two more
 *     each level. Compare them and switch to any open one. A switch starts
 *     next month; this month is still paid by the current job.
 *
 * Side gigs are not here. They are the phone's Gigs app.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Briefcase, ChevronLeft, Clock, Car, Gift, Lock, CheckCircle2, ListChecks } from 'lucide-react';
import { api, formatCoins } from '../../services/api';
import { useGameStore } from '../../stores/game';
import { useWorkStore } from '../../stores/work';

interface Payslip { gross: number; tax: number; net: number }

interface CareerJobView {
    id: string;
    level: number;
    title: string;
    employer: string;
    icon: string;
    color: string;
    salary: number;
    hoursPerWeek: number;
    commuteMin: number;
    perk: string;
    blurb: string;
    open: boolean;
    payslip: Payslip;
}

interface CareerData {
    currentJobId: string;
    /** Job switched to, starting next month. */
    nextJobId: string | null;
    month: number;
    paid: boolean;
    daysLeft: number;
    payslip: Payslip;
    financeLevel: number;
    jobs: CareerJobView[];
}

type SortKey = 'level' | 'pay' | 'hourly';

/** Take-home per hour worked, using 52 weeks / 12 months. */
const perHour = (j: CareerJobView) => j.payslip.net / (j.hoursPerWeek * (52 / 12));

function errorText(e: any) {
    const d = e?.response?.data;
    return (typeof d?.error === 'string' ? d.error : d?.error?.message) ?? 'Something went wrong.';
}

export default function CareerPanel() {
    const [data, setData] = useState<CareerData | null>(null);
    const [view, setView] = useState<'home' | 'listings'>('home');
    const [sort, setSort] = useState<SortKey>('level');
    const [busy, setBusy] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const working = useWorkStore((s) => s.phase !== 'idle');

    const load = useCallback(() => {
        api.get('/api/career')
            .then((r) => setData(r.data.data))
            .catch((e) => setError(errorText(e)));
    }, []);
    useEffect(load, [load]);

    const current = data?.jobs.find((j) => j.id === data.currentJobId);

    const sorted = useMemo(() => {
        if (!data) return [];
        const jobs = [...data.jobs];
        if (sort === 'pay') jobs.sort((a, b) => b.payslip.net - a.payslip.net);
        else if (sort === 'hourly') jobs.sort((a, b) => perHour(b) - perHour(a));
        else jobs.sort((a, b) => a.level - b.level || b.salary - a.salary);
        // Open jobs first, so the ones you can take are on top.
        return jobs.sort((a, b) => Number(b.open) - Number(a.open));
    }, [data, sort]);

    const take = async (job: CareerJobView) => {
        setBusy(job.id);
        setError(null);
        try {
            await api.post('/api/career/switch', { jobId: job.id });
            void useGameStore.getState().refreshGameState();
            load();
        } catch (e) {
            setError(errorText(e));
        } finally {
            setBusy(null);
        }
    };

    if (!data || !current) {
        return <div className="p-6 text-center text-sm text-slate-400">{error ?? 'Loading…'}</div>;
    }

    // ---------------- Job listings ----------------
    if (view === 'listings') {
        return (
            <div className="p-4 space-y-3">
                <button onClick={() => setView('home')} className="flex items-center gap-1 text-xs text-slate-400 hover:text-white cursor-pointer">
                    <ChevronLeft className="w-3.5 h-3.5" /> Job Centre
                </button>
                <div className="flex items-center justify-between gap-2">
                    <p className="font-display font-extrabold text-white text-lg">Job listings</p>
                    <div className="flex gap-1 text-[11px]">
                        {([['level', 'Level'], ['pay', 'Take-home'], ['hourly', 'Per hour']] as [SortKey, string][]).map(([k, label]) => (
                            <button key={k} onClick={() => setSort(k)}
                                className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${sort === k ? 'bg-amber-400 text-slate-900' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}>
                                {label}
                            </button>
                        ))}
                    </div>
                </div>
                <p className="text-[11px] text-slate-400">
                    Two new jobs open at every level, and the old ones stay. A new job starts next month — this month is still paid by your current job.
                </p>
                {error && <p className="text-[12px] text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">{error}</p>}

                <div className="space-y-2 max-h-[55vh] overflow-y-auto pr-1">
                    {sorted.map((j) => {
                        const isCurrent = j.id === data.currentJobId;
                        const isNext = j.id === data.nextJobId;
                        const diff = j.payslip.net - current.payslip.net;
                        return (
                            <div key={j.id}
                                className={`rounded-xl border p-3 ${j.open ? '' : 'opacity-50'}`}
                                style={{ background: `${j.color}14`, borderColor: isCurrent ? '#fbbf24' : isNext ? '#38bdf8' : `${j.color}55` }}>
                                <div className="flex items-start gap-3">
                                    <span className="text-2xl leading-none mt-0.5">{j.icon}</span>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <p className="text-white text-sm font-bold">{j.title}</p>
                                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">L{j.level}</span>
                                            {isCurrent && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-400 text-slate-900">CURRENT</span>}
                                            {isNext && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-400 text-slate-900">STARTS MONTH {data.month + 1}</span>}
                                        </div>
                                        <p className="text-[11px] text-slate-400">{j.employer} · {j.blurb}</p>
                                        <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
                                            <div className="rounded-md bg-slate-900/70 py-1">
                                                <p className="text-[9px] text-slate-500">Gross / mo</p>
                                                <p className="text-[12px] font-bold text-white tabular-nums">{formatCoins(j.salary)}</p>
                                            </div>
                                            <div className="rounded-md bg-slate-900/70 py-1">
                                                <p className="text-[9px] text-slate-500">Take-home</p>
                                                <p className="text-[12px] font-bold text-emerald-400 tabular-nums">{formatCoins(j.payslip.net)}</p>
                                            </div>
                                            <div className="rounded-md bg-slate-900/70 py-1">
                                                <p className="text-[9px] text-slate-500">Per hour</p>
                                                <p className="text-[12px] font-bold text-sky-300 tabular-nums">{formatCoins(Math.round(perHour(j)))}</p>
                                            </div>
                                        </div>
                                        <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-slate-400">
                                            <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{j.hoursPerWeek} h/week</span>
                                            <span className="flex items-center gap-1"><Car className="w-3 h-3" />{j.commuteMin ? `${j.commuteMin} min commute` : 'Work from home'}</span>
                                            <span className="flex items-center gap-1"><Gift className="w-3 h-3" />{j.perk}</span>
                                        </div>
                                    </div>
                                    <div className="shrink-0 text-right">
                                        {!isCurrent && j.open && (
                                            <p className={`text-[10px] font-bold mb-1 tabular-nums ${diff >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                                {diff >= 0 ? '+' : '−'}{formatCoins(Math.abs(diff))}/mo
                                            </p>
                                        )}
                                        {isCurrent ? (
                                            data.nextJobId ? (
                                                <button onClick={() => take(j)} disabled={Boolean(busy)}
                                                    className="px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50">
                                                    {busy === j.id ? '…' : 'Stay here'}
                                                </button>
                                            ) : <CheckCircle2 className="w-5 h-5 text-amber-300 ml-auto" />
                                        ) : isNext ? (
                                            <span className="text-[10px] font-bold text-sky-300">Next month</span>
                                        ) : j.open ? (
                                            <button onClick={() => take(j)} disabled={Boolean(busy)}
                                                className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-900 text-[11px] font-extrabold cursor-pointer disabled:opacity-50">
                                                {busy === j.id ? '…' : 'Switch next month'}
                                            </button>
                                        ) : (
                                            <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400"><Lock className="w-3 h-3" />Level {j.level}</span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    }

    // ---------------- Home: two big tiles ----------------
    const openCount = data.jobs.filter((j) => j.open).length;
    const nextJob = data.nextJobId ? data.jobs.find((j) => j.id === data.nextJobId) : undefined;

    return (
        <div className="p-4 space-y-4">
            <div className="flex items-center gap-3 rounded-xl bg-slate-900/70 border border-slate-800 px-3 py-2">
                <span className="text-2xl">{current.icon}</span>
                <div className="flex-1 min-w-0">
                    <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold">Your job</p>
                    <p className="text-white text-sm font-bold truncate">{current.title} · {current.employer}</p>
                </div>
                <p className="text-emerald-400 text-sm font-bold tabular-nums">{formatCoins(data.payslip.net)}<span className="text-slate-500 text-[10px]">/mo</span></p>
            </div>
            {nextJob && (
                <p className="-mt-2 text-[11px] text-sky-300 text-center">
                    Starting month {data.month + 1}: {nextJob.icon} {nextJob.title} · {formatCoins(nextJob.payslip.net)}/mo take-home
                </p>
            )}

            <div className="grid grid-cols-2 gap-3">
                {/* WORK */}
                <button
                    onClick={() => void useWorkStore.getState().work()}
                    disabled={data.paid || working}
                    className={`aspect-square rounded-2xl border-2 flex flex-col items-center justify-center gap-2 p-3 text-center transition-all cursor-pointer disabled:cursor-not-allowed ${
                        data.paid
                            ? 'bg-slate-900/60 border-slate-700'
                            : 'bg-gradient-to-b from-amber-400/25 to-amber-600/10 border-amber-400/70 hover:scale-[1.03] hover:border-amber-300'
                    }`}
                >
                    {data.paid ? <CheckCircle2 className="w-12 h-12 text-emerald-400" /> : <Briefcase className="w-12 h-12 text-amber-300" />}
                    <p className="font-display font-black text-white text-xl">Work</p>
                    <p className={`text-[11px] leading-snug ${data.paid ? 'text-slate-400' : 'text-amber-200'}`}>
                        {data.paid
                            ? `Done for month ${data.month}. Back in ${data.daysLeft} day${data.daysLeft === 1 ? '' : 's'}.`
                            : `Collect ${formatCoins(data.payslip.net)} · ${data.daysLeft} day${data.daysLeft === 1 ? '' : 's'} left`}
                    </p>
                </button>

                {/* JOB LISTINGS */}
                <button
                    onClick={() => setView('listings')}
                    className="aspect-square rounded-2xl border-2 bg-gradient-to-b from-sky-400/20 to-sky-600/10 border-sky-400/60 flex flex-col items-center justify-center gap-2 p-3 text-center transition-all cursor-pointer hover:scale-[1.03] hover:border-sky-300"
                >
                    <ListChecks className="w-12 h-12 text-sky-300" />
                    <p className="font-display font-black text-white text-xl">Job listings</p>
                    <p className="text-[11px] text-sky-200 leading-snug">{openCount} open job{openCount === 1 ? '' : 's'} · compare & switch</p>
                </button>
            </div>

            <div className="rounded-xl bg-slate-900/70 border border-slate-800 overflow-hidden">
                <p className="px-3 py-1.5 text-[10px] font-bold text-slate-400 bg-slate-800/60">THIS MONTH'S PAYSLIP</p>
                {[
                    ['Gross salary', `+${formatCoins(data.payslip.gross)}`, 'text-white'],
                    ['Income tax', `−${formatCoins(data.payslip.tax)}`, 'text-rose-400'],
                    ['Take-home', `+${formatCoins(data.payslip.net)}`, 'text-emerald-400'],
                ].map(([label, value, cls]) => (
                    <div key={label} className="flex justify-between px-3 py-1.5 text-[13px] border-b border-slate-800 last:border-0">
                        <span className="text-slate-300">{label}</span><span className={`font-bold tabular-nums ${cls}`}>{value}</span>
                    </div>
                ))}
            </div>

            {!data.paid && <p className="text-[11px] text-slate-400 text-center">Work once each month to get paid. Miss a month and that salary is gone.</p>}
            <p className="text-[11px] text-slate-500 text-center">Want extra money? Side gigs are in the Gigs app on your phone.</p>
        </div>
    );
}
