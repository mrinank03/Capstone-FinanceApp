/**
 * "Salary credited" toast, top-left under the player card.
 *
 * The worker credits the month's salary on the 1st (income tax taken off at
 * source). The HUD sees it as GameState.salaryPaidMonth moving to a new month
 * on its next refresh, and shows this small notice for a few seconds: no
 * full-screen sequence, the game carries on underneath.
 */

import { useEffect, useRef, useState } from 'react';
import { Banknote, X } from 'lucide-react';
import { formatCoins } from '../../services/api';
import { useGameStore } from '../../stores/game';

const SHOW_MS = 5000;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function SalaryToast() {
    const paidMonth = useGameStore((s) => s.gameState?.salaryPaidMonth);
    const payslip = useGameStore((s) => s.gameState?.lastPayslip);
    const seen = useRef<number | undefined>(undefined);
    const [toast, setToast] = useState<{ month: string; gross: number; tax: number; net: number } | null>(null);

    useEffect(() => {
        if (paidMonth === undefined || paidMonth === null) return;
        // The first value is whatever was already paid when the game loaded.
        if (seen.current === undefined) { seen.current = paidMonth; return; }
        if (paidMonth <= seen.current) return;
        seen.current = paidMonth;
        if (!payslip) return;
        setToast({ month: MONTHS[((paidMonth % 12) + 12) % 12], ...payslip });
        const t = setTimeout(() => setToast(null), SHOW_MS);
        return () => clearTimeout(t);
    }, [paidMonth, payslip]);

    if (!toast) return null;
    return (
        <div className="absolute left-3 top-[5.75rem] z-30 pointer-events-auto w-[15.5rem] rounded-2xl bg-slate-900/90 backdrop-blur-md border border-emerald-500/40 shadow-xl px-3 py-2.5 animate-slideInLeft">
            <div className="flex items-start gap-2.5">
                <span className="w-8 h-8 shrink-0 rounded-xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center">
                    <Banknote className="w-4 h-4 text-emerald-300" />
                </span>
                <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-bold text-white leading-tight">Salary credited</p>
                    <p className="text-emerald-300 text-sm font-extrabold tabular-nums leading-tight">+{formatCoins(toast.net)}</p>
                    <p className="text-[10px] text-slate-400 leading-snug mt-0.5">
                        {toast.month} · {formatCoins(toast.gross)} − {formatCoins(toast.tax)} tax
                    </p>
                </div>
                <button onClick={() => setToast(null)} aria-label="Dismiss" className="p-1 -m-1 text-slate-500 hover:text-white cursor-pointer">
                    <X className="w-3.5 h-3.5" />
                </button>
            </div>
        </div>
    );
}
