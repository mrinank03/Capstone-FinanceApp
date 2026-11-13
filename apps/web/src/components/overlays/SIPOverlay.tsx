/**
 * SIP — the calculator and the plans.
 *
 * The calculator always shows 5, 10 and 20 years next to whatever horizon the
 * player picked, because the Level 6 lesson is the gap between them: four times
 * the contributions, far more than four times the outcome. Hiding that behind a
 * second interaction would lose it.
 */

import { useEffect, useState } from 'react';
import { Calculator, Repeat, Trash2, TrendingUp } from 'lucide-react';
import { api, formatCoins } from '../../services/api';
import { useProgressionStore } from '../../stores/progression';
import NarratorButton from '../narrator/NarratorButton';

export default function SIPOverlay({ onClose: _onClose }: { onClose: () => void }) {
    const [tab, setTab] = useState<'calculator' | 'plans'>('calculator');
    const [monthly, setMonthly] = useState(140000);
    const [years, setYears] = useState(10);
    const [annualReturn, setAnnualReturn] = useState(0.1);
    const [result, setResult] = useState<any>(null);

    const [assets, setAssets] = useState<any[]>([]);
    const [plans, setPlans] = useState<any>(null);
    const [assetId, setAssetId] = useState('');
    const [planAmount, setPlanAmount] = useState(140000);
    const [error, setError] = useState<string | null>(null);

    const sync = useProgressionStore((s) => s.sync);

    useEffect(() => {
        api.post('/api/sip/calculate', { monthlyAmount: monthly, years, annualReturn })
            .then((r) => setResult(r.data.data))
            .catch(() => setResult(null));
    }, [monthly, years, annualReturn]);

    const loadPlans = () => {
        api.get('/api/sip').then((r) => setPlans(r.data.data)).catch(() => setPlans(null));
    };

    useEffect(() => {
        loadPlans();
        api.get('/api/invest/assets')
            .then((r) => {
                const list = (r.data.data ?? []).filter((a: any) => a.category !== 'fd' && !a.isLocked);
                setAssets(list);
                if (list[0]) setAssetId(list[0].id);
            })
            .catch(() => setAssets([]));
    }, []);

    const start = async () => {
        setError(null);
        try {
            await api.post('/api/sip', { assetId, amount: planAmount });
            loadPlans();
            await sync();
        } catch (e: any) {
            setError(e.response?.data?.error ?? 'Could not start the plan.');
        }
    };

    const cancel = async (id: string) => {
        try {
            await api.delete(`/api/sip/${id}`);
            loadPlans();
        } catch {
            setError('Could not cancel that plan.');
        }
    };

    return (
        <div className="space-y-4">
            <div className="flex gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                {(['calculator', 'plans'] as const).map((t) => (
                    <button
                        key={t}
                        onClick={() => setTab(t)}
                        className={`flex-1 py-2 rounded-lg text-sm font-bold capitalize transition-colors cursor-pointer ${
                            tab === t
                                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow'
                                : 'text-slate-500 dark:text-slate-400'
                        }`}
                    >
                        {t === 'calculator' ? 'Calculator' : 'My plans'}
                    </button>
                ))}
            </div>

            {tab === 'calculator' ? (
                <>
                    <div className="rounded-2xl bg-amber-50 dark:bg-amber-900/25 border border-amber-200 dark:border-amber-800 p-4">
                        <div className="flex items-center gap-2">
                            <Calculator className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                            <p className="font-display font-bold text-slate-900 dark:text-white">What a SIP builds</p>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                            Try the same monthly amount over 5 years and over 20. The difference is not four
                            times — it is far more, and all of it is compounding.
                        </p>
                    </div>

                    <Slider
                        label="Every month"
                        value={formatCoins(monthly)}
                        min={35000} max={1400000} step={35000}
                        raw={monthly} onChange={setMonthly}
                    />
                    <Slider
                        label="For how long"
                        value={`${years} years`}
                        min={1} max={40} step={1}
                        raw={years} onChange={setYears}
                    />
                    <Slider
                        label="Expected annual return"
                        value={`${(annualReturn * 100).toFixed(0)}%`}
                        min={1} max={20} step={1}
                        raw={Math.round(annualReturn * 100)}
                        onChange={(v) => setAnnualReturn(v / 100)}
                    />

                    {result && (
                        <>
                            <div className="rounded-2xl bg-gradient-to-br from-amber-500/20 to-transparent border border-amber-300 dark:border-amber-700 p-4">
                                <p className="text-xs font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                                    After {years} years
                                </p>
                                <p className="text-3xl font-display font-extrabold text-slate-900 dark:text-white tabular-nums">
                                    {formatCoins(result.projection.futureValue)}
                                </p>
                                <div className="flex gap-4 mt-2 text-xs">
                                    <span className="text-slate-600 dark:text-slate-300">
                                        You put in{' '}
                                        <b className="text-slate-900 dark:text-white">
                                            {formatCoins(result.projection.totalInvested)}
                                        </b>
                                    </span>
                                    <span className="text-emerald-600 dark:text-emerald-400">
                                        Growth{' '}
                                        <b>{formatCoins(result.projection.totalReturns)}</b>
                                    </span>
                                </div>
                            </div>

                            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 overflow-hidden">
                                <div className="px-3 py-2 bg-slate-50 dark:bg-slate-900 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                    Same amount, different horizons
                                </div>
                                {result.comparison.map((c: any) => (
                                    <div
                                        key={c.years}
                                        className="flex items-center justify-between px-3 py-2.5 border-t border-slate-100 dark:border-slate-700"
                                    >
                                        <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                                            {c.years} years
                                        </span>
                                        <span className="text-right">
                                            <span className="block text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                                                {formatCoins(c.futureValue)}
                                            </span>
                                            <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                                                {formatCoins(c.totalInvested)} invested ·{' '}
                                                {Math.round(c.returnRatio * 100)}% growth
                                            </span>
                                        </span>
                                    </div>
                                ))}
                            </div>

                            <div className="space-y-2 pt-1" data-tutorial="sip-calc-question">
                                <NarratorButton
                                    dialogueId="l6_sip_calc"
                                    label="Milo: why does the long horizon pull so far ahead?"
                                />
                                <NarratorButton
                                    dialogueId="l6_equity_debt"
                                    label="Milo: what is the difference between equity and debt?"
                                />
                            </div>
                        </>
                    )}
                </>
            ) : (
                <>
                    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 space-y-2">
                        <p className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <Repeat className="w-4 h-4" /> Start a plan
                        </p>
                        <select
                            value={assetId}
                            onChange={(e) => setAssetId(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white cursor-pointer"
                        >
                            {assets.map((a) => (
                                <option key={a.id} value={a.id}>
                                    {a.symbol} — {a.name}
                                </option>
                            ))}
                        </select>
                        <input
                            type="number"
                            value={planAmount}
                            min={35000}
                            step={7000}
                            onChange={(e) => setPlanAmount(parseInt(e.target.value, 10) || 0)}
                            placeholder="Monthly amount in coins"
                            className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                        />
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Debited on day {plans?.debitDay ?? 5} of each in-game month. A month you cannot
                            cover is recorded as missed rather than cancelling the plan.
                        </p>
                        <button
                            onClick={start}
                            className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-white font-bold transition-colors cursor-pointer"
                        >
                            Start
                        </button>
                        {error && <p className="text-xs text-rose-500">{error}</p>}
                    </div>

                    <div className="space-y-2">
                        {!plans || plans.plans.length === 0 ? (
                            <p className="text-center text-sm text-slate-500 dark:text-slate-400 py-6">
                                No plans running.
                            </p>
                        ) : (
                            plans.plans.map((p: any) => (
                                <div
                                    key={p.id}
                                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3"
                                >
                                    <div className="flex items-center justify-between">
                                        <div className="min-w-0">
                                            <p className="font-bold text-slate-900 dark:text-white text-sm truncate">
                                                {p.symbol} — {p.name}
                                            </p>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                                {formatCoins(p.amount)}/month · {p.instalments} paid ·{' '}
                                                {formatCoins(p.totalInvested)} invested
                                                {p.missed > 0 && ` · ${p.missed} missed`}
                                            </p>
                                        </div>
                                        {p.isActive && (
                                            <button
                                                onClick={() => cancel(p.id)}
                                                title="Stop future instalments"
                                                className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition-colors cursor-pointer shrink-0"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    <p className="flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        <TrendingUp className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                        Stopping a plan cancels future instalments. Units already bought stay yours — this
                        does not sell anything.
                    </p>
                </>
            )}
        </div>
    );
}

function Slider({ label, value, min, max, step, raw, onChange }: {
    label: string;
    value: string;
    min: number;
    max: number;
    step: number;
    raw: number;
    onChange: (v: number) => void;
}) {
    return (
        <div>
            <div className="flex items-baseline justify-between">
                <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                    {label}
                </label>
                <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">{value}</span>
            </div>
            <input
                type="range"
                min={min} max={max} step={step} value={raw}
                onChange={(e) => onChange(parseInt(e.target.value, 10))}
                className="w-full mt-1.5 accent-amber-500 cursor-pointer"
            />
        </div>
    );
}
