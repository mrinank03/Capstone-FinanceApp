/**
 * Business Center Overlay — Start virtual businesses for passive income
 * Filters shop items by property/business category
 */

import { useEffect, useState } from 'react';
import { Building2, TrendingUp, Zap } from 'lucide-react';
import { api, formatCoins } from '../../services/api';
import { useGameStore } from '../../stores/game';

interface BusinessItem {
    id: string;
    name: string;
    description: string;
    price: number;
    passiveIncome?: number;
    xpReward: number;
    minLevel: number;
    isOwned: boolean;
    canPurchase: boolean;
}

const BUSINESS_IDEAS = [
    { emoji: '🍕', name: 'Pizza Shop', desc: 'Serve the city delicious pizza!', roi: '12%/mo' },
    { emoji: '🧺', name: 'Laundry Service', desc: 'Clean clothes, clean profits!', roi: '8%/mo' },
    { emoji: '📱', name: 'App Studio', desc: 'Build apps for the digital age!', roi: '15%/mo' },
    { emoji: '🌱', name: 'Plant Nursery', desc: 'Grow plants, grow wealth!', roi: '10%/mo' },
];

export default function BusinessCenterOverlay({ onClose: _onClose }: { onClose: () => void }) {
    const [businesses, setBusinesses] = useState<BusinessItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const { refreshGameState } = useGameStore();

    useEffect(() => {
        fetchBusinesses();
    }, []);

    const fetchBusinesses = async () => {
        try {
            const response = await api.get('/api/shop/items');
            const items = response.data.data || [];
            // Filter for property/business type items
            const businessItems = items.filter(
                (i: BusinessItem) => i.passiveIncome && i.passiveIncome > 0
            );
            setBusinesses(businessItems);
        } catch (err) {
            console.error('Failed to fetch businesses:', err);
        } finally {
            setIsLoading(false);
        }
    };

    const handlePurchase = async (itemId: string) => {
        try {
            await api.post('/api/shop/purchase', { itemId });
            fetchBusinesses();
            refreshGameState();
        } catch (err: any) {
            alert(err.response?.data?.error || 'Failed to purchase');
        }
    };

    const totalPassiveIncome = businesses
        .filter(b => b.isOwned)
        .reduce((sum, b) => sum + (b.passiveIncome || 0), 0);

    return (
        <div className="space-y-5">
            {/* Header */}
            <div className="bg-gradient-to-br from-orange-500 to-red-600 rounded-2xl p-5 text-white">
                <div className="flex items-center gap-2 mb-2">
                    <Building2 className="w-6 h-6" />
                    <span className="font-display font-bold text-lg">Business Empire</span>
                </div>
                <p className="text-orange-100 text-sm mb-3">
                    Invest in businesses for passive income streams!
                </p>
                <div className="flex items-center gap-4">
                    <div>
                        <p className="text-orange-200 text-[10px] uppercase tracking-wide">Monthly Income</p>
                        <p className="text-xl font-bold">{formatCoins(totalPassiveIncome)}</p>
                    </div>
                    <div>
                        <p className="text-orange-200 text-[10px] uppercase tracking-wide">Businesses Owned</p>
                        <p className="text-xl font-bold">{businesses.filter(b => b.isOwned).length}</p>
                    </div>
                </div>
            </div>

            {/* Available from Shop */}
            {isLoading ? (
                <div className="flex justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary-500 border-t-transparent" />
                </div>
            ) : businesses.length > 0 ? (
                <div className="space-y-3">
                    <h4 className="font-semibold text-slate-900 dark:text-white">Investment Properties</h4>
                    {businesses.map(biz => (
                        <div key={biz.id} className={`card p-4 ${biz.isOwned ? 'border-2 border-emerald-400' : ''}`}>
                            <div className="flex items-start justify-between">
                                <div className="flex-1">
                                    <p className="font-bold text-slate-900 dark:text-white">{biz.name}</p>
                                    <p className="text-xs text-slate-500 mt-0.5">{biz.description}</p>
                                    <div className="flex items-center gap-3 mt-2">
                                        {biz.passiveIncome && (
                                            <span className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                                                <TrendingUp className="w-3 h-3" />
                                                +{formatCoins(biz.passiveIncome)}/mo
                                            </span>
                                        )}
                                        <span className="flex items-center gap-1 text-xs text-purple-600 dark:text-purple-400">
                                            <Zap className="w-3 h-3" />
                                            +{biz.xpReward} XP
                                        </span>
                                    </div>
                                </div>
                                <div className="text-right ml-3">
                                    {biz.isOwned ? (
                                        <span className="text-xs bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 px-3 py-1 rounded-full font-medium">
                                            ✓ Owned
                                        </span>
                                    ) : (
                                        <div>
                                            <p className="font-bold text-amber-600 dark:text-amber-400 text-sm mb-1">
                                                {formatCoins(biz.price)}
                                            </p>
                                            <button
                                                onClick={() => handlePurchase(biz.id)}
                                                disabled={!biz.canPurchase}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                                                    biz.canPurchase
                                                        ? 'bg-amber-500 text-white hover:bg-amber-600'
                                                        : 'bg-slate-200 dark:bg-slate-700 text-slate-400'
                                                }`}
                                            >
                                                {biz.canPurchase ? 'Invest' : `Lvl ${biz.minLevel}`}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            ) : null}

            {/* Business Ideas (decorative) */}
            <div>
                <h4 className="font-semibold text-slate-900 dark:text-white mb-3">💡 Business Ideas</h4>
                <div className="grid grid-cols-2 gap-3">
                    {BUSINESS_IDEAS.map((idea, i) => (
                        <div key={i} className="card p-3 text-center opacity-80 hover:opacity-100 transition-opacity">
                            <span className="text-3xl">{idea.emoji}</span>
                            <p className="font-semibold text-slate-900 dark:text-white text-xs mt-1">{idea.name}</p>
                            <p className="text-[10px] text-slate-500 mt-0.5">{idea.desc}</p>
                            <p className="text-[10px] text-emerald-600 font-medium mt-1">ROI: {idea.roi}</p>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
