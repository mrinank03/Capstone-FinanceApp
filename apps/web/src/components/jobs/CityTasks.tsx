/**
 * What happens when the player reaches a stop in the city, and the screens that
 * close a city job:
 *
 *   Express Courier   ContractPicker      (at the Depot, before the clock starts)
 *   Gig Board         GigTask, GigOffer   (at each gig; the mid-week surprise)
 *   Property          TenantVisit → PropertyStatement
 *   Photographer      PhotoShoot → PhotoWrapup
 *
 * Steps go to the server as they happen; wrap-up screens hand their answers to
 * the payslip screen (ActiveJobHUD) through the store, which submits them.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { api, formatCoins } from '../../services/api';
import { useActiveJobStore, type RouteStop } from '../../stores/activeJob';
import { Card, Choice, ErrorNote, Label, Row, SlabTable, Step, SubmitButton } from './ui';

function messageOf(e: any): string {
    const d = e?.response?.data;
    return (typeof d?.error === 'string' ? d.error : d?.message) ?? 'Something went wrong.';
}

async function stepRun(runId: string, action: Record<string, unknown>): Promise<{ reveal: any; done: boolean }> {
    const r = await api.post(`/api/jobs/runs/${runId}/step`, { action });
    return r.data.data;
}

function useStep() {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const call = async (action: Record<string, unknown>) => {
        const runId = useActiveJobStore.getState().runId;
        if (!runId) return null;
        setBusy(true);
        setError(null);
        try {
            return await stepRun(runId, action);
        } catch (e) {
            setError(messageOf(e));
            return null;
        } finally {
            setBusy(false);
        }
    };
    return { call, busy, error };
}

function Header({ emoji, kicker, title }: { emoji: string; kicker: string; title: string }) {
    return (
        <div className="text-center mb-4">
            <p className="text-5xl">{emoji}</p>
            <p className="text-[11px] font-bold tracking-widest text-amber-300 uppercase mt-1">{kicker}</p>
            <p className="text-white font-display font-extrabold text-xl">{title}</p>
        </div>
    );
}

// =====================================================================
// EXPRESS COURIER — pick a contract at the Depot
// =====================================================================

type Contract = { id: string; label: string; allowance: number; pay: number };

export function ContractPicker({ round, runId, onSigned }: { round: any; runId: string; onSigned: (c: Contract) => void }) {
    const contracts = round.contracts as Contract[];
    const [pick, setPick] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const sign = async () => {
        if (!pick) return;
        setBusy(true);
        setError(null);
        try {
            const out = await stepRun(runId, { type: 'contract', id: pick });
            onSigned(out.reveal.contract);
        } catch (e) {
            setError(messageOf(e));
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="space-y-3">
            <Header emoji="🚀" kicker="QuickDrop Express" title="Pick your contract" />
            <p className="text-[12px] text-slate-300 text-center">Four parcels. The clock starts when you sign.</p>
            <div className="space-y-2">
                {contracts.map((c) => (
                    <Choice key={c.id} selected={pick === c.id} onClick={() => setPick(c.id)} tone={c.id === 'rush' ? 'rose' : c.id === 'relaxed' ? 'emerald' : 'amber'}>
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="font-bold">{c.label}</p>
                                <p className="text-[11px] text-slate-400">⏱ {c.allowance} seconds</p>
                            </div>
                            <span className="text-emerald-300 font-extrabold tabular-nums">{formatCoins(c.pay)}</span>
                        </div>
                    </Choice>
                ))}
            </div>
            <Card className="!py-2 text-[11px] text-slate-400 space-y-0.5">
                <p>Late? You get only the plain rate of {formatCoins(round.latePay)}.</p>
                <p>Quit after signing? A {formatCoins(round.breakPenalty)} penalty.</p>
                <p className="text-slate-500">More time, less pay; less time, more pay — like choosing a deposit's term.</p>
            </Card>
            <ErrorNote error={error} />
            <SubmitButton busy={busy} disabled={!pick} label="Sign and grab the parcels" onClick={sign} />
        </div>
    );
}

// =====================================================================
// GIG BOARD — the work at each gig, and the mid-week surprise
// =====================================================================

type Gig = { id: string; day: string; title: string; emoji: string; target: string; filler: string; verb: string; targets: number; spot: { col: number; row: number; label: string }; pay: number };

const gigById = (round: any, extra: Record<string, any>, id: string): Gig | undefined =>
    id === 'offer' ? extra.offer : (round.gigs as Gig[]).find((g) => g.id === id);

export function GigTask({ stopId }: { stopId: string }) {
    const { round, extra, completeStop, setExtra } = useActiveJobStore();
    const gig = gigById(round, extra, stopId)!;
    // Where the jobs-to-do sit in the 3×3 grid: cosmetic, so chosen here.
    const cells = useMemo(() => {
        const idx = [...Array(9).keys()].sort(() => Math.random() - 0.5).slice(0, gig.targets);
        return Array.from({ length: 9 }, (_, i) => idx.includes(i));
    }, [gig.targets]);
    const [cleared, setCleared] = useState<number[]>([]);
    const { call, busy, error } = useStep();
    const left = cells.filter((t, i) => t && !cleared.includes(i)).length;

    const finish = async () => {
        const out = await call({ type: 'gig', id: stopId });
        if (!out) return;
        if (out.reveal.offer) {
            setExtra({ offer: out.reveal.offer });
            completeStop(stopId, 'decision');
        } else {
            completeStop(stopId, out.done ? 'done' : undefined);
        }
    };

    return (
        <div className="space-y-3">
            <Header emoji={gig.emoji} kicker={`${gig.day} · ${gig.spot.label}`} title={gig.title} />
            <p className="text-center text-[13px] text-slate-200">{gig.verb}. <b className="text-amber-300">{left} left</b></p>
            <div className="grid grid-cols-3 gap-2 max-w-[18rem] mx-auto">
                {cells.map((isTarget, i) => {
                    const done = cleared.includes(i);
                    return (
                        <button key={i} disabled={!isTarget || done}
                            onClick={() => setCleared((c) => [...c, i])}
                            className={`aspect-square rounded-2xl text-4xl flex items-center justify-center border-2 transition-all ${isTarget && !done ? 'border-amber-400 bg-amber-500/10 hover:scale-105 cursor-pointer animate-pulse' : done ? 'border-emerald-500/50 bg-emerald-500/10' : 'border-slate-800 bg-slate-900'}`}>
                            {done ? '✅' : isTarget ? gig.target : gig.filler}
                        </button>
                    );
                })}
            </div>
            <ErrorNote error={error} />
            <SubmitButton busy={busy} disabled={left > 0} tone="emerald" label={`Finish the gig (${formatCoins(gig.pay)})`} onClick={finish} />
        </div>
    );
}

export function GigOffer() {
    const { round, extra, route, setRoute, setPhase } = useActiveJobStore();
    const offer = extra.offer as Gig;
    const friday = (round.gigs as Gig[])[2];
    const contract = extra.plan === 'contract';
    const { call, busy, error } = useStep();

    const answer = async (accept: boolean) => {
        const out = await call({ type: 'offer', accept });
        if (!out) return;
        if (accept) {
            const stop: RouteStop = { id: 'offer', col: offer.spot.col, row: offer.spot.row, label: `Friday: ${offer.title}`, emoji: offer.emoji };
            setRoute(route.map((r) => (r.id === friday.id ? stop : r)));
        }
        setPhase('route');
    };

    return (
        <div className="space-y-3">
            <Header emoji="📲" kicker="New message from GigHub" title="Last-minute gig!" />
            <Card>
                <p className="text-white font-bold">{offer.emoji} {offer.title}</p>
                <p className="text-[11px] text-slate-400">Friday instead of {friday.title.toLowerCase()} · 📍 {offer.spot.label}</p>
                <div className="mt-2">
                    <Row label="Pays" value={formatCoins(offer.pay)} tone="pos" />
                    <Row label={`Your Friday gig pays`} value={formatCoins(friday.pay)} tone="muted" />
                </div>
            </Card>
            {contract ? (
                <Card className="border-rose-500/40">
                    <p className="text-[12px] text-rose-200 font-bold">You signed the week contract.</p>
                    <p className="text-[11px] text-slate-300">Taking this breaks it: you lose the +{formatCoins(round.contractBonus)} bonus and pay a −{formatCoins(round.breakPenalty)} penalty.</p>
                </Card>
            ) : (
                <Card className="border-emerald-500/30"><p className="text-[12px] text-emerald-200">You are flexible: swapping costs nothing.</p></Card>
            )}
            <ErrorNote error={error} />
            <div className="grid grid-cols-2 gap-2">
                <SubmitButton busy={busy} tone="slate" label="Keep my Friday gig" onClick={() => answer(false)} />
                <SubmitButton busy={busy} tone={contract ? 'rose' : 'emerald'} label="Take the offer" onClick={() => answer(true)} />
            </div>
        </div>
    );
}

// =====================================================================
// PROPERTY ASSISTANT — door to door, then the owner's statement
// =====================================================================

type Tenant = { id: string; name: string; spot: { label: string }; rent: number; paid: number; situation: 'repair' | 'short' | 'empty'; repair: { what: string; emoji: string; cost: number } | null };

export function TenantVisit({ stopId }: { stopId: string }) {
    const { round, completeStop } = useActiveJobStore();
    const t = (round.tenants as Tenant[]).find((x) => x.id === stopId)!;
    const story =
        t.situation === 'empty'
            ? { emoji: '🚪', line: 'Nobody home — this flat has been empty all month.', note: 'No rent this month.' }
            : t.situation === 'short'
                ? { emoji: '😟', line: `“Sorry, I can only pay ${formatCoins(t.paid)} this month.”`, note: `${formatCoins(t.rent - t.paid)} short.` }
                : { emoji: t.repair?.emoji ?? '🔧', line: `“Here's the full rent — but the ${t.repair?.what.toLowerCase()} needs fixing!”`, note: `You call a fixer: ${formatCoins(t.repair?.cost ?? 0)}, paid from the rent.` };
    return (
        <div className="space-y-3">
            <Header emoji={story.emoji} kicker={t.spot.label} title={t.name} />
            <Card>
                <p className="text-[13px] text-slate-200">{story.line}</p>
                <div className="mt-2">
                    <Row label="Rent due" value={formatCoins(t.rent)} tone="muted" />
                    <Row label="Collected" value={formatCoins(t.paid)} tone={t.paid >= t.rent ? 'pos' : 'neg'} />
                    {t.repair && <Row label={`Repair: ${t.repair.what}`} value={`−${formatCoins(t.repair.cost)}`} tone="neg" />}
                </div>
                <p className="text-[11px] text-amber-300 mt-1">{story.note}</p>
            </Card>
            <SubmitButton busy={false} label="Write it in the rent book" onClick={() => completeStop(stopId)} />
        </div>
    );
}

export function PropertyStatement() {
    const { round, routeDone, setExtra, setPhase } = useActiveJobStore();
    const tenants = round.tenants as Tenant[];
    const questions = round.questions as { text: string; options: number[] }[];
    const [index, setIndex] = useState(0);
    const [picks, setPicks] = useState<number[]>(() => questions.map(() => -1));
    const q = questions[index];

    const submit = () => {
        setExtra({ submission: { visited: routeDone, picks } });
        setPhase('done');
    };

    return (
        <div className="space-y-3">
            <Header emoji="📒" kicker="CityNest Lettings" title="The owner's statement" />
            <Card className="!p-0 overflow-hidden">
                <p className="px-3 py-1.5 text-[10px] font-bold text-slate-400 bg-slate-800/60">RENT BOOK</p>
                {tenants.map((t) => (
                    <div key={t.id} className="flex justify-between px-3 py-1.5 text-[12px] border-b border-slate-800">
                        <span className="text-slate-300">{t.spot.label} · {t.name}</span>
                        <span className="tabular-nums">
                            <span className={t.paid < t.rent ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'}>{formatCoins(t.paid)}</span>
                            <span className="text-slate-500"> / {formatCoins(t.rent)}</span>
                            {t.repair && <span className="text-rose-400"> · −{formatCoins(t.repair.cost)}</span>}
                        </span>
                    </div>
                ))}
                <p className="px-3 py-1.5 text-[11px] text-slate-400">Agency fee: {Math.round(round.feeRate * 100)}% of rent collected.</p>
            </Card>
            <Step index={index} total={questions.length} />
            <Card><p className="text-white text-[13px] font-medium">{q.text}</p></Card>
            {index === 2 && (
                <div>
                    <Label>Income tax bands (a year)</Label>
                    <SlabTable slabs={round.slabs} highlight={[round.ownerSalary]} format={formatCoins} />
                </div>
            )}
            <div className="grid grid-cols-2 gap-2">
                {q.options.map((o, i) => (
                    <Choice key={i} selected={picks[index] === i} onClick={() => setPicks((p) => p.map((x, k) => (k === index ? i : x)))}>
                        <span className="font-bold tabular-nums">{formatCoins(o)}</span>
                    </Choice>
                ))}
            </div>
            <SubmitButton busy={false} disabled={picks[index] < 0}
                label={index === questions.length - 1 ? 'Send the statement' : 'Next'}
                onClick={() => (index === questions.length - 1 ? submit() : setIndex(index + 1))} />
        </div>
    );
}

// =====================================================================
// EVENT PHOTOGRAPHER — shoot on timing, then deliver and weigh a booking
// =====================================================================

type PhotoEvent = { id: string; title: string; emoji: string; subject: string; spot: { label: string }; periodMs: number; phaseMs: number };
/** How far the subject sways either side of centre, in px. */
const SWAY_PX = 110;

export function PhotoShoot({ stopId }: { stopId: string }) {
    const { round, extra, setExtra, completeStop } = useActiveJobStore();
    const ev = (round.events as PhotoEvent[]).find((e) => e.id === stopId)!;
    const total = round.shotsPerEvent as number;
    const subject = useRef<HTMLDivElement>(null);
    const start = useRef<number | null>(null);
    const [times, setTimes] = useState<number[]>([]);
    const [flash, setFlash] = useState(false);
    const [qualities, setQualities] = useState<number[] | null>(null);
    const { call, busy, error } = useStep();

    // The subject sways on the same curve the server scores against.
    useEffect(() => {
        let raf = 0;
        const tick = (now: number) => {
            raf = requestAnimationFrame(tick);
            if (start.current === null) start.current = now;
            const t = now - start.current;
            const x = Math.sin((2 * Math.PI * (t + ev.phaseMs)) / ev.periodMs) * SWAY_PX;
            if (subject.current) subject.current.style.transform = `translateX(${x}px)`;
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [ev.periodMs, ev.phaseMs]);

    const shoot = async () => {
        if (start.current === null || times.length >= total) return;
        const t = Math.round(performance.now() - start.current);
        const next = [...times, t];
        setTimes(next);
        setFlash(true);
        setTimeout(() => setFlash(false), 120);
        if (next.length === total) {
            const out = await call({ type: 'shoot', event: ev.id, times: next });
            if (!out) { setTimes([]); start.current = null; return; }
            setQualities(out.reveal.qualities);
            setExtra({ shots: { ...(extra.shots ?? {}), [ev.id]: out.reveal.qualities } });
        }
    };

    return (
        <div className="space-y-3">
            <Header emoji={ev.emoji} kicker={ev.spot.label} title={ev.title} />
            {!qualities ? (
                <>
                    <p className="text-center text-[13px] text-slate-300">Press the shutter when {ev.subject} is inside the frame. {total - times.length} shot{total - times.length === 1 ? '' : 's'} left.</p>
                    <div className={`relative h-44 rounded-2xl border-2 border-slate-700 bg-gradient-to-b from-slate-800 to-slate-900 overflow-hidden ${flash ? 'bg-white' : ''}`}>
                        <div className="absolute inset-y-6 left-1/2 -translate-x-1/2 w-20 rounded-xl border-2 border-dashed border-amber-400/80" />
                        <div ref={subject} className="absolute top-1/2 left-1/2 -ml-6 -mt-7 text-5xl select-none" style={{ willChange: 'transform' }}>{ev.subject}</div>
                        {flash && <div className="absolute inset-0 bg-white/80" />}
                    </div>
                    <ErrorNote error={error} />
                    <button onClick={shoot} disabled={busy || times.length >= total}
                        className="w-full py-4 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-extrabold text-lg cursor-pointer active:scale-95 transition-transform disabled:opacity-50">
                        📸 Shutter
                    </button>
                </>
            ) : (
                <>
                    <div className="grid grid-cols-3 gap-2">
                        {qualities.map((q, i) => {
                            const sharp = q >= round.goodQuality;
                            return (
                                <Card key={i} className={`text-center ${sharp ? 'border-emerald-500/50' : 'border-rose-500/40'}`}>
                                    <p className="text-3xl" style={{ filter: sharp ? 'none' : `blur(${Math.round((1 - q) * 6)}px)` }}>{ev.subject}</p>
                                    <div className="h-1.5 rounded-full bg-slate-700 mt-2 overflow-hidden">
                                        <div className={`h-full ${sharp ? 'bg-emerald-400' : 'bg-rose-400'}`} style={{ width: `${Math.round(q * 100)}%` }} />
                                    </div>
                                    <p className={`text-[11px] font-bold mt-1 ${sharp ? 'text-emerald-300' : 'text-rose-300'}`}>{Math.round(q * 100)}% sharp</p>
                                </Card>
                            );
                        })}
                    </div>
                    <SubmitButton busy={false} label="Pack up the camera" onClick={() => completeStop(stopId)} />
                </>
            )}
        </div>
    );
}

export function PhotoWrapup() {
    const { round, extra, setExtra, setPhase } = useActiveJobStore();
    const events = round.events as PhotoEvent[];
    const shots = (extra.shots ?? {}) as Record<string, number[]>;
    const booking = round.booking as { incomeSoFar: number; pay: number; rental: number; slabs: any[]; taxOptions: number[] };
    const [deliver, setDeliver] = useState<Set<string>>(new Set());
    const [taxPick, setTaxPick] = useState(-1);
    const [take, setTake] = useState<boolean | null>(null);
    const [page, setPage] = useState<'deliver' | 'booking'>('deliver');
    const taxable = Math.max(0, booking.pay - booking.rental);

    const toggle = (id: string) => setDeliver((d) => {
        const n = new Set(d);
        if (n.has(id)) n.delete(id); else n.add(id);
        return n;
    });

    if (page === 'deliver') {
        return (
            <div className="space-y-3">
                <Header emoji="🖼️" kicker="SnapStudio Events" title="Choose what to deliver" />
                <p className="text-[12px] text-slate-300 text-center">+{formatCoins(round.payGood)} for each sharp photo, −{formatCoins(round.penaltyBad)} for each blurry one.</p>
                {events.map((e) => (
                    <div key={e.id}>
                        <Label>{e.emoji} {e.title}</Label>
                        <div className="grid grid-cols-3 gap-2">
                            {(shots[e.id] ?? []).map((q, k) => {
                                const id = `${e.id}-${k}`;
                                const on = deliver.has(id);
                                return (
                                    <button key={id} onClick={() => toggle(id)}
                                        className={`rounded-xl border-2 p-2 text-center cursor-pointer transition-colors ${on ? 'border-amber-400 bg-amber-500/10' : 'border-slate-800 bg-slate-900'}`}>
                                        <p className="text-2xl" style={{ filter: q >= round.goodQuality ? 'none' : `blur(${Math.round((1 - q) * 6)}px)` }}>{e.subject}</p>
                                        <p className="text-[10px] text-slate-300 mt-1">{Math.round(q * 100)}% sharp</p>
                                        {on && <p className="text-[9px] font-bold text-amber-300">✓ SENDING</p>}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                ))}
                <SubmitButton busy={false} label={`Send ${deliver.size} photo${deliver.size === 1 ? '' : 's'}`} onClick={() => setPage('booking')} />
            </div>
        );
    }

    return (
        <div className="space-y-3">
            <Header emoji="📅" kicker="One more booking?" title="Tomorrow's event" />
            <Card>
                <Row label="Your photography income this year" value={formatCoins(booking.incomeSoFar)} />
                <Row label="Tomorrow pays" value={`+${formatCoins(booking.pay)}`} tone="pos" />
                <Row label="Camera rental for the day (deductible)" value={`−${formatCoins(booking.rental)}`} tone="neg" />
                <div className="border-t border-slate-800 mt-1 pt-1"><Row label="Taxable extra" value={formatCoins(taxable)} /></div>
            </Card>
            <div>
                <Label>Income tax bands (a year)</Label>
                <SlabTable slabs={booking.slabs} highlight={[booking.incomeSoFar, booking.incomeSoFar + taxable]} format={formatCoins} />
            </div>
            <Card><p className="text-white text-[13px]">How much extra tax would the booking cost?</p></Card>
            <div className="grid grid-cols-2 gap-2">
                {booking.taxOptions.map((o, i) => (
                    <Choice key={i} selected={taxPick === i} onClick={() => setTaxPick(i)}>
                        <span className="font-bold tabular-nums">{formatCoins(o)}</span>
                    </Choice>
                ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
                <Choice selected={take === false} onClick={() => setTake(false)}>🙅 Turn it down</Choice>
                <Choice selected={take === true} tone="emerald" onClick={() => setTake(true)}>🤝 Take the booking</Choice>
            </div>
            <SubmitButton busy={false} disabled={taxPick < 0 || take === null} tone="emerald" label="Send the invoice"
                onClick={() => {
                    setExtra({ submission: { deliver: [...deliver], takeBooking: take, taxPick } });
                    setPhase('done');
                }} />
        </div>
    );
}
