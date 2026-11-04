/**
 * Automatic narration.
 *
 * The game's teaching order is: something happens, then a narrator explains what
 * just happened. Level-ups already summon a narrator from LevelUpBanner, but the
 * moments that actually teach something are smaller and mid-level — your first
 * interest lands, an EMI comes out, a tenant pays you.
 *
 * Those moments are already modelled: each of them is an objective flipping to
 * complete. So rather than scattering trigger calls through every panel and the
 * worker-driven paths that have no panel at all, this watches the objective list
 * and speaks when one flips.
 *
 * It is a component rather than logic inside the progression store because the
 * narrator store already imports the progression store; having the progression
 * store call back into the narrator store would make that circular.
 */

import { useEffect, useRef } from 'react';
import { useProgressionStore } from '../../stores/progression';
import { useNarratorStore } from '../../stores/narrator';

/**
 * Objective completed -> script that explains it.
 *
 * Only objectives whose completion is a genuine teaching moment appear here. An
 * objective that was itself "go and read this" is deliberately absent, or the
 * player would be told the same thing twice.
 */
const ON_COMPLETE: Record<string, string> = {
    l1_earn_interest: 'l1_first_interest',
    l3_take_loan: 'l3_emi',
    l3_buy_house: 'l3_downpayment',
    l4_rent_out: 'l4_rental',
    l4_second_property: 'l4_primary_vs_investment',
    l5_buy_index: 'l5_index',
    l5_buy_commodity: 'l5_commodities',
    l6_buy_equity: 'l6_equity_debt',
    l7_diversify: 'l7_allocation',
};

export default function NarratorTriggers() {
    const objectives = useProgressionStore((s) => s.progression?.objectives);
    const sayOnce = useNarratorStore((s) => s.sayOnce);

    /**
     * What was already complete last time we looked.
     *
     * Seeded from the first snapshot rather than from empty, so a returning
     * player is not greeted by every script their past self already earned.
     * `sayOnce` would suppress them anyway, but only after a round trip per
     * script — this keeps the reload quiet outright.
     */
    const previous = useRef<Set<string> | null>(null);

    useEffect(() => {
        if (!objectives) return;

        const complete = new Set(objectives.filter((o) => o.complete).map((o) => o.id));

        if (previous.current === null) {
            previous.current = complete;
            return;
        }

        for (const id of complete) {
            if (previous.current.has(id)) continue;
            const dialogue = ON_COMPLETE[id];
            if (dialogue) sayOnce(dialogue);
        }

        previous.current = complete;
    }, [objectives, sayOnce]);

    return null;
}
