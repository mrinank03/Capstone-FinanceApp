/**
 * Gigs — the side-jobs app. Phone only: the Job Centre is for collecting the
 * monthly salary (PaydayPanel), which reuses the same jobs via launchJob().
 *
 * Listing → brief → shift → payslip. Only employers the player has unlocked are
 * listed; a single line says when the next ones arrive. The server owns the
 * round, the timer and the score — this component only shows them.
 *
 * Two kinds of job leave the phone:
 *  - location jobs (the Café) send the player to a building, where the same
 *    game opens full screen (ActiveJobHUD);
 *  - in-world jobs (the dog walk) are played out in the 3D city.
 */

import { useCallback, useEffect, useState } from 'react';
import { Clock, ChevronLeft, Briefcase, MapPin } from 'lucide-react';
import { api, formatCoins } from '../../services/api';
import { useGameStore } from '../../stores/game';
import { useOverlayStore } from '../../stores/overlay';
import { useActiveJobStore, CLOSE_PHONE_EVENT, type ActiveJobListing, type RouteStop } from '../../stores/activeJob';
import { GAMES } from './JobGames';
import SalaryComplete, { type SalaryResult } from './SalaryComplete';

export interface JobListing extends ActiveJobListing {
    minLevel: number;
    blurb: string;
    stats: { shifts: number; bestTier: string; earned: number };
}

interface JobsData {
    shiftsPerMonth: number;
    shiftsLeft: number;
    daysUntilReset: number;
    nextUnlockLevel: number | null;
    jobs: JobListing[];
}

export interface Payslip {
    fraction: number;
    scoreLabel: string;
    notes: string[];
    tier: 'gold' | 'silver' | 'bronze' | 'none';
    gross: number;
    speedBonus: number;
    tax: number;
    /** Contract penalty or unpaid debt, charged on top of tax. */
    penalty?: number;
    net: number;
    late: boolean;
    abandoned?: boolean;
    xp: number;
    elapsedSec: number;
    lesson: string;
    /** Present when this was the monthly salary shift: what the month paid. */
    salary?: SalaryResult;
}

const TIER_STYLE: Record<string, { label: string; emoji: string; cls: string }> = {
    gold: { label: 'Gold', emoji: '🥇', cls: 'text-amber-300' },
    silver: { label: 'Silver', emoji: '🥈', cls: 'text-slate-200' },
    bronze: { label: 'Bronze', emoji: '🥉', cls: 'text-orange-300' },
    none: { label: 'Unpaid', emoji: '😕', cls: 'text-slate-400' },
};

export function errorMessage(e: any) {
    const d = e?.response?.data;
    return (typeof d?.error === 'string' ? d.error : d?.error?.message) ?? d?.message ?? 'Something went wrong.';
}

function leaveForTheCity() {
    window.dispatchEvent(new Event(CLOSE_PHONE_EVENT));
    useOverlayStore.getState().closeOverlay();
}

/**
 * Start a job, as a side gig (salary false) or as the month's salary shift.
 *
 * Gigs keep their phone flow: location jobs send the player to the building,
 * city jobs head out, and one-screen jobs come back as `phone` for the app to
 * show. A salary shift never plays on the phone. It runs full screen where the
 * player stands (the Job Centre), with no walk to the employer; jobs that
 * happen in the city still head out into it.
 */
export async function launchJob(job: ActiveJobListing, salary: boolean): Promise<{ phone?: { runId: string; round: any } }> {
    const store = useActiveJobStore.getState();
    store.setSalary(salary);

    const routeJob = job.kind === 'property_helper' || job.kind === 'photographer';
    const startsInCity = job.kind === 'dog_walker' || routeJob;

    if (job.location || (salary && !startsInCity)) {
        if (salary) store.beginOnsite(job);
        else store.beginTravel(job);
        leaveForTheCity();
        return {};
    }

    const r = await api.post(`/api/jobs/${job.id}/start`, salary ? { purpose: 'salary' } : undefined);
    const d = r.data.data;
    if (job.kind === 'dog_walker') {
        store.beginDogWalk(job, d.runId, d.round);
        leaveForTheCity();
        return {};
    }
    if (routeJob) {
        // Straight out into the city: every tenant / event on the map at once.
        const places = (job.kind === 'property_helper' ? d.round.tenants : d.round.events) as {
            id: string; name?: string; title?: string; emoji?: string; spot: { col: number; row: number; label: string };
        }[];
        const stops: RouteStop[] = places.map((p) => ({
            id: p.id,
            col: p.spot.col,
            row: p.spot.row,
            label: job.kind === 'property_helper' ? p.spot.label : `${p.title} · ${p.spot.label}`,
            emoji: job.kind === 'property_helper' ? '🏠' : p.emoji ?? '📸',
        }));
        store.beginRoute(job, d.runId, d.round, stops, false);
        leaveForTheCity();
        return {};
    }
    // Phone screens, including the Gig Board's booking, which hands over to
    // the city itself once the week is booked.
    return { phone: { runId: d.runId, round: d.round } };
}

// ===========================================
// SHIFT + PAYSLIP (shared with the full-screen view)
// ===========================================

function Timer({ limit, startedAt }: { limit: number; startedAt: number }) {
    const [now, setNow] = useState(Date.now());
    useEffect(() => {
        const t = setInterval(() => setNow(Date.now()), 250);
        return () => clearInterval(t);
    }, []);
    const left = Math.max(0, Math.ceil(limit - (now - startedAt) / 1000));
    const pct = (left / limit) * 100;
    return (
        <div className="mb-3">
            <div className="flex items-center justify-between text-xs mb-1">
                <span className="flex items-center gap-1 text-slate-400"><Clock className="w-3 h-3" /> Time left</span>
                <span className={`font-mono font-bold ${left <= 5 ? 'text-rose-400 animate-pulse' : 'text-white'}`}>{left > 0 ? `${left}s` : 'Late!'}</span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div className={`h-full transition-all ${left <= 5 ? 'bg-rose-500' : 'bg-sky-400'}`} style={{ width: `${pct}%` }} />
            </div>
        </div>
    );
}

/** One shift being played. Submits and hands the payslip back. */
export function ShiftScreen({ job, runId, round, startedAt, onDone }: {
    job: ActiveJobListing; runId: string; round: any; startedAt: number; onDone: (slip: Payslip) => void;
}) {
    const refreshGameState = useGameStore((s) => s.refreshGameState);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const Game = GAMES[job.kind];

    const step = async (action: Record<string, unknown>) => {
        const r = await api.post(`/api/jobs/runs/${runId}/step`, { action });
        return r.data.data as { reveal: any; done: boolean };
    };

    const submit = async (answers: Record<string, unknown>) => {
        setBusy(true);
        setError(null);
        try {
            const r = await api.post(`/api/jobs/runs/${runId}/submit`, { answers });
            refreshGameState();
            onDone(r.data.data);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    };

    return (
        <div>
            <div className="flex items-center gap-2 mb-3">
                <span className="text-2xl">{job.icon}</span>
                <div>
                    <p className="text-white text-sm font-bold leading-tight">{job.title}</p>
                    <p className="text-[10px] text-slate-500">{job.employer}</p>
                </div>
            </div>
            {job.timeLimit > 0 && <Timer limit={job.timeLimit} startedAt={startedAt} />}
            {error && <p className="mb-3 text-[12px] text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">{error}</p>}
            {Game ? <Game round={round} onSubmit={submit} busy={busy} step={step} runId={runId} job={job} /> : <p className="text-slate-500 text-xs">This job is not available.</p>}
        </div>
    );
}

export function PayslipCard({ job, slip, onClose, closeLabel = 'Back to employers' }: {
    job: ActiveJobListing; slip: Payslip; onClose: () => void; closeLabel?: string;
}) {
    if (slip.salary) return <SalaryComplete result={slip.salary} jobTitle={job.title} onClose={onClose} />;
    // Paid by distance, not by medal.
    const byDistance = job.kind === 'dog_walker';
    const t = TIER_STYLE[slip.tier];
    const heading = byDistance
        ? { emoji: slip.net > 0 ? '🐕' : '😕', label: slip.net > 0 ? 'Walk complete' : 'Walk unfinished', cls: slip.net > 0 ? 'text-amber-300' : 'text-slate-400' }
        : slip.abandoned
            ? { emoji: '🚪', label: 'Shift quit', cls: 'text-slate-300' }
            : { emoji: t.emoji, label: `${t.label} shift`, cls: t.cls };

    return (
        <div className="space-y-3">
            <div className="text-center pt-2">
                <p className="text-5xl">{heading.emoji}</p>
                <p className={`font-display font-extrabold text-xl mt-1 ${heading.cls}`}>{heading.label}</p>
                <p className="text-slate-400 text-xs">{job.employer} · {byDistance ? '' : 'score '}{slip.scoreLabel}{slip.late ? ' · late' : ''}</p>
            </div>

            <div className="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
                <p className="px-3 py-1.5 text-[10px] font-bold text-slate-400 bg-slate-800/60">PAYSLIP</p>
                {[
                    [byDistance ? 'Walk pay' : 'Gross pay', `+${formatCoins(slip.gross)}`, 'text-white'],
                    ...(slip.speedBonus ? [[byDistance ? 'On-time bonus' : 'Speed tip', `+${formatCoins(slip.speedBonus)}`, 'text-emerald-400']] : []),
                    ['Tax (10%)', `−${formatCoins(slip.tax)}`, 'text-rose-400'],
                    ...(slip.penalty ? [['Penalty', `−${formatCoins(slip.penalty)}`, 'text-rose-400']] : []),
                ].map(([label, value, cls]) => (
                    <div key={label} className="flex justify-between px-3 py-1.5 text-[13px] border-b border-slate-800">
                        <span className="text-slate-300">{label}</span><span className={`font-bold tabular-nums ${cls}`}>{value}</span>
                    </div>
                ))}
                <div className="flex justify-between px-3 py-2 text-[14px] bg-emerald-500/10">
                    <span className="text-white font-bold">Take-home</span>
                    <span className={`font-extrabold tabular-nums ${slip.net < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>{slip.net < 0 ? '−' : '+'}{formatCoins(Math.abs(slip.net))}</span>
                </div>
                {slip.late && (
                    <p className="px-3 py-1.5 text-[11px] text-amber-300">
                        {byDistance ? 'Over the time allowance, so no on-time bonus.' : 'Finished after the deadline, so a lower rate was paid.'}
                    </p>
                )}
            </div>

            <div className="rounded-xl bg-slate-900 border border-slate-800 p-3 space-y-1">
                <p className="text-[10px] font-bold text-slate-400 mb-1">HOW IT WENT</p>
                {slip.notes.map((n, i) => (
                    <p key={i} className={`text-[12px] leading-snug ${n.startsWith('✓') ? 'text-emerald-300' : n.startsWith('✗') ? 'text-rose-300' : 'text-slate-300'}`}>{n}</p>
                ))}
            </div>

            <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3">
                <p className="text-[10px] font-bold text-amber-300 mb-0.5">💡 THE MONEY LESSON</p>
                <p className="text-[12px] text-amber-100 leading-snug">{slip.lesson}</p>
            </div>

            {slip.xp > 0 && <p className="text-center text-[11px] text-sky-300">+{slip.xp} XP</p>}

            <button onClick={onClose}
                className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm cursor-pointer">
                {closeLabel}
            </button>
        </div>
    );
}

// ===========================================
// APP
// ===========================================

type View =
    | { name: 'list' }
    | { name: 'brief'; job: JobListing }
    | { name: 'shift'; job: JobListing; runId: string; round: any; startedAt: number }
    | { name: 'payslip'; job: JobListing; slip: Payslip };

export default function JobsApp() {
    const [data, setData] = useState<JobsData | null>(null);
    const [view, setView] = useState<View>({ name: 'list' });
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const active = useActiveJobStore((s) => s.job);
    const activePhase = useActiveJobStore((s) => s.phase);
    const activeRunId = useActiveJobStore((s) => s.runId);
    const { clear, quit } = useActiveJobStore.getState();

    // A phone shift that moved out into the city (the Gig Board, once booked)
    // should not still be on the phone when it is next opened.
    useEffect(() => {
        if (view.name === 'shift' && activeRunId === view.runId) setView({ name: 'list' });
    }, [activeRunId, view]);

    const load = useCallback(() => {
        api.get('/api/jobs')
            .then((r) => setData(r.data.data))
            .catch((e) => setError(errorMessage(e)));
    }, []);
    useEffect(load, [load]);

    const start = async (job: JobListing) => {
        setError(null);

        setBusy(true);
        try {
            const { phone } = await launchJob(job, false);
            if (phone) setView({ name: 'shift', job, runId: phone.runId, round: phone.round, startedAt: Date.now() });
            load();
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    };

    const back = (
        <button onClick={() => { setView({ name: 'list' }); setError(null); }}
            className="flex items-center gap-1 text-xs text-slate-400 hover:text-white mb-3 cursor-pointer">
            <ChevronLeft className="w-3.5 h-3.5" /> All employers
        </button>
    );

    if (view.name === 'shift') {
        return (
            <div className="p-3">
                <ShiftScreen job={view.job} runId={view.runId} round={view.round} startedAt={view.startedAt}
                    onDone={(slip) => { setView({ name: 'payslip', job: view.job, slip }); load(); }} />
            </div>
        );
    }

    if (view.name === 'payslip') {
        return (
            <div className="p-3">
                <PayslipCard job={view.job} slip={view.slip} onClose={() => setView({ name: 'list' })} />
            </div>
        );
    }

    // ---------------- Brief ----------------
    if (view.name === 'brief') {
        const { job } = view;
        const noShifts = (data?.shiftsLeft ?? 0) <= 0;
        const blocked = Boolean(active);
        const label = noShifts
            ? 'No shifts left this month'
            : blocked
                ? 'Finish your current job first'
                : busy
                    ? 'Starting…'
                    : job.location
                        ? `📍 Go to ${job.location.name}`
                        : job.kind === 'dog_walker'
                            ? '🐕 Start the walk (uses 1 shift)'
                            : job.kind === 'gig_board'
                                ? '📋 Open the gig board (uses 1 shift)'
                                : job.inWorld
                                    ? '🌆 Head out (uses 1 shift)'
                                    : 'Start shift (uses 1 shift)';
        return (
            <div className="p-3 space-y-3" data-tutorial="gig-brief">
                {back}
                <div className="rounded-xl p-4 border" style={{ background: `${job.color}1f`, borderColor: `${job.color}66` }}>
                    <div className="flex items-center gap-3">
                        <span className="text-4xl">{job.icon}</span>
                        <div>
                            <p className="text-white font-display font-bold">{job.title}</p>
                            <p className="text-[11px] text-slate-300">{job.employer}</p>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 mt-3 text-[11px]">
                        <span className="text-emerald-300 font-bold">Up to {formatCoins(job.basePay)}</span>
                        <span className="text-slate-300">{job.timeLimit ? `⏱ ${job.timeLimit}s` : job.kind === 'dog_walker' ? '⏱ On-time bonus' : job.inWorld ? '⏱ Timed from the Depot' : '⏱ No timer'}</span>
                        {job.location && <span className="text-sky-300 flex items-center gap-0.5"><MapPin className="w-3 h-3" /> At {job.location.name}</span>}
                        {job.inWorld && <span className="text-sky-300">🌆 In the city</span>}
                    </div>
                </div>
                <div className="rounded-xl bg-slate-900 border border-slate-800 p-3">
                    <p className="text-[10px] font-bold text-slate-400 mb-1">HOW THE JOB WORKS</p>
                    <p className="text-[13px] text-slate-200 leading-snug">{job.brief}</p>
                </div>
                <div className="rounded-xl bg-slate-900 border border-slate-800 p-3 text-[11px] text-slate-400">
                    {job.kind === 'dog_walker'
                        ? '🐕 Paid by distance walked, plus extra cash for finishing on time. 10% tax comes off every payslip.'
                        : job.stepped
                            ? `💰 Pay follows what you actually earn in the shift, up to ${formatCoins(job.basePay)}. Broken commitments cost a penalty. 10% tax comes off every payslip.`
                            : job.kind === 'delivery'
                            ? '🥇 The closer your route is to the shortest one, the higher the pay. Arrive late and the rate drops. 10% tax comes off every payslip.'
                            : '🥇 Gold pays 100% · 🥈 Silver 70% · 🥉 Bronze 40% · 10% tax comes off every payslip.'}
                    {job.location && ' The shift (and one of your shifts) starts when you arrive.'}
                </div>
                {error && <p className="text-[12px] text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">{error}</p>}
                <button onClick={() => start(job)} disabled={busy || noShifts || blocked}
                    className="w-full py-3 rounded-xl font-bold text-sm cursor-pointer disabled:cursor-not-allowed bg-amber-500 hover:bg-amber-400 text-slate-900 disabled:bg-slate-700 disabled:text-slate-400">
                    {label}
                </button>
            </div>
        );
    }

    // ---------------- Listing ----------------
    if (!data) {
        return error ? <p className="p-4 text-center text-rose-300 text-xs">{error}</p> : (
            <div className="flex justify-center py-10">
                <div className="animate-spin rounded-full h-6 w-6 border-2 border-slate-500 border-t-transparent" />
            </div>
        );
    }

    const byLevel = new Map<number, JobListing[]>();
    for (const j of data.jobs) byLevel.set(j.minLevel, [...(byLevel.get(j.minLevel) ?? []), j]);

    return (
        <div className="p-3 space-y-3">
            {active && (
                <div className="rounded-xl bg-sky-500/10 border border-sky-500/40 p-3 flex items-center gap-2">
                    <span className="text-xl">{active.icon}</span>
                    <div className="flex-1 min-w-0">
                        <p className="text-white text-[12px] font-bold">{active.title} in progress</p>
                        <p className="text-[10px] text-slate-400">{activePhase === 'travel' ? `Head to ${active.location?.name}` : 'Follow the marker in the city'}</p>
                    </div>
                    <button onClick={() => { leaveForTheCity(); }} className="text-[11px] font-bold text-sky-300 cursor-pointer">Go</button>
                    <button onClick={activeRunId ? () => { quit(); leaveForTheCity(); } : clear} className="text-[11px] font-bold text-slate-500 hover:text-rose-300 cursor-pointer">Quit</button>
                </div>
            )}

            <div className="rounded-xl bg-gradient-to-br from-amber-500/20 to-slate-900 border border-amber-500/30 p-3">
                <div className="flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-amber-300" />
                    <span className="text-white font-bold text-sm">Shifts this month</span>
                    <span className="ml-auto text-amber-300 font-extrabold tabular-nums">{data.shiftsLeft}/{data.shiftsPerMonth}</span>
                </div>
                <div className="flex gap-1 mt-2">
                    {Array.from({ length: data.shiftsPerMonth }, (_, i) => (
                        <span key={i} className={`h-1.5 flex-1 rounded-full ${i < data.shiftsLeft ? 'bg-amber-400' : 'bg-slate-700'}`} />
                    ))}
                </div>
                <p className="text-[10px] text-slate-400 mt-1.5">Refills in {data.daysUntilReset} in-game day{data.daysUntilReset === 1 ? '' : 's'}.</p>
            </div>

            {[...byLevel.entries()].sort((a, b) => b[0] - a[0]).map(([level, jobs]) => (
                <div key={level}>
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-1.5 px-1">Level {level} employers</p>
                    <div className="space-y-2">
                        {jobs.map((j) => {
                            const best = TIER_STYLE[j.stats.bestTier];
                            return (
                                <button key={j.id} data-tutorial={`gig-${j.id}`} onClick={() => { setError(null); setView({ name: 'brief', job: j }); }}
                                    className="w-full text-left rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-600 p-3 flex items-center gap-3 transition-colors cursor-pointer">
                                    <span className="w-11 h-11 rounded-xl flex items-center justify-center text-2xl shrink-0"
                                        style={{ background: `${j.color}2e`, border: `1.5px solid ${j.color}` }}>{j.icon}</span>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-white text-[13px] font-bold leading-tight">{j.employer}</p>
                                        <p className="text-[11px] text-slate-400 leading-snug">{j.title} · {j.blurb}</p>
                                        <p className="text-[10px] mt-0.5">
                                            <span className="text-emerald-400 font-bold">up to {formatCoins(j.basePay)}</span>
                                            {j.timeLimit > 0 && <span className="text-sky-300"> · ⏱ {j.timeLimit}s</span>}
                                            {j.location && <span className="text-sky-300"> · 📍 {j.location.name.replace(/^the /, '')}</span>}
                                            {j.inWorld && <span className="text-sky-300"> · 🌆 in the city</span>}
                                            {j.stats.shifts > 0 && !j.inWorld && <span className="text-slate-500"> · best {best.emoji}</span>}
                                        </p>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>
            ))}

            {data.nextUnlockLevel !== null && (
                <p className="text-center text-[11px] text-slate-500 py-2">New employers start hiring at Level {data.nextUnlockLevel}.</p>
            )}
        </div>
    );
}
