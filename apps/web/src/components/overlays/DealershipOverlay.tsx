/**
 * Car Dealership — buy vehicles that appear next to your character and speed
 * you up. Owned/equipped state is persisted via the customization store and
 * drives <PlayerCharacter> live.
 */

import { useEffect } from 'react';
import { Car, Check, Coins, Lock, Zap, Gauge } from 'lucide-react';
import { useGameStore } from '../../stores/game';
import { useCustomizationStore } from '../../stores/customization';
import { formatMoney } from '../../services/api';
import { VEHICLES } from '../../game3d/cosmetics';

export default function DealershipOverlay(_props: { onClose: () => void }) {
    const { gameState, refreshGameState } = useGameStore();
    const { vehicle, ownedVehicles, purchase, equipVehicle, hydrate, isBusy, error } =
        useCustomizationStore();

    useEffect(() => { void hydrate(); }, [hydrate]);

    const cash = gameState?.cash ?? 0;
    const level = gameState?.level ?? 1;
    const active = VEHICLES.find((v) => v.id === vehicle);

    return (
        <div className="space-y-4">
            {/* Header */}
            <div className="rounded-2xl p-4 text-white bg-gradient-to-r from-teal-500 to-emerald-600 shadow-lg shadow-teal-500/20">
                <div className="flex items-center gap-2">
                    <Car className="w-5 h-5" />
                    <span className="font-bold text-lg">Car Dealership</span>
                </div>
                <p className="text-teal-100 text-sm mt-0.5">Buy a ride to zip around the city faster.</p>
                <div className="mt-2 inline-flex items-center gap-1.5 bg-white/15 rounded-full px-3 py-1">
                    <Coins className="w-4 h-4 text-amber-200" />
                    <span className="font-semibold tabular-nums">{formatMoney(cash)}</span>
                </div>
                {error && <p className="mt-2 text-sm text-teal-50 bg-black/20 rounded-lg px-3 py-1.5">{error}</p>}
            </div>

            {/* Active vehicle */}
            {active && (
                <div className="flex items-center justify-between rounded-xl p-3 bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800">
                    <div className="flex items-center gap-2.5">
                        <span className="w-9 h-6 rounded-md shadow-inner ring-1 ring-black/10" style={{ backgroundColor: active.color }} />
                        <span className="font-semibold text-sm text-teal-800 dark:text-teal-200">{active.name} equipped</span>
                    </div>
                    <button
                        onClick={() => void equipVehicle(null)}
                        className="text-xs font-semibold min-h-[36px] px-3 rounded-lg bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-600 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
                    >
                        Unequip
                    </button>
                </div>
            )}

            {/* Vehicle list */}
            <div className="space-y-3">
                {VEHICLES.map((v) => {
                    const owned = ownedVehicles.includes(v.id);
                    const isActive = vehicle === v.id;
                    const hasLevel = level >= v.minLevel;
                    const canAfford = cash >= v.price;

                    const onAction = async () => {
                        if (owned) { await equipVehicle(isActive ? null : v.id); return; }
                        if (!hasLevel || !canAfford) return;
                        // Real money now: the server debits cash and records the
                        // purchase. Refresh the HUD so the balance visibly drops.
                        const failure = await purchase(v.id);
                        if (!failure) await refreshGameState();
                    };

                    return (
                        <div
                            key={v.id}
                            className={`flex items-center gap-3 rounded-2xl p-3 border-2 transition-all ${
                                isActive
                                    ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/40 shadow-md shadow-teal-500/10'
                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
                            }`}
                        >
                            {/* Preview */}
                            <div
                                className="relative w-16 h-12 rounded-xl flex items-center justify-center shrink-0 ring-1 ring-black/10"
                                style={{ backgroundColor: v.color + '22' }}
                            >
                                <Car className="w-7 h-7" style={{ color: v.color }} />
                                {owned && (
                                    <span className="absolute -top-1.5 -right-1.5 bg-emerald-500 text-white rounded-full p-0.5 shadow">
                                        <Check className="w-2.5 h-2.5" />
                                    </span>
                                )}
                            </div>

                            {/* Info */}
                            <div className="flex-1 min-w-0">
                                <h4 className="font-bold text-sm text-slate-900 dark:text-white truncate">{v.name}</h4>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">{v.description}</p>
                                <div className="flex items-center gap-3 mt-1">
                                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                                        <Zap className="w-3 h-3" /> {v.speed}
                                    </span>
                                    <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-slate-400">
                                        <Gauge className="w-3 h-3" /> Lvl {v.minLevel}
                                    </span>
                                </div>
                            </div>

                            {/* Action */}
                            <div className="shrink-0">
                                {owned ? (
                                    <button
                                        onClick={() => void onAction()}
                                        className={`min-h-[40px] px-3 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 ${
                                            isActive
                                                ? 'bg-teal-500 text-white'
                                                : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-teal-100 dark:hover:bg-slate-600'
                                        }`}
                                    >
                                        {isActive ? 'Active' : 'Equip'}
                                    </button>
                                ) : (
                                    <button
                                        onClick={() => void onAction()}
                                        disabled={!hasLevel || !canAfford || isBusy}
                                        className={`min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center gap-1 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 ${
                                            hasLevel && canAfford
                                                ? 'bg-teal-500 text-white hover:bg-teal-600 active:scale-95 cursor-pointer'
                                                : 'bg-slate-200 dark:bg-slate-700 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                                        }`}
                                    >
                                        {!hasLevel ? (
                                            <><Lock className="w-3 h-3" /> Lvl {v.minLevel}</>
                                        ) : (
                                            <><Coins className="w-3 h-3" /> {formatMoney(v.price)}</>
                                        )}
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
