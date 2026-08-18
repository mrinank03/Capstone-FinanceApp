/**
 * My Properties — the income-earning property the player owns.
 *
 * Reads GET /api/shop/inventory and keeps only the property category. Rent is the
 * item's passiveIncome, which the purchase flow already added to the player's
 * monthlyIncome, so the per-property figures here sum to the property share of
 * that total rather than being a separate calculation.
 *
 * Opens on its own after a property purchase, so buying something immediately
 * shows what you now own instead of just decrementing a balance.
 */

import { useEffect, useState } from 'react';
import { Building2, TrendingUp, Loader2, Gem, Coins } from 'lucide-react';
import { api, formatCoins } from '../../services/api';

interface OwnedItem {
    id: string;
    name: string;
    description: string;
    category: string;
    price: number;
    currency: 'coins' | 'gems';
    passiveIncome: number | null;
    unlockedAt: string;
}

export default function PropertiesOverlay({ onClose: _onClose }: { onClose: () => void }) {
    const [rows, setRows] = useState<OwnedItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const res = await api.get('/api/shop/inventory');
                const data: OwnedItem[] = res.data?.data ?? res.data ?? [];
                if (!cancelled) setRows(data.filter((i) => i.category === 'property'));
            } catch {
                if (!cancelled) setError('Could not load your properties.');
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => { cancelled = true; };
    }, []);

    const totalRent = rows.reduce((sum, r) => sum + (r.passiveIncome ?? 0), 0);

    return (
        <div className="p-5 space-y-4 text-slate-900 dark:text-white">
            <div className="flex items-center gap-2">
                <Building2 className="w-6 h-6 text-primary-500 dark:text-primary-300" />
                <h2 className="text-xl font-display font-bold">My Properties</h2>
            </div>

            <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-600/40 p-3">
                    <p className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Owned</p>
                    <p className="text-lg font-bold tabular-nums">{rows.length}</p>
                </div>
                <div className="rounded-xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-600/40 p-3">
                    <p className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Rent / month</p>
                    <p className="text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                        +{formatCoins(totalRent)}
                    </p>
                </div>
            </div>

            {loading && (
                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-sm py-6 justify-center">
                    <Loader2 className="w-4 h-4 animate-spin" /> Loading your properties…
                </div>
            )}

            {error && !loading && (
                <p className="text-sm text-rose-600 dark:text-rose-300 py-4 text-center">{error}</p>
            )}

            {!loading && !error && rows.length === 0 && (
                <div className="text-center py-8 space-y-1">
                    <p className="font-semibold text-slate-700 dark:text-slate-300">You don't own any property yet.</p>
                    <p className="text-slate-500 text-sm">
                        Buy one from the Property store — it pays rent every month, whether you're playing or not.
                    </p>
                </div>
            )}

            <div className="space-y-2">
                {rows.map((r) => (
                    <div
                        key={r.id}
                        className="rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-300 dark:border-emerald-500/40 p-3 flex items-start gap-3"
                    >
                        <div className="w-9 h-9 rounded-lg bg-emerald-100 dark:bg-emerald-500/20 border border-emerald-300 dark:border-emerald-500/40 flex items-center justify-center shrink-0">
                            <Building2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="font-bold text-sm truncate">{r.name}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{r.description}</p>
                            {r.passiveIncome ? (
                                <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 mt-0.5">
                                    <TrendingUp className="w-3 h-3" />
                                    +{formatCoins(r.passiveIncome)} / month
                                </p>
                            ) : null}
                        </div>
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0 flex items-center gap-1 tabular-nums">
                            {r.currency === 'gems'
                                ? <><Gem className="w-3 h-3" /> {r.price}</>
                                : <><Coins className="w-3 h-3" /> {formatCoins(r.price)}</>}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}
