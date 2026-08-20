/**
 * Rex's estate agency — buying, letting and selling property.
 *
 * The purchase deliberately splits into a down payment and a loan rather than a
 * single "buy" button. The Level 3 objective is not "own a house" but
 * "understand what the two halves cost you", and a slider that moves the EMI is
 * the shortest route to that.
 *
 * Property is server-backed because rent is taxable income — the worker has to
 * be able to see what you own.
 */

import { useEffect, useState } from 'react';
import { Home, Lock, KeyRound, AlertTriangle, Check } from 'lucide-react';
import { api, formatCoins } from '../../services/api';
import { useGameStore } from '../../stores/game';
import { useProgressionStore } from '../../stores/progression';
import { usePropertyStore } from '../../stores/properties';
import NarratorButton from '../narrator/NarratorButton';

export default function PropertiesOverlay({ onClose: _onClose }: { onClose: () => void }) {
    const [tab, setTab] = useState<'owned' | 'market'>('owned');
    const [listings, setListings] = useState<any>(null);
    const [owned, setOwned] = useState<any[]>([]);
    const [selected, setSelected] = useState<any>(null);
    const [downPaymentRatio, setDownPaymentRatio] = useState(0.2);
    const [tenure, setTenure] = useState(180);
    const [quote, setQuote] = useState<any>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [done, setDone] = useState<string | null>(null);

    const gameState = useGameStore((s) => s.gameState);
    const refreshGameState = useGameStore((s) => s.refreshGameState);
    const sync = useProgressionStore((s) => s.sync);
    const refreshCityProperties = usePropertyStore((s) => s.refresh);

    const load = () => {
        api.get('/api/property/listings').then((r) => setListings(r.data.data)).catch(() => setListings(null));
        api.get('/api/property').then((r) => setOwned(r.data.data ?? [])).catch(() => setOwned([]));
    };
    useEffect(load, []);

    // Quote the loan behind the purchase as the sliders move, so the EMI is on
    // screen before the decision rather than after it.
    useEffect(() => {
        if (!selected) { setQuote(null); return; }
        const principal = Math.round(selected.price * (1 - downPaymentRatio));
        if (principal <= 0) { setQuote(null); return; }
        api.post('/api/loans/quote', { productId: 'LOAN_HOME', principal, months: tenure })
            .then((r) => setQuote(r.data.data))
            .catch(() => setQuote(null));
    }, [selected, downPaymentRatio, tenure]);

    const buy = async () => {
        if (!selected) return;
        setBusy(true);
        setError(null);
        try {
            const downPayment = Math.round(selected.price * downPaymentRatio);
            const principal = selected.price - downPayment;

            // The loan is taken first and then attached, so a refused loan never
            // leaves a half-bought property behind.
            let loanId: string | undefined;
            if (principal > 0) {
                const loan = await api.post('/api/loans/apply', {
                    productId: 'LOAN_HOME',
                    principal,
                    months: tenure,
                });
                loanId = loan.data.data.loan.id;
            }

            await api.post('/api/property/buy', {
                listingId: selected.id,
                downPayment,
                loanId,
            });

            setDone(`${selected.name} is yours.`);
            setSelected(null);
            load();
            await Promise.all([refreshGameState(), sync(), refreshCityProperties()]);
        } catch (e: any) {
            setError(e.response?.data?.error ?? 'Could not complete the purchase.');
        } finally {
            setBusy(false);
        }
    };

    const toggleRent = async (property: any) => {
        setError(null);
        try {
            await api.post(`/api/property/${property.id}/rent`, { rented: !property.isRented });
            load();
            await Promise.all([sync(), refreshCityProperties()]);
        } catch (e: any) {
            setError(e.response?.data?.error ?? 'Could not change the tenancy.');
        }
    };

    const sell = async (property: any) => {
        setError(null);
        try {
            await api.post(`/api/property/${property.id}/sell`);
            load();
            await Promise.all([refreshGameState(), refreshCityProperties()]);
        } catch (e: any) {
            setError(e.response?.data?.error ?? 'Could not sell this property.');
        }
    };

    if (!listings) {
        return (
            <div className="flex justify-center py-16">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary-500 border-t-transparent" />
            </div>
        );
    }

    const cash = gameState?.cash ?? 0;

    return (
        <div className="space-y-4">
            <div className="flex gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                {(['owned', 'market'] as const).map((t) => (
                    <button
                        key={t}
                        onClick={() => { setTab(t); setSelected(null); }}
                        className={`flex-1 py-2 rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                            tab === t
                                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow'
                                : 'text-slate-500 dark:text-slate-400'
                        }`}
                    >
                        {t === 'owned' ? `Yours (${owned.length})` : 'For sale'}
                    </button>
                ))}
            </div>

            {done && (
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-900/25 border border-emerald-300 dark:border-emerald-700 p-3">
                    <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                    <p className="text-sm text-emerald-700 dark:text-emerald-300">{done}</p>
                </div>
            )}
            {error && (
                <div className="flex items-start gap-2 rounded-xl bg-rose-50 dark:bg-rose-900/25 border border-rose-300 dark:border-rose-700 p-3">
                    <AlertTriangle className="w-4 h-4 text-rose-500 mt-0.5 shrink-0" />
                    <p className="text-sm text-rose-700 dark:text-rose-300 leading-snug">{error}</p>
                </div>
            )}

            {tab === 'market' && (
                <NarratorButton
                    dialogueId="l3_property"
                    label="Rex: what am I actually taking on here?"
                />
            )}
            {tab === 'owned' && owned.length > 1 && (
                <NarratorButton
                    dialogueId="l4_primary_vs_investment"
                    label="Rex: why are my two properties treated differently?"
                />
            )}

            {tab === 'owned' ? (
                owned.length === 0 ? (
                    <div className="text-center py-12">
                        <Home className="w-10 h-10 mx-auto text-slate-400" />
                        <p className="mt-3 text-slate-600 dark:text-slate-300">
                            You do not own anything yet.
                        </p>
                        <button
                            onClick={() => setTab('market')}
                            className="mt-3 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-sm cursor-pointer"
                        >
                            See what is for sale
                        </button>
                    </div>
                ) : (
                    owned.map((property) => (
                        <div
                            key={property.id}
                            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <p className="font-bold text-slate-900 dark:text-white">{property.name}</p>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                        {property.isPrimary ? 'Your home' : property.isRented ? 'Let out' : 'Empty'}
                                        {' · '}bought for {formatCoins(property.purchasePrice)}
                                    </p>
                                </div>
                                <div className="text-right shrink-0">
                                    <p className="font-bold text-slate-900 dark:text-white tabular-nums">
                                        {formatCoins(property.currentValue)}
                                    </p>
                                    <p className={`text-[11px] font-semibold ${property.appreciation >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                                        {property.appreciation >= 0 ? '+' : '−'}
                                        {formatCoins(Math.abs(property.appreciation))}
                                    </p>
                                </div>
                            </div>

                            {property.loan && (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
                                    Loan outstanding {formatCoins(property.loan.outstanding)} · EMI{' '}
                                    {formatCoins(property.loan.emi)}
                                </p>
                            )}

                            {property.isRented && (
                                <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1">
                                    Earning {formatCoins(property.monthlyRent)} a month — taxable income
                                </p>
                            )}

                            {!property.isPrimary && listings.rentalUnlocked && (
                                <NarratorButton
                                    dialogueId="l4_rental"
                                    label="Rex: what does letting this out involve?"
                                    className="mt-2"
                                />
                            )}

                            <div className="flex gap-2 mt-3">
                                {!property.isPrimary && listings.rentalUnlocked && (
                                    <button
                                        onClick={() => toggleRent(property)}
                                        className="flex-1 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-sm font-bold transition-colors cursor-pointer"
                                    >
                                        {property.isRented ? 'Take off the market' : 'Put it on rent'}
                                    </button>
                                )}
                                <button
                                    onClick={() => sell(property)}
                                    className="flex-1 py-2 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white text-sm font-bold transition-colors cursor-pointer"
                                >
                                    Sell
                                </button>
                            </div>
                        </div>
                    ))
                )
            ) : (
                <>
                    {listings.listings.map((listing: any) => (
                        <div
                            key={listing.id}
                            className={`rounded-xl border p-4 transition-colors ${
                                selected?.id === listing.id
                                    ? 'border-purple-500 bg-purple-50/60 dark:bg-purple-900/20'
                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
                            } ${listing.locked || listing.owned ? 'opacity-60' : ''}`}
                        >
                            <button
                                disabled={listing.locked || listing.owned || !listings.purchaseUnlocked}
                                onClick={() => {
                                    setSelected(listing);
                                    setDownPaymentRatio(0.2);
                                    setDone(null);
                                }}
                                className="w-full text-left disabled:cursor-not-allowed cursor-pointer"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                            {listing.name}
                                            {listing.locked && <Lock className="w-3.5 h-3.5 text-slate-400" />}
                                            {listing.owned && <KeyRound className="w-3.5 h-3.5 text-emerald-500" />}
                                        </p>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                            {listing.description}
                                        </p>
                                    </div>
                                    <p className="font-bold text-slate-900 dark:text-white tabular-nums shrink-0">
                                        {formatCoins(listing.price)}
                                    </p>
                                </div>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                                    {listing.locked
                                        ? `Unlocks at Level ${listing.minLevel}`
                                        : listing.owned
                                        ? 'Already yours'
                                        : `Would let for ${formatCoins(listing.monthlyRent)} a month${listing.canBePrimary ? ' · can be your home' : ' · investment only'}`}
                                </p>
                            </button>

                            {selected?.id === listing.id && (
                                <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700 space-y-3">
                                    <div>
                                        <div className="flex items-baseline justify-between">
                                            <label className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                                Down payment
                                            </label>
                                            <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                                                {formatCoins(Math.round(listing.price * downPaymentRatio))} (
                                                {Math.round(downPaymentRatio * 100)}%)
                                            </span>
                                        </div>
                                        <input
                                            type="range"
                                            min={20} max={100} step={5}
                                            value={Math.round(downPaymentRatio * 100)}
                                            onChange={(e) => setDownPaymentRatio(parseInt(e.target.value, 10) / 100)}
                                            className="w-full mt-1.5 accent-purple-500 cursor-pointer"
                                        />
                                        {Math.round(listing.price * downPaymentRatio) > cash && (
                                            <p className="text-[11px] text-rose-500 mt-1">
                                                You only have {formatCoins(cash)} in cash.
                                            </p>
                                        )}
                                    </div>

                                    {downPaymentRatio < 1 && (
                                        <div>
                                            <label className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                                Loan tenure
                                            </label>
                                            <div className="flex gap-1.5 mt-1.5">
                                                {[60, 120, 180, 240].map((months) => (
                                                    <button
                                                        key={months}
                                                        onClick={() => setTenure(months)}
                                                        className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                                                            tenure === months
                                                                ? 'bg-purple-600 text-white'
                                                                : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                                                        }`}
                                                    >
                                                        {months / 12}y
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {quote && (
                                        <div className="rounded-lg bg-slate-50 dark:bg-slate-900 p-3 space-y-1 text-xs">
                                            <Row label="Borrowing" value={formatCoins(Math.round(listing.price * (1 - downPaymentRatio)))} />
                                            <Row label="Monthly EMI" value={formatCoins(quote.emi)} />
                                            <Row label="Total repaid over the loan" value={formatCoins(quote.totalPaid)} />
                                            <Row label="Interest on top" value={formatCoins(quote.totalInterest)} />
                                            <Row
                                                label="Repayments vs income"
                                                value={`${Math.round(quote.affordability.ratio * 100)}%`}
                                                warn={!quote.affordability.affordable}
                                            />
                                        </div>
                                    )}

                                    <NarratorButton
                                        dialogueId="l3_downpayment"
                                        label="Rex: how big should the down payment be?"
                                    />

                                    <button
                                        onClick={buy}
                                        disabled={
                                            busy ||
                                            Math.round(listing.price * downPaymentRatio) > cash ||
                                            (quote && !quote.affordability.affordable)
                                        }
                                        className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold transition-colors cursor-pointer"
                                    >
                                        {busy ? 'Completing…' : 'Buy this property'}
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}

                    {!listings.purchaseUnlocked && (
                        <p className="text-center text-sm text-slate-500 dark:text-slate-400 py-2">
                            Buying property unlocks at Level 3, once you understand what a loan costs.
                        </p>
                    )}
                </>
            )}
        </div>
    );
}

function Row({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
    return (
        <div className="flex items-center justify-between">
            <span className="text-slate-600 dark:text-slate-400">{label}</span>
            <span className={`font-bold tabular-nums ${warn ? 'text-rose-500' : 'text-slate-900 dark:text-white'}`}>
                {value}
            </span>
        </div>
    );
}
