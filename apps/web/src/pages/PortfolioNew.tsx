/**
 * Portfolio Page with Category Tabs and Chart Modal
 */

import { useEffect, useState } from 'react';
import {
    Wallet,
    TrendingUp,
    TrendingDown,
    Lock,
    Coins,
    BarChart3,
    X,
    DollarSign
} from 'lucide-react';
import { api, formatCoins, formatPercent } from '../services/api';
import { useGameStore } from '../stores/game';
import CandlestickChart from '../components/CandlestickChart';

interface Asset {
    id: string;
    symbol: string;
    name: string;
    description?: string;
    category: string;
    currentPrice: number;
    riskLevel: string;
    unlockLevel: number;
    isLocked: boolean;
    apy?: number;
    managementFee?: number;
}

interface Holding {
    assetId: string;
    symbol: string;
    name: string;
    category: string;
    quantity: number;
    avgPrice: number;
    currentPrice: number;
    currentValue: number;
    profitLoss: number;
    profitLossPercent: number;
    riskLevel: string;
}

const CATEGORIES = [
    { id: 'stock', label: 'Stocks', icon: TrendingUp },
    { id: 'commodity', label: 'Gold & Commodities', icon: Coins },
    { id: 'crypto', label: 'Cryptocurrency', icon: BarChart3 },
    { id: 'bond', label: 'Bonds', icon: Wallet },
    { id: 'mutual_fund', label: 'Mutual Funds', icon: DollarSign },
];

export default function Portfolio() {
    const [assets, setAssets] = useState<Asset[]>([]);
    const [holdings, setHoldings] = useState<Holding[]>([]);
    const [selectedCategory, setSelectedCategory] = useState('stock');
    const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
    const [showChartModal, setShowChartModal] = useState(false);
    const [buyAmount, setBuyAmount] = useState('');
    const [sellQuantity, setSellQuantity] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const { gameState, refreshGameState } = useGameStore();

    useEffect(() => {
        fetchAssets();
        fetchHoldings();
    }, []);

    const fetchAssets = async () => {
        try {
            const response = await api.get('/api/invest/assets');
            setAssets(response.data.data || []);
        } catch (error) {
            console.error('Failed to fetch assets:', error);
        }
    };

    const fetchHoldings = async () => {
        try {
            const response = await api.get('/api/portfolio');
            setHoldings(response.data.data.holdings || []);
        } catch (error) {
            console.error('Failed to fetch holdings:', error);
        }
    };

    const openChartModal = (asset: Asset) => {
        if (asset.isLocked) return;
        
        setSelectedAsset(asset);
        setShowChartModal(true);
        setError('');
        setBuyAmount('');
        setSellQuantity('');
    };

    const handleBuy = async () => {
        if (!selectedAsset || !buyAmount) return;

        setLoading(true);
        setError('');

        try {
            await api.post('/api/invest/buy', {
                assetId: selectedAsset.id,
                amount: parseFloat(buyAmount) * 100, // Convert to coins
            });

            await refreshGameState();
            await fetchHoldings();
            setBuyAmount('');
            setShowChartModal(false);
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to buy asset');
        } finally {
            setLoading(false);
        }
    };

    const handleSell = async () => {
        if (!selectedAsset || !sellQuantity) return;

        setLoading(true);
        setError('');

        try {
            await api.post('/api/invest/sell', {
                assetId: selectedAsset.id,
                quantity: parseFloat(sellQuantity),
            });

            await refreshGameState();
            await fetchHoldings();
            setSellQuantity('');
            setShowChartModal(false);
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to sell asset');
        } finally {
            setLoading(false);
        }
    };

    const filteredAssets = assets.filter(a => a.category === selectedCategory);
    const categoryHoldings = holdings.filter(h => h.category === selectedCategory);
    const currentHolding = selectedAsset 
        ? holdings.find(h => h.assetId === selectedAsset.id)
        : null;

    const getRiskColor = (risk: string) => {
        switch (risk) {
            case 'low': return 'text-green-600 bg-green-100 dark:bg-green-900/30';
            case 'medium': return 'text-yellow-600 bg-yellow-100 dark:bg-yellow-900/30';
            case 'high': return 'text-red-600 bg-red-100 dark:bg-red-900/30';
            default: return 'text-gray-600 bg-gray-100 dark:bg-gray-900/30';
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Portfolio & Investments</h1>
                <div className="text-right">
                    <p className="text-sm text-gray-600 dark:text-gray-400">Net Worth</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">
                        {formatCoins(gameState?.netWorth || 0)}
                    </p>
                </div>
            </div>

            {/* Category Tabs */}
            <div className="flex gap-2 overflow-x-auto pb-2 border-b border-gray-200 dark:border-gray-700">
                {CATEGORIES.map(category => {
                    const Icon = category.icon;
                    const count = assets.filter(a => a.category === category.id && !a.isLocked).length;
                    
                    return (
                        <button
                            key={category.id}
                            onClick={() => setSelectedCategory(category.id)}
                            className={`flex items-center gap-2 px-4 py-3 rounded-lg font-medium whitespace-nowrap transition-all ${
                                selectedCategory === category.id
                                    ? 'bg-blue-600 text-white shadow-lg'
                                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700'
                            }`}
                        >
                            <Icon className="w-5 h-5" />
                            <span>{category.label}</span>
                            <span className={`text-xs px-2 py-0.5 rounded-full ${
                                selectedCategory === category.id 
                                    ? 'bg-blue-700' 
                                    : 'bg-gray-200 dark:bg-gray-700'
                            }`}>
                                {count}
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* Holdings Summary for Current Category */}
            {categoryHoldings.length > 0 && (
                <div className="bg-white dark:bg-gray-900 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
                    <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Your Holdings</h2>
                    <div className="space-y-3">
                        {categoryHoldings.map(holding => (
                            <div
                                key={holding.assetId}
                                className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800 rounded-lg"
                            >
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="font-bold text-gray-900 dark:text-white">{holding.symbol}</span>
                                        <span className="text-sm text-gray-600 dark:text-gray-400">{holding.name}</span>
                                    </div>
                                    <p className="text-sm text-gray-600 dark:text-gray-400">
                                        {holding.quantity.toFixed(4)} @ {formatCoins(holding.avgPrice)}
                                    </p>
                                </div>
                                <div className="text-right">
                                    <p className="font-bold text-gray-900 dark:text-white">
                                        {formatCoins(holding.currentValue)}
                                    </p>
                                    <p className={`text-sm font-medium ${
                                        holding.profitLoss >= 0 ? 'text-green-600' : 'text-red-600'
                                    }`}>
                                        {holding.profitLoss >= 0 ? '+' : ''}{formatCoins(holding.profitLoss)} 
                                        ({formatPercent(holding.profitLossPercent)})
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Available Assets Grid */}
            <div>
                <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-4">
                    Available {CATEGORIES.find(c => c.id === selectedCategory)?.label}
                </h2>
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredAssets.map(asset => (
                        <button
                            key={asset.id}
                            onClick={() => openChartModal(asset)}
                            disabled={asset.isLocked}
                            className={`text-left p-5 rounded-xl border-2 transition-all ${
                                asset.isLocked
                                    ? 'border-gray-200 bg-gray-50 opacity-60 cursor-not-allowed dark:border-gray-700 dark:bg-gray-800'
                                    : 'border-gray-200 bg-white hover:border-blue-400 hover:shadow-lg dark:border-gray-700 dark:bg-gray-900'
                            }`}
                        >
                            <div className="flex items-start justify-between mb-3">
                                <div>
                                    <div className="flex items-center gap-2 mb-1">
                                        <h3 className="font-bold text-lg text-gray-900 dark:text-white">{asset.symbol}</h3>
                                        {asset.isLocked && <Lock className="w-4 h-4 text-gray-400" />}
                                    </div>
                                    <p className="text-sm text-gray-600 dark:text-gray-400">{asset.name}</p>
                                </div>
                                <span className={`text-xs px-2 py-1 rounded-full font-medium ${getRiskColor(asset.riskLevel)}`}>
                                    {asset.riskLevel}
                                </span>
                            </div>

                            {asset.isLocked ? (
                                <div className="text-sm text-amber-600 dark:text-amber-400 font-medium">
                                    🔒 Unlocks at Level {asset.unlockLevel}
                                </div>
                            ) : (
                                <>
                                    <p className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                                        {formatCoins(asset.currentPrice)}
                                    </p>
                                    {asset.description && (
                                        <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-2">
                                            {asset.description}
                                        </p>
                                    )}
                                </>
                            )}
                        </button>
                    ))}
                </div>

                {filteredAssets.length === 0 && (
                    <div className="text-center py-12 bg-gray-50 dark:bg-gray-800 rounded-xl">
                        <p className="text-gray-600 dark:text-gray-400">No assets available in this category yet</p>
                    </div>
                )}
            </div>

            {/* Chart Modal */}
            {showChartModal && selectedAsset && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white dark:bg-gray-900 rounded-2xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
                        {/* Modal Header */}
                        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
                            <div>
                                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{selectedAsset.symbol}</h2>
                                <p className="text-gray-600 dark:text-gray-400">{selectedAsset.name}</p>
                            </div>
                            <button
                                onClick={() => setShowChartModal(false)}
                                className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg"
                            >
                                <X className="w-6 h-6" />
                            </button>
                        </div>

                        <div className="grid lg:grid-cols-3 gap-6 p-6">
                            {/* Chart Section */}
                            <div className="lg:col-span-2">
                                <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4 mb-4">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-sm text-gray-600 dark:text-gray-400">Current Price</span>
                                        <span className={`text-xs px-2 py-1 rounded-full font-medium ${getRiskColor(selectedAsset.riskLevel)}`}>
                                            {selectedAsset.riskLevel} risk
                                        </span>
                                    </div>
                                    <p className="text-3xl font-bold text-gray-900 dark:text-white">
                                        {formatCoins(selectedAsset.currentPrice)}
                                    </p>
                                </div>

                                {/* Candlestick Chart */}
                                <CandlestickChart assetId={selectedAsset.id} />

                                {selectedAsset.description && (
                                    <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                                        <p className="text-sm text-gray-700 dark:text-gray-300">
                                            {selectedAsset.description}
                                        </p>
                                    </div>
                                )}
                            </div>

                            {/* Trading Panel */}
                            <div className="space-y-4">
                                {/* Current Holding */}
                                {currentHolding && (
                                    <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                                        <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">Your Position</p>
                                        <p className="font-bold text-gray-900 dark:text-white">
                                            {currentHolding.quantity.toFixed(4)} shares
                                        </p>
                                        <p className="text-sm text-gray-600 dark:text-gray-400">
                                            Avg: {formatCoins(currentHolding.avgPrice)}
                                        </p>
                                        <p className={`text-sm font-medium mt-1 ${
                                            currentHolding.profitLoss >= 0 ? 'text-green-600' : 'text-red-600'
                                        }`}>
                                            {currentHolding.profitLoss >= 0 ? '+' : ''}{formatCoins(currentHolding.profitLoss)}
                                        </p>
                                    </div>
                                )}

                                {/* Buy Section */}
                                <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                                    <h3 className="font-bold text-gray-900 dark:text-white mb-3">Buy</h3>
                                    <input
                                        type="number"
                                        value={buyAmount}
                                        onChange={(e) => setBuyAmount(e.target.value)}
                                        placeholder="Amount in coins"
                                        className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white mb-3"
                                    />
                                    <button
                                        onClick={handleBuy}
                                        disabled={loading || !buyAmount}
                                        className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white font-bold py-3 rounded-lg transition-colors"
                                    >
                                        {loading ? 'Processing...' : 'Buy'}
                                    </button>
                                </div>

                                {/* Sell Section */}
                                {currentHolding && (
                                    <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                                        <h3 className="font-bold text-gray-900 dark:text-white mb-3">Sell</h3>
                                        <input
                                            type="number"
                                            value={sellQuantity}
                                            onChange={(e) => setSellQuantity(e.target.value)}
                                            placeholder="Quantity"
                                            max={currentHolding.quantity}
                                            className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white mb-3"
                                        />
                                        <button
                                            onClick={handleSell}
                                            disabled={loading || !sellQuantity}
                                            className="w-full bg-red-600 hover:bg-red-700 disabled:bg-gray-400 text-white font-bold py-3 rounded-lg transition-colors"
                                        >
                                            {loading ? 'Processing...' : 'Sell'}
                                        </button>
                                    </div>
                                )}

                                {error && (
                                    <div className="p-4 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm">
                                        {error}
                                    </div>
                                )}

                                <div className="text-xs text-gray-600 dark:text-gray-400 space-y-1">
                                    <p>💰 Your Cash: {formatCoins(gameState?.cash || 0)}</p>
                                    <p>📊 Level: {gameState?.level || 1}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
