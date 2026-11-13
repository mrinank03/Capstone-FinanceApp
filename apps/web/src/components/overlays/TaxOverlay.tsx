/**
 * The tax office.
 *
 * Shows the working, not the answer. The band table is drawn as filled slices so
 * the player can see that only the money inside a band pays that band's rate —
 * the misconception this level exists to kill is that crossing into a higher
 * band taxes everything at the higher rate.
 */

import { useEffect, useState } from 'react';
import { Receipt, Info } from 'lucide-react';
import { api, formatCoins } from '../../services/api';
import NarratorButton from '../narrator/NarratorButton';

export default function TaxOverlay({ onClose: _onClose }: { onClose: () => void }) {
    const [data, setData] = useState<any>(null);
    const [whatIf, setWhatIf] = useState<any>(null);
    const [testIncome, setTestIncome] = useState<number | null>(null);

    useEffect(() => {
        api.get('/api/tax/summary').then((r) => setData(r.data.data)).catch(() => setData(null));
    }, []);

    useEffect(() => {
        if (testIncome === null) return;
        api.get(`/api/tax/whatif?income=${testIncome}`)
            .then((r) => setWhatIf(r.data.data))
            .catch(() => setWhatIf(null));
    }, [testIncome]);

    if (!data) {
        return (
            <div className="flex justify-center py-16">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary-500 border-t-transparent" />
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className="rounded-2xl bg-rose-50 dark:bg-rose-900/25 border border-rose-200 dark:border-rose-800 p-4">
                <div className="flex items-center gap-2">
                    <Receipt className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                    <p className="font-display font-bold text-slate-900 dark:text-white">Your tax</p>
                </div>
                <p className="text-3xl font-display font-extrabold text-slate-900 dark:text-white tabular-nums mt-1">
                    {formatCoins(data.totalTax)}
                    <span className="text-sm font-normal text-slate-500 dark:text-slate-400"> / year</span>
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                    {formatCoins(data.monthlyTax)} a month, taken before the money reaches you.
                </p>
            </div>

            {!data.explained ? (
                <div className="flex items-start gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 p-3">
                    <Info className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        You are being taxed, and for now that is all you need. Fin opens the box at Level 4,
                        once you have something worth taxing.
                    </p>
                </div>
            ) : (
                <>
                    {/* Bands */}
                    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 overflow-hidden">
                        <div className="px-3 py-2 bg-slate-50 dark:bg-slate-900 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            Your income, sliced into bands
                        </div>
                        {data.bands.map((band: any, i: number) => {
                            const used = band.taxableInBand > 0;
                            const bandWidth = (band.to ?? band.from * 1.5) - band.from;
                            const fill = used && bandWidth > 0
                                ? Math.min(100, (band.taxableInBand / bandWidth) * 100)
                                : 0;
                            return (
                                <div key={i} className="px-3 py-2.5 border-t border-slate-100 dark:border-slate-700">
                                    <div className="flex items-baseline justify-between">
                                        <span className={`text-sm font-semibold ${used ? 'text-slate-900 dark:text-white' : 'text-slate-400 dark:text-slate-500'}`}>
                                            {formatCoins(band.from)} – {band.to === null ? 'above' : formatCoins(band.to)}
                                        </span>
                                        <span className={`text-sm font-bold ${used ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400 dark:text-slate-600'}`}>
                                            {(band.rate * 100).toFixed(0)}%
                                        </span>
                                    </div>
                                    <div className="mt-1.5 h-2 rounded-full bg-slate-100 dark:bg-slate-900 overflow-hidden">
                                        <div
                                            className="h-full bg-rose-500 transition-all"
                                            style={{ width: `${fill}%` }}
                                        />
                                    </div>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                                        {used
                                            ? `${formatCoins(band.taxableInBand)} of your income fell here — taxed ${formatCoins(band.tax)}`
                                            : 'None of your income reaches this band'}
                                    </p>
                                </div>
                            );
                        })}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                        <Stat label="Effective rate" value={`${(data.effectiveRate * 100).toFixed(1)}%`} note="Total tax ÷ total income" />
                        <Stat label="Top band" value={`${(data.marginalRate * 100).toFixed(0)}%`} note="Only the top slice pays this" />
                    </div>

                    {/* What-if */}
                    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3">
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                            "Would a raise leave me worse off?"
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-2">
                            Set a higher income and see. It never does.
                        </p>
                        <input
                            type="range"
                            min={data.annualSalary}
                            max={Math.max(data.annualSalary * 3, 21000000)}
                            step={350000}
                            value={testIncome ?? data.annualSalary}
                            onChange={(e) => setTestIncome(parseInt(e.target.value, 10))}
                            className="w-full accent-rose-500 cursor-pointer"
                        />
                        {whatIf && (
                            <div className="mt-2 space-y-1 text-sm">
                                <Line label="Gross income" a={formatCoins(whatIf.current.grossAnnualIncome)} b={formatCoins(whatIf.proposed.grossAnnualIncome)} />
                                <Line label="Tax" a={formatCoins(whatIf.current.totalTax)} b={formatCoins(whatIf.proposed.totalTax)} />
                                <Line label="Take-home" a={formatCoins(whatIf.current.netAnnualIncome)} b={formatCoins(whatIf.proposed.netAnnualIncome)} highlight />
                                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold pt-1">
                                    +{formatCoins(whatIf.extraGross)} gross keeps you +{formatCoins(whatIf.extraNet)} better off.
                                </p>
                            </div>
                        )}
                    </div>

                    {data.taxOnRent > 0 && (
                        <div className="rounded-xl bg-purple-50 dark:bg-purple-900/25 border border-purple-200 dark:border-purple-800 p-3">
                            <p className="text-sm font-bold text-slate-900 dark:text-white">Rent is income too</p>
                            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                                Your {formatCoins(data.annualRent)} of rent adds {formatCoins(data.taxableRent)} to your
                                taxable total, costing {formatCoins(data.taxOnRent)} in extra tax. The money is real,
                                but not all of it is yours.
                            </p>
                        </div>
                    )}

                    <div className="space-y-2" data-tutorial="tax-slabs-question">
                        <NarratorButton
                            dialogueId="l4_slabs"
                            label="Fin: walk me through how the bands work"
                        />
                        {data.annualRent > 0 && (
                            <NarratorButton
                                dialogueId="l4_rental"
                                label="Rex: why is my rent being taxed?"
                            />
                        )}
                    </div>
                </>
            )}
        </div>
    );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
    return (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
            <p className="text-xl font-display font-extrabold text-slate-900 dark:text-white tabular-nums">{value}</p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">{note}</p>
        </div>
    );
}

function Line({ label, a, b, highlight }: { label: string; a: string; b: string; highlight?: boolean }) {
    return (
        <div className="flex items-center justify-between gap-2">
            <span className="text-slate-600 dark:text-slate-300">{label}</span>
            <span className="tabular-nums text-slate-400 dark:text-slate-500 text-xs">{a}</span>
            <span className={`tabular-nums font-bold ${highlight ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'}`}>
                {b}
            </span>
        </div>
    );
}
