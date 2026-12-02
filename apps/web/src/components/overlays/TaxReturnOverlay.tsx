/**
 * Income Tax Return (ITR): one filed return, laid out like the real document.
 *
 * Opened from the phone's Tax app or the "return filed" notification
 * (useTaxStore.returnId). Without a selected return it lists every filed year.
 * Everything shown is what the worker computed and stored when it filed the
 * return on 31 March (TaxReturn.details).
 */

import { useEffect, useState } from 'react';
import { FileText, CheckCircle2, AlertTriangle, ArrowLeft, ChevronRight } from 'lucide-react';
import { api, formatCoins } from '../../services/api';
import { useTaxStore } from '../../stores/tax';

interface Band { from: number; to: number | null; rate: number; taxableInBand: number; tax: number }
interface Sale { asset: string; name: string; quantity: number; boughtOn: string; soldOn: string; holdingDays: number; cost: number; proceeds: number; gain: number; type: 'STCG' | 'LTCG' }

interface TaxReturnFull {
    id: string;
    label: string;
    ackNo: string;
    filedAt: string;
    filer: string;
    status: 'paid' | 'refunded' | 'outstanding' | 'nil';
    totalIncome: number;
    incomeTax: number;
    stcgTax: number;
    ltcgTax: number;
    totalTax: number;
    tdsPaid: number;
    balance: number;
    paidFromCash: number;
    paidFromSavings: number;
    outstanding: number;
    details: {
        income: { salary: number; savingsInterest: number; fdInterest: number; gigIncome: number; rentIncome: number; total: number };
        incomeTax: { bands: Band[]; totalTax: number; effectiveRate: number; marginalRate: number };
        capitalGains: { stcg: number; ltcg: number; stcgTaxable: number; ltcgTaxable: number; stcgTax: number; ltcgTax: number; allowance: number };
        effectiveRate: number;
        gains: Sale[];
    };
    rules: { stcgRate: number; ltcgRate: number; allowance: number };
}

interface ReturnRow { id: string; label: string; filedAt: string; totalTax: number; balance: number; status: string }

const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const pct = (x: number, d = 0) => `${(x * 100).toFixed(d)}%`;

const STATUS: Record<string, { label: string; cls: string }> = {
    paid: { label: 'Tax paid', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' },
    refunded: { label: 'Refund credited', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/40' },
    outstanding: { label: 'Tax outstanding', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/40' },
    nil: { label: 'Nil return', cls: 'bg-slate-500/15 text-slate-300 border-slate-500/40' },
};

function Part({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <section className="rounded-xl border border-slate-700 bg-slate-800/60 overflow-hidden">
            <p className="px-4 py-2 bg-slate-900/70 text-[11px] font-bold uppercase tracking-wider text-slate-400">{title}</p>
            <div className="px-4 py-2">{children}</div>
        </section>
    );
}

function Line({ label, value, strong, tone, sub }: { label: string; value: string; strong?: boolean; tone?: 'neg' | 'pos'; sub?: string }) {
    const color = tone === 'neg' ? 'text-rose-300' : tone === 'pos' ? 'text-emerald-300' : 'text-white';
    return (
        <div className={`flex items-baseline justify-between gap-3 py-1.5 ${strong ? 'border-t border-slate-700 mt-1 pt-2' : ''}`}>
            <div className="min-w-0">
                <p className={`text-sm ${strong ? 'font-bold text-white' : 'text-slate-300'}`}>{label}</p>
                {sub && <p className="text-[11px] text-slate-500">{sub}</p>}
            </div>
            <p className={`text-sm tabular-nums shrink-0 ${strong ? 'font-extrabold' : 'font-semibold'} ${color}`}>{value}</p>
        </div>
    );
}

export default function TaxReturnOverlay(_props: { onClose: () => void }) {
    const returnId = useTaxStore((s) => s.returnId);
    const openReturn = useTaxStore((s) => s.openReturn);
    const [doc, setDoc] = useState<TaxReturnFull | null>(null);
    const [list, setList] = useState<ReturnRow[] | null>(null);
    const [error, setError] = useState('');

    useEffect(() => {
        setDoc(null);
        setError('');
        if (returnId) {
            api.get(`/api/tax/returns/${returnId}`).then((r) => setDoc(r.data.data)).catch(() => setError('Could not load this return.'));
        } else {
            api.get('/api/tax/returns').then((r) => setList(r.data.data.returns)).catch(() => setError('Could not load your returns.'));
        }
    }, [returnId]);

    if (error) return <p className="text-sm text-rose-300">{error}</p>;

    // ---- List of filed returns ----
    if (!returnId) {
        if (!list) return <Spinner />;
        return (
            <div className="space-y-3">
                <p className="text-sm text-slate-400">Your income tax returns, filed every 31 March.</p>
                {list.length === 0 && (
                    <p className="rounded-xl border border-slate-700 bg-slate-800/60 p-4 text-sm text-slate-300">
                        No returns yet. Your first one is filed on 31 March, at the end of this financial year.
                    </p>
                )}
                {list.map((r) => (
                    <button key={r.id} onClick={() => openReturn(r.id)} className="w-full flex items-center justify-between rounded-xl border border-slate-700 bg-slate-800/60 p-3 text-left hover:border-slate-500 cursor-pointer">
                        <div>
                            <p className="font-bold text-white">{r.label}</p>
                            <p className="text-xs text-slate-400">Filed {day(r.filedAt)} · tax {formatCoins(r.totalTax)}</p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                    </button>
                ))}
            </div>
        );
    }

    if (!doc) return <Spinner />;

    const d = doc.details;
    const cg = d.capitalGains;
    const status = STATUS[doc.status] ?? STATUS.nil;
    const usedBands = d.incomeTax.bands.filter((b) => b.taxableInBand > 0);

    return (
        <div className="space-y-4">
            <button onClick={() => useTaxStore.setState({ returnId: null })} className="flex items-center gap-1 text-sm font-semibold text-slate-400 hover:text-white cursor-pointer">
                <ArrowLeft className="w-4 h-4" /> All returns
            </button>

            {/* Header */}
            <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-4">
                <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                        <FileText className="w-6 h-6 text-primary-400" />
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Income Tax Return</p>
                            <p className="font-display font-extrabold text-xl text-white leading-tight">{doc.label}</p>
                        </div>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold ${status.cls}`}>{status.label}</span>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                    <div><dt className="text-slate-500">Name</dt><dd className="font-semibold text-white">{doc.filer}</dd></div>
                    <div><dt className="text-slate-500">Filed on</dt><dd className="font-semibold text-white">{day(doc.filedAt)}</dd></div>
                    <div className="col-span-2"><dt className="text-slate-500">Acknowledgement no.</dt><dd className="font-mono font-semibold text-white">{doc.ackNo}</dd></div>
                </dl>
            </div>

            {/* Part A: income */}
            <Part title="Part A · Income">
                <Line label="Salary" value={formatCoins(d.income.salary)} sub="Tax already deducted at source (TDS) each month" />
                <Line label="Savings account interest" value={formatCoins(d.income.savingsInterest)} />
                <Line label="Fixed deposit interest" value={formatCoins(d.income.fdInterest)} />
                <Line label="Gig income" value={formatCoins(d.income.gigIncome)} />
                <Line label="Rental income" value={formatCoins(d.income.rentIncome)} />
                <Line label="Gross total income" value={formatCoins(d.income.total)} strong />
            </Part>

            {/* Part B: income tax on the slabs */}
            <Part title="Part B · Income tax on slabs">
                <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 gap-y-1.5 py-1 text-xs">
                    <span className="text-slate-500">Slab</span>
                    <span className="text-slate-500 text-right">Rate</span>
                    <span className="text-slate-500 text-right">Income</span>
                    <span className="text-slate-500 text-right">Tax</span>
                    {(usedBands.length ? usedBands : d.incomeTax.bands.slice(0, 1)).map((b, i) => (
                        <div key={i} className="contents">
                            <span className="text-slate-300 tabular-nums">{formatCoins(b.from)} – {b.to === null ? 'above' : formatCoins(b.to)}</span>
                            <span className="text-slate-300 text-right">{pct(b.rate)}</span>
                            <span className="text-white text-right tabular-nums">{formatCoins(b.taxableInBand)}</span>
                            <span className="text-white text-right tabular-nums font-semibold">{formatCoins(b.tax)}</span>
                        </div>
                    ))}
                </div>
                <Line label="Income tax" value={formatCoins(doc.incomeTax)} strong />
            </Part>

            {/* Part C: capital gains */}
            <Part title="Part C · Capital gains">
                {d.gains.length > 0 ? (
                    <div className="space-y-1.5 py-1">
                        {d.gains.map((g, i) => (
                            <div key={i} className="flex items-center justify-between gap-2 text-xs">
                                <div className="min-w-0">
                                    <p className="text-white font-semibold">{g.asset} <span className="text-slate-500 font-normal">· {g.type} · held {g.holdingDays} days</span></p>
                                    <p className="text-slate-500">{day(g.boughtOn)} → {day(g.soldOn)}</p>
                                </div>
                                <span className={`tabular-nums font-semibold ${g.gain >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                                    {g.gain >= 0 ? '+' : '−'}{formatCoins(Math.abs(g.gain))}
                                </span>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="py-1 text-xs text-slate-500">No investments sold this year.</p>
                )}
                <Line label="Net short-term gains" value={formatCoins(cg.stcg)} sub={`Held under 12 months · ${formatCoins(cg.allowance)} tax-free`} />
                <Line label={`Short-term gains tax (${pct(doc.rules.stcgRate)} of ${formatCoins(cg.stcgTaxable)})`} value={formatCoins(cg.stcgTax)} />
                <Line label="Net long-term gains" value={formatCoins(cg.ltcg)} sub={`Held 12 months or more · ${formatCoins(cg.allowance)} tax-free`} />
                <Line label={`Long-term gains tax (${pct(doc.rules.ltcgRate)} of ${formatCoins(cg.ltcgTaxable)})`} value={formatCoins(cg.ltcgTax)} />
            </Part>

            {/* Part D: computation */}
            <Part title="Part D · Tax computation">
                <Line label="Income tax" value={formatCoins(doc.incomeTax)} />
                <Line label="Short-term gains tax" value={formatCoins(doc.stcgTax)} />
                <Line label="Long-term gains tax" value={formatCoins(doc.ltcgTax)} />
                <Line label="Total tax liability" value={formatCoins(doc.totalTax)} strong />
                <Line label="Less: TDS on salary" value={`−${formatCoins(doc.tdsPaid)}`} tone="pos" />
                <Line
                    label={doc.balance > 0 ? 'Tax payable' : doc.balance < 0 ? 'Refund due' : 'Balance'}
                    value={formatCoins(Math.abs(doc.balance))}
                    tone={doc.balance > 0 ? 'neg' : doc.balance < 0 ? 'pos' : undefined}
                    strong
                />
                <Line label="Effective tax rate" value={pct(d.effectiveRate, 1)} sub="Total tax ÷ everything earned, gains included" />
            </Part>

            {/* Settlement */}
            <div className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${doc.status === 'outstanding' ? 'border-rose-500/40 bg-rose-500/10 text-rose-200' : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'}`}>
                {doc.status === 'outstanding' ? <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /> : <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />}
                <p>
                    {doc.balance > 0
                        ? <>Payable {formatCoins(doc.balance)}: {formatCoins(doc.paidFromCash)} paid from cash{doc.paidFromSavings > 0 ? `, ${formatCoins(doc.paidFromSavings)} from savings` : ''}.{doc.outstanding > 0 ? ` ${formatCoins(doc.outstanding)} is still owed and will be taken from your next salary.` : ''}</>
                        : doc.balance < 0
                            ? <>Refund of {formatCoins(-doc.balance)} credited to your cash: more tax was deducted from your salary than you owed.</>
                            : <>Nothing to pay and nothing to refund: the tax deducted from your salary covered the year exactly.</>}
                </p>
            </div>
        </div>
    );
}

function Spinner() {
    return (
        <div className="flex justify-center py-16">
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary-500 border-t-transparent" />
        </div>
    );
}
