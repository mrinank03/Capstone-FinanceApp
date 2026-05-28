/**
 * Car Dealership Overlay — Buy vehicles that appear next to your character
 */

import { useState } from 'react';
import { Car, Check, Sparkles, Zap } from 'lucide-react';
import { useGameStore } from '../../stores/game';
import { formatCoins } from '../../services/api';

interface VehicleItem {
    id: string;
    name: string;
    description: string;
    price: number;
    speed: string;
    color: string;
    minLevel: number;
    isOwned: boolean;
}

const VEHICLES: VehicleItem[] = [
    { id: 'red-sedan', name: 'Red Sedan', description: 'A reliable everyday car. Gets you around town faster.', price: 500, speed: '+25%', color: '#ef4444', minLevel: 3, isOwned: false },
    { id: 'blue-suv', name: 'Blue SUV', description: 'Sturdy and spacious. Perfect for the city explorer.', price: 1200, speed: '+35%', color: '#3b82f6', minLevel: 4, isOwned: false },
    { id: 'gold-sports', name: 'Gold Sports Car', description: 'Sleek and fast. Turn heads everywhere you go!', price: 3000, speed: '+50%', color: '#f59e0b', minLevel: 5, isOwned: false },
    { id: 'green-truck', name: 'Green Truck', description: 'Built tough for the working entrepreneur.', price: 2000, speed: '+30%', color: '#22c55e', minLevel: 4, isOwned: false },
    { id: 'purple-limo', name: 'Purple Limo', description: 'Travel in style like a true tycoon.', price: 5000, speed: '+40%', color: '#8b5cf6', minLevel: 6, isOwned: false },
    { id: 'black-super', name: 'Black Supercar', description: 'The ultimate status symbol. Pure speed.', price: 10000, speed: '+75%', color: '#1e293b', minLevel: 7, isOwned: false },
];

export default function DealershipOverlay({ onClose: _onClose }: { onClose: () => void }) {
    const { gameState, refreshGameState } = useGameStore();
    const [ownedVehicles, setOwnedVehicles] = useState<Set<string>>(new Set());
    const [activeVehicle, setActiveVehicle] = useState<string | null>(null);

    const handleBuy = (vehicle: VehicleItem) => {
        if (!gameState || gameState.cash < vehicle.price) {
            alert('Not enough coins!');
            return;
        }
        if (gameState.level < vehicle.minLevel) {
            alert(`You need Level ${vehicle.minLevel} to buy this!`);
            return;
        }
        setOwnedVehicles(prev => new Set([...prev, vehicle.id]));
        setActiveVehicle(vehicle.id);

        // Dispatch event so CityCanvas can update the player's vehicle
        window.dispatchEvent(new CustomEvent('fincraft:vehicle_equipped', {
            detail: { vehicleId: vehicle.id }
        }));

        refreshGameState();
    };

    const handleEquip = (vehicleId: string) => {
        setActiveVehicle(vehicleId);
        window.dispatchEvent(new CustomEvent('fincraft:vehicle_equipped', {
            detail: { vehicleId }
        }));
    };

    const handleUnequip = () => {
        setActiveVehicle(null);
        window.dispatchEvent(new CustomEvent('fincraft:vehicle_equipped', {
            detail: { vehicleId: null }
        }));
    };

    return (
        <div className="space-y-4">
            {/* Header */}
            <div className="bg-gradient-to-r from-teal-500 to-emerald-600 rounded-xl p-4 text-white">
                <div className="flex items-center gap-2 mb-1">
                    <Car className="w-5 h-5" />
                    <span className="font-bold text-lg">Car Dealership</span>
                </div>
                <p className="text-teal-100 text-sm">Buy a vehicle to move faster around the city!</p>
                <div className="flex items-center gap-2 mt-2">
                    <Sparkles className="w-4 h-4" />
                    <span className="font-semibold">Balance: {formatCoins(gameState?.cash || 0)}</span>
                </div>
            </div>

            {/* Active Vehicle */}
            {activeVehicle && (
                <div className="bg-teal-50 dark:bg-teal-900/30 border border-teal-200 dark:border-teal-700 rounded-xl p-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <div
                            className="w-8 h-5 rounded"
                            style={{ backgroundColor: VEHICLES.find(v => v.id === activeVehicle)?.color }}
                        />
                        <span className="font-semibold text-sm text-teal-800 dark:text-teal-200">
                            {VEHICLES.find(v => v.id === activeVehicle)?.name} equipped!
                        </span>
                    </div>
                    <button
                        onClick={handleUnequip}
                        className="text-xs bg-slate-200 dark:bg-slate-700 px-2 py-1 rounded hover:bg-slate-300"
                    >
                        Unequip
                    </button>
                </div>
            )}

            {/* Vehicle Grid */}
            <div className="space-y-3">
                {VEHICLES.map(vehicle => {
                    const isOwned = ownedVehicles.has(vehicle.id);
                    const isActive = activeVehicle === vehicle.id;
                    const canAfford = (gameState?.cash || 0) >= vehicle.price;
                    const hasLevel = (gameState?.level || 1) >= vehicle.minLevel;

                    return (
                        <div
                            key={vehicle.id}
                            className={`card p-3 flex items-center gap-3 transition-all ${
                                isActive
                                    ? 'border-2 border-teal-400 shadow-lg shadow-teal-500/20'
                                    : isOwned
                                    ? 'border border-emerald-300 dark:border-emerald-700'
                                    : ''
                            }`}
                        >
                            {/* Car preview */}
                            <div
                                className="w-16 h-10 rounded-lg flex items-center justify-center relative overflow-hidden"
                                style={{ backgroundColor: vehicle.color + '20' }}
                            >
                                <div
                                    className="w-12 h-6 rounded"
                                    style={{ backgroundColor: vehicle.color }}
                                />
                                {isOwned && (
                                    <div className="absolute -top-1 -right-1 bg-emerald-500 text-white rounded-full p-0.5">
                                        <Check className="w-2.5 h-2.5" />
                                    </div>
                                )}
                            </div>

                            {/* Info */}
                            <div className="flex-1 min-w-0">
                                <h4 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                                    {vehicle.name}
                                </h4>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                                    {vehicle.description}
                                </p>
                                <div className="flex items-center gap-2 mt-1">
                                    <span className="flex items-center gap-0.5 text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                                        <Zap className="w-3 h-3" /> Speed {vehicle.speed}
                                    </span>
                                    {!hasLevel && (
                                        <span className="text-[10px] text-amber-600 font-medium">
                                            Lvl {vehicle.minLevel}
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Action */}
                            <div className="shrink-0">
                                {isOwned ? (
                                    <button
                                        onClick={() => isActive ? handleUnequip() : handleEquip(vehicle.id)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                            isActive
                                                ? 'bg-teal-500 text-white'
                                                : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-teal-100'
                                        }`}
                                    >
                                        {isActive ? '✓ Active' : 'Equip'}
                                    </button>
                                ) : (
                                    <button
                                        onClick={() => handleBuy(vehicle)}
                                        disabled={!canAfford || !hasLevel}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                                            canAfford && hasLevel
                                                ? 'bg-teal-500 text-white hover:bg-teal-600 active:scale-95 transition-transform'
                                                : 'bg-slate-200 dark:bg-slate-700 text-slate-400'
                                        }`}
                                    >
                                        {!hasLevel ? `Lvl ${vehicle.minLevel}` : formatCoins(vehicle.price)}
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
