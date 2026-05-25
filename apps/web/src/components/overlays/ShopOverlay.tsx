/**
 * Shop Overlay — Item grid with purchase flow
 * Reuses logic from pages/Shop.tsx, wired to GET /api/shop/items + POST /api/shop/purchase
 */

import { useEffect, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import { api, formatCoins } from '../../services/api';
import { useGameStore } from '../../stores/game';

interface ShopItem {
    id: string;
    name: string;
    description: string;
    price: number;
    category: string;
    xpReward: number;
    minLevel: number;
    passiveIncome?: number;
    isOwned: boolean;
    canPurchase: boolean;
}

export default function ShopOverlay({ onClose: _onClose }: { onClose: () => void }) {
    const [items, setItems] = useState<ShopItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedCategory, setSelectedCategory] = useState('all');
    const { gameState, refreshGameState } = useGameStore();

    useEffect(() => {
        fetchItems();
    }, []);

    const fetchItems = async () => {
        try {
            const response = await api.get('/api/shop/items');
            setItems(response.data.data || []);
        } catch (err) {
            console.error('Failed to fetch items:', err);
        } finally {
            setIsLoading(false);
        }
    };

    const handlePurchase = async (itemId: string) => {
        try {
            await api.post('/api/shop/purchase', { itemId });
            fetchItems();
            refreshGameState();
        } catch (err: any) {
            alert(err.response?.data?.error || 'Failed to purchase');
        }
    };

    const categories = ['all', ...new Set(items.map(i => i.category))];
    const filteredItems = selectedCategory === 'all'
        ? items
        : items.filter(i => i.category === selectedCategory);

    const getCategoryIcon = (category: string) => {
        switch (category) {
            case 'avatar': return '👤';
            case 'accessory': return '👓';
            case 'background': return '🖼️';
            case 'badge': return '🏆';
            case 'property': return '🏠';
            default: return '📦';
        }
    };

    if (isLoading) {
        return (
            <div className="flex justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary-500 border-t-transparent" />
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* Balance */}
            <div className="bg-gradient-to-r from-amber-500 to-amber-600 rounded-xl p-4 text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5" />
                    <span className="font-semibold">Balance</span>
                </div>
                <span className="text-xl font-bold">{formatCoins(gameState?.cash || 0)}</span>
            </div>

            {/* Category Filter */}
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                {categories.map(cat => (
                    <button
                        key={cat}
                        onClick={() => setSelectedCategory(cat)}
                        className={`px-3 py-1.5 rounded-lg whitespace-nowrap text-sm font-medium transition-colors ${
                            selectedCategory === cat
                                ? 'bg-primary-500 text-white'
                                : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                        }`}
                    >
                        {cat === 'all' ? '🛍️ All' : `${getCategoryIcon(cat)} ${cat.charAt(0).toUpperCase() + cat.slice(1)}`}
                    </button>
                ))}
            </div>

            {/* Items */}
            <div className="grid grid-cols-2 gap-3">
                {filteredItems.map(item => (
                    <div
                        key={item.id}
                        className={`card p-3 relative transition-all ${
                            item.isOwned
                                ? 'border-2 border-emerald-400 dark:border-emerald-600'
                                : !item.canPurchase ? 'opacity-70' : 'hover:shadow-lg'
                        }`}
                    >
                        {item.isOwned && (
                            <div className="absolute -top-1.5 -right-1.5 bg-emerald-500 text-white rounded-full p-1">
                                <Check className="w-3 h-3" />
                            </div>
                        )}

                        <div className="w-12 h-12 bg-slate-100 dark:bg-slate-700 rounded-xl flex items-center justify-center text-2xl mx-auto mb-2">
                            {getCategoryIcon(item.category)}
                        </div>

                        <h4 className="font-semibold text-slate-900 dark:text-white text-xs text-center truncate">{item.name}</h4>
                        <p className="text-[10px] text-slate-500 text-center mt-0.5 line-clamp-2">{item.description}</p>

                        {item.passiveIncome && item.passiveIncome > 0 && (
                            <p className="text-[10px] text-center text-amber-600 dark:text-amber-400 font-medium mt-1">
                                💰 +{formatCoins(item.passiveIncome)}/mo
                            </p>
                        )}

                        <div className="mt-2">
                            {item.isOwned ? (
                                <div className="text-center text-[10px] text-emerald-600 font-semibold">✓ Owned</div>
                            ) : (
                                <>
                                    <p className="text-center font-bold text-sm text-amber-600 dark:text-amber-400 mb-1">
                                        {item.price === 0 ? 'FREE' : formatCoins(item.price)}
                                    </p>
                                    <button
                                        onClick={() => handlePurchase(item.id)}
                                        disabled={!item.canPurchase}
                                        className={`w-full py-1.5 rounded-lg text-xs font-medium ${
                                            item.canPurchase
                                                ? 'bg-amber-500 text-white hover:bg-amber-600 active:scale-95 transition-transform'
                                                : 'bg-slate-200 dark:bg-slate-700 text-slate-400'
                                        }`}
                                    >
                                        {!item.canPurchase && gameState && gameState.level < item.minLevel
                                            ? `Lvl ${item.minLevel}`
                                            : !item.canPurchase ? 'No Funds' : 'Buy'}
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
