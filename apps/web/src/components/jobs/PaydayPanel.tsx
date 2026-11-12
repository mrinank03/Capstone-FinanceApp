/**
 * Job Centre: salary day.
 *
 * Salary is not paid automatically. Once per in-game month the player comes
 * here, picks any unlocked job and works one shift of it, full screen. Finishing
 * it brings up the "JOB COMPLETED" screen and credits the month's salary, net
 * of income tax. A month not collected before it ends is lost.
 *
 * Side gigs (extra money, with their own pay) live only in the phone's Gigs
 * app. This panel never shows them.
 */

import { useCallback, useEffect, useState } from 'react';
import { Briefcase, CheckCircle2, CalendarClock } from 'lucide-react';
import { api, formatCoins } from '../../services/api';
import { useActiveJobStore, type ActiveJobListing } from '../../stores/activeJob';
import { errorMessage, launchJob } from './JobsApp';

interface PaydayData {
    simMonth: number;
    paid: boolean;
    daysLeft: number;
    payslip: { gross: number; tax: number; net: number };
    jobs: (ActiveJobListing & { minLevel: number; blurb: string })[];
}

export default function PaydayPanel() {
    const [data, setData] = useState<PaydayData | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState<string | null>(null);
    const activeJob = useActiveJobStore((s) => s.job);

    const load = useCallback(() => {
        api.get('/api/jobs/payday')
            .then((r) => setData(r.data.data))
            .catch((e) => setError(errorMessage(e)));
    }, []);
    useEffect(load, [load]);

    const work = async (job: PaydayData['jobs'][number]) => {
        setError(null);
        setBusy(job.id);
        try {
            await launchJob(job, true);
        } catch (e) {
            setError(errorMessage(e));
            useActiveJobStore.getState().clear();
        } finally {
            setBusy(null);
        }
    };

    if (!data) {
        return (
            <div className="p-6 text-center text-sm text-slate-400">
                {error ?? 'Loading…'}
            </div>
        );
    }

    const month = data.simMonth + 1;

    return (
        <div className="p-4 space-y-4">
            {/* This month's salary */}
            <div className={`rounded-2xl border p-4 ${data.paid ? 'bg-emerald-500/10 border-emerald-500/40' : 'bg-amber-500/10 border-amber-500/40'}`}>
                <div className="flex items-center gap-2">
                    {data.paid ? <CheckCircle2 className="w-5 h-5 text-emerald-400" /> : <CalendarClock className="w-5 h-5 text-amber-300" />}
                    <p className="font-display font-extrabold text-white">
                        {data.paid ? `Month ${month}: salary collected` : `Month ${month}: salary waiting`}
                    </p>
                </div>
                <p className="text-[12px] text-slate-300 mt-1">
                    {data.paid
                        ? `Come back next month (in ${data.daysLeft} day${data.daysLeft === 1 ? '' : 's'}) for the next one.`
                        : `Work one shift of any job below to collect it. ${data.daysLeft} day${data.daysLeft === 1 ? '' : 's'} left. Miss it and this month's pay is gone.`}
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-slate-900/70 py-1.5">
                        <p className="text-[10px] text-slate-400">Gross</p>
                        <p className="text-sm font-bold text-white tabular-nums">{formatCoins(data.payslip.gross)}</p>
                    </div>
                    <div className="rounded-lg bg-slate-900/70 py-1.5">
                        <p className="text-[10px] text-slate-400">Income tax</p>
                        <p className="text-sm font-bold text-rose-400 tabular-nums">−{formatCoins(data.payslip.tax)}</p>
                    </div>
                    <div className="rounded-lg bg-slate-900/70 py-1.5">
                        <p className="text-[10px] text-slate-400">Take-home</p>
                        <p className="text-sm font-bold text-emerald-400 tabular-nums">{formatCoins(data.payslip.net)}</p>
                    </div>
                </div>
            </div>

            {error && <p className="text-[12px] text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">{error}</p>}

            {!data.paid && (
                <div>
                    <p className="text-[11px] font-bold tracking-widest text-slate-400 uppercase mb-2">Pick today's work</p>
                    <div className="space-y-2">
                        {data.jobs.map((job) => (
                            <button
                                key={job.id}
                                onClick={() => work(job)}
                                disabled={Boolean(busy) || Boolean(activeJob)}
                                className="w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:brightness-110"
                                style={{ background: `${job.color}1a`, borderColor: `${job.color}55` }}
                            >
                                <span className="text-2xl">{job.icon}</span>
                                <span className="flex-1 min-w-0">
                                    <span className="block text-white text-sm font-bold">{job.title}</span>
                                    <span className="block text-[11px] text-slate-400 truncate">{job.employer} · {job.blurb}</span>
                                </span>
                                <span className="flex items-center gap-1 text-[11px] font-bold text-amber-300 shrink-0">
                                    <Briefcase className="w-3.5 h-3.5" /> {busy === job.id ? 'Starting…' : 'Work'}
                                </span>
                            </button>
                        ))}
                    </div>
                    {activeJob && <p className="mt-2 text-[11px] text-slate-400">Finish the job you're on first.</p>}
                </div>
            )}

            <p className="text-[11px] text-slate-500 text-center">Want extra money? Side gigs are in the Gigs app on your phone.</p>
        </div>
    );
}
