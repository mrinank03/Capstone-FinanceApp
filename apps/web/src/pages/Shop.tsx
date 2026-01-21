/**
 * Shop Page
 */

import { useEffect, useState } from 'react';
import { ShoppingBag, Star, Lock, Check, Sparkles } from 'lucide-react';
import { api, formatCoins } from '../services/api';
import { useGameStore } from '../stores/game';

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

export default function Shop() {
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
        } catch (error) {
            console.error('Failed to fetch items:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const handlePurchase = async (itemId: string) => {
        try {
            await api.post('/api/shop/purchase', { itemId });
            fetchItems();
            refreshGameState();
        } catch (error: any) {
            alert(error.response?.data?.error || 'Failed to purchase');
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

    return (
        <div className="space-y-6 pb-20 lg:pb-0">
            {/* Header */}
            <div className="bg-gradient-to-r from-accent-500 to-accent-600 rounded-2xl p-6 text-white">
                <div className="flex items-center gap-3 mb-2">
                    <ShoppingBag className="w-8 h-8" />
                    <h1 className="text-2xl font-display font-bold">Shop</h1>
                </div>
                <p className="text-accent-100">
                    Customize your avatar and unlock new features!
                </p>
                <div className="mt-4 flex items-center gap-2 bg-white/20 rounded-lg px-4 py-2 w-fit">
                    <Sparkles className="w-5 h-5" />
                    <span className="font-semibold">{formatCoins(gameState?.cash || 0)} coins</span>
                </div>
            </div>

            {/* Category Filter */}
            <div className="flex gap-2 overflow-x-auto pb-2">
                {categories.map((cat) => (
                    <button
                        key={cat}
                        onClick={() => setSelectedCategory(cat)}
                        className={`px-4 py-2 rounded-full whitespace-nowrap transition-colors ${selectedCategory === cat
                                ? 'bg-primary-500 text-white'
                                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
                            }`}
                    >
                        {cat === 'all' ? '🛍️ All' : `${getCategoryIcon(cat)} ${cat}`}
                    </button>
                ))}
            </div>

            {/* Items Grid */}
            {isLoading ? (
                <div className="flex justify-center py-12">
                    <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent" />
                </div>
            ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {filteredItems.map((item) => (
                        <div
                            key={item.id}
                            className={`card p-4 relative ${item.isOwned ? 'border-success-300 dark:border-success-700' : ''
                                }`}
                        >
                            {/* Owned badge */}
                            {item.isOwned && (
                                <div className="absolute top-2 right-2 bg-success-500 text-white rounded-full p-1">
                                    <Check className="w-4 h-4" />
                                </div>
                            )}

                            {/* Item icon */}
                            <div className="w-16 h-16 bg-slate-100 dark:bg-slate-700 rounded-xl flex items-center justify-center text-3xl mx-auto mb-3">
                                {getCategoryIcon(item.category)}
                            </div>

                            {/* Item info */}
                            <h3 className="font-semibold text-slate-900 dark:text-white text-center text-sm">
                                {item.name}
                            </h3>

                            <p className="text-xs text-slate-500 text-center mt-1 line-clamp-2">
                                {item.description}
                            </p>

                            {/* XP and level */}
                            <div className="flex items-center justify-center gap-2 mt-3">
                                {item.xpReward > 0 && (
                                    <span className="badge-primary text-xs">
                                        +{item.xpReward} XP
                                    </span>
                                )}
                                {item.minLevel > 1 && (
                                    <span className="badge-warning text-xs flex items-center gap-1">
                                        <Star className="w-3 h-3" />
                                        Lvl {item.minLevel}
                                    </span>
                                )}
                            </div>

                            {/* Price and buy */}
                            <div className="mt-4">
                                {item.isOwned ? (
                                    <div className="text-center text-success-600 dark:text-success-400 font-medium text-sm">
                                        Owned ✓
                                    </div>
                                ) : (
                                    <>
                                        <div className="text-center font-bold text-accent-600 dark:text-accent-400 mb-2">
                                            {item.price === 0 ? 'Free' : formatCoins(item.price)}
                                        </div>
                                        <button
                                            onClick={() => handlePurchase(item.id)}
                                            disabled={!item.canPurchase}
                                            className={`w-full py-2 rounded-lg text-sm font-medium transition-colors ${item.canPurchase
                                                    ? 'bg-accent-500 text-white hover:bg-accent-600'
                                                    : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400 cursor-not-allowed'
                                                }`}
                                        >
                                            {!item.canPurchase && gameState && gameState.level < item.minLevel ? (
                                                <span className="flex items-center justify-center gap-1">
                                                    <Lock className="w-4 h-4" /> Locked
                                                </span>
                                            ) : !item.canPurchase ? (
                                                'Not enough coins'
                                            ) : (
                                                'Buy'
                                            )}
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
