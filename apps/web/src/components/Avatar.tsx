/**
 * Avatar Component - Displays user's customized character
 */

import { useEffect, useState } from 'react';
import { api } from '../services/api';

interface InventoryItem {
    id: string;
    name: string;
    category: string;
    isEquipped: boolean;
    unlockedAt: string;
}

export default function Avatar() {
    const [inventory, setInventory] = useState<InventoryItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        fetchInventory();
    }, []);

    const fetchInventory = async () => {
        try {
            const response = await api.get('/api/shop/inventory');
            setInventory(response.data.data || []);
        } catch (error) {
            console.error('Failed to fetch inventory:', error);
            setInventory([]);
        } finally {
            setIsLoading(false);
        }
    };

    // Get equipped items by category (for now, just the first item of each category)
    const getEquippedItem = (category: string) => {
        return inventory.find(item => item.category === category);
    };

    const avatar = getEquippedItem('avatar');
    const accessory = getEquippedItem('accessory');
    const background = getEquippedItem('background');
    const badge = getEquippedItem('badge');

    // Category emojis
    const getCategoryEmoji = (category: string) => {
        switch (category) {
            case 'avatar': return '👤';
            case 'accessory': return '👓';
            case 'background': return '🖼️';
            case 'badge': return '🏆';
            default: return '😊';
        }
    };

    if (isLoading) {
        return (
            <div className="w-48 h-48 flex items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900 rounded-2xl">
                <div className="animate-pulse text-6xl">😊</div>
            </div>
        );
    }

    return (
        <div className="relative w-48 h-48 mx-auto">
            {/* Background layer */}
            <div className={`absolute inset-0 rounded-2xl flex items-center justify-center ${background
                    ? 'bg-gradient-to-br from-primary-100 to-primary-200 dark:from-primary-900/30 dark:to-primary-800/30'
                    : 'bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900'
                }`}>
                {background && (
                    <div className="absolute top-2 left-2 text-xs bg-black/20 text-white px-2 py-1 rounded">
                        {background.name}
                    </div>
                )}
            </div>

            {/* Avatar character */}
            <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-8xl transform hover:scale-110 transition-transform">
                    {avatar ? getCategoryEmoji('avatar') : '😊'}
                </div>
            </div>

            {/* Accessory layer */}
            {accessory && (
                <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-6xl mt-16 transform hover:scale-110 transition-transform">
                        {getCategoryEmoji('accessory')}
                    </div>
                </div>
            )}

            {/* Badge overlay */}
            {badge && (
                <div className="absolute -top-2 -right-2 text-4xl animate-bounce">
                    🏆
                </div>
            )}

            {/* Shine effect */}
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-tr from-transparent via-white/10 to-transparent pointer-events-none" />
        </div>
    );
}
