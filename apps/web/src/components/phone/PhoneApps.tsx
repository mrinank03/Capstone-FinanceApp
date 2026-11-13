/**
 * The phone's app views.
 *
 * Each one reads from the endpoint that owns the data rather than from a
 * combined blob, so an app that is locked never fetches anything and an app the
 * player is looking at is always current. They are read-only on purpose —
 * decisions belong to the buildings in the city, the phone is where you find out
 * what your decisions did.
 */

import { useEffect, useState } from 'react';
import {
    TrendingUp, TrendingDown, Wallet, Receipt, Landmark,
    Home, Target, Bot, ChevronRight, AlertCircle,
} from 'lucide-react';
import { api, formatCoins } from '../../services/api';
import { useGameStore } from '../../stores/game';
import { useProgressionStore } from '../../stores/progression';
import { useOverlayStore } from '../../stores/overlay';
import { useTaxStore } from '../../stores/tax';
import NarratorButton from '../narrator/NarratorButton';
import JobsApp from '../jobs/JobsApp';

// ===========================================
// SHARED BITS
// ===========================================

function Row({ label, value, tone = 'neutral', hint }: {
    label: string;
    value: string;
    tone?: 'positive' | 'negative' | 'neutral';
    hint?: string;
}) {
    const colour =
        tone === 'positive' ? 'text-emerald-400' : tone === 'negative' ? 'text-rose-400' : 'text-white';
    return (
        <div className="flex items-start justify-between gap-3 px-3 py-2.5 border-b border-slate-800 last:border-0">
            <div className="min-w-0">
                <p className="text-slate-300 text-[13px] font-medium leading-tight">{label}</p>
                {hint && <p className="text-slate-500 text-[10px] leading-snug mt-0.5">{hint}</p>}
            </div>
            <span className={`text-[13px] font-bold tabular-nums shrink-0 ${colour}`}>{value}</span>
        </div>
    );
}

function Section({ title, icon: Icon, children }: {
    title: string;
    icon: React.ComponentType<{ className?: string }>;
    children: React.ReactNode;
}) {
    return (
        <div className="m-3 rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
            <div className="flex items-center gap-2 px-3 py-2 bg-slate-800/60">
                <Icon className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wide">{title}</span>
            </div>
            {children}
        </div>
    );
}

function Empty({ text }: { text: string }) {
    return <p className="px-3 py-6 text-center text-slate-500 text-xs">{text}</p>;
}

function Loading() {
    return (
        <div className="flex justify-center py-10">
            <div className="animate-spin rounded-full h-6 w-6 border-2 border-slate-500 border-t-transparent" />
        </div>
    );
}

/** Small hook so every app has the same load/empty behaviour. */
function useEndpoint<T>(url: string | null) {
    const [data, setData] = useState<T | null>(null);
    const [loading, setLoading] = useState(Boolean(url));

    useEffect(() => {
        if (!url) return;
        let cancelled = false;
        setLoading(true);
        api.get(url)
            .then((r) => !cancelled && setData(r.data.data))
            .catch(() => !cancelled && setData(null))
            .finally(() => !cancelled && setLoading(false));
        return () => { cancelled = true; };
    }, [url]);

    return { data, loading };
}

// ===========================================
// FINANCES
// ===========================================

function FinancesApp() {
    const gameState = useGameStore((s) => s.gameState);
    const { data: bank } = useEndpoint<any>('/api/bank/account');
    const { data: tax } = useEndpoint<any>('/api/tax/summary');

    if (!gameState) return <Loading />;

    const income = gameState.monthlyIncome ?? 0;
    const expenses = bank?.monthlyExpenses ?? gameState.monthlyExpenses ?? 0;
    const monthlyTax = tax?.monthlyTax ?? 0;
    const surplus = income - expenses - monthlyTax;

    return (
        <>
            <div className="m-3 rounded-xl bg-gradient-to-br from-emerald-600/25 to-slate-900 border border-emerald-500/30 p-4">
                <p className="text-[10px] text-emerald-300 font-bold uppercase tracking-wide">Net worth</p>
                <p className="text-3xl font-display font-extrabold text-white tabular-nums">
                    {formatCoins(gameState.netWorth ?? 0)}
                </p>
                <div className="flex gap-4 mt-2">
                    <div>
                        <p className="text-[9px] text-slate-400">Cash</p>
                        <p className="text-sm font-bold text-white tabular-nums">{formatCoins(gameState.cash)}</p>
                    </div>
                    <div>
                        <p className="text-[9px] text-slate-400">Savings</p>
                        <p className="text-sm font-bold text-white tabular-nums">
                            {formatCoins(bank?.savings ?? gameState.savings ?? 0)}
                        </p>
                    </div>
                </div>
            </div>

            <Section title="Every month" icon={Wallet}>
                <Row label="Income" value={`+${formatCoins(income)}`} tone="positive" />
                <Row label="Income tax" value={`−${formatCoins(monthlyTax)}`} tone="negative" hint="Taken before the money is yours to plan with" />
                <Row label="Fixed expenses" value={`−${formatCoins(expenses)}`} tone="negative" hint="Out whatever else happens this month" />
                <Row
                    label="Left to save or invest"
                    value={formatCoins(Math.max(0, surplus))}
                    tone={surplus > 0 ? 'positive' : 'negative'}
                    hint="This is the number to budget around — not your salary"
                />
            </Section>

            {bank?.expenseBreakdown?.length > 0 && (
                <Section title="Where the expenses go" icon={Receipt}>
                    {bank.expenseBreakdown.map((e: any) => (
                        <Row key={e.id} label={e.name} value={formatCoins(e.amount)} tone="negative" />
                    ))}
                </Section>
            )}

            {/* Level 0 is taught here rather than in a building: income, expenses and
                tax are numbers on a screen, not places you can walk into. Each of
                these completes one of its objectives once read to the end. */}
            <div className="mx-3 mb-4 rounded-xl bg-slate-900 border border-slate-800 p-3 space-y-2">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    Ask Fin
                </p>
                <div data-tutorial="ask-income">
                    <NarratorButton dialogueId="l0_income" label="What am I actually earning?" />
                </div>
                <NarratorButton dialogueId="l0_expenses" label="What are these fixed expenses?" />
                <NarratorButton dialogueId="l0_tax" label="Why is tax coming out already?" />
            </div>
        </>
    );
}

// ===========================================
// QUESTS
// ===========================================

function QuestsApp() {
    const progression = useProgressionStore((s) => s.progression);
    const { openOverlay } = useOverlayStore();
    const { data, loading } = useEndpoint<any>('/api/quests');

    if (!progression || loading) return <Loading />;

    return (
        <>
            <Section title={`Level ${progression.financeLevel} — ${progression.levelName}`} icon={Target}>
                {progression.objectives.map((o) => (
                    <Row
                        key={o.id}
                        label={o.label}
                        value={o.complete ? 'Done' : 'To do'}
                        tone={o.complete ? 'positive' : 'neutral'}
                        hint={o.complete ? undefined : o.progress ? `${o.hint} ${o.progress}` : o.hint}
                    />
                ))}
            </Section>

            <Section title="Side quests" icon={Target}>
                {!data?.unlocked ? (
                    <Empty text="Side quests unlock at Level 1." />
                ) : data.quests.length === 0 ? (
                    <Empty text="Nothing available yet." />
                ) : (
                    data.quests.map((q: any) => (
                        <button
                            key={q.id}
                            onClick={() => openOverlay('side_quest')}
                            className="w-full flex items-center gap-2 px-3 py-2.5 border-b border-slate-800 last:border-0 hover:bg-slate-800/50 transition-colors cursor-pointer text-left"
                        >
                            <div className="min-w-0 flex-1">
                                <p className="text-[13px] font-semibold text-white leading-tight">{q.title}</p>
                                <p className="text-[10px] text-slate-500 leading-snug mt-0.5 line-clamp-2">{q.scenario}</p>
                            </div>
                            {q.completed && <span className="text-[9px] font-bold text-emerald-400 shrink-0">DONE</span>}
                            <ChevronRight className="w-4 h-4 text-slate-600 shrink-0" />
                        </button>
                    ))
                )}
            </Section>
        </>
    );
}

// ===========================================
// BANKING
// ===========================================

function BankingApp() {
    const { data: bank, loading } = useEndpoint<any>('/api/bank/account');
    const { data: loans } = useEndpoint<any[]>('/api/loans');
    const { openOverlay } = useOverlayStore();
    const canLoans = useProgressionStore((s) => s.canOpenOverlay('loans'));

    if (loading) return <Loading />;
    if (!bank) return <Empty text="Could not reach the bank." />;

    return (
        <>
            <Section title="Savings" icon={Landmark}>
                <Row label="Balance" value={formatCoins(bank.savings)} />
                <Row label="Interest rate" value={`${(bank.savingsApy * 100).toFixed(2)}%`} hint="Paid on the balance, a little each day" />
                <Row label="Earned so far" value={formatCoins(bank.interestEarned)} tone="positive" />
                <Row label="Roughly per day" value={formatCoins(bank.dailyInterest)} tone="positive" />
            </Section>

            {bank.creditCard && (
                <Section title="Credit card" icon={AlertCircle}>
                    <Row
                        label="Balance"
                        value={formatCoins(bank.creditCard.balance)}
                        tone={bank.creditCard.balance > 0 ? 'negative' : 'positive'}
                        hint={bank.creditCard.balance > 0 ? 'Carrying a balance is the expensive way to use a card' : 'Clear — costs you nothing'}
                    />
                    <Row label="Limit" value={formatCoins(bank.creditCard.limit)} />
                    <Row label="Interest rate" value={`${(bank.creditCard.apr * 100).toFixed(0)}% a year`} tone="negative" />
                    {bank.creditCard.balance > 0 && (
                        <Row label="Minimum due" value={formatCoins(bank.creditCard.minimumDue)} />
                    )}
                </Section>
            )}

            <Section title="Loans" icon={Receipt}>
                {!loans || loans.length === 0 ? (
                    <Empty text="No loans. Nothing owed." />
                ) : (
                    loans.map((l) => (
                        <div key={l.id} className="px-3 py-2.5 border-b border-slate-800 last:border-0">
                            <div className="flex items-center justify-between">
                                <p className="text-[13px] font-semibold text-white">{l.name}</p>
                                <p className="text-[13px] font-bold text-rose-400 tabular-nums">
                                    {formatCoins(l.outstanding)}
                                </p>
                            </div>
                            <div className="mt-1.5 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                                <div className="h-full bg-emerald-500" style={{ width: `${l.progressPercent}%` }} />
                            </div>
                            <p className="text-[10px] text-slate-500 mt-1">
                                EMI {formatCoins(l.emi)} · {l.monthsPaid}/{l.tenureMonths} months · interest paid {formatCoins(l.interestPaid)}
                                {l.missedPayments > 0 && ` · ${l.missedPayments} missed`}
                            </p>
                        </div>
                    ))
                )}
            </Section>

            {/* The bank and loans used to be bottom-bar buttons; they open from here now. */}
            <div className={`px-3 pb-4 grid gap-2 ${canLoans ? 'grid-cols-2' : 'grid-cols-1'}`}>
                <button
                    data-tutorial="phone-open-bank"
                    onClick={() => openOverlay('bank', 'bank')}
                    className="py-2.5 rounded-xl bg-blue-500 hover:bg-blue-400 text-white font-bold text-sm transition-colors cursor-pointer"
                >
                    Open the bank
                </button>
                {canLoans && (
                    <button
                        data-tutorial="phone-open-loans"
                        onClick={() => openOverlay('loans')}
                        className="py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-sm transition-colors cursor-pointer"
                    >
                        Loans
                    </button>
                )}
            </div>
        </>
    );
}

// ===========================================
// NEWS
// ===========================================

function NewsApp() {
    const { data, loading } = useEndpoint<any[]>('/api/news');
    if (loading) return <Loading />;
    if (!data || data.length === 0) return <Empty text="Nothing in the paper today." />;

    return (
        <div className="p-3 space-y-2">
            {data.map((item) => (
                <div
                    key={item.id}
                    className="rounded-xl bg-slate-900 border border-slate-800 p-3"
                    style={{
                        borderLeftWidth: '3px',
                        borderLeftColor:
                            item.sentiment === 'positive' ? '#22c55e'
                            : item.sentiment === 'negative' ? '#f43f5e'
                            : '#64748b',
                    }}
                >
                    <div className="flex items-center gap-1.5 mb-1">
                        <span className="text-[9px] font-bold uppercase tracking-wide text-slate-500">
                            {item.category}
                        </span>
                        {item.sentiment === 'positive' && <TrendingUp className="w-3 h-3 text-emerald-400" />}
                        {item.sentiment === 'negative' && <TrendingDown className="w-3 h-3 text-rose-400" />}
                    </div>
                    <p className="text-[13px] font-bold text-white leading-tight">{item.headline}</p>
                    <p className="text-[11px] text-slate-400 leading-snug mt-1">{item.body}</p>
                </div>
            ))}
        </div>
    );
}

// ===========================================
// PROPERTY
// ===========================================

function PropertyApp() {
    const { data, loading } = useEndpoint<any[]>('/api/property');
    const { openOverlay } = useOverlayStore();

    if (loading) return <Loading />;

    return (
        <>
            <Section title="What you own" icon={Home}>
                {!data || data.length === 0 ? (
                    <Empty text="No property yet. Rex has the listings." />
                ) : (
                    data.map((p) => (
                        <div key={p.id} className="px-3 py-2.5 border-b border-slate-800 last:border-0">
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-[13px] font-semibold text-white">{p.name}</p>
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-slate-800 text-slate-300 shrink-0">
                                    {p.isPrimary ? 'HOME' : p.isRented ? 'LET' : 'EMPTY'}
                                </span>
                            </div>
                            <div className="grid grid-cols-2 gap-x-3 mt-1.5">
                                <p className="text-[10px] text-slate-500">
                                    Value <span className="text-slate-300 font-semibold">{formatCoins(p.currentValue)}</span>
                                </p>
                                <p className="text-[10px] text-slate-500">
                                    Paid <span className="text-slate-300 font-semibold">{formatCoins(p.purchasePrice)}</span>
                                </p>
                                {p.isRented && (
                                    <p className="text-[10px] text-slate-500 col-span-2">
                                        Rent <span className="text-emerald-400 font-semibold">{formatCoins(p.monthlyRent)}/month</span>
                                        {' — taxable income'}
                                    </p>
                                )}
                            </div>
                        </div>
                    ))
                )}
            </Section>

            <div className="px-3 pb-4">
                <button
                    onClick={() => openOverlay('properties')}
                    className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-sm transition-colors cursor-pointer"
                >
                    Open the estate agent
                </button>
            </div>
        </>
    );
}

// ===========================================
// TAX
// ===========================================

function TaxApp() {
    const [tab, setTab] = useState<'returns' | 'year' | 'calc'>('returns');
    const { openOverlay } = useOverlayStore();
    return (
        <>
            <div className="m-3 grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
                {([['returns', 'Returns'], ['year', 'This year'], ['calc', 'Calculator']] as const).map(([id, label]) => (
                    <button
                        key={id}
                        onClick={() => setTab(id)}
                        className={`py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${tab === id ? 'bg-rose-500 text-white' : 'text-slate-400 hover:text-white'}`}
                    >
                        {label}
                    </button>
                ))}
            </div>
            {tab === 'returns' && <TaxReturnsTab />}
            {tab === 'year' && <TaxYearTab />}
            {tab === 'calc' && <TaxCalculatorTab />}
            {/* The Tax Office panel (how the slabs work) opens from here. */}
            <div className="px-3 pb-4">
                <button
                    data-tutorial="phone-open-tax"
                    onClick={() => openOverlay('tax')}
                    className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm transition-colors cursor-pointer"
                >
                    Open the tax office
                </button>
            </div>
        </>
    );
}

const fmtDay = (iso: string) =>
    new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function TaxReturnsTab() {
    const { data, loading } = useEndpoint<any>('/api/tax/returns');
    const openReturn = useTaxStore((s) => s.openReturn);
    if (loading) return <Loading />;
    if (!data) return <Empty text="Could not load your returns." />;
    return (
        <>
            {data.taxDue > 0 && (
                <p className="mx-3 mb-1 px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-300">
                    {formatCoins(data.taxDue)} of tax is still owed; it will be taken from your next salary.
                </p>
            )}
            <Section title="Income tax returns" icon={Receipt}>
                {data.returns.length === 0 ? (
                    <Empty text="No returns yet. Your first is filed on 31 March, when the financial year ends." />
                ) : (
                    data.returns.map((r: any) => (
                        <button
                            key={r.id}
                            onClick={() => openReturn(r.id)}
                            className="w-full flex items-center justify-between gap-2 px-3 py-2.5 border-b border-slate-800 last:border-0 text-left hover:bg-slate-800/50 cursor-pointer"
                        >
                            <div className="min-w-0">
                                <p className="text-[13px] font-bold text-white flex items-center gap-1.5">
                                    {r.label}
                                    {data.unseenId === r.id && <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[9px] font-bold">NEW</span>}
                                </p>
                                <p className="text-[10px] text-slate-500">
                                    Filed {fmtDay(r.filedAt)} · {r.balance > 0 ? `paid ${formatCoins(r.balance)}` : r.balance < 0 ? `refund ${formatCoins(-r.balance)}` : 'nil balance'}
                                </p>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                        </button>
                    ))
                )}
            </Section>
        </>
    );
}

function TaxYearTab() {
    const { data, loading } = useEndpoint<any>('/api/tax/year');
    if (loading) return <Loading />;
    if (!data) return <Empty text="No tax information." />;
    const e = data.estimate;
    return (
        <>
            <Section title={`${data.label} so far`} icon={Receipt}>
                <Row label="Salary" value={formatCoins(e.income.salary)} hint="Tax taken monthly on the payslip (TDS)" />
                <Row label="Savings interest" value={formatCoins(e.income.savingsInterest)} />
                <Row label="FD interest" value={formatCoins(e.income.fdInterest)} />
                <Row label="Gig income" value={formatCoins(e.income.gigIncome)} />
                <Row label="Rental income" value={formatCoins(e.income.rentIncome)} />
                <Row label="Short-term gains" value={formatCoins(e.capitalGains.stcg)} hint={`20% above ${formatCoins(data.rules.allowance)}`} />
                <Row label="Long-term gains" value={formatCoins(e.capitalGains.ltcg)} hint={`10% above ${formatCoins(data.rules.allowance)}`} />
            </Section>
            <Section title="If you filed today" icon={TrendingUp}>
                <Row label="Income tax" value={formatCoins(e.incomeTax.totalTax)} tone="negative" />
                <Row label="Capital gains tax" value={formatCoins(e.capitalGains.stcgTax + e.capitalGains.ltcgTax)} tone="negative" />
                <Row label="Already paid (TDS)" value={formatCoins(e.tdsPaid)} tone="positive" />
                <Row
                    label={e.balance >= 0 ? 'Estimated tax payable' : 'Estimated refund'}
                    value={formatCoins(Math.abs(e.balance))}
                    tone={e.balance > 0 ? 'negative' : 'positive'}
                    hint={`The return is filed on ${fmtDay(data.filingDate)}`}
                />
            </Section>
        </>
    );
}

function TaxCalculatorTab() {
    const [income, setIncome] = useState('60000');
    const [stcg, setStcg] = useState('0');
    const [ltcg, setLtcg] = useState('0');
    const [result, setResult] = useState<any>(null);

    useEffect(() => {
        const coins = (v: string) => Math.max(0, Math.round((parseFloat(v) || 0) * 100));
        const t = setTimeout(() => {
            api.get(`/api/tax/calculate?income=${coins(income)}&stcg=${coins(stcg)}&ltcg=${coins(ltcg)}`)
                .then((r) => setResult(r.data.data))
                .catch(() => setResult(null));
        }, 250);
        return () => clearTimeout(t);
    }, [income, stcg, ltcg]);

    const field = (label: string, value: string, set: (v: string) => void, hint: string) => (
        <label className="block px-3 py-2 border-b border-slate-800 last:border-0">
            <span className="text-slate-300 text-[12px] font-medium">{label}</span>
            <input
                type="number"
                min={0}
                value={value}
                onChange={(e) => set(e.target.value)}
                className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm tabular-nums focus:outline-none focus:border-rose-400"
            />
            <span className="text-slate-500 text-[10px]">{hint}</span>
        </label>
    );

    const e = result;
    const used = e ? e.incomeTax.bands.filter((b: any) => b.taxableInBand > 0) : [];
    return (
        <>
            <Section title="Your numbers (per year)" icon={Wallet}>
                {field('Yearly income', income, setIncome, 'Salary, interest, gigs and rent together')}
                {field('Short-term gains', stcg, setStcg, 'Investments held under 12 months')}
                {field('Long-term gains', ltcg, setLtcg, 'Investments held 12 months or more')}
            </Section>
            {e && (
                <>
                    <Section title="Income tax on slabs" icon={Receipt}>
                        {used.length === 0 ? (
                            <Empty text="No income, no income tax." />
                        ) : (
                            used.map((b: any, i: number) => (
                                <Row
                                    key={i}
                                    label={`${formatCoins(b.from)} – ${b.to === null ? 'above' : formatCoins(b.to)} at ${(b.rate * 100).toFixed(0)}%`}
                                    value={formatCoins(b.tax)}
                                    tone="negative"
                                    hint={`${formatCoins(b.taxableInBand)} in this slab`}
                                />
                            ))
                        )}
                        <Row label="Income tax" value={formatCoins(e.incomeTax.totalTax)} tone="negative" />
                    </Section>
                    <Section title="Capital gains tax" icon={TrendingUp}>
                        <Row label="Short-term (20%)" value={formatCoins(e.capitalGains.stcgTax)} tone="negative" hint={`${formatCoins(e.capitalGains.stcgTaxable)} taxable after the ${formatCoins(e.capitalGains.allowance)} allowance`} />
                        <Row label="Long-term (10%)" value={formatCoins(e.capitalGains.ltcgTax)} tone="negative" hint={`${formatCoins(e.capitalGains.ltcgTaxable)} taxable after the ${formatCoins(e.capitalGains.allowance)} allowance`} />
                    </Section>
                    <Section title="Total" icon={Landmark}>
                        <Row label="Total tax" value={formatCoins(e.totalTax)} tone="negative" />
                        <Row label="Kept after tax" value={formatCoins(e.income.total + e.capitalGains.stcg + e.capitalGains.ltcg - e.totalTax)} tone="positive" />
                        <Row label="Effective rate" value={`${(e.effectiveRate * 100).toFixed(1)}%`} hint="Total tax ÷ everything earned" />
                        <Row label="Top slab" value={`${(e.incomeTax.marginalRate * 100).toFixed(0)}%`} hint="Only the income inside it pays this rate" />
                        <Row label="Tax per month on this salary" value={formatCoins(e.monthlyIncomeTax)} hint="What the payslip would deduct" />
                    </Section>
                </>
            )}
        </>
    );
}

// ===========================================
// MARKET
// ===========================================

function MarketApp() {
    const { data, loading } = useEndpoint<any>('/api/portfolio');
    const { openOverlay } = useOverlayStore();
    const level = useProgressionStore((s) => s.progression?.financeLevel ?? 0);

    if (loading) return <Loading />;

    const holdings = data?.holdings ?? [];

    return (
        <>
            <div className="m-3 rounded-xl bg-gradient-to-br from-amber-600/25 to-slate-900 border border-amber-500/30 p-4">
                <p className="text-[10px] text-amber-300 font-bold uppercase tracking-wide">Invested</p>
                <p className="text-3xl font-display font-extrabold text-white tabular-nums">
                    {formatCoins(data?.totalValue ?? 0)}
                </p>
                <p className="text-[10px] text-slate-400 mt-1">
                    Diversification score {Math.round((data?.diversificationScore ?? 0) * 100)}%
                </p>
            </div>

            <Section title="Holdings" icon={TrendingUp}>
                {holdings.length === 0 ? (
                    <Empty text="Nothing invested yet. Milo is at the market." />
                ) : (
                    holdings.map((h: any) => (
                        <Row
                            key={h.assetId}
                            label={`${h.symbol} — ${h.name}`}
                            value={formatCoins(h.currentValue)}
                            tone={h.profitLoss > 0 ? 'positive' : h.profitLoss < 0 ? 'negative' : 'neutral'}
                            hint={`${h.profitLoss >= 0 ? '+' : ''}${h.profitLossPercent?.toFixed(1) ?? '0.0'}% · ${h.category}`}
                        />
                    ))
                )}
            </Section>

            <div className="mx-3 mb-3 rounded-xl bg-slate-900 border border-slate-800 p-3 space-y-2">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    Ask Milo
                </p>
                <NarratorButton dialogueId="l5_index" label="What is an index fund?" />
                <NarratorButton dialogueId="l5_commodities" label="Why hold gold or oil at all?" />
                <NarratorButton dialogueId="l5_cgt" label="When do I pay tax on a profit?" />
                {level >= 7 && (
                    <>
                        <NarratorButton dialogueId="l7_allocation" label="What is asset allocation?" />
                        <NarratorButton
                            dialogueId="l7_crypto"
                            label="Read the crypto risk warning"
                        />
                    </>
                )}
            </div>

            {/* Holdings (stocks and fixed deposits) used to be a bottom-bar button. */}
            <div className="px-3 pb-4 grid grid-cols-2 gap-2">
                <button
                    data-tutorial="phone-open-market"
                    onClick={() => openOverlay('stock_market')}
                    className="py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-900 font-bold text-sm transition-colors cursor-pointer"
                >
                    Go to the market
                </button>
                <button
                    data-tutorial="phone-open-portfolio"
                    onClick={() => openOverlay('portfolio')}
                    className="py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-sm transition-colors cursor-pointer"
                >
                    Full portfolio
                </button>
            </div>
        </>
    );
}

// ===========================================
// ADVISOR
// ===========================================

function AdvisorApp() {
    const { openOverlay } = useOverlayStore();
    return (
        <div className="p-4">
            <div className="rounded-xl bg-cyan-600/15 border border-cyan-500/30 p-4">
                <Bot className="w-7 h-7 text-cyan-300 mb-2" />
                <p className="text-white font-bold text-sm">Ask about what you actually did</p>
                <p className="text-[12px] text-slate-400 leading-relaxed mt-1">
                    The advisor reads your real balances, holdings and transactions — not a generic
                    profile — so ask it about the decisions in your own ledger.
                </p>
                <button
                    onClick={() => openOverlay('advisor')}
                    className="mt-3 w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-900 font-bold text-sm transition-colors cursor-pointer"
                >
                    Open the advisor
                </button>
            </div>
        </div>
    );
}

// ===========================================
// ROUTER
// ===========================================

const APPS: Record<string, () => JSX.Element> = {
    finances: FinancesApp,
    quests: QuestsApp,
    jobs: JobsApp,
    banking: BankingApp,
    news: NewsApp,
    realestate: PropertyApp,
    tax: TaxApp,
    stocks: MarketApp,
    advisor: AdvisorApp,
};

export default function PhoneAppView({ appId }: { appId: string }) {
    const App = APPS[appId];
    if (!App) return <Empty text="This app is not installed." />;
    return <App />;
}
