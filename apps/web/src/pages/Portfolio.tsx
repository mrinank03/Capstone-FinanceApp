/**
 * Portfolio Page
 */

import { useEffect, useState } from 'react';
import {
    Wallet,
    TrendingUp,
    TrendingDown,
    Plus,
    Minus,
    AlertCircle
} from 'lucide-react';
import { api, formatMoney, formatPercent } from '../services/api';
import { useGameStore } from '../stores/game';
import StockChart from '../components/StockChart';

interface Holding {
    assetId: string;
    symbol: string;
    name: string;
    category: 'stock' | 'fd';
    quantity: number;
    avgPrice: number;
    currentPrice: number;
    currentValue: number;
    profitLoss: number;
    profitLossPercent: number;
    riskLevel: string;
    maturityDate?: string;
    apy?: number;
}

interface Asset {
    id: string;
    symbol: string;
    name: string;
    category: string;
    currentPrice: number;
    riskLevel: string;
    apy?: number;
}

export default function Portfolio() {
    const [holdings, setHoldings] = useState<Holding[]>([]);
    const [assets, setAssets] = useState<Asset[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [showBuyModal, setShowBuyModal] = useState(false);
    const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
    const [buyAmount, setBuyAmount] = useState('');
    const [error, setError] = useState('');
    const [priceHistory, setPriceHistory] = useState<Record<string, { date: string; price: number }[]>>({});
    const { gameState, refreshGameState } = useGameStore();

    useEffect(() => {
        fetchPortfolio();
        fetchAssets();
    }, []);

    const fetchPortfolio = async () => {
        try {
            const response = await api.get('/api/portfolio');
            setHoldings(response.data.data.holdings || []);
        } catch (error) {
            console.error('Failed to fetch portfolio:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const fetchAssets = async () => {
        try {
            const response = await api.get('/api/invest/assets');
            const assetsData = response.data.data || [];
            setAssets(assetsData);

            // Fetch price history for all stocks
            fetchPriceHistory(assetsData.filter((a: Asset) => a.category === 'stock'));
        } catch (error) {
            console.error('Failed to fetch assets:', error);
        }
    };

    const fetchPriceHistory = async (stocks: Asset[]) => {
        const historyMap: Record<string, { date: string; price: number }[]> = {};

        for (const stock of stocks) {
            try {
                const response = await api.get(`/api/invest/price-history/${stock.id}?limit=30`);
                historyMap[stock.id] = response.data.data || [];
            } catch (error) {
                console.error(`Failed to fetch history for ${stock.symbol}:`, error);
                historyMap[stock.id] = [];
            }
        }

        setPriceHistory(historyMap);
    };

    const handleBuy = async () => {
        if (!selectedAsset || !buyAmount) return;

        setError('');
        try {
            await api.post('/api/invest/buy', {
                assetId: selectedAsset.id,
                amount: parseInt(buyAmount) * 100, // Convert to coins
            });

            setShowBuyModal(false);
            setBuyAmount('');
            setSelectedAsset(null);
            fetchPortfolio();
            refreshGameState();
        } catch (error: any) {
            setError(error.response?.data?.error || 'Failed to buy');
        }
    };

    const handleSell = async (assetId: string, quantity: number) => {
        try {
            await api.post('/api/invest/sell', { assetId, quantity });
            fetchPortfolio();
            refreshGameState();
        } catch (error: any) {
            alert(error.response?.data?.error || 'Failed to sell');
        }
    };

    const totalValue = holdings.reduce((sum, h) => sum + h.currentValue, 0);
    const totalProfitLoss = holdings.reduce((sum, h) => sum + h.profitLoss, 0);

    const stocks = assets.filter(a => a.category === 'stock');

    return (
        <div className="space-y-6 pb-20 lg:pb-0">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-white">
                        Portfolio
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400">
                        Manage your investments
                    </p>
                </div>
                <button
                    onClick={() => setShowBuyModal(true)}
                    className="btn-accent"
                >
                    <Plus className="w-4 h-4 mr-2" />
                    Buy Stock
                </button>
            </div>

            {/* Portfolio Summary */}
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="stat-card">
                    <span className="stat-label">Total Invested</span>
                    <span className="stat-value">{formatMoney(totalValue)}</span>
                </div>
                <div className="stat-card">
                    <span className="stat-label">Total Profit/Loss</span>
                    <span className={`stat-value ${totalProfitLoss >= 0 ? 'text-success-600' : 'text-danger-600'}`}>
                        {totalProfitLoss >= 0 ? '+' : ''}{formatMoney(totalProfitLoss)}
                    </span>
                </div>
                <div className="stat-card col-span-2 lg:col-span-1">
                    <span className="stat-label">Available Cash</span>
                    <span className="stat-value text-accent-600">
                        {formatMoney(gameState?.cash || 0)}
                    </span>
                </div>
            </div>

            {/* Holdings */}
            <div className="card">
                <div className="p-4 border-b border-slate-200 dark:border-slate-700">
                    <h2 className="font-semibold text-slate-900 dark:text-white">
                        Your Holdings
                    </h2>
                </div>

                {isLoading ? (
                    <div className="p-8 flex justify-center">
                        <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary-500 border-t-transparent" />
                    </div>
                ) : holdings.length === 0 ? (
                    <div className="p-8 text-center text-slate-500">
                        <Wallet className="w-12 h-12 mx-auto mb-3 opacity-50" />
                        <p>No investments yet. Start by buying some stocks!</p>
                    </div>
                ) : (
                    <div className="divide-y divide-slate-200 dark:divide-slate-700">
                        {holdings.map((holding) => (
                            <div key={holding.assetId} className="p-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                <div className="flex-1">
                                    <div className="flex items-center gap-2">
                                        <span className="font-semibold text-slate-900 dark:text-white">
                                            {holding.symbol}
                                        </span>
                                        <span className={`badge ${holding.riskLevel === 'low' ? 'badge-success' :
                                            holding.riskLevel === 'high' ? 'badge-danger' : 'badge-warning'
                                            }`}>
                                            {holding.riskLevel}
                                        </span>
                                    </div>
                                    <p className="text-sm text-slate-500">{holding.name}</p>
                                    <p className="text-sm text-slate-500 mt-1">
                                        {holding.quantity.toFixed(4)} shares @ {formatMoney(holding.avgPrice)}
                                    </p>
                                </div>

                                <div className="text-right">
                                    <p className="font-semibold text-slate-900 dark:text-white">
                                        {formatMoney(holding.currentValue)}
                                    </p>
                                    <p className={`text-sm flex items-center justify-end gap-1 ${holding.profitLoss >= 0 ? 'text-success-600' : 'text-danger-600'
                                        }`}>
                                        {holding.profitLoss >= 0 ? (
                                            <TrendingUp className="w-4 h-4" />
                                        ) : (
                                            <TrendingDown className="w-4 h-4" />
                                        )}
                                        {formatPercent(holding.profitLossPercent)}
                                    </p>
                                </div>

                                <button
                                    onClick={() => handleSell(holding.assetId, holding.quantity)}
                                    className="ml-4 btn-ghost text-danger-500 hover:text-danger-700"
                                >
                                    <Minus className="w-4 h-4" />
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Available Stocks */}
            <div className="card">
                <div className="p-4 border-b border-slate-200 dark:border-slate-700">
                    <h2 className="font-semibold text-slate-900 dark:text-white">
                        Market Stocks ({stocks.length} available)
                    </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
                    {stocks.map((asset) => (
                        <div key={asset.id} className="p-4 border border-slate-200 dark:border-slate-700 rounded-xl hover:border-primary-300 dark:hover:border-primary-600 transition-colors">
                            <div className="flex items-center justify-between mb-2">
                                <span className="font-semibold text-slate-900 dark:text-white">
                                    {asset.symbol}
                                </span>
                                <span className={`badge ${asset.riskLevel === 'low' ? 'badge-success' :
                                    asset.riskLevel === 'high' ? 'badge-danger' : 'badge-warning'
                                    }`}>
                                    {asset.riskLevel}
                                </span>
                            </div>
                            <p className="text-sm text-slate-500 mb-3 line-clamp-2">{asset.name}</p>

                            {/* Price Chart */}
                            {priceHistory[asset.id] && priceHistory[asset.id].length > 0 ? (
                                <div className="mb-3">
                                    <StockChart
                                        priceHistory={priceHistory[asset.id]}
                                        currentPrice={asset.currentPrice}
                                        width={240}
                                        height={80}
                                    />
                                </div>
                            ) : (
                                <div className="mb-3 h-20 flex items-center justify-center text-xs text-slate-400">
                                    Loading chart...
                                </div>
                            )}

                            <div className="flex items-center justify-between">
                                <span className="font-medium text-slate-900 dark:text-white">
                                    {formatMoney(asset.currentPrice)}
                                </span>
                                <button
                                    onClick={() => { setSelectedAsset(asset); setShowBuyModal(true); }}
                                    className="btn-primary py-1 px-3 text-sm"
                                >
                                    Buy
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Buy Modal */}
            {showBuyModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl max-w-md w-full p-6">
                        <h3 className="text-xl font-semibold text-slate-900 dark:text-white mb-4">
                            Buy Stock
                        </h3>

                        {error && (
                            <div className="mb-4 p-3 bg-danger-50 dark:bg-danger-900/30 rounded-lg flex items-center gap-2">
                                <AlertCircle className="w-4 h-4 text-danger-500" />
                                <span className="text-danger-700 dark:text-danger-300 text-sm">{error}</span>
                            </div>
                        )}

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    Select Stock
                                </label>
                                <select
                                    value={selectedAsset?.id || ''}
                                    onChange={(e) => setSelectedAsset(stocks.find(s => s.id === e.target.value) || null)}
                                    className="input"
                                >
                                    <option value="">Choose a stock...</option>
                                    {stocks.map((stock) => (
                                        <option key={stock.id} value={stock.id}>
                                            {stock.symbol} - {stock.name} ({formatMoney(stock.currentPrice)})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    Amount (coins)
                                </label>
                                <input
                                    type="number"
                                    value={buyAmount}
                                    onChange={(e) => setBuyAmount(e.target.value)}
                                    className="input"
                                    placeholder="Enter amount..."
                                    min="10"
                                />
                                <p className="text-xs text-slate-500 mt-1">
                                    Available: {formatMoney(gameState?.cash || 0)}
                                </p>
                            </div>
                        </div>

                        <div className="flex gap-3 mt-6">
                            <button
                                onClick={() => { setShowBuyModal(false); setError(''); }}
                                className="btn-secondary flex-1"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleBuy}
                                disabled={!selectedAsset || !buyAmount}
                                className="btn-accent flex-1"
                            >
                                Buy Now
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
