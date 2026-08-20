/**
 * Holdings Overlay — everything the player currently owns that has a value:
 * stocks and fixed deposits, with cost basis and profit/loss.
 *
 * Wired to GET /api/portfolio, which already returns per-holding valuations, so
 * this is a read-only view — buying and selling stay in the Stock Market and
 * Bank overlays where the player expects them.
 */

import { useEffect, useState } from 'react';
import { Briefcase, TrendingUp, TrendingDown, PiggyBank, Loader2 } from 'lucide-react';
import { api, formatCoins } from '../../services/api';
import { useGameStore } from '../../stores/game';

interface Holding {
    assetId: string;
    symbol?: string;
    name: string;
    category: string;
    quantity: number;
    avgPrice: number;
    currentPrice: number;
    currentValue: number;
    profitLoss: number;
    profitLossPercent: number;
    riskLevel?: string;
}

interface PortfolioData {
    holdings: Holding[];
    totalStockValue: number;
    totalFDValue: number;
    totalValue: number;
    diversificationScore: number;
}

export default function PortfolioOverlay({ onClose: _onClose }: { onClose: () => void }) {
    const { gameState } = useGameStore();
    const [data, setData] = useState<PortfolioData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const res = await api.get('/api/portfolio');
                if (!cancelled) setData(res.data?.data ?? res.data);
            } catch {
                if (!cancelled) setError('Could not load your holdings.');
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => { cancelled = true; };
    }, []);

    const stocks = (data?.holdings ?? []).filter((h) => h.category === 'stock');
    const fds = (data?.holdings ?? []).filter((h) => h.category !== 'stock');

    return (
        <div className="p-5 space-y-4 text-slate-900 dark:text-white">
            <div className="flex items-center gap-2">
                <Briefcase className="w-6 h-6 text-primary-300" />
                <h2 className="text-xl font-display font-bold">Your Holdings</h2>
            </div>

            {/* Totals */}
            <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-600/40 p-3">
                    <p className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Cash</p>
                    <p className="text-lg font-bold tabular-nums">{formatCoins(gameState?.cash ?? 0)}</p>
                </div>
                <div className="rounded-xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-600/40 p-3">
                    <p className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Invested</p>
                    <p className="text-lg font-bold tabular-nums">{formatCoins(data?.totalValue ?? 0)}</p>
                </div>
                <div className="rounded-xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-600/40 p-3">
                    <p className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Net Worth</p>
                    <p className="text-lg font-bold tabular-nums">{formatCoins(gameState?.netWorth ?? 0)}</p>
                </div>
            </div>

            {loading && (
                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-sm py-6 justify-center">
                    <Loader2 className="w-4 h-4 animate-spin" /> Loading holdings…
                </div>
            )}

            {error && !loading && (
                <p className="text-sm text-rose-600 dark:text-rose-300 py-4 text-center">{error}</p>
            )}

            {!loading && !error && (data?.holdings.length ?? 0) === 0 && (
                <div className="text-center py-8 space-y-1">
                    <p className="text-slate-600 dark:text-slate-300 font-semibold">You don't own anything yet.</p>
                    <p className="text-slate-400 dark:text-slate-500 text-sm">
                        Visit the Stock Market or the Bank to make your first investment.
                    </p>
                </div>
            )}

            {/* Stocks */}
            {stocks.length > 0 && (
                <section className="space-y-2">
                    <h3 className="text-sm font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                        <TrendingUp className="w-4 h-4" /> Stocks
                    </h3>
                    {stocks.map((h) => {
                        const up = h.profitLoss >= 0;
                        return (
                            <div
                                key={h.assetId}
                                className="rounded-xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-600/40 p-3 flex items-center gap-3"
                            >
                                <div className="min-w-0 flex-1">
                                    <p className="font-bold text-sm truncate">
                                        {h.symbol ? `${h.symbol} · ` : ''}{h.name}
                                    </p>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                                        {h.quantity.toFixed(2)} @ {formatCoins(h.avgPrice)} avg
                                        {' · now '}{formatCoins(h.currentPrice)}
                                    </p>
                                </div>
                                <div className="text-right shrink-0">
                                    <p className="font-bold text-sm tabular-nums">{formatCoins(h.currentValue)}</p>
                                    <p className={`text-[11px] font-semibold tabular-nums flex items-center gap-0.5 justify-end ${up ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-400'}`}>
                                        {up ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                                        {up ? '+' : ''}{h.profitLossPercent.toFixed(1)}%
                                    </p>
                                </div>
                            </div>
                        );
                    })}
                </section>
            )}

            {/* Fixed deposits */}
            {fds.length > 0 && (
                <section className="space-y-2">
                    <h3 className="text-sm font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                        <PiggyBank className="w-4 h-4" /> Fixed Deposits
                    </h3>
                    {fds.map((h) => (
                        <div
                            key={h.assetId}
                            className="rounded-xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-600/40 p-3 flex items-center justify-between gap-3"
                        >
                            <p className="font-bold text-sm truncate">{h.name}</p>
                            <p className="font-bold text-sm tabular-nums shrink-0">{formatCoins(h.currentValue)}</p>
                        </div>
                    ))}
                </section>
            )}
        </div>
    );
}
