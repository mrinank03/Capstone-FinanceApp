/**
 * Store Overlay — the catalogue that lives in the database (ShopItem), as opposed
 * to the Style Studio which edits the local cosmetics catalogue.
 *
 * This is where gem-priced premium goods and income-generating property are
 * bought. Wired to GET /api/shop/items and POST /api/shop/purchase; the server
 * decides affordability per currency, so the button state here mirrors its
 * canPurchase rather than second-guessing it.
 */

import { useCallback, useEffect, useState } from 'react';
import { Coins, Gem, Lock, TrendingUp, Loader2, Check } from 'lucide-react';
import { api, formatCoins } from '../../services/api';
import { useGameStore } from '../../stores/game';
import { useOverlayStore } from '../../stores/overlay';
import { usePropertyStore } from '../../stores/properties';

interface StoreItem {
    id: string;
    name: string;
    description: string;
    price: number;
    currency: 'coins' | 'gems';
    category: string;
    minLevel: number;
    passiveIncome: number | null;
    isOwned: boolean;
    canPurchase: boolean;
}

const CATEGORY_ORDER = ['property', 'accessory', 'background', 'badge', 'avatar', 'boost'];
const CATEGORY_LABEL: Record<string, string> = {
    property: 'Property — earns monthly rent',
    accessory: 'Accessories',
    background: 'Backgrounds',
    badge: 'Badges',
    avatar: 'Avatars',
    boost: 'Boosts',
};

export default function StoreOverlay({ onClose: _onClose }: { onClose: () => void }) {
    const { gameState, refreshGameState } = useGameStore();
    const { openOverlay } = useOverlayStore();
    const refreshProperties = usePropertyStore((s) => s.refresh);
    const [items, setItems] = useState<StoreItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [message, setMessage] = useState<string | null>(null);

    const load = useCallback(async () => {
        try {
            const res = await api.get('/api/shop/items');
            setItems(res.data?.data ?? res.data ?? []);
        } catch {
            setMessage('Could not load the store.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    const buy = async (item: StoreItem) => {
        setBusyId(item.id);
        setMessage(null);
        try {
            await api.post('/api/shop/purchase', { itemId: item.id });
            setMessage(`Bought ${item.name}.`);
            await Promise.all([load(), refreshGameState()]);
            // Property is the one category with an ongoing effect, so show the
            // player what they now own and what it earns rather than leaving them
            // looking at a balance that just went down.
            if (item.category === 'property') {
                // Claims a house out in the city, so the world needs re-reading too.
                await refreshProperties();
                openOverlay('properties');
            }
        } catch (e: any) {
            setMessage(e?.response?.data?.error ?? 'Purchase failed.');
        } finally {
            setBusyId(null);
        }
    };

    const level = gameState?.level ?? 1;
    const grouped = CATEGORY_ORDER
        .map((cat) => ({ cat, rows: items.filter((i) => i.category === cat) }))
        .filter((g) => g.rows.length > 0);

    return (
        <div className="p-5 space-y-4 text-slate-900 dark:text-white">
            {/* Balances */}
            <div className="flex items-center gap-3">
                <span className="flex items-center gap-1.5 text-sm font-bold">
                    <Coins className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                    <span className="tabular-nums">{formatCoins(gameState?.cash ?? 0)}</span>
                </span>
                <span className="flex items-center gap-1.5 text-sm font-bold">
                    <Gem className="w-4 h-4 text-cyan-600 dark:text-cyan-300" />
                    <span className="tabular-nums text-cyan-600 dark:text-cyan-300">{gameState?.gems ?? 0}</span>
                </span>
            </div>

            {message && (
                <p className="text-xs rounded-lg bg-slate-800/80 border border-slate-600/50 px-3 py-2">
                    {message}
                </p>
            )}

            {loading && (
                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-sm py-6 justify-center">
                    <Loader2 className="w-4 h-4 animate-spin" /> Loading store…
                </div>
            )}

            {grouped.map(({ cat, rows }) => (
                <section key={cat} className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        {CATEGORY_LABEL[cat] ?? cat}
                    </h3>

                    {rows.map((item) => {
                        const locked = level < item.minLevel;
                        const gems = item.currency === 'gems';
                        return (
                            <div
                                key={item.id}
                                className={`rounded-xl border p-3 flex items-center gap-3 ${
                                    item.isOwned
                                        ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-300 dark:border-emerald-500/40'
                                        : 'bg-slate-100 dark:bg-slate-800/60 border-slate-200 dark:border-slate-600/40'
                                }`}
                            >
                                <div className="min-w-0 flex-1">
                                    <p className="font-bold text-sm truncate">{item.name}</p>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{item.description}</p>
                                    {item.passiveIncome ? (
                                        <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1 mt-0.5">
                                            <TrendingUp className="w-3 h-3" />
                                            +{formatCoins(item.passiveIncome)} / month
                                        </p>
                                    ) : null}
                                </div>

                                <div className="shrink-0 text-right">
                                    <p className={`text-sm font-bold tabular-nums flex items-center gap-1 justify-end ${gems ? 'text-cyan-600 dark:text-cyan-300' : 'text-amber-600 dark:text-amber-300'}`}>
                                        {gems
                                            ? <><Gem className="w-3.5 h-3.5" /> {item.price}</>
                                            : <><Coins className="w-3.5 h-3.5" /> {formatCoins(item.price)}</>}
                                    </p>

                                    {item.isOwned ? (
                                        <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 justify-end mt-1">
                                            <Check className="w-3 h-3" /> Owned
                                        </span>
                                    ) : locked ? (
                                        <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 flex items-center gap-1 justify-end mt-1">
                                            <Lock className="w-3 h-3" /> Level {item.minLevel}
                                        </span>
                                    ) : (
                                        <button
                                            onClick={() => buy(item)}
                                            disabled={!item.canPurchase || busyId === item.id}
                                            className={`mt-1 text-[11px] font-bold px-2.5 py-1 rounded-lg transition-colors ${
                                                item.canPurchase
                                                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-900 dark:text-white cursor-pointer'
                                                    : 'bg-slate-700 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                                            }`}
                                        >
                                            {busyId === item.id
                                                ? '…'
                                                : item.canPurchase
                                                ? 'Buy'
                                                : gems ? 'Need gems' : 'Need coins'}
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </section>
            ))}
        </div>
    );
}
