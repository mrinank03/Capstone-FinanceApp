/**
 * Screens for the step-based jobs (L2+).
 *
 * Each commit goes to the server with `step`, and only what the server reveals
 * back is shown next — tomorrow's prices, next month's bikes, the shock. The
 * screens never know an outcome before the player has decided. When the last
 * step is done they call onSubmit({}), and the server scores from its own saved
 * progress.
 *
 * Sized to work both on the phone and full screen at a building.
 */

import { useMemo, useState } from 'react';
import { formatCoins } from '../../services/api';
import { useActiveJobStore, CLOSE_PHONE_EVENT, type RouteStop } from '../../stores/activeJob';
import { useOverlayStore } from '../../stores/overlay';
import { Card, Choice, Counter, ErrorNote, Label, Row, SubmitButton, useStepCall, type GameProps } from './ui';

const pct = (v: number) => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}%`;
const signed = (c: number) => `${c >= 0 ? '+' : '−'}${formatCoins(Math.abs(c))}`;

// =====================================================================
// L2 — GIG BOARD: book on the phone, then work it in the city
// =====================================================================

export function GigBookingGame({ round, step, job, runId }: GameProps) {
    const gigs = round.gigs as { id: string; day: string; title: string; emoji: string; spot: { col: number; row: number; label: string }; pay: number }[];
    const [plan, setPlan] = useState<'flex' | 'contract' | null>(null);
    const { run, busy, error } = useStepCall(step);
    const busyWeek = round.forecast === 'busy';

    const book = async () => {
        if (!plan || !job || !runId) return;
        const out = await run({ type: 'plan', plan });
        if (!out) return;
        const stops: RouteStop[] = gigs.map((g) => ({ id: g.id, col: g.spot.col, row: g.spot.row, label: `${g.day}: ${g.title}`, emoji: g.emoji }));
        useActiveJobStore.getState().beginRoute(job, runId, round, stops, true, { plan });
        window.dispatchEvent(new Event(CLOSE_PHONE_EVENT));
        useOverlayStore.getState().closeOverlay();
    };

    return (
        <div className="space-y-3">
            <Card className={busyWeek ? 'border-sky-500/40' : ''}>
                <p className="text-[10px] font-bold text-slate-400">THIS WEEK'S FORECAST</p>
                <p className="text-white font-bold text-sm">{busyWeek ? '🌤️ Busy week — last-minute gigs likely' : '🌙 Quiet week — few extra gigs expected'}</p>
                <p className="text-[10px] text-slate-500">Forecasts are right about 4 times in 5.</p>
            </Card>

            <div>
                <Label>Your three gigs</Label>
                <div className="space-y-1.5">
                    {gigs.map((g) => (
                        <div key={g.id} className="flex items-center gap-2 rounded-lg bg-slate-900 border border-slate-800 px-3 py-2">
                            <span className="text-xl">{g.emoji}</span>
                            <div className="flex-1 min-w-0">
                                <p className="text-white text-[13px] font-bold">{g.day}: {g.title}</p>
                                <p className="text-[10px] text-slate-400">📍 {g.spot.label}</p>
                            </div>
                            <span className="text-emerald-400 font-bold tabular-nums text-[13px]">{formatCoins(g.pay)}</span>
                        </div>
                    ))}
                </div>
            </div>

            <div>
                <Label>How do you want to book it?</Label>
                <div className="grid grid-cols-2 gap-2">
                    <Choice selected={plan === 'flex'} onClick={() => setPlan('flex')}>
                        <p className="font-bold">🔓 Flexible</p>
                        <p className="text-[10px] text-slate-400 leading-snug">Paid gig by gig. Free to swap in a better offer.</p>
                        <p className="text-[11px] text-emerald-300 font-bold mt-1">{formatCoins(round.contractValue)}</p>
                    </Choice>
                    <Choice selected={plan === 'contract'} onClick={() => setPlan('contract')} tone="emerald">
                        <p className="font-bold">🔒 Week contract</p>
                        <p className="text-[10px] text-slate-400 leading-snug">+{formatCoins(round.contractBonus)} bonus for all three. Break it: −{formatCoins(round.breakPenalty)}.</p>
                        <p className="text-[11px] text-emerald-300 font-bold mt-1">{formatCoins(round.contractValue + round.contractBonus)}</p>
                    </Choice>
                </div>
            </div>
            <ErrorNote error={error} />
            <SubmitButton busy={busy} disabled={!plan} label="Book the week and head out" onClick={book} />
        </div>
    );
}

// =====================================================================
// L3 — BIKE WORKSHOP: a real loan, month by month
// =====================================================================

type Loan = { id: string; label: string; amount: number; fixes: string[]; tenures: { months: number; emi: number; total: number; interest: number }[] };
type Fix = { id: string; label: string; emoji: string };
type MonthResult = { month: number; correct: number; earnings: number; due: number; paid: number; missed: boolean; cash: number; arrears: number };

export function BikeWorkshopGame({ round, step, onSubmit, busy: submitting }: GameProps) {
    const loans = round.loans as Loan[];
    const fixes = round.fixes as Fix[];
    const { run, busy, error } = useStepCall(step);
    const [choice, setChoice] = useState<{ loan: string; tenure: number } | null>(null);
    const [signed_, setSigned] = useState<{ loan: Loan; plan: Loan['tenures'][number] } | null>(null);
    const [month, setMonth] = useState(1);
    const [bikes, setBikes] = useState<{ owner: string; symptom: string }[]>([]);
    const [picks, setPicks] = useState<string[]>([]);
    const [result, setResult] = useState<{ result: MonthResult; needed: string[]; next: typeof bikes | null } | null>(null);
    const [history, setHistory] = useState<MonthResult[]>([]);

    const sign = async () => {
        if (!choice) return;
        const out = await run({ type: 'loan', ...choice });
        if (!out) return;
        const loan = loans.find((l) => l.id === choice.loan)!;
        setSigned({ loan, plan: out.reveal.plan });
        setBikes(out.reveal.bikes);
        setPicks(out.reveal.bikes.map(() => ''));
    };

    const finishMonth = async () => {
        const out = await run({ type: 'month', fixes: picks });
        if (!out) return;
        setResult({ result: out.reveal.result, needed: out.reveal.needed, next: out.reveal.nextBikes });
        setHistory((h) => [...h, out.reveal.result]);
    };

    const nextMonth = () => {
        if (!result?.next) return;
        setBikes(result.next);
        setPicks(result.next.map(() => ''));
        setMonth((m) => m + 1);
        setResult(null);
    };

    // ---- Choose the loan ----
    if (!signed_) {
        return (
            <div className="space-y-3">
                <Card>
                    <p className="text-[10px] font-bold text-slate-400">FROM THE OLD OWNER</p>
                    <p className="text-white text-[13px]">🗒️ {round.hint}</p>
                    <p className="text-[10px] text-slate-500 mt-1">Basic kits fix tyres and chains. Only the pro kit fixes brakes. Each fix pays {formatCoins(round.payPerFix)}.</p>
                </Card>
                <Label>Equipment loans · {Math.round(round.annualRate * 100)}% a year</Label>
                <div className="space-y-2">
                    {loans.map((l) => (
                        <div key={l.id}>
                            <p className="text-[12px] text-white font-bold mb-1">{l.label} · borrow {formatCoins(l.amount)} <span className="text-slate-400 font-normal">({l.fixes.map((f) => fixes.find((x) => x.id === f)?.emoji).join(' ')})</span></p>
                            <div className="grid grid-cols-2 gap-2">
                                {l.tenures.map((t) => (
                                    <Choice key={t.months} selected={choice?.loan === l.id && choice.tenure === t.months}
                                        onClick={() => setChoice({ loan: l.id, tenure: t.months })}>
                                        <p className="font-bold">{t.months} months</p>
                                        <p className="text-[11px]">EMI <b className="text-amber-300">{formatCoins(t.emi)}</b>/mo</p>
                                        <p className="text-[10px] text-slate-400">Total {formatCoins(t.total)} · interest {formatCoins(t.interest)}</p>
                                    </Choice>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
                <p className="text-[11px] text-slate-400">Earnings land first, then the EMI is taken. If it can't be paid, you are charged a {formatCoins(round.missedFee)} late fee and the shortfall carries over.</p>
                <ErrorNote error={error} />
                <SubmitButton busy={busy} disabled={!choice} label="Sign the loan and open the shop" onClick={sign} />
            </div>
        );
    }

    const { loan, plan } = signed_;
    const last = history[history.length - 1];

    // ---- Month result ----
    if (result) {
        const r = result.result;
        return (
            <div className="space-y-3">
                <p className="text-white font-bold">Month {r.month} of {round.months}: the books</p>
                <Card>
                    {bikes.map((b, i) => {
                        const need = result.needed[i];
                        const ok = picks[i] === need && loan.fixes.includes(need);
                        const label = fixes.find((f) => f.id === need)?.label ?? need;
                        return (
                            <p key={b.owner} className={`text-[12px] ${ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                                {ok ? '✓' : '✗'} {b.owner}: needed “{label}”{!loan.fixes.includes(need) ? ' — your kit cannot do that' : ''}
                            </p>
                        );
                    })}
                </Card>
                <Card>
                    <Row label={`Repairs (${r.correct} × ${formatCoins(round.payPerFix)})`} value={`+${formatCoins(r.earnings)}`} tone="pos" />
                    <Row label="EMI and anything overdue" value={formatCoins(r.due)} tone="muted" />
                    <Row label="Paid" value={`−${formatCoins(r.paid)}`} tone="neg" />
                    {r.missed && <Row label="⚠ Missed payment fee" value={`−${formatCoins(round.missedFee)}`} tone="neg" />}
                    <div className="border-t border-slate-800 mt-1 pt-1">
                        <Row label="Shop cash" value={formatCoins(r.cash)} />
                        <Row label="Still owed (overdue)" value={formatCoins(r.arrears)} tone={r.arrears ? 'neg' : 'muted'} />
                    </div>
                </Card>
                {result.next
                    ? <SubmitButton busy={busy} label={`Open month ${r.month + 1}`} onClick={nextMonth} />
                    : <SubmitButton busy={submitting} tone="emerald" label="Close the books" onClick={() => onSubmit({})} />}
            </div>
        );
    }

    // ---- Repairs this month ----
    const emiDue = month <= plan.months ? plan.emi : 0;
    return (
        <div className="space-y-3">
            <div className="flex items-center justify-between">
                <p className="text-white font-bold">Month {month} of {round.months}</p>
                <span className="text-[11px] text-slate-400">{loan.label}</span>
            </div>
            <Card>
                <Row label="EMI due this month" value={emiDue ? formatCoins(emiDue) : 'loan repaid'} tone={emiDue ? 'neg' : 'pos'} />
                {last && last.arrears > 0 && <Row label="Overdue from last month" value={formatCoins(last.arrears)} tone="neg" />}
                <Row label="Shop cash" value={formatCoins(last?.cash ?? 0)} />
            </Card>
            {bikes.map((b, i) => (
                <Card key={b.owner}>
                    <p className="text-[13px] text-white mb-2">🚲 <b>{b.owner}</b> — {b.symptom}</p>
                    <div className="grid grid-cols-4 gap-1.5">
                        {fixes.map((f) => {
                            const can = loan.fixes.includes(f.id);
                            return (
                                <button key={f.id} disabled={!can}
                                    onClick={() => setPicks((p) => p.map((x, k) => (k === i ? f.id : x)))}
                                    className={`py-1.5 rounded-lg border text-[10px] leading-tight cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${picks[i] === f.id ? 'border-teal-400 bg-teal-500/15 text-white' : 'border-slate-700 bg-slate-800/60 text-slate-300'}`}>
                                    <span className="block text-base">{f.emoji}</span>{f.label}
                                </button>
                            );
                        })}
                        <button onClick={() => setPicks((p) => p.map((x, k) => (k === i ? 'skip' : x)))}
                            className={`py-1.5 rounded-lg border text-[10px] leading-tight cursor-pointer ${picks[i] === 'skip' ? 'border-rose-400 bg-rose-500/15 text-white' : 'border-slate-700 bg-slate-800/60 text-slate-300'}`}>
                            <span className="block text-base">🙅</span>Turn away
                        </button>
                    </div>
                </Card>
            ))}
            <ErrorNote error={error} />
            <SubmitButton busy={busy} disabled={picks.some((p) => !p)} label={`Finish month ${month}`} onClick={finishMonth} />
        </div>
    );
}

// =====================================================================
// L5 — MARKET: buy in the morning, see the evening, sell or hold
// =====================================================================

type Good = { id: string; name: string; emoji: string };
type Holding = { crates: number; cost: number };
const MOOD_ICON: Record<string, string> = { good: '📈', none: '📰', bad: '📉' };

export function MarketTradingGame({ round, step, onSubmit, busy: submitting }: GameProps) {
    const goods = round.goods as Good[];
    const odds = round.odds as Record<string, { pUp: number; up: number; down: number }>;
    const headlines = round.headlines as { mood: string; text: string }[][];
    const { run, busy, error } = useStepCall(step);
    const [day, setDay] = useState(0);
    const [stage, setStage] = useState<'morning' | 'evening' | 'end'>('morning');
    const [prices, setPrices] = useState<number[]>(round.startPrices);
    const [evening, setEvening] = useState<number[] | null>(null);
    const [cash, setCash] = useState<number>(round.budget);
    const [holdings, setHoldings] = useState<Record<string, Holding>>({});
    const [buys, setBuys] = useState<Record<string, number>>({});
    const [sell, setSell] = useState<Set<string>>(new Set());
    const [taxPaid, setTaxPaid] = useState(0);
    const lastDay = day === round.days - 1;

    const spend = goods.reduce((s, g, i) => s + (buys[g.id] ?? 0) * prices[i], 0);

    const buy = async () => {
        const out = await run({ type: 'buy', buys });
        if (!out) return;
        setEvening(out.reveal.evening);
        setCash(out.reveal.cash);
        setHoldings(out.reveal.holdings);
        setSell(new Set());
        setStage('evening');
    };

    const close = async () => {
        const out = await run({ type: 'sell', sell: [...sell] });
        if (!out) return;
        setCash(out.reveal.cash);
        setHoldings(out.reveal.holdings);
        setTaxPaid(out.reveal.taxPaid);
        if (out.done) { setStage('end'); return; }
        setPrices(out.reveal.morning);
        setEvening(null);
        setBuys({});
        setDay((d) => d + 1);
        setStage('morning');
    };

    if (stage === 'end') {
        const profit = cash - round.budget;
        return (
            <div className="space-y-3 text-center">
                <p className="text-4xl">🧺</p>
                <p className="text-white font-bold">Market closed</p>
                <Card className="text-left">
                    <Row label="Started with" value={formatCoins(round.budget)} />
                    <Row label="Finished with" value={formatCoins(cash)} />
                    <Row label="Capital gains tax paid" value={`−${formatCoins(taxPaid)}`} tone="neg" />
                    <Row label={profit >= 0 ? 'Profit' : 'Loss'} value={signed(profit)} tone={profit >= 0 ? 'pos' : 'neg'} />
                </Card>
                <SubmitButton busy={submitting} tone="emerald" label="Collect my pay" onClick={() => onSubmit({})} />
            </div>
        );
    }

    return (
        <div className="space-y-3">
            <div className="flex items-center justify-between">
                <p className="text-white font-bold">Day {day + 1} of {round.days} · {stage === 'morning' ? '🌅 Morning' : '🌇 Evening'}</p>
                <span className="text-[12px] text-slate-300">Cash <b className="text-white tabular-nums">{formatCoins(stage === 'morning' ? cash - spend : cash)}</b></span>
            </div>

            {stage === 'morning' && (
                <Card className="!py-2">
                    <p className="text-[10px] text-slate-400 leading-snug">
                        📈 good news: {Math.round(odds.good.pUp * 100)}% chance of {pct(odds.good.up)}, else {pct(odds.good.down)} ·
                        📰 none: {Math.round(odds.none.pUp * 100)}% of {pct(odds.none.up)}, else {pct(odds.none.down)} ·
                        📉 bad: {Math.round(odds.bad.pUp * 100)}% of {pct(odds.bad.up)}, else {pct(odds.bad.down)}
                    </p>
                </Card>
            )}

            {goods.map((g, i) => {
                const h = holdings[g.id];
                const head = headlines[day][i];
                const n = buys[g.id] ?? 0;
                const otherSpend = spend - n * prices[i];
                const maxCrates = Math.floor((cash - otherSpend) / prices[i]);
                const eve = evening?.[i];
                return (
                    <Card key={g.id}>
                        <div className="flex items-center gap-2">
                            <span className="text-2xl">{g.emoji}</span>
                            <div className="flex-1 min-w-0">
                                <p className="text-white text-[13px] font-bold">{g.name} <span className="text-slate-400 font-normal">{formatCoins(prices[i])}/crate</span></p>
                                <p className="text-[11px] text-sky-300">{MOOD_ICON[head.mood]} {head.text}</p>
                            </div>
                            {stage === 'morning' && <Counter value={n} max={Math.max(n, maxCrates)} onChange={(v) => setBuys((b) => ({ ...b, [g.id]: v }))} />}
                        </div>
                        {stage === 'evening' && eve !== undefined && (
                            <div className="mt-2 pt-2 border-t border-slate-800">
                                <Row label="Evening price" value={<>{formatCoins(eve)} <span className={eve >= prices[i] ? 'text-emerald-400' : 'text-rose-400'}>({pct(eve / prices[i] - 1)})</span></>} />
                                {h && (
                                    <>
                                        <Row label={`You hold ${h.crates} crate${h.crates === 1 ? '' : 's'} (cost ${formatCoins(h.cost)})`} value={signed(h.crates * eve - h.cost)} tone={h.crates * eve >= h.cost ? 'pos' : 'neg'} />
                                        {!lastDay && (
                                            <div className="grid grid-cols-2 gap-2 mt-1.5">
                                                <Choice selected={sell.has(g.id)} tone="emerald" onClick={() => setSell((s) => new Set(s).add(g.id))}>Sell tonight</Choice>
                                                <Choice selected={!sell.has(g.id)} onClick={() => setSell((s) => { const n2 = new Set(s); n2.delete(g.id); return n2; })}>Hold to tomorrow</Choice>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        )}
                        {stage === 'morning' && h && <p className="text-[10px] text-slate-500 mt-1">Already holding {h.crates} (cost {formatCoins(h.cost)})</p>}
                    </Card>
                );
            })}

            {stage === 'evening' && lastDay && <p className="text-[11px] text-amber-300">Last evening: everything you still hold is sold at tonight's prices.</p>}
            {stage === 'evening' && <p className="text-[10px] text-slate-500">Profit on each sale is taxed at 15%. Losses are not taxed.</p>}
            <ErrorNote error={error} />
            {stage === 'morning'
                ? <SubmitButton busy={busy} label={spend > 0 ? `Buy for ${formatCoins(spend)} and wait for evening` : 'Buy nothing and wait for evening'} onClick={buy} />
                : <SubmitButton busy={busy} label={lastDay ? 'Sell everything and close' : 'Close the day'} onClick={close} />}
        </div>
    );
}

// =====================================================================
// L6 — CAFÉ MANAGER: six months of buying beans
// =====================================================================

type CafeChoice = 'sip' | 'need' | 'wait' | 'stock';
type CafeMonth = { month: number; price: number; choice: CafeChoice; interest: number; spent: number; kgBought: number; emergencyKg: number; emergencyCost: number; fund: number; stock: number };

export function CafeManagerGame({ round, step, onSubmit, busy: submitting }: GameProps) {
    const { run, busy, error } = useStepCall(step);
    const [price, setPrice] = useState<number>(round.firstPrice);
    const [history, setHistory] = useState<CafeMonth[]>([]);
    const [pickd, setPick] = useState<CafeChoice | null>(null);
    const [shown, setShown] = useState<CafeMonth | null>(null);
    const [done, setDone] = useState(false);
    const last = history[history.length - 1];
    const stock = last?.stock ?? round.startStock;
    const fund = last?.fund ?? 0;
    const month = history.length + 1;

    // Preview what each choice would buy, using the same rules as the server.
    const room = Math.max(0, round.storageKg - stock) * price;
    const preview = (c: CafeChoice) => {
        const want = c === 'sip' ? round.sip : c === 'stock' ? round.sip * 2 : c === 'need' ? Math.max(0, round.needKg - stock) * price : 0;
        const spend = Math.round(Math.min(want, room));
        return { spend, kg: Math.round((spend / price) * 10) / 10 };
    };

    const commit = async () => {
        if (!pickd) return;
        const out = await run({ type: 'month', choice: pickd });
        if (!out) return;
        setHistory((h) => [...h, out.reveal.result]);
        setShown(out.reveal.result);
        setPick(null);
        if (out.done) setDone(true);
        else setPrice(out.reveal.nextPrice);
    };

    const options: { id: CafeChoice; title: string; desc: string }[] = [
        { id: 'sip', title: '📅 Fixed amount', desc: `Spend ${formatCoins(round.sip)}, whatever the price` },
        { id: 'need', title: '🎯 Just what we need', desc: 'Top up to this month’s 10 kg' },
        { id: 'wait', title: '⏳ Wait for a dip', desc: 'Buy nothing; money earns interest' },
        { id: 'stock', title: '📦 Stock up', desc: `Spend ${formatCoins(round.sip * 2)} while it lasts` },
    ];

    return (
        <div className="space-y-3">
            <div className="flex gap-1">
                {Array.from({ length: round.months }, (_, i) => {
                    const h = history[i];
                    return (
                        <div key={i} className={`flex-1 rounded-md px-1 py-1 text-center border ${i === history.length && !done ? 'border-amber-400 bg-amber-500/10' : 'border-slate-800 bg-slate-900'}`}>
                            <p className="text-[9px] text-slate-500">M{i + 1}</p>
                            <p className="text-[11px] font-bold text-white tabular-nums">{h ? formatCoins(h.price) : i === history.length && !done ? formatCoins(price) : '?'}</p>
                        </div>
                    );
                })}
            </div>

            {shown && (
                <Card className={shown.emergencyKg ? 'border-rose-500/40' : 'border-emerald-500/30'}>
                    <p className="text-[12px] text-white font-bold mb-1">Month {shown.month} done</p>
                    {shown.interest !== 0 && <Row label="Interest on the fund" value={signed(shown.interest)} tone={shown.interest >= 0 ? 'pos' : 'neg'} />}
                    <Row label="Bought" value={shown.spent ? `${shown.kgBought} kg for ${formatCoins(shown.spent)}` : 'nothing'} />
                    {shown.emergencyKg > 0 && <Row label={`⚠ Ran out — ${shown.emergencyKg} kg at +50%`} value={`−${formatCoins(shown.emergencyCost)}`} tone="neg" />}
                </Card>
            )}

            {done ? (
                <SubmitButton busy={submitting} tone="emerald" label="See how the beans cost out" onClick={() => onSubmit({})} />
            ) : (
                <>
                    <Card>
                        <p className="text-white font-bold">Month {month} of {round.months}: beans at {formatCoins(price)}/kg</p>
                        <Row label="Bean fund (before this month's deposit)" value={formatCoins(fund)} tone={fund < 0 ? 'neg' : undefined} />
                        <Row label="In the store room" value={`${stock} / ${round.storageKg} kg`} />
                        <Row label="The café uses" value={`${round.needKg} kg a month`} tone="muted" />
                        <p className="text-[10px] text-slate-500 mt-1">{formatCoins(round.deposit)} goes into the fund each month and earns {round.fundRate * 100}% a month.</p>
                    </Card>
                    <div className="grid grid-cols-2 gap-2">
                        {options.map((o) => {
                            const p = preview(o.id);
                            return (
                                <Choice key={o.id} selected={pickd === o.id} onClick={() => setPick(o.id)}>
                                    <p className="font-bold">{o.title}</p>
                                    <p className="text-[10px] text-slate-400 leading-snug">{o.desc}</p>
                                    <p className="text-[10px] text-amber-300 mt-0.5">{p.kg ? `→ ${p.kg} kg` : '→ 0 kg'}{stock + p.kg < round.needKg ? ' · ⚠ short' : ''}</p>
                                </Choice>
                            );
                        })}
                    </div>
                    <ErrorNote error={error} />
                    <SubmitButton busy={busy} disabled={!pickd} label={`Lock in month ${month}`} onClick={commit} />
                </>
            )}
        </div>
    );
}

// =====================================================================
// L7 — DROP-SHIPPING: split the slots, take the shock, rebalance
// =====================================================================

type Line = { id: string; name: string; emoji: string; margin: number; demand: number };
type LineResult = { id: string; stocked: number; demand: number; sold: number; profit: number };

export function DropshipStoreGame({ round, step, onSubmit, busy: submitting }: GameProps) {
    const lines = round.lines as Line[];
    const { run, busy, error } = useStepCall(step);
    const [week, setWeek] = useState(0);
    const [alloc, setAlloc] = useState<Record<string, number>>(() => Object.fromEntries(lines.map((l) => [l.id, 0])));
    const [results, setResults] = useState<LineResult[][]>([]);
    const [shock, setShock] = useState<{ line: string; text: string } | null>(null);
    const [news, setNews] = useState<string | null>(null);
    const [showing, setShowing] = useState(false);
    const done = results.length >= round.weeks;
    const used = Object.values(alloc).reduce((a, b) => a + b, 0);
    const slowLine = week === 1 && news?.startsWith('It is not over') ? shock?.line : null;

    const expected = useMemo(() => lines.reduce((s, l) => {
        const n = alloc[l.id] ?? 0;
        const d = l.id === slowLine ? 1 : l.demand;
        return s + Math.min(n, d) * l.margin - n * round.listingFee;
    }, 0), [alloc, lines, round.listingFee, slowLine]);

    const commit = async () => {
        const out = await run({ type: 'week', alloc });
        if (!out) return;
        setResults((r) => [...r, out.reveal.results]);
        if (out.reveal.shock) setShock(out.reveal.shock);
        if (out.reveal.news) setNews(out.reveal.news);
        setShowing(true);
    };

    const last = results[results.length - 1];
    if (showing && last) {
        const total = last.reduce((s, r) => s + r.profit, 0);
        return (
            <div className="space-y-3">
                <p className="text-white font-bold">Week {results.length} results</p>
                {results.length === 1 && shock && <Card className="border-rose-500/40"><p className="text-[12px] text-rose-200">⚡ {shock.text}</p></Card>}
                <Card>
                    {last.map((r) => {
                        const l = lines.find((x) => x.id === r.id)!;
                        return (
                            <Row key={r.id} label={`${l.emoji} ${l.name}: ${r.sold}/${r.stocked} sold`} value={signed(r.profit)} tone={r.profit >= 0 ? 'pos' : 'neg'} />
                        );
                    })}
                    <div className="border-t border-slate-800 mt-1 pt-1"><Row label="Week profit" value={signed(total)} tone={total >= 0 ? 'pos' : 'neg'} /></div>
                </Card>
                {!done && news && <Card className="border-sky-500/40"><p className="text-[12px] text-sky-200">📰 {news}</p></Card>}
                {done
                    ? <SubmitButton busy={submitting} tone="emerald" label="Close the books" onClick={() => onSubmit({})} />
                    : <SubmitButton busy={busy} label="Rebalance for week 2" onClick={() => { setShowing(false); setWeek(1); }} />}
            </div>
        );
    }

    return (
        <div className="space-y-3">
            <div className="flex items-center justify-between">
                <p className="text-white font-bold">Week {week + 1} of {round.weeks}</p>
                <span className={`text-[12px] font-bold ${used > round.slots ? 'text-rose-400' : 'text-slate-300'}`}>{used} / {round.slots} slots</span>
            </div>
            <p className="text-[11px] text-slate-400">Each listed item costs {formatCoins(round.listingFee)} whether it sells or not. Unsold stock is wasted fees.</p>
            {lines.map((l) => (
                <Card key={l.id}>
                    <div className="flex items-center gap-2">
                        <span className="text-2xl">{l.emoji}</span>
                        <div className="flex-1 min-w-0">
                            <p className="text-white text-[13px] font-bold">
                                {l.name}{l.id === round.trending && <span className="ml-1 text-[9px] font-bold text-orange-300 bg-orange-500/15 border border-orange-500/40 rounded-full px-1.5 py-0.5">🔥 TRENDING</span>}
                            </p>
                            <p className="text-[10px] text-slate-400">
                                +{formatCoins(l.margin)} a sale · sells ~{l.id === slowLine ? <b className="text-rose-300">1 (slow)</b> : l.demand} a week
                            </p>
                        </div>
                        <Counter value={alloc[l.id] ?? 0} max={(alloc[l.id] ?? 0) + Math.max(0, round.slots - used)}
                            onChange={(v) => setAlloc((a) => ({ ...a, [l.id]: v }))} />
                    </div>
                </Card>
            ))}
            <Card><Row label="If everything sells as expected" value={signed(expected)} tone={expected >= 0 ? 'pos' : 'neg'} /></Card>
            <ErrorNote error={error} />
            <SubmitButton busy={busy} disabled={used === 0 || used > round.slots} label={`Run week ${week + 1}`} onClick={commit} />
        </div>
    );
}
