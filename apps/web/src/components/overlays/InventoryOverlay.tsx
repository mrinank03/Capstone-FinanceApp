/**
 * Inventory Overlay — View owned items and accessories
 */

import { useState } from 'react';
import { Package, Shirt, Car, Home } from 'lucide-react';
import { useGameStore } from '../../stores/game';

export default function InventoryOverlay({ onClose: _onClose }: { onClose: () => void }) {
    const { gameState } = useGameStore();
    const [tab, setTab] = useState<'accessories' | 'vehicles' | 'properties'>('accessories');

    return (
        <div className="space-y-4">
            <p className="text-sm text-slate-500">
                Manage your owned items and customize your avatar.
            </p>

            {/* Tabs */}
            <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 rounded-xl p-1">
                <button
                    onClick={() => setTab('accessories')}
                    className={`flex-1 py-2 flex items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition-colors ${
                        tab === 'accessories'
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                >
                    <Shirt className="w-4 h-4" /> Wearables
                </button>
                <button
                    onClick={() => setTab('vehicles')}
                    className={`flex-1 py-2 flex items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition-colors ${
                        tab === 'vehicles'
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                >
                    <Car className="w-4 h-4" /> Vehicles
                </button>
                <button
                    onClick={() => setTab('properties')}
                    className={`flex-1 py-2 flex items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition-colors ${
                        tab === 'properties'
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                >
                    <Home className="w-4 h-4" /> Real Estate
                </button>
            </div>

            {/* Content area */}
            <div className="min-h-[200px] flex flex-col items-center justify-center text-center p-8 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                <Package className="w-12 h-12 text-slate-300 mb-3" />
                <h4 className="font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Your backpack is empty!
                </h4>
                <p className="text-sm text-slate-500">
                    {tab === 'accessories' && "Visit the Style Studio to buy new clothes and accessories for your avatar."}
                    {tab === 'vehicles' && "Visit the Car Dealership to buy vehicles."}
                    {tab === 'properties' && "You don't own any real estate properties yet."}
                </p>
            </div>
        </div>
    );
}
