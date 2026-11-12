/**
 * Salary day's finish: a big full-screen "JOB COMPLETED" card in the style of
 * an open-world game's "mission passed" screen, then the payslip for the
 * month's salary.
 *
 * Shown in place of the gig payslip whenever a settled run carries `salary`
 * (see PayslipCard). It covers three outcomes: paid, quit (nothing paid; try
 * again before the month ends), and already paid (a second shift in the same
 * month).
 */

import { useEffect, useState } from 'react';
import { formatCoins } from '../../services/api';

export interface SalaryResult {
    paid: boolean;
    alreadyPaid: boolean;
    month: number;
    gross: number;
    tax: number;
    net: number;
}

const KEYFRAMES = `
@keyframes salary-band { from { transform: scaleY(0); } to { transform: scaleY(1); } }
@keyframes salary-title { 0% { opacity: 0; letter-spacing: 0.6em; transform: scale(1.25); } 100% { opacity: 1; letter-spacing: 0.08em; transform: scale(1); } }
@keyframes salary-rise { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
`;

export default function SalaryComplete({ result, jobTitle, onClose }: {
    result: SalaryResult; jobTitle: string; onClose: () => void;
}) {
    // The payslip and button arrive after the title has landed.
    const [details, setDetails] = useState(false);
    useEffect(() => {
        const t = setTimeout(() => setDetails(true), 1100);
        return () => clearTimeout(t);
    }, []);

    const quit = !result.paid && !result.alreadyPaid;
    const title = quit ? 'JOB NOT FINISHED' : 'JOB COMPLETED';
    const titleColor = quit ? '#f87171' : '#fbbf24';
    const subtitle = result.paid
        ? `Salary for month ${result.month} credited`
        : result.alreadyPaid
            ? `Month ${result.month}'s salary was already collected`
            : 'No salary this time. Finish a job before the month ends to get paid.';

    return (
        <div className="fixed inset-0 z-[70] flex items-center justify-center pointer-events-auto bg-black/70">
            <style>{KEYFRAMES}</style>
            <div className="w-full">
                {/* The band across the screen, with the title on it. */}
                <div
                    className="w-full py-8 text-center"
                    style={{
                        background: 'linear-gradient(90deg, transparent, rgba(0,0,0,0.85) 18%, rgba(0,0,0,0.85) 82%, transparent)',
                        animation: 'salary-band 0.35s ease-out both',
                    }}
                >
                    <p
                        className="font-display font-black italic text-5xl sm:text-7xl"
                        style={{
                            color: titleColor,
                            textShadow: '0 4px 0 rgba(0,0,0,0.6), 0 0 28px rgba(251,191,36,0.35)',
                            WebkitTextStroke: '1.5px rgba(0,0,0,0.55)',
                            animation: 'salary-title 0.7s cubic-bezier(.2,.9,.3,1.2) 0.15s both',
                        }}
                    >
                        {title}
                    </p>
                    <p className="mt-2 text-slate-200 text-sm sm:text-base font-semibold tracking-wide" style={{ animation: 'salary-rise 0.4s ease-out 0.7s both' }}>
                        {jobTitle} · {subtitle}
                    </p>
                    {result.paid && (
                        <p className="mt-3 font-display font-black text-3xl sm:text-4xl text-emerald-400 tabular-nums"
                            style={{ textShadow: '0 3px 0 rgba(0,0,0,0.6)', animation: 'salary-rise 0.4s ease-out 0.85s both' }}>
                            +{formatCoins(result.net)}
                        </p>
                    )}
                </div>

                {details && (
                    <div className="max-w-sm mx-auto mt-6 px-4 space-y-3" style={{ animation: 'salary-rise 0.35s ease-out both' }}>
                        {result.paid && (
                            <div className="rounded-xl bg-slate-900/95 border border-slate-700 overflow-hidden">
                                <p className="px-3 py-1.5 text-[10px] font-bold text-slate-400 bg-slate-800/70">PAYSLIP · MONTH {result.month}</p>
                                <div className="flex justify-between px-3 py-1.5 text-[13px] border-b border-slate-800">
                                    <span className="text-slate-300">Gross salary</span>
                                    <span className="font-bold tabular-nums text-white">+{formatCoins(result.gross)}</span>
                                </div>
                                <div className="flex justify-between px-3 py-1.5 text-[13px] border-b border-slate-800">
                                    <span className="text-slate-300">Income tax</span>
                                    <span className="font-bold tabular-nums text-rose-400">−{formatCoins(result.tax)}</span>
                                </div>
                                <div className="flex justify-between px-3 py-2 text-[14px] bg-emerald-500/10">
                                    <span className="text-white font-bold">Take-home</span>
                                    <span className="font-extrabold tabular-nums text-emerald-400">+{formatCoins(result.net)}</span>
                                </div>
                            </div>
                        )}
                        <button
                            onClick={onClose}
                            autoFocus
                            className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 font-extrabold text-sm tracking-wide cursor-pointer"
                        >
                            {result.paid ? 'Collect & continue' : 'Continue'}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
