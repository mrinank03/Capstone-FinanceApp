/**
 * Stock Market Overlay — Wraps existing CandlestickChart + buy/sell
 * Wired to GET /api/portfolio, POST /api/invest/buy, POST /api/invest/sell
 *
 * Every category the market sells has a tab. It used to list stocks only, and
 * stocks open at Level 6, so at Level 5 there was nothing to buy and the
 * "buy an index fund" and "buy a commodity" objectives could not be done.
 * Locked categories stay visible with the level that opens them.
 */

import { useEffect, useState } from 'react';
import { TrendingUp, TrendingDown, Plus, Minus, AlertCircle, Lock } from 'lucide-react';
import { api, formatCoins, formatPercent } from '../../services/api';
import { useGameStore } from '../../stores/game';
import CandlestickChart from '../../components/CandlestickChart';
import StockChart from '../../components/StockChart';

interface Holding {
    assetId: string;
    symbol: string;
    name: string;
    quantity: number;
    avgPrice: number;
    currentPrice: number;
    currentValue: number;
    profitLoss: number;
    profitLossPercent: number;
    riskLevel: string;
}

interface Asset {
    id: string;
    symbol: string;
    name: string;
    currentPrice: number;
    riskLevel: string;
    category: string;
    isLocked?: boolean;
    requiredLevel?: number;
}

// Mirrors CATEGORY_LABELS in packages/shared/src/levels.ts, in unlock order.
// The web app cannot import @fincraft/shared (see CLAUDE.md).
const CATEGORIES: { id: string; label: string }[] = [
    { id: 'index_fund', label: 'Index Funds' },
    { id: 'mutual_fund', label: 'Mutual Funds' },
    { id: 'commodity', label: 'Commodities' },
    { id: 'stock', label: 'Equities' },
    { id: 'bond', label: 'Debt' },
    { id: 'crypto', label: 'Crypto' },
];

export default function StockMarketOverlay({ onClose: _onClose }: { onClose: () => void }) {
    const [tab, setTab] = useState<'market' | 'holdings' | 'chart'>('market');
    const [holdings, setHoldings] = useState<Holding[]>([]);
    const [assets, setAssets] = useState<Asset[]>([]);
    const [category, setCategory] = useState(CATEGORIES[0].id);
    const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
    const [buyAmount, setBuyAmount] = useState('');
    const [error, setError] = useState('');
    const [priceHistory, setPriceHistory] = useState<Record<string, { date: string; price: number }[]>>({});
    const { gameState, refreshGameState } = useGameStore();

    useEffect(() => {
        fetchAll();
    }, []);

    const fetchAll = async () => {
        try {
            const [portfolioRes, assetsRes] = await Promise.all([
                api.get('/api/portfolio'),
                api.get('/api/invest/assets'),
            ]);
            // Deposits live in the bank; everything else held is shown here.
            setHoldings(portfolioRes.data.data?.holdings?.filter((h: any) => h.category !== 'fd') || []);
            const all: Asset[] = assetsRes.data.data || [];
            setAssets(all);

            // Mini charts for what the player can actually buy.
            const historyMap: Record<string, { date: string; price: number }[]> = {};
            for (const asset of all.filter((a) => !a.isLocked)) {
                try {
                    const res = await api.get(`/api/invest/price-history/${asset.id}?limit=30`);
                    historyMap[asset.id] = res.data.data || [];
                } catch { historyMap[asset.id] = []; }
            }
            setPriceHistory(historyMap);
        } catch (err) {
            console.error('Failed to load market data:', err);
        }
    };

    const handleBuy = async (asset: Asset) => {
        if (!buyAmount) return;
        setError('');
        try {
            await api.post('/api/invest/buy', {
                assetId: asset.id,
                amount: parseInt(buyAmount) * 100,
            });
            setBuyAmount('');
            setSelectedAsset(null);
            fetchAll();
            refreshGameState();
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to buy');
        }
    };

    const handleSell = async (assetId: string, quantity: number) => {
        try {
            await api.post('/api/invest/sell', { assetId, quantity });
            fetchAll();
            refreshGameState();
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to sell');
        }
    };

    return (
        <div className="space-y-4">
            {/* Tabs */}
            <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 rounded-xl p-1">
                {(['market', 'holdings', 'chart'] as const).map(t => (
                    <button
                        key={t}
                        onClick={() => setTab(t)}
                        className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
                            tab === t
                                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                                : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                        }`}
                    >
                        {t === 'market' ? '📊 Market' : t === 'holdings' ? '💼 Holdings' : '📈 Chart'}
                    </button>
                ))}
            </div>

            {error && (
                <div className="flex items-center gap-2 bg-rose-50 dark:bg-rose-900/20 text-rose-600 rounded-xl p-3 text-sm">
                    <AlertCircle className="w-4 h-4" />
                    {error}
                </div>
            )}

            {/* Market Tab */}
            {tab === 'market' && (
                <div className="space-y-3">
                    <div className="flex flex-wrap gap-1.5">
                        {CATEGORIES.map((c) => {
                            const first = assets.find((a) => a.category === c.id);
                            const locked = first?.isLocked ?? false;
                            return (
                                <button
                                    key={c.id}
                                    onClick={() => { setCategory(c.id); setSelectedAsset(null); setBuyAmount(''); }}
                                    className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                        category === c.id
                                            ? 'bg-primary-500 text-white'
                                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                                    }`}
                                >
                                    {locked && <Lock className="w-3 h-3" />}
                                    {c.label}
                                </button>
                            );
                        })}
                    </div>

                    <div className="flex items-center justify-between">
                        <p className="text-sm text-slate-500">Available: {formatCoins(gameState?.cash || 0)}</p>
                    </div>

                    {assets.filter((a) => a.category === category).map(asset => (
                        <div key={asset.id} className="card p-4 border border-slate-200 dark:border-slate-700">
                            <div className="flex items-center justify-between mb-2">
                                <div>
                                    <span className="font-bold text-slate-900 dark:text-white">{asset.symbol}</span>
                                    <p className="text-xs text-slate-500">{asset.name}</p>
                                </div>
                                <div className="text-right">
                                    <p className="font-bold text-slate-900 dark:text-white">{formatCoins(asset.currentPrice)}</p>
                                    <span className={`text-xs px-1.5 py-0.5 rounded ${
                                        asset.riskLevel === 'low' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                                            : asset.riskLevel === 'high' ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400'
                                                : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                                    }`}>
                                        {asset.riskLevel}
                                    </span>
                                </div>
                            </div>

                            {/* Mini chart */}
                            {priceHistory[asset.id]?.length > 0 && (
                                <div className="mb-3">
                                    <StockChart
                                        priceHistory={priceHistory[asset.id]}
                                        currentPrice={asset.currentPrice}
                                        width={360}
                                        height={60}
                                    />
                                </div>
                            )}

                            {asset.isLocked ? (
                                <div className="flex items-center justify-center gap-1.5 w-full py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-sm">
                                    <Lock className="w-3.5 h-3.5" /> Unlocks at Level {asset.requiredLevel}
                                </div>
                            ) : selectedAsset?.id === asset.id ? (
                                <div className="flex gap-2 items-end">
                                    <input
                                        type="number"
                                        value={buyAmount}
                                        onChange={(e) => setBuyAmount(e.target.value)}
                                        className="input flex-1 text-sm"
                                        placeholder="Amount..."
                                        min="10"
                                    />
                                    <button
                                        onClick={() => handleBuy(asset)}
                                        disabled={!buyAmount}
                                        className="btn-accent py-2 px-4 text-sm"
                                    >
                                        Buy
                                    </button>
                                    <button
                                        onClick={() => { setSelectedAsset(null); setBuyAmount(''); }}
                                        className="btn-secondary py-2 px-3 text-sm"
                                    >
                                        ✕
                                    </button>
                                </div>
                            ) : (
                                <button
                                    onClick={() => setSelectedAsset(asset)}
                                    className="btn-primary w-full py-2 text-sm gap-1"
                                >
                                    <Plus className="w-3.5 h-3.5" /> Buy
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* Holdings Tab */}
            {tab === 'holdings' && (
                <div className="space-y-3">
                    {holdings.length === 0 ? (
                        <div className="text-center py-8 text-slate-500">
                            <TrendingUp className="w-10 h-10 mx-auto mb-2 opacity-50" />
                            <p>Nothing held yet. Pick a category on the Market tab.</p>
                        </div>
                    ) : (
                        holdings.map(h => (
                            <div key={h.assetId} className="card p-4 flex items-center justify-between">
                                <div>
                                    <p className="font-bold text-slate-900 dark:text-white">{h.symbol}</p>
                                    <p className="text-xs text-slate-500">{h.quantity.toFixed(4)} units</p>
                                </div>
                                <div className="text-right">
                                    <p className="font-semibold text-slate-900 dark:text-white">{formatCoins(h.currentValue)}</p>
                                    <p className={`text-xs flex items-center gap-0.5 justify-end ${
                                        h.profitLoss >= 0 ? 'text-emerald-600' : 'text-rose-600'
                                    }`}>
                                        {h.profitLoss >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                                        {formatPercent(h.profitLossPercent)}
                                    </p>
                                </div>
                                <button
                                    onClick={() => handleSell(h.assetId, h.quantity)}
                                    className="ml-3 p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20"
                                >
                                    <Minus className="w-4 h-4" />
                                </button>
                            </div>
                        ))
                    )}
                </div>
            )}

            {/* Chart Tab */}
            {tab === 'chart' && (
                <div className="space-y-3">
                    <select
                        className="input text-sm"
                        onChange={(e) => setSelectedAsset(assets.find(a => a.id === e.target.value) || null)}
                        value={selectedAsset?.id || ''}
                    >
                        <option value="">Select an asset...</option>
                        {assets.map(a => (
                            <option key={a.id} value={a.id}>{a.symbol} — {a.name}</option>
                        ))}
                    </select>

                    {selectedAsset && (
                        <CandlestickChart assetId={selectedAsset.id} />
                    )}
                </div>
            )}
        </div>
    );
}
