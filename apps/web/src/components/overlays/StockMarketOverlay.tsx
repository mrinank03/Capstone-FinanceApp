/**
 * Stock Market Overlay — Market listing + Trade modal + Holdings + Chart
 * Wired to GET /api/portfolio, POST /api/invest/buy, POST /api/invest/sell
 */

import { useEffect, useState, useCallback } from 'react';
import { TrendingUp, TrendingDown, Plus, Minus, AlertCircle, X, ArrowUpDown, CheckCircle } from 'lucide-react';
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
}

// Trade modal for buy/sell
function TradeModal({
    asset,
    holding,
    cash,
    onClose,
    onComplete,
}: {
    asset: Asset;
    holding?: Holding;
    cash: number;
    onClose: () => void;
    onComplete: () => void;
}) {
    const [mode, setMode] = useState<'buy' | 'sell'>('buy');
    const [inputType, setInputType] = useState<'amount' | 'quantity'>('amount');
    const [value, setValue] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [loading, setLoading] = useState(false);

    const numValue = parseFloat(value) || 0;

    // Calculate what they'll get
    const priceInCoins = asset.currentPrice / 100;
    const estimatedShares = inputType === 'amount' ? numValue / priceInCoins : numValue;
    const estimatedCost = inputType === 'amount' ? numValue * 100 : numValue * asset.currentPrice;
    const maxBuyAmount = cash / 100;
    const maxBuyShares = cash / asset.currentPrice;
    const maxSellShares = holding?.quantity || 0;

    const handleTrade = async () => {
        if (numValue <= 0) { setError('Enter a valid amount'); return; }
        setError('');
        setSuccess('');
        setLoading(true);

        try {
            if (mode === 'buy') {
                const body: any = { assetId: asset.id };
                if (inputType === 'amount') {
                    body.amount = Math.round(numValue * 100);
                } else {
                    body.quantity = numValue;
                }
                await api.post('/api/invest/buy', body);
                setSuccess(`Bought ${estimatedShares.toFixed(4)} shares of ${asset.symbol}!`);
            } else {
                const sellQty = inputType === 'quantity' ? numValue : numValue / priceInCoins;
                if (sellQty > maxSellShares) {
                    setError(`You only have ${maxSellShares.toFixed(4)} shares`);
                    setLoading(false);
                    return;
                }
                await api.post('/api/invest/sell', { assetId: asset.id, quantity: sellQty });
                setSuccess(`Sold ${sellQty.toFixed(4)} shares of ${asset.symbol}!`);
            }
            setValue('');
            setTimeout(() => {
                onComplete();
            }, 1200);
        } catch (err: any) {
            setError(err.response?.data?.error || `Failed to ${mode}`);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <div
                className="relative bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-4"
                onClick={(e) => e.stopPropagation()}
                style={{ animation: 'fadeIn 0.2s ease-out' }}
            >
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-white">{asset.symbol}</h3>
                        <p className="text-sm text-slate-500">{asset.name}</p>
                    </div>
                    <div className="text-right mr-3">
                        <p className="font-bold text-slate-900 dark:text-white">{formatCoins(asset.currentPrice)}</p>
                        <span className={`text-xs px-1.5 py-0.5 rounded ${
                            asset.riskLevel === 'low' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                                : asset.riskLevel === 'high' ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400'
                                    : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                        }`}>
                            {asset.riskLevel}
                        </span>
                    </div>
                    <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Buy/Sell toggle */}
                <div className="flex gap-1 bg-slate-100 dark:bg-slate-700 rounded-xl p-1">
                    <button
                        onClick={() => { setMode('buy'); setValue(''); setError(''); setSuccess(''); }}
                        className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-colors ${
                            mode === 'buy'
                                ? 'bg-emerald-500 text-white shadow-sm'
                                : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                        }`}
                    >
                        Buy
                    </button>
                    <button
                        onClick={() => { setMode('sell'); setValue(''); setError(''); setSuccess(''); }}
                        disabled={!holding || holding.quantity <= 0}
                        className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-colors ${
                            mode === 'sell'
                                ? 'bg-rose-500 text-white shadow-sm'
                                : !holding || holding.quantity <= 0
                                ? 'text-slate-400 cursor-not-allowed'
                                : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                        }`}
                    >
                        Sell
                    </button>
                </div>

                {/* Current holdings */}
                {holding && holding.quantity > 0 && (
                    <div className="bg-slate-50 dark:bg-slate-700/50 rounded-xl p-3 flex items-center justify-between">
                        <div>
                            <p className="text-xs text-slate-500">Your Holdings</p>
                            <p className="font-semibold text-slate-900 dark:text-white">{holding.quantity.toFixed(4)} shares</p>
                        </div>
                        <div className="text-right">
                            <p className="text-xs text-slate-500">Value</p>
                            <p className="font-semibold text-slate-900 dark:text-white">{formatCoins(holding.currentValue)}</p>
                        </div>
                        <div className="text-right">
                            <p className="text-xs text-slate-500">P/L</p>
                            <p className={`font-semibold ${holding.profitLoss >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                {formatPercent(holding.profitLossPercent)}
                            </p>
                        </div>
                    </div>
                )}

                {/* Input type toggle */}
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => { setInputType(inputType === 'amount' ? 'quantity' : 'amount'); setValue(''); }}
                        className="flex items-center gap-1 text-xs text-primary-500 hover:text-primary-400 font-medium"
                    >
                        <ArrowUpDown className="w-3 h-3" />
                        Switch to {inputType === 'amount' ? 'shares' : 'coins'}
                    </button>
                </div>

                {/* Input */}
                <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                        {inputType === 'amount' ? 'Amount (coins)' : 'Shares'}
                    </label>
                    <input
                        type="number"
                        value={value}
                        onChange={(e) => { setValue(e.target.value); setError(''); setSuccess(''); }}
                        className="input w-full text-lg"
                        placeholder={inputType === 'amount' ? 'Enter coin amount...' : 'Enter number of shares...'}
                        min="0"
                        step={inputType === 'amount' ? '1' : '0.0001'}
                    />
                    <div className="flex justify-between mt-1">
                        <p className="text-xs text-slate-500">
                            {mode === 'buy'
                                ? `Available: ${formatCoins(cash)}`
                                : `Owned: ${maxSellShares.toFixed(4)} shares`
                            }
                        </p>
                        {mode === 'buy' && (
                            <button
                                onClick={() => setValue(inputType === 'amount'
                                    ? Math.floor(maxBuyAmount).toString()
                                    : maxBuyShares.toFixed(4)
                                )}
                                className="text-xs text-primary-500 hover:text-primary-400 font-medium"
                            >
                                Max
                            </button>
                        )}
                        {mode === 'sell' && maxSellShares > 0 && (
                            <button
                                onClick={() => setValue(inputType === 'quantity'
                                    ? maxSellShares.toFixed(4)
                                    : (maxSellShares * priceInCoins).toFixed(2)
                                )}
                                className="text-xs text-rose-500 hover:text-rose-400 font-medium"
                            >
                                Sell All
                            </button>
                        )}
                    </div>
                </div>

                {/* Preview */}
                {numValue > 0 && (
                    <div className={`rounded-xl p-3 ${mode === 'buy' ? 'bg-emerald-50 dark:bg-emerald-900/20' : 'bg-rose-50 dark:bg-rose-900/20'}`}>
                        <div className="flex justify-between text-sm">
                            <span className="text-slate-600 dark:text-slate-400">
                                {mode === 'buy' ? 'You will receive' : 'You will get'}
                            </span>
                            <span className={`font-bold ${mode === 'buy' ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}`}>
                                {mode === 'buy'
                                    ? `≈ ${estimatedShares.toFixed(4)} shares`
                                    : `≈ ${formatCoins(estimatedCost)} coins`
                                }
                            </span>
                        </div>
                        {mode === 'buy' && (
                            <div className="flex justify-between text-sm mt-1">
                                <span className="text-slate-600 dark:text-slate-400">Total cost</span>
                                <span className="font-bold text-slate-700 dark:text-slate-300">{formatCoins(estimatedCost)}</span>
                            </div>
                        )}
                    </div>
                )}

                {/* Error / Success */}
                {error && (
                    <div className="flex items-center gap-2 text-rose-600 text-sm bg-rose-50 dark:bg-rose-900/20 rounded-lg p-2.5">
                        <AlertCircle className="w-4 h-4 shrink-0" /> {error}
                    </div>
                )}
                {success && (
                    <div className="flex items-center gap-2 text-emerald-600 text-sm bg-emerald-50 dark:bg-emerald-900/20 rounded-lg p-2.5">
                        <CheckCircle className="w-4 h-4 shrink-0" /> {success}
                    </div>
                )}

                {/* Action button */}
                <button
                    onClick={handleTrade}
                    disabled={loading || numValue <= 0 || !!success}
                    className={`w-full py-3 rounded-xl font-bold text-white transition-all ${
                        loading || numValue <= 0 || !!success
                            ? 'bg-slate-300 dark:bg-slate-600 cursor-not-allowed'
                            : mode === 'buy'
                            ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 active:scale-[0.98]'
                            : 'bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 active:scale-[0.98]'
                    }`}
                >
                    {loading ? 'Processing...' : success ? '✓ Done' : mode === 'buy' ? `Buy ${asset.symbol}` : `Sell ${asset.symbol}`}
                </button>
            </div>
        </div>
    );
}

export default function StockMarketOverlay({ onClose: _onClose }: { onClose: () => void }) {
    const [tab, setTab] = useState<'market' | 'holdings' | 'chart'>('market');
    const [holdings, setHoldings] = useState<Holding[]>([]);
    const [assets, setAssets] = useState<Asset[]>([]);
    const [tradeAsset, setTradeAsset] = useState<Asset | null>(null);
    const [selectedChartAsset, setSelectedChartAsset] = useState<Asset | null>(null);
    const [error, setError] = useState('');
    const [priceHistory, setPriceHistory] = useState<Record<string, { date: string; price: number }[]>>({});
    const { gameState, refreshGameState } = useGameStore();

    const fetchAll = useCallback(async () => {
        try {
            const [portfolioRes, assetsRes] = await Promise.all([
                api.get('/api/portfolio'),
                api.get('/api/invest/assets'),
            ]);
            setHoldings(portfolioRes.data.data?.holdings?.filter((h: any) => h.category === 'stock') || []);
            const stocks = (assetsRes.data.data || []).filter((a: Asset) => a.category === 'stock');
            setAssets(stocks);

            // Fetch price history
            const historyMap: Record<string, { date: string; price: number }[]> = {};
            for (const stock of stocks.slice(0, 8)) {
                try {
                    const res = await api.get(`/api/invest/price-history/${stock.id}?limit=30`);
                    historyMap[stock.id] = res.data.data || [];
                } catch { historyMap[stock.id] = []; }
            }
            setPriceHistory(historyMap);
        } catch (err) {
            console.error('Failed to load market data:', err);
        }
    }, []);

    useEffect(() => {
        fetchAll();
        // Real-time polling every 5 seconds
        const interval = setInterval(fetchAll, 5000);
        return () => clearInterval(interval);
    }, [fetchAll]);

    const getHoldingForAsset = (assetId: string) => holdings.find(h => h.assetId === assetId);

    const handleTradeComplete = () => {
        setTradeAsset(null);
        fetchAll();
        refreshGameState();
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

            <div className="flex justify-end items-center px-1">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-500 animate-pulse">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div>
                    LIVE
                </span>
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
                    <div className="flex items-center justify-between">
                        <p className="text-sm text-slate-500">Available: {formatCoins(gameState?.cash || 0)}</p>
                    </div>

                    {assets.map(asset => {
                        const holding = getHoldingForAsset(asset.id);
                        return (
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

                                {/* Inline holding info */}
                                {holding && holding.quantity > 0 && (
                                    <div className="mb-3 bg-slate-50 dark:bg-slate-700/40 rounded-lg px-3 py-2 flex items-center justify-between text-xs">
                                        <span className="text-slate-500">You own: <span className="font-semibold text-slate-700 dark:text-slate-200">{holding.quantity.toFixed(4)} shares</span></span>
                                        <span className={`font-semibold ${holding.profitLoss >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                            {holding.profitLoss >= 0 ? <TrendingUp className="w-3 h-3 inline mr-0.5" /> : <TrendingDown className="w-3 h-3 inline mr-0.5" />}
                                            {formatPercent(holding.profitLossPercent)}
                                        </span>
                                    </div>
                                )}

                                {/* Trade button */}
                                <button
                                    onClick={() => setTradeAsset(asset)}
                                    className="btn-primary w-full py-2 text-sm gap-1"
                                >
                                    <ArrowUpDown className="w-3.5 h-3.5" />
                                    Trade
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Holdings Tab */}
            {tab === 'holdings' && (
                <div className="space-y-3">
                    {holdings.length === 0 ? (
                        <div className="text-center py-8 text-slate-500">
                            <TrendingUp className="w-10 h-10 mx-auto mb-2 opacity-50" />
                            <p>No stock holdings yet. Buy some stocks!</p>
                        </div>
                    ) : (
                        holdings.map(h => (
                            <div key={h.assetId} className="card p-4 border border-slate-200 dark:border-slate-700">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="font-bold text-slate-900 dark:text-white">{h.symbol}</p>
                                        <p className="text-xs text-slate-500">{h.quantity.toFixed(4)} shares @ avg {formatCoins(h.avgPrice)}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="font-semibold text-slate-900 dark:text-white">{formatCoins(h.currentValue)}</p>
                                        <p className={`text-xs flex items-center gap-0.5 justify-end ${
                                            h.profitLoss >= 0 ? 'text-emerald-600' : 'text-rose-600'
                                        }`}>
                                            {h.profitLoss >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                                            {formatCoins(Math.abs(h.profitLoss))} ({formatPercent(h.profitLossPercent)})
                                        </p>
                                    </div>
                                </div>
                                <div className="flex gap-2 mt-3">
                                    <button
                                        onClick={() => {
                                            const asset = assets.find(a => a.id === h.assetId);
                                            if (asset) setTradeAsset(asset);
                                        }}
                                        className="flex-1 py-2 rounded-lg text-sm font-medium bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-200 dark:hover:bg-emerald-900/50 transition-colors flex items-center justify-center gap-1"
                                    >
                                        <Plus className="w-3.5 h-3.5" /> Buy More
                                    </button>
                                    <button
                                        onClick={() => {
                                            const asset = assets.find(a => a.id === h.assetId);
                                            if (asset) setTradeAsset(asset);
                                        }}
                                        className="flex-1 py-2 rounded-lg text-sm font-medium bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 hover:bg-rose-200 dark:hover:bg-rose-900/50 transition-colors flex items-center justify-center gap-1"
                                    >
                                        <Minus className="w-3.5 h-3.5" /> Sell
                                    </button>
                                </div>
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
                        onChange={(e) => setSelectedChartAsset(assets.find(a => a.id === e.target.value) || null)}
                        value={selectedChartAsset?.id || ''}
                    >
                        <option value="">Select a stock...</option>
                        {assets.map(a => (
                            <option key={a.id} value={a.id}>{a.symbol} — {a.name}</option>
                        ))}
                    </select>

                    {selectedChartAsset && (
                        <CandlestickChart assetId={selectedChartAsset.id} />
                    )}
                </div>
            )}

            {/* Trade Modal */}
            {tradeAsset && (
                <TradeModal
                    asset={tradeAsset}
                    holding={getHoldingForAsset(tradeAsset.id)}
                    cash={gameState?.cash || 0}
                    onClose={() => setTradeAsset(null)}
                    onComplete={handleTradeComplete}
                />
            )}
        </div>
    );
}
