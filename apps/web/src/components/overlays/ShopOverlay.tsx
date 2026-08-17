/**
 * Style Studio (City Mall) — customise the 3D player avatar.
 * Live 3D preview at the top; buying / equipping updates the customization
 * store which drives both the preview and the in-world character instantly.
 */

import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
    Coins, Check, Lock, Crown, Glasses, Shirt, Feather, Palette, Sparkles, Scissors, Backpack,
} from 'lucide-react';
import { formatMoney } from '../../services/api';
import { useGameStore } from '../../stores/game';
import { useCustomizationStore } from '../../stores/customization';
import {
    ACCESSORIES, ACCESSORY_TYPES, BODY_COLORS, SKIN_TONES, PANTS_COLORS,
    type AccessoryType, type ColorOption,
} from '../../game3d/cosmetics';
import AvatarModel from '../../game3d/AvatarModel';

type IconC = React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
const TYPE_ICON: Record<AccessoryType, IconC> = {
    hat: Crown,
    hair: Scissors,
    cape: Shirt,
    glasses: Glasses,
    wings: Feather,
    backpack: Backpack,
};

type Tab = 'style' | AccessoryType;

// Slow turntable so the preview shows off the whole outfit
function Turntable({ children }: { children: React.ReactNode }) {
    const ref = useRef<THREE.Group>(null);
    useFrame((_, dt) => { if (ref.current) ref.current.rotation.y += dt * 0.6; });
    return <group ref={ref}>{children}</group>;
}

function AvatarPreview() {
    const { bodyColor, skinTone, pantsColor, accessories } = useCustomizationStore();
    return (
        <div className="h-44 rounded-2xl overflow-hidden bg-gradient-to-b from-sky-200 to-sky-50 dark:from-slate-800 dark:to-slate-900 border border-slate-200 dark:border-slate-700">
            <Canvas dpr={[1, 1.5]} camera={{ position: [0, 1.1, 2.6], fov: 35 }}>
                <ambientLight intensity={0.85} />
                <directionalLight position={[3, 5, 4]} intensity={1.6} color="#fff2d4" />
                <Turntable>
                    <group position={[0, -0.72, 0]}>
                        <AvatarModel
                            bodyColor={bodyColor}
                            skinTone={skinTone}
                            pantsColor={pantsColor}
                            accessories={accessories}
                        />
                    </group>
                </Turntable>
            </Canvas>
        </div>
    );
}

function SwatchRow({ label, options, active, onPick }: {
    // readonly: the shared catalog is frozen, since it is now the same data the
    // server prices purchases against.
    label: string; options: readonly ColorOption[]; active: string; onPick: (v: string) => void;
}) {
    return (
        <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">{label}</p>
            <div className="flex flex-wrap gap-2">
                {options.map((c) => {
                    const isActive = active === c.value;
                    return (
                        <button
                            key={c.value}
                            onClick={() => onPick(c.value)}
                            aria-pressed={isActive}
                            title={c.name}
                            className={`w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer ring-1 ring-black/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400 ${
                                isActive ? 'scale-110 shadow-lg' : 'hover:scale-105'
                            }`}
                            style={{
                                backgroundColor: c.value,
                                border: isActive ? '2.5px solid #d946ef' : '2.5px solid transparent',
                            }}
                        >
                            {isActive && <Check className="w-4 h-4 text-white drop-shadow" />}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

export default function ShopOverlay(_props: { onClose: () => void }) {
    const [tab, setTab] = useState<Tab>('style');
    const { gameState } = useGameStore();
    const {
        bodyColor, skinTone, pantsColor, accessories, ownedAccessories,
        setBodyColor, setSkinTone, setPantsColor, purchase, toggleAccessory,
        hydrate, isBusy, error,
    } = useCustomizationStore();

    // Refresh on open: cash and ownership may have moved since the last visit.
    useEffect(() => { void hydrate(); }, [hydrate]);

    const cash = gameState?.cash ?? 0;
    const level = gameState?.level ?? 1;

    const tabs: { id: Tab; label: string; Icon: IconC }[] = [
        { id: 'style', label: 'Style', Icon: Palette },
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
                    <span className="font-semibold tabular-nums">{formatMoney(cash)}</span>
                </div>
                {error && <p className="mt-2 text-sm text-pink-100 bg-black/20 rounded-lg px-3 py-1.5">{error}</p>}
            </div>

            {/* Live 3D preview */}
            <AvatarPreview />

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

            {/* Style tab: body / skin / pants colours */}
            {tab === 'style' && (
                <div className="space-y-4">
                    <SwatchRow label="Shirt Color" options={BODY_COLORS} active={bodyColor} onPick={setBodyColor} />
                    <SwatchRow label="Skin Tone" options={SKIN_TONES} active={skinTone} onPick={setSkinTone} />
                    <SwatchRow label="Pants" options={PANTS_COLORS} active={pantsColor} onPick={setPantsColor} />
                </div>
            )}

            {/* Accessory grid */}
            {tab !== 'style' && (
                <div className="grid grid-cols-2 gap-3">
                    {ACCESSORIES.filter((a) => a.type === tab).map((item) => {
                        const owned = ownedAccessories.includes(item.id) || item.price === 0;
                        const equipped = accessories.includes(item.id);
                        const hasLevel = level >= item.minLevel;
                        const canAfford = cash >= item.price;
                        const Icon = TYPE_ICON[item.type];

                        const onAction = () => {
                            if (owned) { void toggleAccessory(item.id); return; }
                            if (!hasLevel || !canAfford) return;
                            // The server debits, records ownership and equips in
                            // one call — no need to equip separately here.
                            void purchase(item.id);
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
                                {owned && item.price > 0 && (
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
                                            disabled={!hasLevel || !canAfford || isBusy}
                                            className={`w-full min-h-[40px] rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400 ${
                                                hasLevel && canAfford
                                                    ? 'bg-amber-500 text-white hover:bg-amber-600 active:scale-95 cursor-pointer'
                                                    : 'bg-slate-200 dark:bg-slate-700 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                                            }`}
                                        >
                                            {!hasLevel ? (
                                                <><Lock className="w-3 h-3" /> Lvl {item.minLevel}</>
                                            ) : (
                                                <><Coins className="w-3 h-3" /> {formatMoney(item.price)}</>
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
