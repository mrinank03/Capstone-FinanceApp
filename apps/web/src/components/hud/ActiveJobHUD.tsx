/**
 * Active side job, on screen while it happens in the city.
 *
 *  - A panel docked bottom-centre with what to do next and how far away it is.
 *  - A pin on every destination beacon, clamped to the screen edge when the
 *    destination is out of view, so it is always visible.
 *  - Location jobs (Café, School): on arrival the shift starts and the game
 *    opens full screen.
 *  - Depot jobs (deliveries): on arrival the parcels are handed over and the
 *    stops appear in the city.
 *  - In-city jobs end with the payslip full screen.
 *
 * Positions and distances are read from the jobWorld singleton — per frame for
 * the pins, on a short interval for the panel — so the 3D loop never pushes
 * React state every frame.
 */

import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { api } from '../../services/api';
import { useGameStore } from '../../stores/game';
import { useActiveJobStore, jobWorld } from '../../stores/activeJob';
import { onHudFrame } from '../../game3d/hudLoop';
import { ShiftScreen, PayslipCard, errorMessage, type Payslip } from '../jobs/JobsApp';
import { ContractPicker, GigOffer, GigTask, PhotoShoot, PhotoWrapup, PropertyStatement, TenantVisit } from '../jobs/CityTasks';

function useJobWorldTicker() {
    const [snap, setSnap] = useState({ nearest: 0, walked: 0, inVehicle: false, targets: 0 });
    useEffect(() => {
        const t = setInterval(() => {
            setSnap({
                nearest: jobWorld.nearestId ? jobWorld.distances[jobWorld.nearestId] ?? 0 : 0,
                walked: jobWorld.walked,
                inVehicle: jobWorld.inVehicle,
                targets: jobWorld.targets.length,
            });
        }, 200);
        return () => clearInterval(t);
    }, []);
    return snap;
}

function Spinner() {
    return (
        <div className="flex justify-center py-10">
            <div className="animate-spin rounded-full h-6 w-6 border-2 border-slate-500 border-t-transparent" />
        </div>
    );
}

function FullScreen({ children, onClose }: { children: React.ReactNode; onClose?: () => void }) {
    return (
        <div className="absolute inset-0 z-50 pointer-events-auto bg-slate-950/95 backdrop-blur-sm overflow-y-auto animate-fadeIn">
            {onClose && (
                <button onClick={onClose} title="Leave"
                    className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer z-10">
                    <X className="w-5 h-5" />
                </button>
            )}
            <div className="min-h-full flex items-center justify-center p-4">
                <div className="w-full max-w-lg text-[15px]">{children}</div>
            </div>
        </div>
    );
}

/**
 * Arrived at the job's building. Starts the shift (spending a shift only now),
 * then either plays it full screen or, for a Depot job, hands over the round.
 */
function OnSite() {
    const { job, clear, beginRound, salary } = useActiveJobStore();
    const [shift, setShift] = useState<{ runId: string; round: any; startedAt: number } | null>(null);
    // Express: the round waits here until a contract is signed.
    const [pending, setPending] = useState<{ runId: string; round: any } | null>(null);
    const [slip, setSlip] = useState<Payslip | null>(null);
    const [error, setError] = useState<string | null>(null);
    const started = useRef(false);
    const depotJob = Boolean(job?.inWorld && job?.location);

    useEffect(() => {
        if (!job || started.current) return;
        started.current = true;
        api.post(`/api/jobs/${job.id}/start`, salary ? { purpose: 'salary' } : undefined)
            .then((r) => {
                const { runId, round } = r.data.data;
                // Depot jobs hand over a round for the city. Other in-world jobs
                // started here (the Gig Board, on salary day) open on screen first.
                if (depotJob && round.contracts) setPending({ runId, round });
                else if (depotJob) beginRound(runId, round);
                else setShift({ runId, round, startedAt: Date.now() });
            })
            .catch((e) => setError(errorMessage(e)));
    }, [job, beginRound, salary, depotJob]);

    if (!job) return null;

    // Express: pick a contract; the clock starts when it is signed.
    if (pending) {
        // Walking away before signing costs nothing: no contract, no penalty.
        const walkAway = () => {
            api.post(`/api/jobs/runs/${pending.runId}/abandon`).catch(() => undefined).finally(clear);
        };
        return (
            <FullScreen onClose={walkAway}>
                <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-4">
                    <ContractPicker round={pending.round} runId={pending.runId}
                        onSigned={(c) => beginRound(pending.runId, { ...pending.round, allowance: c.allowance, contract: c })} />
                </div>
            </FullScreen>
        );
    }

    // Depot jobs: a short hand-over card, then straight back to the city.
    if (depotJob) {
        return (
            <FullScreen>
                <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-6 text-center space-y-3">
                    <p className="text-5xl">{job.icon}</p>
                    {error ? (
                        <>
                            <p className="text-rose-300 text-sm">{error}</p>
                            <button onClick={clear} className="w-full py-3 rounded-xl bg-slate-800 text-white font-bold text-sm cursor-pointer">Leave</button>
                        </>
                    ) : (
                        <p className="text-white font-bold">Collecting your parcels…</p>
                    )}
                </div>
            </FullScreen>
        );
    }

    // Leaving a step-based shift part-way settles it as it stands, so walking
    // out on a signed loan or a half-run market still counts.
    const leave = async () => {
        if (!shift || !job.stepped) { clear(); return; }
        try {
            const r = await api.post(`/api/jobs/runs/${shift.runId}/abandon`);
            setSlip(r.data.data);
            useGameStore.getState().refreshGameState();
        } catch {
            clear();
        }
    };

    return (
        <FullScreen onClose={slip ? undefined : leave}>
            <div className="text-center mb-5">
                <p className="text-[11px] font-bold tracking-widest text-amber-300 uppercase">{job.employer}</p>
                <p className="text-white font-display font-extrabold text-2xl">{job.title}</p>
            </div>
            <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-4">
                {error ? (
                    <div className="space-y-3 text-center">
                        <p className="text-rose-300 text-sm">{error}</p>
                        <button onClick={clear} className="w-full py-3 rounded-xl bg-slate-800 text-white font-bold text-sm cursor-pointer">Leave</button>
                    </div>
                ) : slip ? (
                    <PayslipCard job={job} slip={slip} onClose={clear} closeLabel="Clock out" />
                ) : shift ? (
                    <ShiftScreen job={job} runId={shift.runId} round={shift.round} startedAt={shift.startedAt} onDone={setSlip} />
                ) : <Spinner />}
            </div>
        </FullScreen>
    );
}

/** An in-city job finished: submit what happened, show the payslip. */
function InWorldPayslip() {
    const { job, runId, delivered, extra, quitting, clear } = useActiveJobStore();
    const refreshGameState = useGameStore((s) => s.refreshGameState);
    const [slip, setSlip] = useState<Payslip | null>(null);
    const [error, setError] = useState<string | null>(null);
    const sent = useRef(false);

    useEffect(() => {
        if (!runId || !job || sent.current) return;
        sent.current = true;
        // Quitting settles the shift as it stands (and charges any penalty).
        const request = quitting
            ? api.post(`/api/jobs/runs/${runId}/abandon`)
            : api.post(`/api/jobs/runs/${runId}/submit`, {
                answers:
                    extra.submission ??
                    (job.kind === 'delivery' ? { order: delivered } : job.kind === 'dog_walker' ? { walked: Math.round(jobWorld.walked) } : {}),
            });
        request
            .then((r) => { setSlip(r.data.data); refreshGameState(); })
            .catch((e) => setError(errorMessage(e)));
    }, [runId, job, delivered, extra.submission, quitting, refreshGameState]);

    if (!job) return null;
    return (
        <FullScreen>
            <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-4">
                {error ? (
                    <div className="space-y-3 text-center">
                        <p className="text-rose-300 text-sm">{error}</p>
                        <button onClick={clear} className="w-full py-3 rounded-xl bg-slate-800 text-white font-bold text-sm cursor-pointer">Close</button>
                    </div>
                ) : slip ? (
                    <PayslipCard job={job} slip={slip} onClose={clear}
                        closeLabel={job.kind === 'dog_walker' ? 'Say bye to the dog' : 'Clock out'} />
                ) : <Spinner />}
            </div>
        </FullScreen>
    );
}

// ===========================================
// ON-SCREEN TARGET PINS
// ===========================================

/**
 * Keep-out margins (px) so pins never sit under the top bar and
 * objective tracker, the side rails, or the bottom bar and job panel.
 */
const SAFE = { top: 175, bottom: 235, left: 24, right: 24 };

/**
 * A pin that sits on one destination's beacon while it is on screen and slides
 * to the nearest screen edge — never past it — with an arrow when it is not.
 * Written straight to the DOM on every animation frame.
 */
function TargetPin({ id, label, color }: { id: string; label: string; color: string }) {
    const pin = useRef<HTMLDivElement>(null);
    const arrow = useRef<HTMLDivElement>(null);
    const dist = useRef<HTMLSpanElement>(null);

    // Rides on a beacon in the world, so it has to keep up with the render rate.
    useEffect(() => onHudFrame(() => {
        const el = pin.current;
        if (!el) return;
        const screen = jobWorld.screens[id];
        if (!screen) { el.style.opacity = '0'; return; }
        el.style.opacity = '1';

        const W = window.innerWidth, H = window.innerHeight;
        // Shrink the keep-out on small screens so there is always room.
        const left = Math.min(SAFE.left, W * 0.15), right = Math.min(SAFE.right, W * 0.15);
        const top = Math.min(SAFE.top, H * 0.2), bottom = Math.min(SAFE.bottom, H * 0.28);
        const halfW = el.offsetWidth / 2, halfH = el.offsetHeight / 2;
        const x0 = left + halfW, x1 = W - right - halfW;
        const y0 = top + halfH, y1 = H - bottom - halfH;
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;

        const px = ((screen.x + 1) / 2) * W;
        const py = ((1 - screen.y) / 2) * H;

        let fx = px, fy = py, edge = false;
        if (!screen.onScreen || px < x0 || px > x1 || py < y0 || py > y1) {
            // Walk from the centre of the safe area towards the target and
            // stop at the safe area's edge.
            const dx = px - cx, dy = py - cy;
            const sx = dx === 0 ? Infinity : (x1 - cx) / Math.abs(dx);
            const sy = dy === 0 ? Infinity : (y1 - cy) / Math.abs(dy);
            const k = Math.min(sx, sy, 1);
            fx = cx + dx * k;
            fy = cy + dy * k;
            edge = true;
        }
        el.style.transform = `translate(${fx - halfW}px, ${fy - halfH}px)`;

        if (arrow.current) {
            arrow.current.style.display = edge ? 'block' : 'none';
            if (edge) {
                // Sit the arrow on the side of the pin that faces the target.
                const ax = px - fx, ay = py - fy;
                const len = Math.hypot(ax, ay) || 1;
                const ox = (ax / len) * (halfW + 12), oy = (ay / len) * (halfH + 12);
                arrow.current.style.transform =
                    `translate(-50%, -50%) translate(${ox}px, ${oy}px) rotate(${Math.atan2(ax, -ay)}rad)`;
            }
        }
        if (dist.current) dist.current.textContent = `${Math.round(jobWorld.distances[id] ?? 0)} m`;
    }, 30), [id]);

    return (
        <div ref={pin} className="absolute top-0 left-0 z-30 pointer-events-none transition-opacity duration-200" style={{ opacity: 0, willChange: 'transform' }}>
            <div className="relative flex flex-col items-center">
                <div ref={arrow} className="absolute left-1/2 top-1/2 text-2xl leading-none drop-shadow-lg" style={{ color, display: 'none' }}>
                    ▲
                </div>
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/95 border-2 shadow-2xl whitespace-nowrap max-w-[70vw]"
                    style={{ borderColor: color }}>
                    <span className="w-2.5 h-2.5 rounded-full animate-pulse shrink-0" style={{ background: color }} />
                    <span className="text-white text-xs font-bold truncate">{label}</span>
                    <span ref={dist} className="text-amber-300 text-xs font-extrabold tabular-nums shrink-0" />
                </div>
                <div className="w-0 h-0 border-x-[7px] border-x-transparent border-t-[8px]" style={{ borderTopColor: color }} />
            </div>
        </div>
    );
}

/** Compass needle in the panel: points at the nearest target relative to the camera. */
function DirectionArrow({ color }: { color: string }) {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => onHudFrame(() => {
        if (!ref.current) return;
        const s = jobWorld.nearestId ? jobWorld.screens[jobWorld.nearestId] : null;
        if (!s) return;
        const W = window.innerWidth, H = window.innerHeight;
        ref.current.style.transform = `rotate(${Math.atan2(s.x * (W / 2), s.y * (H / 2))}rad)`;
    }), []);
    return (
        <div className="w-14 h-14 rounded-full bg-slate-800 border-2 flex items-center justify-center shrink-0" style={{ borderColor: color }}>
            <div ref={ref} className="text-2xl leading-none" style={{ color, willChange: 'transform' }}>▲</div>
        </div>
    );
}

// ===========================================
// PANEL
// ===========================================

/** The full-screen task for whichever stop the player has just reached. */
function RouteScreen() {
    const { job, phase, activeStop } = useActiveJobStore();
    if (!job) return null;
    let body: React.ReactNode = null;
    if (phase === 'task' && activeStop) {
        body = job.kind === 'gig_board' ? <GigTask stopId={activeStop} />
            : job.kind === 'property_helper' ? <TenantVisit stopId={activeStop} />
            : job.kind === 'photographer' ? <PhotoShoot stopId={activeStop} />
            : null;
    } else if (phase === 'decision') {
        body = <GigOffer />;
    } else if (phase === 'wrapup') {
        body = job.kind === 'property_helper' ? <PropertyStatement /> : job.kind === 'photographer' ? <PhotoWrapup /> : null;
    }
    if (!body) return null;
    return (
        <FullScreen>
            <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-4">{body}</div>
        </FullScreen>
    );
}

export default function ActiveJobHUD() {
    const { job, phase, round, startedAt, delivered, route, routeDone, routeOrdered, runId, extra, clear, quit } = useActiveJobStore();
    const { nearest, walked, inVehicle } = useJobWorldTicker();
    const [now, setNow] = useState(Date.now());
    useEffect(() => {
        if (!job?.inWorld) return;
        const t = setInterval(() => setNow(Date.now()), 500);
        return () => clearInterval(t);
    }, [job]);

    if (!job || !phase) return null;
    if (phase === 'onsite') return <OnSite />;
    if (phase === 'done') return <InWorldPayslip />;
    if (phase === 'task' || phase === 'decision' || phase === 'wrapup') return <RouteScreen />;

    const isDog = job.kind === 'dog_walker';
    const isDelivery = job.kind === 'delivery';
    const isRoute = phase === 'route';
    const steps = isDog
        ? ['Pick up', 'Walk', 'Drop off']
        : isDelivery
            ? ['Go to the Depot', 'Deliver']
            : isRoute
                ? route.map((r) => r.label)
                : ['Go to work', 'Work the shift'];
    const stepIndex = isRoute
        ? routeDone.length
        : phase === 'travel' || phase === 'to_pickup' ? 0 : phase === 'walking' || phase === 'delivering' ? 1 : 2;

    let title = '';
    let warning: string | null = null;
    let progress: { value: number; max: number; unit: string } | null = null;
    let clock: { left: number; lateText: string } | null = null;
    const pins: { id: string; label: string }[] = [];
    let chips: { label: string; done: boolean }[] = [];

    if (phase === 'travel') {
        title = `Head to ${job.location?.name ?? 'work'}`;
        pins.push({ id: 'travel', label: job.location?.name.replace(/^the /, '') ?? 'Work' });
    } else if (isDelivery && round && phase === 'delivering') {
        const stops = round.stops as { label: string; emoji: string }[];
        const left = stops.length - delivered.length;
        title = `Deliver ${left} parcel${left === 1 ? '' : 's'} — any order`;
        progress = { value: delivered.length, max: stops.length, unit: 'delivered' };
        chips = stops.map((s, i) => ({ label: `${s.emoji} ${s.label}`, done: delivered.includes(i) }));
        stops.forEach((s, i) => { if (!delivered.includes(i)) pins.push({ id: `stop${i}`, label: `${s.emoji} ${s.label}` }); });
        clock = {
            left: Math.max(0, round.allowance - Math.round((now - startedAt) / 1000)),
            lateText: round.express ? 'Late — only the standard rate now.' : 'Late — pay is halved now.',
        };
    } else if (isRoute) {
        const open = route.filter((r) => !routeDone.includes(r.id));
        const shown = routeOrdered ? open.slice(0, 1) : open;
        const noun = job.kind === 'gig_board' ? 'gig' : job.kind === 'property_helper' ? 'tenant' : 'event';
        title = routeOrdered && shown[0]
            ? `${shown[0].emoji} ${shown[0].label}`
            : `Visit ${open.length} more ${noun}${open.length === 1 ? '' : 's'} — any order`;
        progress = { value: routeDone.length, max: route.length, unit: job.kind === 'gig_board' ? 'gigs worked' : job.kind === 'property_helper' ? 'tenants visited' : 'events shot' };
        chips = route.map((r) => ({ label: `${r.emoji} ${r.label}`, done: routeDone.includes(r.id) }));
        shown.forEach((r) => pins.push({ id: `route:${r.id}`, label: `${r.emoji} ${r.label}` }));
    } else if (isDog && round) {
        const dog = round.dog;
        clock = {
            left: Math.max(0, round.allowance - Math.round((now - startedAt) / 1000)),
            lateText: 'On-time bonus missed — you still get the walk pay.',
        };
        if (phase === 'to_pickup') {
            title = `Pick up ${dog.name} the ${dog.breed} at ${round.pickup.label}`;
            pins.push({ id: 'pickup', label: `${dog.emoji} ${dog.name}` });
            if (inVehicle) warning = 'Dogs walk on foot — press F to get out of the car.';
        } else {
            progress = { value: Math.min(round.distance, Math.round(walked)), max: round.distance, unit: 'm walked' };
            title = phase === 'walking' ? `Walk ${dog.name} ${round.distance} m — go anywhere` : `Drop ${dog.name} at ${round.dropoff.label}`;
            if (phase === 'to_dropoff') pins.push({ id: 'dropoff', label: `Drop-off · ${round.dropoff.label}` });
            if (inVehicle) warning = 'The dog can’t ride along — press F to get out.';
        }
    }
    const hasTarget = pins.length > 0;

    return (
        <>
            {pins.map((p) => <TargetPin key={p.id} id={p.id} label={p.label} color={job.color} />)}

            {/* Panel: docked bottom-centre, above the bottom bar, always on screen. */}
            <div className="absolute left-1/2 -translate-x-1/2 bottom-[5.5rem] z-30 pointer-events-auto w-[min(30rem,calc(100vw-1.5rem))]">
                <div className="rounded-2xl bg-slate-900/95 border-2 shadow-2xl backdrop-blur-md overflow-hidden" style={{ borderColor: job.color }}>
                    {/* Header: employer + steps */}
                    <div className="flex items-center gap-2 px-3 py-1.5" style={{ background: `${job.color}26` }}>
                        <span className="text-base leading-none">{isDog && round ? round.dog.emoji : job.icon}</span>
                        <span className="text-[11px] font-extrabold uppercase tracking-wide text-white truncate">{job.employer} · {job.title}</span>
                        <div className="ml-auto flex items-center gap-1 shrink-0">
                            {steps.map((st, i) => (
                                <span key={st} title={st}
                                    className={`h-1.5 w-6 rounded-full ${i < stepIndex ? 'bg-emerald-400' : i === stepIndex ? 'bg-white' : 'bg-slate-600'}`} />
                            ))}
                        </div>
                        <button onClick={runId ? quit : clear}
                            title={!runId ? 'Cancel' : job.stepped ? 'Quit — work done is paid, broken commitments cost a penalty' : 'Quit (the shift is still used)'}
                            className="ml-1 p-1 rounded-md text-slate-300 hover:text-rose-300 hover:bg-slate-800 cursor-pointer">
                            <X className="w-3.5 h-3.5" />
                        </button>
                    </div>

                    {/* Body */}
                    <div className="flex items-center gap-3 px-3 py-3">
                        {hasTarget ? <DirectionArrow color={job.color} /> : (
                            <div className="w-14 h-14 rounded-full bg-slate-800 border-2 flex items-center justify-center text-2xl shrink-0" style={{ borderColor: job.color }}>🐾</div>
                        )}
                        <div className="flex-1 min-w-0">
                            <p className="text-[10px] font-bold text-slate-400 uppercase">Step {stepIndex + 1} of {steps.length} · {steps[stepIndex]}</p>
                            <p className="text-white text-[15px] font-bold leading-snug">{title}</p>
                            {progress && (
                                <div className="mt-1.5">
                                    <div className="h-2.5 rounded-full bg-slate-700 overflow-hidden">
                                        <div className="h-full bg-amber-400 transition-all" style={{ width: `${(progress.value / progress.max) * 100}%` }} />
                                    </div>
                                    <p className="text-[11px] text-slate-300 mt-0.5 tabular-nums">{progress.value} / {progress.max} {progress.unit}</p>
                                </div>
                            )}
                        </div>
                        {hasTarget && (
                            <div className="text-right shrink-0">
                                <p className="text-2xl font-extrabold text-amber-300 tabular-nums leading-none">{Math.round(nearest)}</p>
                                <p className="text-[10px] text-slate-400 font-bold">{pins.length > 1 ? 'M · NEAREST' : 'METRES'}</p>
                            </div>
                        )}
                    </div>

                    {chips.length > 0 && (
                        <div className="px-3 pb-2 flex flex-wrap gap-1.5">
                            {chips.map((c) => (
                                <span key={c.label}
                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${c.done ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300 line-through' : 'border-slate-600 bg-slate-800 text-slate-200'}`}>
                                    {c.done ? '✓ ' : ''}{c.label}
                                </span>
                            ))}
                        </div>
                    )}

                    {/* Footer: warnings and the clock */}
                    {isRoute && job.kind === 'gig_board' && (
                        <div className="px-3 py-1.5 border-t border-slate-800 text-[11px] text-slate-400">
                            {extra.plan === 'contract' ? '🔒 Week contract: finish all three for the bonus.' : '🔓 Flexible: paid gig by gig.'}
                        </div>
                    )}
                    {(warning || clock || phase === 'travel') && (
                        <div className="px-3 py-1.5 border-t border-slate-800 text-[11px] flex items-center gap-2">
                            {warning ? (
                                <span className="text-amber-300 font-bold">⚠ {warning}</span>
                            ) : phase === 'travel' ? (
                                <span className="text-slate-400">Your shift (and its clock) starts when you arrive.</span>
                            ) : clock && clock.left > 0 ? (
                                <span className="text-emerald-300 font-bold">⏱ {clock.left}s left{isDog ? ' for the on-time bonus' : ''}</span>
                            ) : clock ? (
                                <span className="text-amber-300">⏱ {clock.lateText}</span>
                            ) : null}
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}
