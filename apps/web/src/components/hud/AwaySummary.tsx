/**
 * "While you were away".
 *
 * Time keeps passing after the player closes the tab, at a tenth of the online
 * rate and capped at 30 in-game days. Coming back to a changed balance with no
 * explanation reads as a bug, so this accounts for the difference — assembled
 * from the ledger rather than a stored summary, so it cannot disagree with the
 * transactions the player can go and read.
 */

import { useEffect, useState } from 'react';
import { Moon } from 'lucide-react';
import { api, formatCoins } from '../../services/api';

const LABELS: Record<string, string> = {
    income: 'Income',
    tax: 'Income tax',
    expense: 'Fixed expenses',
    interest: 'Interest earned',
    rent_income: 'Rent received',
    emi: 'Loan repayments',
    sip: 'SIP instalments',
    fd_maturity: 'Deposits matured',
    event_cost: 'Unexpected costs',
    event_reward: 'Windfalls',
    capital_gains_tax: 'Capital gains tax',
};

export default function AwaySummary() {
    const [summary, setSummary] = useState<any>(null);
    const [dismissed, setDismissed] = useState(false);

    useEffect(() => {
        // Read the summary before the first heartbeat lands, or lastSeenAt will
        // already have been moved forward and there will be nothing to report.
        api.get('/api/user/away')
            .then((r) => setSummary(r.data.data?.wasAway ? r.data.data : null))
            .catch(() => setSummary(null));
    }, []);

    if (!summary || dismissed || summary.lines.length === 0) return null;

    const hours = Math.floor(summary.awayMinutes / 60);
    const away = hours > 0 ? `${hours}h ${summary.awayMinutes % 60}m` : `${summary.awayMinutes}m`;

    return (
        <div className="absolute inset-0 z-50 flex items-center justify-center pointer-events-auto">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setDismissed(true)} />

            <div className="relative w-[min(24rem,calc(100vw-2rem))] rounded-3xl bg-slate-900 border-2 border-sky-500/60 shadow-2xl p-6 animate-fadeIn">
                <Moon className="w-8 h-8 mx-auto text-sky-400" />
                <h2 className="mt-2 text-xl font-display font-extrabold text-white text-center">
                    While you were away
                </h2>
                <p className="text-xs text-slate-400 text-center mt-0.5">
                    {away} · time runs at a tenth speed when you are gone
                </p>

                <div className="mt-4 rounded-xl bg-slate-800 divide-y divide-slate-700">
                    {summary.lines.map((line: any) => (
                        <div key={line.type} className="flex items-center justify-between px-3 py-2">
                            <span className="text-sm text-slate-300">
                                {LABELS[line.type] ?? line.type}
                                {line.count > 1 && (
                                    <span className="text-slate-500 text-xs"> ×{line.count}</span>
                                )}
                            </span>
                            <span
                                className={`text-sm font-bold tabular-nums ${
                                    line.total >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                }`}
                            >
                                {line.total >= 0 ? '+' : '−'}
                                {formatCoins(Math.abs(line.total))}
                            </span>
                        </div>
                    ))}
                </div>

                <div className="flex items-center justify-between mt-3 px-1">
                    <span className="text-sm font-bold text-white">Net change</span>
                    <span
                        className={`text-lg font-display font-extrabold tabular-nums ${
                            summary.netChange >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                    >
                        {summary.netChange >= 0 ? '+' : '−'}
                        {formatCoins(Math.abs(summary.netChange))}
                    </span>
                </div>

                <button
                    onClick={() => setDismissed(true)}
                    className="mt-4 w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-bold transition-colors cursor-pointer"
                >
                    Caught up
                </button>
            </div>
        </div>
    );
}
