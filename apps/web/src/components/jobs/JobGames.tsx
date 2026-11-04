/**
 * The playable half of each side job. (The dog walk and the deliveries have
 * no screen — they are played in the 3D city, see game3d/JobWorld.tsx.)
 *
 * Every game gets the public round from the server and calls `onSubmit` with
 * what the player picked. None of them know the answers — scoring happens on
 * the server — so they only enforce "you have picked something for each item".
 * All of them are sized for the phone screen.
 */

import { useState } from 'react';
import { formatCoins } from '../../services/api';

export interface GameProps {
    round: any;
    onSubmit: (answers: Record<string, unknown>) => void;
    busy: boolean;
}

// ===========================================
// SHARED BITS
// ===========================================

function SubmitButton({ disabled, busy, label = 'Finish shift', onClick }: {
    disabled?: boolean; busy: boolean; label?: string; onClick: () => void;
}) {
    return (
        <button
            onClick={onClick}
            disabled={disabled || busy}
            className="w-full py-3 rounded-xl font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed bg-amber-500 hover:bg-amber-400 text-slate-900 disabled:bg-slate-700 disabled:text-slate-400"
        >
            {busy ? 'Checking…' : label}
        </button>
    );
}

function Step({ index, total }: { index: number; total: number }) {
    return (
        <div className="flex gap-1 mb-3">
            {Array.from({ length: total }, (_, i) => (
                <span key={i} className={`h-1 flex-1 rounded-full ${i < index ? 'bg-amber-400' : i === index ? 'bg-amber-200' : 'bg-slate-700'}`} />
            ))}
        </div>
    );
}

function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
    return <div className={`rounded-xl bg-slate-900 border border-slate-800 p-3 ${className}`}>{children}</div>;
}

function Choice({ selected, onClick, children, tone = 'amber' }: {
    selected: boolean; onClick: () => void; children: React.ReactNode; tone?: 'amber' | 'emerald' | 'rose';
}) {
    const on = tone === 'emerald' ? 'border-emerald-400 bg-emerald-500/15' : tone === 'rose' ? 'border-rose-400 bg-rose-500/15' : 'border-amber-400 bg-amber-500/15';
    return (
        <button
            onClick={onClick}
            className={`w-full text-left px-3 py-2 rounded-lg border text-[13px] transition-colors cursor-pointer ${selected ? `${on} text-white` : 'border-slate-700 bg-slate-800/60 text-slate-300 hover:border-slate-500'}`}
        >
            {children}
        </button>
    );
}

/** One-item-at-a-time flow used by most jobs. */
function useStepper<T>(count: number, initial: T) {
    const [index, setIndex] = useState(0);
    const [values, setValues] = useState<T[]>(() => Array.from({ length: count }, () => initial));
    const set = (v: T) => setValues((prev) => prev.map((x, i) => (i === index ? v : x)));
    return { index, setIndex, values, set, value: values[index], last: index === count - 1 };
}

// ===========================================
// L0 — CASHIER
// ===========================================

export function CashierGame({ round, onSubmit, busy }: GameProps) {
    const customers = round.customers as { item: string; emoji: string; price: number; paid: number }[];
    const denoms = round.denominations as number[];
    const s = useStepper<number[]>(customers.length, []);
    const c = customers[s.index];
    const total = s.value.reduce((a, b) => a + b, 0);

    const next = () => {
        if (s.last) onSubmit({ change: s.values.map((v) => v.reduce((a, b) => a + b, 0)) });
        else s.setIndex(s.index + 1);
    };

    return (
        <div className="space-y-3">
            <Step index={s.index} total={customers.length} />
            <Card className="text-center">
                <p className="text-4xl">{c.emoji}</p>
                <p className="text-white font-bold mt-1">{c.item}</p>
                <div className="flex justify-center gap-6 mt-2 text-[13px]">
                    <div><p className="text-slate-500 text-[10px]">PRICE</p><p className="text-white font-bold">{formatCoins(c.price)}</p></div>
                    <div><p className="text-slate-500 text-[10px]">PAID WITH</p><p className="text-emerald-400 font-bold">{formatCoins(c.paid)}</p></div>
                </div>
            </Card>

            <Card>
                <div className="flex items-center justify-between">
                    <span className="text-slate-400 text-xs">Change in your hand</span>
                    <span className="text-xl font-bold text-amber-300 tabular-nums">{formatCoins(total)}</span>
                </div>
                <div className="flex flex-wrap gap-1 mt-2 min-h-[1.5rem]">
                    {s.value.map((d, i) => (
                        <button key={i} onClick={() => s.set(s.value.filter((_, k) => k !== i))} title="Take back"
                            className="text-[11px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-500/40 cursor-pointer">
                            {formatCoins(d)} ✕
                        </button>
                    ))}
                </div>
            </Card>

            <div className="grid grid-cols-5 gap-1.5">
                {denoms.map((d) => (
                    <button key={d} onClick={() => s.set([...s.value, d])}
                        className={`py-2.5 rounded-lg text-[12px] font-bold cursor-pointer active:scale-95 transition-transform ${d >= 500 ? 'bg-emerald-700/60 text-emerald-100 border border-emerald-500/50' : 'bg-amber-700/50 text-amber-100 border border-amber-500/50 rounded-full'}`}>
                        {formatCoins(d).replace('.00', '')}
                    </button>
                ))}
            </div>
            <div className="flex gap-2">
                <button onClick={() => s.set([])} className="px-3 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer">Clear</button>
                <div className="flex-1">
                    <SubmitButton busy={busy} label={s.last ? 'Hand over & finish' : 'Hand over change'} onClick={next} />
                </div>
            </div>
        </div>
    );
}

// ===========================================
// L1 — TUTOR / L4 — PROPERTY HELPER (multiple choice)
// ===========================================

function MultipleChoice({ questions, header, onSubmit, busy, money }: {
    questions: { text: string; options: number[] }[];
    header: (i: number) => React.ReactNode;
    onSubmit: GameProps['onSubmit'];
    busy: boolean;
    money?: boolean;
}) {
    const s = useStepper<number>(questions.length, -1);
    const q = questions[s.index];
    return (
        <div className="space-y-3">
            <Step index={s.index} total={questions.length} />
            {header(s.index)}
            <Card><p className="text-white text-sm font-medium">{q.text}</p></Card>
            <div className="grid grid-cols-2 gap-2">
                {q.options.map((o, i) => (
                    <Choice key={i} selected={s.value === i} onClick={() => s.set(i)}>
                        <span className="font-bold tabular-nums">{money ? formatCoins(o) : o}</span>
                    </Choice>
                ))}
            </div>
            <SubmitButton busy={busy} disabled={s.value < 0} label={s.last ? 'Finish' : 'Next'}
                onClick={() => (s.last ? onSubmit({ picks: s.values }) : s.setIndex(s.index + 1))} />
        </div>
    );
}

export function TutorGame({ round, onSubmit, busy }: GameProps) {
    const questions = round.questions as { student: string; text: string; options: number[] }[];
    return (
        <MultipleChoice questions={questions} onSubmit={onSubmit} busy={busy}
            header={(i) => (
                <div className="flex items-end gap-2">
                    <span className="text-3xl leading-none">🧑‍🎓</span>
                    <div className="rounded-2xl rounded-bl-sm bg-violet-500/20 border border-violet-400/40 px-3 py-1.5">
                        <p className="text-[10px] font-bold text-violet-300">{questions[i].student}</p>
                        <p className="text-[12px] text-violet-100">Can you help me with this one?</p>
                    </div>
                </div>
            )} />
    );
}

export function PropertyHelperGame({ round, onSubmit, busy }: GameProps) {
    const tenants = round.tenants as { unit: string; name: string; rent: number; paid: number }[];
    const repair = round.repair as { what: string; emoji: string; cost: number };
    return (
        <MultipleChoice questions={round.questions} onSubmit={onSubmit} busy={busy} money
            header={() => (
                <Card className="!p-0 overflow-hidden">
                    <p className="px-3 py-1.5 text-[10px] font-bold text-slate-400 bg-slate-800/60">RENT SHEET</p>
                    {tenants.map((t) => (
                        <div key={t.unit} className="flex justify-between px-3 py-1.5 text-[12px] border-b border-slate-800">
                            <span className="text-slate-300">{t.unit} · {t.name}</span>
                            <span className="tabular-nums">
                                <span className="text-slate-500">due {formatCoins(t.rent)} · </span>
                                <span className={t.paid < t.rent ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'}>paid {formatCoins(t.paid)}</span>
                            </span>
                        </div>
                    ))}
                    <div className="flex justify-between px-3 py-1.5 text-[12px]">
                        <span className="text-slate-300">{repair.emoji} {repair.what}</span>
                        <span className="text-rose-400 font-bold tabular-nums">−{formatCoins(repair.cost)}</span>
                    </div>
                </Card>
            )} />
    );
}

// ===========================================
// L2 — CAFÉ COUNTER
// ===========================================

export function CafeGame({ round, onSubmit, busy }: GameProps) {
    const menu = round.menu as { id: string; name: string; emoji: string }[];
    const orders = round.orders as { customer: string; items: string[]; mood: string }[];
    const s = useStepper<{ items: string[]; fresh: boolean | null }>(orders.length, { items: [], fresh: null });
    const o = orders[s.index];
    const byId = (id: string) => menu.find((m) => m.id === id)!;

    const toggle = (id: string) =>
        s.set({ ...s.value, items: s.value.items.includes(id) ? s.value.items.filter((x) => x !== id) : [...s.value.items, id] });

    return (
        <div className="space-y-3">
            <Step index={s.index} total={orders.length} />
            <Card>
                <div className="flex items-center gap-3">
                    <span className="text-4xl">{o.customer}</span>
                    <div>
                        <p className="text-white text-sm font-bold">“{o.items.map((id) => `a ${byId(id).name.toLowerCase()}`).join(' and ')}, please.”</p>
                        <p className={`text-[11px] mt-0.5 ${o.mood.includes('hurry') ? 'text-rose-300' : 'text-slate-400'}`}>{o.mood}</p>
                    </div>
                </div>
            </Card>
            <div>
                <p className="text-[10px] font-bold text-slate-500 mb-1">1 · BUILD THE ORDER</p>
                <div className="grid grid-cols-3 gap-1.5">
                    {menu.map((m) => (
                        <Choice key={m.id} selected={s.value.items.includes(m.id)} onClick={() => toggle(m.id)}>
                            <span className="block text-center text-xl">{m.emoji}</span>
                            <span className="block text-center text-[10px]">{m.name}</span>
                        </Choice>
                    ))}
                </div>
            </div>
            <div>
                <p className="text-[10px] font-bold text-slate-500 mb-1">2 · HOW?</p>
                <div className="grid grid-cols-2 gap-2">
                    <Choice selected={s.value.fresh === false} onClick={() => s.set({ ...s.value, fresh: false })}>
                        <p className="font-bold">⚡ Serve now</p><p className="text-[10px] text-slate-400">Normal tip</p>
                    </Choice>
                    <Choice selected={s.value.fresh === true} onClick={() => s.set({ ...s.value, fresh: true })}>
                        <p className="font-bold">✨ Make it fresh</p><p className="text-[10px] text-slate-400">Bigger tip — takes longer</p>
                    </Choice>
                </div>
            </div>
            <SubmitButton busy={busy} disabled={!s.value.items.length || s.value.fresh === null} label={s.last ? 'Serve & finish' : 'Serve'}
                onClick={() => (s.last ? onSubmit({ orders: s.values }) : s.setIndex(s.index + 1))} />
        </div>
    );
}

// ===========================================
// L3 — GIG BOARD
// ===========================================

export function GigBoardGame({ round, onSubmit, busy }: GameProps) {
    const gigs = round.gigs as { id: string; title: string; emoji: string; hours: number; pay: number; dueDay: number }[];
    const hoursAvailable = round.hoursAvailable as number;
    const [picks, setPicks] = useState<string[]>([]);
    const hours = gigs.filter((g) => picks.includes(g.id)).reduce((s, g) => s + g.hours, 0);
    const over = hours > hoursAvailable;

    return (
        <div className="space-y-3">
            <Card>
                <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-slate-400">Hours booked</span>
                    <span className={`font-bold tabular-nums ${over ? 'text-rose-400' : 'text-white'}`}>{hours} / {hoursAvailable} h</span>
                </div>
                <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div className={`h-full transition-all ${over ? 'bg-rose-500' : 'bg-pink-400'}`} style={{ width: `${Math.min(100, (hours / hoursAvailable) * 100)}%` }} />
                </div>
                {over && <p className="text-[10px] text-rose-300 mt-1.5">Overbooked — the last gigs will be missed (late fee {formatCoins(round.lateFee)} each).</p>}
            </Card>
            <div className="space-y-2">
                {gigs.map((g) => (
                    <Choice key={g.id} selected={picks.includes(g.id)} onClick={() => setPicks((p) => (p.includes(g.id) ? p.filter((x) => x !== g.id) : [...p, g.id]))}>
                        <div className="flex items-center gap-2">
                            <span className="text-xl">{g.emoji}</span>
                            <div className="flex-1">
                                <p className="font-bold">{g.title}</p>
                                <p className="text-[10px] text-slate-400">{g.hours} h · due day {g.dueDay} · {formatCoins(Math.round(g.pay / g.hours))}/h</p>
                            </div>
                            <span className="text-emerald-400 font-bold tabular-nums">{formatCoins(g.pay)}</span>
                        </div>
                    </Choice>
                ))}
            </div>
            <SubmitButton busy={busy} disabled={!picks.length} label="Work the week" onClick={() => onSubmit({ picks })} />
        </div>
    );
}

// ===========================================
// L3 — BIKE REPAIR
// ===========================================

export function BikeRepairGame({ round, onSubmit, busy }: GameProps) {
    const kits = round.kits as { id: string; label: string; fee: number; fixes: string[] }[];
    const bikes = round.bikes as { owner: string; symptom: string }[];
    const fixes = round.fixes as { id: string; label: string; emoji: string }[];
    const [kit, setKit] = useState<string | null>(null);
    const [chosen, setChosen] = useState<string[]>(() => bikes.map(() => ''));
    const kitDef = kits.find((k) => k.id === kit);

    if (!kitDef) {
        return (
            <div className="space-y-3">
                <p className="text-[10px] font-bold text-slate-500">TODAY'S BIKES</p>
                {bikes.map((b) => (
                    <Card key={b.owner} className="!py-2"><p className="text-[13px] text-white">🚲 <b>{b.owner}</b> — {b.symptom}</p></Card>
                ))}
                <p className="text-[10px] font-bold text-slate-500 pt-1">RENT A KIT · {formatCoins(round.payPerFix)} PER BIKE FIXED</p>
                <div className="grid grid-cols-2 gap-2">
                    {kits.map((k) => (
                        <Choice key={k.id} selected={false} onClick={() => setKit(k.id)}>
                            <p className="font-bold">{k.label}</p>
                            <p className="text-rose-300 text-[11px] font-bold">fee {formatCoins(k.fee)}</p>
                            <p className="text-[10px] text-slate-400 mt-0.5">{k.fixes.map((f) => fixes.find((x) => x.id === f)?.emoji).join(' ')} {k.fixes.length === fixes.length ? 'fixes everything' : 'no brakes'}</p>
                        </Choice>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-3">
            <p className="text-xs text-slate-400">Using the <b className="text-white">{kitDef.label}</b> (−{formatCoins(kitDef.fee)})</p>
            {bikes.map((b, i) => (
                <Card key={b.owner}>
                    <p className="text-[13px] text-white mb-2">🚲 <b>{b.owner}</b> — {b.symptom}</p>
                    <div className="grid grid-cols-3 gap-1.5">
                        {fixes.map((f) => {
                            const can = kitDef.fixes.includes(f.id);
                            return (
                                <button key={f.id} disabled={!can}
                                    onClick={() => setChosen((c) => c.map((x, k) => (k === i ? f.id : x)))}
                                    className={`py-1.5 rounded-lg border text-[10px] leading-tight cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${chosen[i] === f.id ? 'border-teal-400 bg-teal-500/15 text-white' : 'border-slate-700 bg-slate-800/60 text-slate-300'}`}>
                                    <span className="block text-base">{f.emoji}</span>{f.label}
                                </button>
                            );
                        })}
                    </div>
                </Card>
            ))}
            <SubmitButton busy={busy} disabled={!chosen.some(Boolean)}
                label="Return the bikes" onClick={() => onSubmit({ kit, fixes: chosen })} />
        </div>
    );
}

// ===========================================
// L4 — PHOTOGRAPHER
// ===========================================

export function PhotographerGame({ round, onSubmit, busy }: GameProps) {
    const photos = round.photos as { id: string; emoji: string; caption: string }[];
    const [picks, setPicks] = useState<string[]>([]);
    return (
        <div className="space-y-3">
            <Card className="!py-2 text-[11px] text-slate-400 flex justify-between">
                <span>+{formatCoins(round.payPerPhoto)} good</span>
                <span>−{formatCoins(round.penaltyPerBad)} bad</span>
                <span>camera −{formatCoins(round.cameraFee)}</span>
            </Card>
            <div className="grid grid-cols-2 gap-2">
                {photos.map((p) => {
                    const on = picks.includes(p.id);
                    return (
                        <button key={p.id} onClick={() => setPicks((x) => (on ? x.filter((y) => y !== p.id) : [...x, p.id]))}
                            className={`rounded-xl border p-2 text-center cursor-pointer transition-colors ${on ? 'border-red-400 bg-red-500/15' : 'border-slate-700 bg-slate-900 hover:border-slate-500'}`}>
                            <span className="block text-3xl">{p.emoji}</span>
                            <span className="block text-[10px] text-slate-300 mt-1 leading-tight">{p.caption}</span>
                            {on && <span className="block text-[9px] font-bold text-red-300 mt-1">✓ SENDING</span>}
                        </button>
                    );
                })}
            </div>
            <SubmitButton busy={busy} disabled={!picks.length} label={`Send ${picks.length} photo${picks.length === 1 ? '' : 's'}`} onClick={() => onSubmit({ picks })} />
        </div>
    );
}

// ===========================================
// L5 — DROP SHIPPING
// ===========================================

export function DropshipGame({ round, onSubmit, busy }: GameProps) {
    const products = round.products as { id: string; name: string; emoji: string; price: number; supplierCost: number; costChange: number; shipping: number; sales: number }[];
    const max = round.pickCount as number;
    const [picks, setPicks] = useState<string[]>([]);
    const toggle = (id: string) => setPicks((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < max ? [...p, id] : p));

    return (
        <div className="space-y-2">
            <p className="text-[11px] text-slate-400">Pick <b className="text-white">{max}</b> to list this week · {picks.length}/{max}</p>
            {products.map((p) => (
                <Choice key={p.id} selected={picks.includes(p.id)} onClick={() => toggle(p.id)}>
                    <div className="flex items-center gap-2">
                        <span className="text-2xl">{p.emoji}</span>
                        <div className="flex-1 min-w-0">
                            <p className="font-bold">{p.name} <span className="text-slate-400 font-normal text-[11px]">sells at {formatCoins(p.price)}</span></p>
                            <p className="text-[10px] text-slate-400">
                                supplier {formatCoins(p.supplierCost)}
                                {p.costChange !== 0 && <span className={p.costChange > 0 ? 'text-rose-400' : 'text-emerald-400'}> ({p.costChange > 0 ? '+' : ''}{p.costChange}% today)</span>}
                                {' · '}ship {formatCoins(p.shipping)} · ~{p.sales} sales
                            </p>
                        </div>
                    </div>
                </Choice>
            ))}
            <div className="pt-1">
                <SubmitButton busy={busy} disabled={picks.length !== max} label="Open the store" onClick={() => onSubmit({ picks })} />
            </div>
        </div>
    );
}

// ===========================================
// L5 — CAFÉ PRICING
// ===========================================

export function CafePricingGame({ round, onSubmit, busy }: GameProps) {
    const days = round.days as { day: string; milkCost: number; otherCost: number; options: { price: number; customers: number }[] }[];
    const s = useStepper<number>(days.length, -1);
    const d = days[s.index];
    return (
        <div className="space-y-3">
            <Step index={s.index} total={days.length} />
            <Card>
                <p className="text-white font-bold">{d.day}</p>
                <div className="flex justify-between text-[12px] mt-1.5">
                    <span className="text-slate-400">🥛 Milk per cup</span><span className="text-white tabular-nums">{formatCoins(d.milkCost)}</span>
                </div>
                <div className="flex justify-between text-[12px]">
                    <span className="text-slate-400">☕ Beans + cup</span><span className="text-white tabular-nums">{formatCoins(d.otherCost)}</span>
                </div>
                <div className="flex justify-between text-[12px] border-t border-slate-800 mt-1 pt-1">
                    <span className="text-slate-300 font-bold">Cost per cup</span><span className="text-rose-300 font-bold tabular-nums">{formatCoins(d.milkCost + d.otherCost)}</span>
                </div>
            </Card>
            <p className="text-[10px] font-bold text-slate-500">PICK TODAY'S PRICE</p>
            {d.options.map((o, i) => (
                <Choice key={i} selected={s.value === i} onClick={() => s.set(i)}>
                    <div className="flex justify-between">
                        <span className="font-bold">{formatCoins(o.price)} a cup</span>
                        <span className="text-slate-400 text-[11px]">~{o.customers} customers</span>
                    </div>
                </Choice>
            ))}
            <SubmitButton busy={busy} disabled={s.value < 0} label={s.last ? 'Close the café' : 'Next day'}
                onClick={() => (s.last ? onSubmit({ picks: s.values }) : s.setIndex(s.index + 1))} />
        </div>
    );
}

// ===========================================
// L5 — MARKET VENDOR
// ===========================================

export function MarketVendorGame({ round, onSubmit, busy }: GameProps) {
    const days = round.days as { day: string; fruits: { id: string; name: string; emoji: string; buyPrice: number; news: string }[] }[];
    const budget = round.budget as number;
    const s = useStepper<number>(days.length, -1);
    const d = days[s.index];
    return (
        <div className="space-y-3">
            <Step index={s.index} total={days.length} />
            <p className="text-xs text-slate-400">{d.day} · budget <b className="text-white">{formatCoins(budget)}</b> — spend it all on one fruit</p>
            <p className="text-[10px] text-slate-500">Evening price: good news ≈ +60% · no news ≈ +20% · bad news ≈ −20%</p>
            {d.fruits.map((f, i) => (
                <Choice key={f.id} selected={s.value === i} onClick={() => s.set(i)}>
                    <div className="flex items-center gap-2">
                        <span className="text-2xl">{f.emoji}</span>
                        <div className="flex-1 min-w-0">
                            <p className="font-bold">{f.name} <span className="text-slate-400 font-normal text-[11px]">{formatCoins(f.buyPrice)}/crate · {Math.floor(budget / f.buyPrice)} crates</span></p>
                            <p className="text-[10px] text-sky-300">📰 {f.news}</p>
                        </div>
                    </div>
                </Choice>
            ))}
            <SubmitButton busy={busy} disabled={s.value < 0} label={s.last ? 'Pack up the stall' : 'Next day'}
                onClick={() => (s.last ? onSubmit({ picks: s.values }) : s.setIndex(s.index + 1))} />
        </div>
    );
}

export const GAMES: Record<string, (p: GameProps) => JSX.Element> = {
    cashier: CashierGame,
    tutor: TutorGame,
    cafe: CafeGame,
    gig_board: GigBoardGame,
    bike_repair: BikeRepairGame,
    property_helper: PropertyHelperGame,
    photographer: PhotographerGame,
    dropship: DropshipGame,
    cafe_pricing: CafePricingGame,
    market_vendor: MarketVendorGame,
};
