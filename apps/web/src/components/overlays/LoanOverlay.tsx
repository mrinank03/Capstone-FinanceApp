/**
 * The loan desk.
 *
 * Every tenure is quoted with its EMI *and* its total repayment, side by side.
 * Comparing only the monthly figure is exactly the mistake Level 3 exists to
 * correct, so the panel refuses to show one without the other.
 */

import { useEffect, useState } from 'react';
import { Landmark, AlertTriangle, Check } from 'lucide-react';
import { api, formatCoins } from '../../services/api';
import { useGameStore } from '../../stores/game';
import { useProgressionStore } from '../../stores/progression';
import NarratorButton from '../narrator/NarratorButton';

interface Quote {
    months: number;
    emi: number;
    totalPaid: number;
    totalInterest: number;
    interestRatio: number;
}

interface Product {
    id: string;
    kind: string;
    name: string;
    annualRate: number;
    tenures: number[];
    minDownPaymentRatio: number;
    maxPrincipal: number;
    description: string;
    quotes: Quote[];
}

export default function LoanOverlay({ onClose }: { onClose: () => void }) {
    const [products, setProducts] = useState<Product[]>([]);
    const [amount, setAmount] = useState(3500000);
    const [productId, setProductId] = useState<string | null>(null);
    const [months, setMonths] = useState<number | null>(null);
    const [quote, setQuote] = useState<any>(null);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [taken, setTaken] = useState<any>(null);

    const refreshGameState = useGameStore((s) => s.refreshGameState);
    const sync = useProgressionStore((s) => s.sync);

    useEffect(() => {
        api.get(`/api/loans/products?amount=${amount}`)
            .then((r) => setProducts(r.data.data))
            .catch(() => setError('Could not load loan products.'));
    }, [amount]);

    useEffect(() => {
        if (!productId || !months) { setQuote(null); return; }
        api.post('/api/loans/quote', { productId, principal: amount, months })
            .then((r) => setQuote(r.data.data))
            .catch(() => setQuote(null));
    }, [productId, months, amount]);

    const apply = async () => {
        if (!productId || !months) return;
        setBusy(true);
        setError(null);
        try {
            const response = await api.post('/api/loans/apply', { productId, principal: amount, months });
            setTaken(response.data.data);
            await Promise.all([refreshGameState(), sync()]);
        } catch (e: any) {
            setError(e.response?.data?.error ?? 'The bank refused this loan.');
        } finally {
            setBusy(false);
        }
    };

    if (taken) {
        return (
            <div className="space-y-4">
                <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-900/25 border border-emerald-300 dark:border-emerald-700 p-5 text-center">
                    <Check className="w-10 h-10 mx-auto text-emerald-500" />
                    <p className="mt-2 font-display font-bold text-lg text-slate-900 dark:text-white">
                        {taken.loan.name} disbursed
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                        {formatCoins(taken.loan.principal)} is in your account. The EMI comes out at the start of
                        each in-game month.
                    </p>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 divide-y divide-slate-200 dark:divide-slate-700">
                    <Line label="Monthly EMI" value={formatCoins(taken.loan.emi)} />
                    <Line label="Total you will repay" value={formatCoins(taken.summary.totalPaid)} />
                    <Line
                        label="Of which interest"
                        value={formatCoins(taken.summary.totalInterest)}
                        note={`${Math.round(taken.summary.interestRatio * 100)}% on top of what you borrowed`}
                    />
                </div>

                <button
                    onClick={onClose}
                    className="w-full py-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white font-bold cursor-pointer"
                >
                    Done
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className="rounded-2xl bg-blue-50 dark:bg-blue-900/25 border border-blue-200 dark:border-blue-800 p-4">
                <div className="flex items-center gap-2">
                    <Landmark className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                    <p className="font-display font-bold text-slate-900 dark:text-white">Borrowing</p>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                    A longer tenure is a cheaper month and a more expensive purchase. Watch both numbers move
                    when you change it.
                </p>
                <NarratorButton
                    dialogueId="l3_emi"
                    label="Benny: how does an EMI actually work?"
                    className="mt-2"
                />
            </div>

            {/* Amount */}
            <div>
                <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                    How much do you want to borrow?
                </label>
                <input
                    type="range"
                    min={350000}
                    max={21000000}
                    step={350000}
                    value={amount}
                    onChange={(e) => setAmount(parseInt(e.target.value, 10))}
                    className="w-full mt-2 accent-blue-500 cursor-pointer"
                />
                <p className="text-2xl font-display font-extrabold text-slate-900 dark:text-white tabular-nums">
                    {formatCoins(amount)}
                </p>
            </div>

            {/* Products */}
            <div className="space-y-3">
                {products.map((product) => (
                    <div
                        key={product.id}
                        className={`rounded-xl border p-3 transition-colors ${
                            productId === product.id
                                ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-900/20'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
                        }`}
                    >
                        <button
                            onClick={() => { setProductId(product.id); setMonths(null); }}
                            className="w-full text-left cursor-pointer"
                        >
                            <div className="flex items-baseline justify-between">
                                <p className="font-bold text-slate-900 dark:text-white">{product.name}</p>
                                <span className="text-sm font-bold text-blue-600 dark:text-blue-400">
                                    {(product.annualRate * 100).toFixed(1)}%
                                </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{product.description}</p>
                        </button>

                        {productId === product.id && (
                            <div className="mt-3 space-y-1.5">
                                {product.quotes.map((q) => (
                                    <button
                                        key={q.months}
                                        onClick={() => setMonths(q.months)}
                                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm cursor-pointer border transition-colors ${
                                            months === q.months
                                                ? 'bg-blue-500 border-blue-500 text-white'
                                                : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-400'
                                        }`}
                                    >
                                        <span className="font-semibold">{q.months / 12} years</span>
                                        <span className="text-right">
                                            <span className="block font-bold tabular-nums">
                                                {formatCoins(q.emi)}/mo
                                            </span>
                                            <span className={`block text-[10px] ${months === q.months ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'}`}>
                                                {formatCoins(q.totalPaid)} in total
                                            </span>
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                ))}
            </div>

            {/* Quote */}
            {quote && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 divide-y divide-slate-200 dark:divide-slate-700">
                    <Line label="Monthly EMI" value={formatCoins(quote.emi)} />
                    <Line label="Total repayment" value={formatCoins(quote.totalPaid)} />
                    <Line
                        label="Interest"
                        value={formatCoins(quote.totalInterest)}
                        note={`${Math.round(quote.interestRatio * 100)}% on top of what you borrow`}
                    />
                    <Line
                        label="First payment splits as"
                        value={`${formatCoins(quote.schedule[0]?.interest ?? 0)} interest`}
                        note={`only ${formatCoins(quote.schedule[0]?.principal ?? 0)} comes off what you owe`}
                    />
                    <Line
                        label="Repayments vs income"
                        value={`${Math.round(quote.affordability.ratio * 100)}%`}
                        note={
                            quote.affordability.affordable
                                ? `Within the ${Math.round(quote.affordability.maxRatio * 100)}% the bank allows`
                                : `Over the ${Math.round(quote.affordability.maxRatio * 100)}% limit — this will be refused`
                        }
                    />
                </div>
            )}

            {error && (
                <div className="flex items-start gap-2 rounded-xl bg-rose-50 dark:bg-rose-900/25 border border-rose-300 dark:border-rose-700 p-3">
                    <AlertTriangle className="w-4 h-4 text-rose-500 mt-0.5 shrink-0" />
                    <p className="text-sm text-rose-700 dark:text-rose-300 leading-snug">{error}</p>
                </div>
            )}

            <button
                onClick={apply}
                disabled={!productId || !months || busy || (quote && !quote.affordability.affordable)}
                className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold transition-colors cursor-pointer"
            >
                {busy ? 'Applying…' : 'Take this loan'}
            </button>
        </div>
    );
}

function Line({ label, value, note }: { label: string; value: string; note?: string }) {
    return (
        <div className="flex items-start justify-between gap-3 px-3 py-2.5">
            <div className="min-w-0">
                <p className="text-sm text-slate-700 dark:text-slate-200">{label}</p>
                {note && <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{note}</p>}
            </div>
            <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums shrink-0">{value}</span>
        </div>
    );
}
