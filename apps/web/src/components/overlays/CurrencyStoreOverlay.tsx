/**
 * Currency store — opened from the + beside the coin/gem counter in the HUD.
 *
 * Not live yet. Every pack is drawn but greyed out and tagged "Coming soon",
 * so the button explains itself instead of doing nothing (same idea as a
 * locked panel in OverlayContainer). Deliberately no real-money prices, even
 * placeholder ones: the players are 12+, and the game is about fictional money.
 * The banner points at how coins are actually earned today.
 *
 * Light-mode values on every colour; the overlay shell is
 * `bg-white dark:bg-slate-900` (see BankOverlay).
 */

import { Coins, Gem, Lock, Clock } from 'lucide-react';

interface Pack {
    amount: number;
    label: string;
    /** How many icons to pile up in the tile, so bigger packs look bigger. */
    pile: number;
    tag?: string;
}

const COIN_PACKS: Pack[] = [
    { amount: 500, label: 'Pocket of coins', pile: 1 },
    { amount: 1_200, label: 'Handful of coins', pile: 2 },
    { amount: 2_500, label: 'Pouch of coins', pile: 3, tag: 'Popular' },
    { amount: 6_500, label: 'Bag of coins', pile: 4 },
    { amount: 14_000, label: 'Chest of coins', pile: 5 },
    { amount: 30_000, label: 'Vault of coins', pile: 6, tag: 'Best value' },
];

const GEM_PACKS: Pack[] = [
    { amount: 80, label: 'Pile of gems', pile: 1 },
    { amount: 200, label: 'Pouch of gems', pile: 2 },
    { amount: 500, label: 'Bag of gems', pile: 3, tag: 'Popular' },
    { amount: 1_200, label: 'Box of gems', pile: 4 },
    { amount: 2_500, label: 'Chest of gems', pile: 5 },
    { amount: 6_500, label: 'Vault of gems', pile: 6, tag: 'Best value' },
];

function Pile({ kind, count }: { kind: 'coins' | 'gems'; count: number }) {
    const Icon = kind === 'coins' ? Coins : Gem;
    const color = kind === 'coins' ? 'text-amber-500' : 'text-cyan-500';
    // Two staggered rows, so a big pack reads as a heap rather than a line.
    const top = Math.floor(count / 2);
    const bottom = count - top;
    return (
        <div className="h-12 flex flex-col items-center justify-end">
            {top > 0 && (
                <div className="flex -space-x-2 -mb-2">
                    {Array.from({ length: top }, (_, i) => <Icon key={i} className={`w-6 h-6 ${color}`} />)}
                </div>
            )}
            <div className="flex -space-x-2">
                {Array.from({ length: bottom }, (_, i) => <Icon key={i} className={`w-7 h-7 ${color}`} />)}
            </div>
        </div>
    );
}

function PackGrid({ title, kind, packs }: { title: string; kind: 'coins' | 'gems'; packs: Pack[] }) {
    const Icon = kind === 'coins' ? Coins : Gem;
    return (
        <section>
            <h3 className="flex items-center gap-1.5 text-sm font-display font-bold text-slate-900 dark:text-white mb-2">
                <Icon className={`w-4 h-4 ${kind === 'coins' ? 'text-amber-500' : 'text-cyan-500'}`} />
                {title}
            </h3>
            <div className="grid grid-cols-3 gap-2">
                {packs.map((pack) => (
                    <div
                        key={pack.amount}
                        aria-disabled="true"
                        title="Coming soon"
                        // Greyed out: desaturated and faded, with no hover state
                        // and not focusable, so nothing suggests it can be bought.
                        className="relative rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 pt-3 flex flex-col items-center text-center grayscale opacity-60 cursor-not-allowed select-none"
                    >
                        {pack.tag && (
                            <span className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-400 dark:bg-slate-600 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
                                {pack.tag}
                            </span>
                        )}
                        <Lock className="absolute top-1.5 right-1.5 w-3 h-3 text-slate-400" />
                        <Pile kind={kind} count={pack.pile} />
                        <p className="mt-1.5 font-display font-extrabold text-slate-900 dark:text-white tabular-nums leading-tight">
                            {pack.amount.toLocaleString()}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">{pack.label}</p>
                        <span className="mt-2 w-full rounded-lg bg-slate-300 dark:bg-slate-700 py-1 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                            Coming soon
                        </span>
                    </div>
                ))}
            </div>
        </section>
    );
}

export default function CurrencyStoreOverlay({ onClose: _onClose }: { onClose: () => void }) {
    return (
        <div className="space-y-5">
            <div className="flex items-start gap-3 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 px-3 py-3">
                <Clock className="w-5 h-5 mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                    <p className="font-display font-bold text-slate-900 dark:text-white">The store is coming soon</p>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        Coin and gem packs aren't on sale yet. Until then, coins come the way they do in real life:
                        from your salary, side jobs, interest on your savings and smart investing.
                    </p>
                </div>
            </div>

            <PackGrid title="Coins" kind="coins" packs={COIN_PACKS} />
            <PackGrid title="Gems" kind="gems" packs={GEM_PACKS} />
        </div>
    );
}
