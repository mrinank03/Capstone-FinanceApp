/**
 * Level-up celebration.
 *
 * Shown once, after a level quiz is passed, and its job is to name what just
 * became available. A level that unlocks loans and property is a different game
 * to the one before it, and the player should be told that rather than
 * discovering it by clicking a button that used to be greyed out.
 */

import { useEffect } from 'react';
import { Sparkles, ArrowRight } from 'lucide-react';
import { useProgressionStore } from '../../stores/progression';
import { useNarratorStore } from '../../stores/narrator';

/** Feature ids are terse by design; these are what the player reads. */
const FEATURE_LABELS: Record<string, string> = {
    savings_interest: 'Savings interest',
    side_quests: 'Side quests',
    fixed_deposits: 'Fixed deposits',
    loans: 'Loans and EMIs',
    credit_card: 'Credit card',
    property_purchase: 'Buying property',
    taxes: 'The tax breakdown',
    rental_income: 'Renting out property',
    index_funds: 'Index funds',
    mutual_funds: 'Mutual funds',
    commodities: 'Gold, silver and oil',
    capital_gains: 'Capital gains tax',
    equities: 'Individual equities',
    debt_instruments: 'Debt instruments',
    sip: 'SIPs',
    sip_calculator: 'The SIP calculator',
    portfolio_analytics: 'Portfolio analytics',
    diversification: 'Diversification tools',
    crypto: 'Crypto (with warnings)',
};

export default function LevelUpBanner() {
    const { pendingLevelUp, setPendingLevelUp } = useProgressionStore();
    const say = useNarratorStore((s) => s.sayOnce);

    // Every level opens with its narrator introducing it, so the player is told
    // what changed rather than discovering it by clicking a button that used to
    // be greyed out.
    //
    // The id is derived rather than kept in a lookup table. The table version
    // listed only levels 1, 3, 5 and 7 — the others simply had no script, and the
    // banner popped with nobody speaking. Deriving it means a new intro script is
    // picked up by naming it, and the narrator store ignores an id that does not
    // exist, so a level without one degrades quietly.
    useEffect(() => {
        if (!pendingLevelUp) return;
        say(`l${pendingLevelUp.level}_intro`);
    }, [pendingLevelUp, say]);

    const graduated = pendingLevelUp?.level === 8;

    if (!pendingLevelUp) return null;

    return (
        <div className="absolute inset-0 z-50 flex items-center justify-center pointer-events-auto">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setPendingLevelUp(null)} />

            <div className="relative w-[min(26rem,calc(100vw-2rem))] rounded-3xl bg-slate-900 border-2 border-amber-400/70 shadow-2xl p-6 text-center animate-fadeIn">
                <Sparkles className="w-10 h-10 mx-auto text-amber-400" />
                <p className="mt-2 text-xs font-bold uppercase tracking-widest text-amber-400">
                    {graduated ? 'Level 8 — Graduated' : `Level ${pendingLevelUp.level} unlocked`}
                </p>
                <h2 className="mt-1 text-2xl font-display font-extrabold text-white">
                    {graduated ? 'You finished the whole thing' : pendingLevelUp.name}
                </h2>
                <p className="text-sm text-slate-400 mt-1">
                    {graduated
                        ? 'Eight levels, from what is left after payday to running a portfolio. Nothing is locked any more — go and run the city.'
                        : pendingLevelUp.tagline}
                </p>

                {pendingLevelUp.unlocks.length > 0 && (
                    <div className="mt-4 space-y-1.5 text-left">
                        {pendingLevelUp.unlocks.map((feature) => (
                            <div key={feature} className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-800">
                                <ArrowRight className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                <span className="text-sm text-slate-100">{FEATURE_LABELS[feature] ?? feature}</span>
                            </div>
                        ))}
                    </div>
                )}

                <button
                    onClick={() => setPendingLevelUp(null)}
                    className="mt-5 w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-900 font-bold transition-colors cursor-pointer"
                >
                    {graduated ? 'Run the city' : 'Let me at it'}
                </button>
            </div>
        </div>
    );
}
