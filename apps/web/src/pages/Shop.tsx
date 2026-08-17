/**
 * Shop Page
 */

import { useEffect, useState } from 'react';
import { ShoppingBag, Star, Lock, Check, Sparkles } from 'lucide-react';
import { api, formatMoney } from '../services/api';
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
            {/* Header with gradient */}
            <div className="bg-gradient-to-r from-accent-500 via-accent-600 to-primary-500 rounded-2xl p-8 text-white shadow-xl">
                <div className="flex items-center gap-3 mb-3">
                    <div className="p-3 bg-white/20 backdrop-blur-sm rounded-xl">
                        <ShoppingBag className="w-8 h-8" />
                    </div>
                    <h1 className="text-3xl font-display font-bold">Coin Shop</h1>
                </div>
                <p className="text-accent-50 text-lg">
                    🎨 Customize your experience & unlock powerful upgrades!
                </p>
                <div className="mt-6 inline-flex items-center gap-2 bg-white/90 text-accent-700 rounded-xl px-5 py-3 font-bold shadow-lg">
                    <Sparkles className="w-6 h-6" />
                    <span className="text-xl">{formatMoney(gameState?.cash || 0)}</span>
                    <span className="text-sm font-normal">available</span>
                </div>
            </div>

            {/* Category Filter with icons */}
            <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
                {categories.map((cat) => (
                    <button
                        key={cat}
                        onClick={() => setSelectedCategory(cat)}
                        className={`px-6 py-3 rounded-xl whitespace-nowrap transition-all font-medium ${selectedCategory === cat
                            ? 'bg-gradient-to-r from-primary-500 to-primary-600 text-white shadow-lg scale-105'
                            : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:scale-105'
                            }`}
                    >
                        {cat === 'all' ? '🛍️ All Items' : `${getCategoryIcon(cat)} ${cat.charAt(0).toUpperCase() + cat.slice(1)}`}
                    </button>
                ))}
            </div>

            {/* Items Grid - Enhanced */}
            {isLoading ? (
                <div className="flex justify-center py-20">
                    <div className="animate-spin rounded-full h-16 w-16 border-4 border-primary-500 border-t-transparent" />
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {filteredItems.map((item) => (
                        <div
                            key={item.id}
                            className={`group card p-6 relative transition-all duration-300 hover:scale-105 hover:shadow-2xl ${item.isOwned
                                ? 'border-2 border-success-400 dark:border-success-600 bg-gradient-to-br from-success-50 to-white dark:from-success-900/20 dark:to-slate-800'
                                : !item.canPurchase
                                    ? 'opacity-75 bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-800 dark:to-slate-900'
                                    : 'bg-gradient-to-br from-white to-slate-50 dark:from-slate-800 dark:to-slate-900 hover:from-primary-50 dark:hover:from-primary-900/20'
                                }`}
                        >
                            {/* Owned badge */}
                            {item.isOwned && (
                                <div className="absolute -top-2 -right-2 bg-gradient-to-r from-success-500 to-success-600 text-white rounded-full p-2 shadow-lg animate-bounce">
                                    <Check className="w-5 h-5" />
                                </div>
                            )}

                            {/* Locked overlay */}
                            {!item.canPurchase && !item.isOwned && gameState && gameState.level < item.minLevel && (
                                <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm rounded-xl flex items-center justify-center z-10">
                                    <div className="text-center">
                                        <Lock className="w-12 h-12 text-white mx-auto mb-2" />
                                        <p className="text-white font-semibold">Level {item.minLevel} Required</p>
                                    </div>
                                </div>
                            )}

                            {/* Item icon - larger and more prominent */}
                            <div className={`w-24 h-24 bg-gradient-to-br ${item.isOwned
                                ? 'from-success-100 to-success-200 dark:from-success-800 dark:to-success-900'
                                : 'from-slate-100 to-slate-200 dark:from-slate-700 dark:to-slate-800'
                                } rounded-2xl flex items-center justify-center text-5xl mx-auto mb-4 shadow-inner group-hover:scale-110 transition-transform`}>
                                {getCategoryIcon(item.category)}
                            </div>

                            {/* Item info */}
                            <h3 className="font-bold text-slate-900 dark:text-white text-center text-lg mb-2">
                                {item.name}
                            </h3>

                            <p className="text-sm text-slate-600 dark:text-slate-400 text-center mb-4 min-h-[40px]">
                                {item.description}
                            </p>

                            {/* Passive income badge */}
                            {item.passiveIncome && item.passiveIncome > 0 && (
                                <div className="mb-3 bg-gradient-to-r from-accent-100 to-accent-200 dark:from-accent-900/30 dark:to-accent-800/30 rounded-lg px-3 py-2 text-center">
                                    <span className="text-accent-700 dark:text-accent-300 font-semibold text-sm">
                                        💰 +{formatMoney(item.passiveIncome)}/month
                                    </span>
                                </div>
                            )}

                            {/* XP and level badges */}
                            <div className="flex items-center justify-center gap-2 mb-4">
                                {item.xpReward > 0 && (
                                    <span className="badge-primary text-sm px-3 py-1">
                                        ⚡ +{item.xpReward} XP
                                    </span>
                                )}
                                {item.minLevel > 1 && (
                                    <span className="badge-warning text-sm px-3 py-1 flex items-center gap-1">
                                        <Star className="w-3 h-3" />
                                        Lvl {item.minLevel}
                                    </span>
                                )}
                            </div>

                            {/* Price and buy button */}
                            <div className="mt-auto">
                                {item.isOwned ? (
                                    <div className="bg-gradient-to-r from-success-500 to-success-600 text-white font-bold py-3 rounded-xl text-center shadow-lg">
                                        ✓ Owned
                                    </div>
                                ) : (
                                    <>
                                        <div className="text-center font-bold text-2xl text-accent-600 dark:text-accent-400 mb-3">
                                            {item.price === 0 ? (
                                                <span className="text-success-600">FREE 🎁</span>
                                            ) : (
                                                formatMoney(item.price)
                                            )}
                                        </div>
                                        <button
                                            onClick={() => handlePurchase(item.id)}
                                            disabled={!item.canPurchase}
                                            className={`w-full py-3 rounded-xl text-sm font-bold transition-all duration-200 ${item.canPurchase
                                                ? 'bg-gradient-to-r from-accent-500 to-accent-600 text-white hover:from-accent-600 hover:to-accent-700 shadow-lg hover:shadow-xl active:scale-95'
                                                : 'bg-slate-300 dark:bg-slate-700 text-slate-500 dark:text-slate-500 cursor-not-allowed'
                                                }`}
                                        >
                                            {!item.canPurchase && gameState && gameState.level < item.minLevel ? (
                                                <span className="flex items-center justify-center gap-2">
                                                    <Lock className="w-4 h-4" /> Locked
                                                </span>
                                            ) : !item.canPurchase ? (
                                                'Not Enough Coins'
                                            ) : (
                                                'Buy Now'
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
