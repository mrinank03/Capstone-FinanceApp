/**
 * Style Studio (City Mall) — customise the 3D player avatar.
 * Buying / equipping cosmetics updates the customization store, which drives
 * <PlayerCharacter> live, so the character behind the panel changes instantly.
 */

import { useState } from 'react';
import { Coins, Check, Lock, Crown, Glasses, Shirt, Feather, Palette, Sparkles } from 'lucide-react';
import { formatCoins } from '../../services/api';
import { useGameStore } from '../../stores/game';
import { useCustomizationStore } from '../../stores/customization';
import { ACCESSORIES, ACCESSORY_TYPES, BODY_COLORS, type AccessoryType } from '../../game3d/cosmetics';

type IconC = React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
const TYPE_ICON: Record<AccessoryType, IconC> = {
    hat: Crown,
    cape: Shirt,
    glasses: Glasses,
    wings: Feather,
};

type Tab = 'body' | AccessoryType;

export default function ShopOverlay(_props: { onClose: () => void }) {
    const [tab, setTab] = useState<Tab>('body');
    const { gameState } = useGameStore();
    const {
        bodyColor, accessories, ownedAccessories,
        setBodyColor, buyAccessory, toggleAccessory,
    } = useCustomizationStore();

    const cash = gameState?.cash ?? 0;
    const level = gameState?.level ?? 1;

    const tabs: { id: Tab; label: string; Icon: IconC }[] = [
        { id: 'body', label: 'Color', Icon: Palette },
        ...ACCESSORY_TYPES.map((t) => ({ id: t.type as Tab, label: t.label, Icon: TYPE_ICON[t.type] })),
    ];

    return (
        <div className="space-y-4">
            {/* Balance banner */}
            <div className="rounded-2xl p-4 text-white bg-gradient-to-r from-fuchsia-500 to-pink-600 shadow-lg shadow-pink-500/20">
                <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5" />
                    <span className="font-bold text-lg">Style Studio</span>
                </div>
                <p className="text-pink-100 text-sm mt-0.5">Dress up your character — changes apply instantly.</p>
                <div className="mt-2 inline-flex items-center gap-1.5 bg-white/15 rounded-full px-3 py-1">
                    <Coins className="w-4 h-4 text-amber-200" />
                    <span className="font-semibold tabular-nums">{formatCoins(cash)}</span>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
                {tabs.map(({ id, label, Icon }) => (
                    <button
                        key={id}
                        onClick={() => setTab(id)}
                        aria-pressed={tab === id}
                        className={`flex items-center gap-1.5 px-3 py-2 rounded-xl whitespace-nowrap text-sm font-semibold transition-colors min-h-[40px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400 ${
                            tab === id
                                ? 'bg-fuchsia-500 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                    >
                        <Icon className="w-4 h-4" />
                        {label}
                    </button>
                ))}
            </div>

            {/* Body color picker */}
            {tab === 'body' && (
                <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">Body Color</p>
                    <div className="grid grid-cols-4 gap-3">
                        {BODY_COLORS.map((c) => {
                            const active = bodyColor === c.value;
                            return (
                                <button
                                    key={c.value}
                                    onClick={() => setBodyColor(c.value)}
                                    aria-pressed={active}
                                    className={`group rounded-xl p-2 flex flex-col items-center gap-1.5 border-2 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400 ${
                                        active
                                            ? 'border-fuchsia-500 bg-fuchsia-50 dark:bg-fuchsia-950/40'
                                            : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800'
                                    }`}
                                >
                                    <span
                                        className="w-10 h-10 rounded-full shadow-inner ring-1 ring-black/10 flex items-center justify-center"
                                        style={{ backgroundColor: c.value }}
                                    >
                                        {active && <Check className="w-5 h-5 text-white drop-shadow" />}
                                    </span>
                                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">{c.name}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Accessory grid */}
            {tab !== 'body' && (
                <div className="grid grid-cols-2 gap-3">
                    {ACCESSORIES.filter((a) => a.type === tab).map((item) => {
                        const owned = ownedAccessories.includes(item.id);
                        const equipped = accessories.includes(item.id);
                        const hasLevel = level >= item.minLevel;
                        const canAfford = cash >= item.price;
                        const Icon = TYPE_ICON[item.type];

                        const onAction = () => {
                            if (owned) { toggleAccessory(item.id); return; }
                            if (!hasLevel || !canAfford) return;
                            buyAccessory(item.id);
                            toggleAccessory(item.id);
                        };

                        return (
                            <div
                                key={item.id}
                                className={`relative rounded-2xl p-3 border-2 transition-all ${
                                    equipped
                                        ? 'border-fuchsia-500 bg-fuchsia-50 dark:bg-fuchsia-950/40 shadow-md shadow-fuchsia-500/10'
                                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
                                }`}
                            >
                                {owned && (
                                    <span className="absolute -top-2 -right-2 bg-emerald-500 text-white rounded-full p-1 shadow">
                                        <Check className="w-3 h-3" />
                                    </span>
                                )}

                                <div
                                    className="w-14 h-14 rounded-xl mx-auto mb-2 flex items-center justify-center ring-1 ring-black/10"
                                    style={{ backgroundColor: item.color + '22' }}
                                >
                                    <Icon className="w-7 h-7" style={{ color: item.color }} />
                                </div>

                                <h4 className="font-semibold text-slate-900 dark:text-white text-sm text-center truncate">
                                    {item.name}
                                </h4>

                                <div className="mt-2">
                                    {owned ? (
                                        <button
                                            onClick={onAction}
                                            className={`w-full min-h-[40px] rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400 ${
                                                equipped
                                                    ? 'bg-fuchsia-500 text-white'
                                                    : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-fuchsia-100 dark:hover:bg-slate-600'
                                            }`}
                                        >
                                            {equipped ? 'Equipped' : 'Equip'}
                                        </button>
                                    ) : (
                                        <button
                                            onClick={onAction}
                                            disabled={!hasLevel || !canAfford}
                                            className={`w-full min-h-[40px] rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400 ${
                                                hasLevel && canAfford
                                                    ? 'bg-amber-500 text-white hover:bg-amber-600 active:scale-95 cursor-pointer'
                                                    : 'bg-slate-200 dark:bg-slate-700 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                                            }`}
                                        >
                                            {!hasLevel ? (
                                                <><Lock className="w-3 h-3" /> Lvl {item.minLevel}</>
                                            ) : (
                                                <><Coins className="w-3 h-3" /> {formatCoins(item.price)}</>
                                            )}
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
