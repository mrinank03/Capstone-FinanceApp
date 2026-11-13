/**
 * Side quests — optional, decision-shaped mini-scenarios.
 *
 * They exist because a level's required objectives can only cover so much
 * ground, and because the most useful financial lessons are trade-offs rather
 * than facts. Every quest presents a situation, offers choices, applies a real
 * consequence to the player's balance, and only then explains.
 *
 * There is no "correct" option marked in the UI. Some choices are better than
 * others and the outcome text says so afterwards, which is the whole point.
 */

export type QuestCategory =
    | 'decision'      // what do you do with this money?
    | 'budget'        // allocate a fixed amount across needs
    | 'credit'        // borrowing and affordability
    | 'market'        // reason about a news event
    | 'emergency';    // did you keep enough liquidity?

export interface QuestOutcome {
    /** Change to cash, in coins. Negative is a cost. */
    cash: number;
    xp: number;
    gems: number;
    /** What the player is told afterwards. */
    text: string;
    /** Whether this was the financially sound call, for the summary line. */
    quality: 'good' | 'mixed' | 'poor';
}

export interface QuestChoice {
    id: string;
    label: string;
    outcome: QuestOutcome;
}

export interface SideQuest {
    id: string;
    title: string;
    category: QuestCategory;
    /** Minimum finance level. Side quests themselves unlock at level 1. */
    minLevel: number;
    /** The situation, told in the second person. */
    scenario: string;
    /** Which narrator frames it. */
    narrator: 'fin' | 'benny' | 'milo' | 'rex';
    choices: QuestChoice[];
    /** Shown once, after any choice — the actual teaching. */
    lesson: string;
    /** Quest can be replayed for practice, but only pays out the first time. */
    repeatable: boolean;
}

export const SIDE_QUESTS: SideQuest[] = [
    {
        id: 'sq_bonus',
        title: 'An unexpected bonus',
        category: 'decision',
        minLevel: 1,
        narrator: 'fin',
        scenario: 'Your employer hands you a one-off bonus of 35,000 coins. Nobody is watching what you do with it.',
        choices: [
            {
                id: 'spend',
                label: 'Spend all of it on something you want',
                outcome: {
                    cash: -0,
                    xp: 10,
                    gems: 0,
                    quality: 'poor',
                    text: 'You enjoyed it, and in a month there is nothing left to show for it. Windfalls feel like free money precisely because they were not budgeted — which is what makes them so easy to lose.',
                },
            },
            {
                id: 'save',
                label: 'Put all of it into savings',
                outcome: {
                    cash: 3500000,
                    xp: 25,
                    gems: 2,
                    quality: 'mixed',
                    text: 'Safe, and it earns a little. Nothing wrong with it — though money you are certain you will not need soon could work harder somewhere else.',
                },
            },
            {
                id: 'invest',
                label: 'Invest all of it',
                outcome: {
                    cash: 3500000,
                    xp: 30,
                    gems: 2,
                    quality: 'mixed',
                    text: 'Good instinct, with one risk: if this bonus was also your only buffer, you have just made your emergency fund depend on the market.',
                },
            },
            {
                id: 'split',
                label: 'Split it: some saved, some invested, a little spent',
                outcome: {
                    cash: 3500000,
                    xp: 50,
                    gems: 5,
                    quality: 'good',
                    text: 'This is what most people who stay financially healthy actually do. The small spend makes the plan survivable; the split keeps both liquidity and growth.',
                },
            },
        ],
        lesson: 'A windfall is not a different kind of money. Treat it the way you treat your surplus every month — a buffer first, then growth, then something for yourself so the plan is one you can live with.',
        repeatable: false,
    },
    {
        id: 'sq_budget_50_30_20',
        title: 'Where does the month go?',
        category: 'budget',
        minLevel: 1,
        narrator: 'fin',
        scenario: 'You have 21,000 coins of income this month. Split it between needs, wants and future you.',
        choices: [
            {
                id: 'needs_heavy',
                label: '90% needs, 10% wants, nothing saved',
                outcome: {
                    cash: 0,
                    xp: 15,
                    gems: 0,
                    quality: 'poor',
                    text: 'You covered this month and built nothing. If your income pauses, so does everything else — there is no buffer underneath you.',
                },
            },
            {
                id: 'balanced',
                label: '50% needs, 30% wants, 20% saved and invested',
                outcome: {
                    cash: 420000,
                    xp: 50,
                    gems: 4,
                    quality: 'good',
                    text: 'A workable split. The saved fifth is what turns a salary into net worth over time, and the 30% for wants is what stops you abandoning the plan by March.',
                },
            },
            {
                id: 'extreme_saver',
                label: '60% needs, 0% wants, 40% saved',
                outcome: {
                    cash: 840000,
                    xp: 35,
                    gems: 2,
                    quality: 'mixed',
                    text: 'Mathematically excellent, and very hard to keep up. Budgets that allow nothing enjoyable are usually abandoned, which costs more than the wants would have.',
                },
            },
        ],
        lesson: 'Any split works if you keep to it. A rough guide is around half for needs, some for wants, and a fifth for the future — but the sustainable version of a budget beats the optimal one you quit.',
        repeatable: true,
    },
    {
        id: 'sq_emergency_boiler',
        title: 'The boiler dies',
        category: 'emergency',
        minLevel: 1,
        narrator: 'fin',
        scenario: 'Your heating breaks in the middle of winter. Fixing it costs 8,400 coins, today.',
        choices: [
            {
                id: 'cash',
                label: 'Pay from your emergency savings',
                outcome: {
                    cash: -840000,
                    xp: 50,
                    gems: 4,
                    quality: 'good',
                    text: 'Boring and correct. This is the exact scenario an emergency fund exists for — no interest paid, no investment sold at a bad moment.',
                },
            },
            {
                id: 'card',
                label: 'Put it on the credit card and pay it off slowly',
                outcome: {
                    cash: -966000,
                    xp: 25,
                    gems: 1,
                    quality: 'poor',
                    text: 'It cost you 9,660 in the end. Carrying a card balance is one of the most expensive ways to borrow, and it was avoidable.',
                },
            },
            {
                id: 'sell',
                label: 'Sell investments to cover it',
                outcome: {
                    cash: -882000,
                    xp: 30,
                    gems: 1,
                    quality: 'mixed',
                    text: 'It worked, but you sold on the emergency\'s timetable rather than your own, and paid tax on the gain. Emergencies rarely coincide with good moments to sell.',
                },
            },
        ],
        lesson: 'An emergency fund is not idle money doing nothing. It is what stops an unexpected bill from turning into expensive debt or a forced sale.',
        repeatable: false,
    },
    {
        id: 'sq_car_loan',
        title: 'A car you nearly cannot afford',
        category: 'credit',
        minLevel: 3,
        narrator: 'benny',
        scenario: 'A car costs 168,000. You can borrow it over 3 years at 6,650 a month, or over 7 years at 3,360 a month. Your monthly surplus is 4,900.',
        choices: [
            {
                id: 'short',
                label: 'Three years, 6,650 a month',
                outcome: {
                    cash: 0,
                    xp: 20,
                    gems: 0,
                    quality: 'poor',
                    text: 'The total interest is lowest — but 6,650 exceeds your 4,900 surplus. A payment you cannot make is not a cheap loan, it is a missed one.',
                },
            },
            {
                id: 'long',
                label: 'Seven years, 3,360 a month',
                outcome: {
                    cash: -140000,
                    xp: 35,
                    gems: 2,
                    quality: 'mixed',
                    text: 'Affordable each month, and you will pay far more interest overall — and probably still be paying when the car is worth very little.',
                },
            },
            {
                id: 'cheaper_car',
                label: 'Buy a cheaper car you can clear in three years',
                outcome: {
                    cash: 280000,
                    xp: 60,
                    gems: 5,
                    quality: 'good',
                    text: 'The option nobody markets to you. Changing the purchase rather than the loan solved both the monthly problem and the interest problem at once.',
                },
            },
        ],
        lesson: 'When a payment does not fit, the tenure is not the only variable. Stretching a loan makes a purchase possible, not affordable.',
        repeatable: false,
    },
    {
        id: 'sq_market_crash',
        title: 'The market drops 15%',
        category: 'market',
        minLevel: 5,
        narrator: 'milo',
        scenario: 'Headlines everywhere: the market has fallen 15% in a week. Your fund is down with it. Nothing about your own plans has changed.',
        choices: [
            {
                id: 'sell',
                label: 'Sell before it falls further',
                outcome: {
                    cash: -210000,
                    xp: 20,
                    gems: 0,
                    quality: 'poor',
                    text: 'You converted a paper loss into a real one, paid the costs of selling, and now have to decide when to get back in — which is a harder question than the one you were avoiding.',
                },
            },
            {
                id: 'hold',
                label: 'Do nothing',
                outcome: {
                    cash: 0,
                    xp: 50,
                    gems: 4,
                    quality: 'good',
                    text: 'Nothing about your situation changed, so nothing about your plan needed to. Falls of this size are ordinary, not exceptional.',
                },
            },
            {
                id: 'buy',
                label: 'Buy more at the lower price',
                outcome: {
                    cash: -350000,
                    xp: 55,
                    gems: 5,
                    quality: 'good',
                    text: 'Reasonable — if this was money you had already earmarked for investing and not your buffer. Buying a dip with your emergency fund is a different decision entirely.',
                },
            },
        ],
        lesson: 'A falling price is only a loss if you sell. The question is never "is it going down" but "has anything changed about why I own this".',
        repeatable: true,
    },
    {
        id: 'sq_hot_tip',
        title: 'A tip from a friend',
        category: 'market',
        minLevel: 6,
        narrator: 'milo',
        scenario: 'Someone you know is certain a particular company is about to triple. They have put most of their savings into it and want you to as well.',
        choices: [
            {
                id: 'all_in',
                label: 'Put a large share of your portfolio in',
                outcome: {
                    cash: -560000,
                    xp: 15,
                    gems: 0,
                    quality: 'poor',
                    text: 'It did not triple. Concentrating on a single company means one story you cannot verify now determines your finances.',
                },
            },
            {
                id: 'small',
                label: 'Put in a small amount you could afford to lose',
                outcome: {
                    cash: -35000,
                    xp: 45,
                    gems: 3,
                    quality: 'mixed',
                    text: 'A sensible way to scratch the itch. Position size is what turns a speculative bet into something survivable.',
                },
            },
            {
                id: 'pass',
                label: 'Pass, and keep to your plan',
                outcome: {
                    cash: 0,
                    xp: 55,
                    gems: 4,
                    quality: 'good',
                    text: 'Confidence is not information. If the reasoning cannot survive you asking "what would have to be true for this to fail", it was never a plan.',
                },
            },
        ],
        lesson: 'How much you put in matters more than whether you were right. Any single company can fail for reasons nobody outside it saw coming.',
        repeatable: false,
    },
    {
        id: 'sq_rent_or_buy',
        title: 'Rent or buy?',
        category: 'decision',
        minLevel: 4,
        narrator: 'rex',
        scenario: 'You could keep renting at 6,300 a month, or buy with a 140,000 down payment and an EMI of 7,700.',
        choices: [
            {
                id: 'buy_now',
                label: 'Buy immediately — rent is wasted money',
                outcome: {
                    cash: -140000,
                    xp: 25,
                    gems: 1,
                    quality: 'mixed',
                    text: 'Ownership builds equity, but the down payment emptied your buffer and the EMI is higher than the rent was. Both of those are real costs.',
                },
            },
            {
                id: 'keep_renting',
                label: 'Keep renting and invest the difference',
                outcome: {
                    cash: 140000,
                    xp: 45,
                    gems: 3,
                    quality: 'good',
                    text: 'Perfectly valid, and often better if you might move. Renting buys flexibility; the mistake is renting and not investing the difference.',
                },
            },
            {
                id: 'wait_bigger_deposit',
                label: 'Wait, save a bigger deposit, buy later',
                outcome: {
                    cash: 0,
                    xp: 50,
                    gems: 4,
                    quality: 'good',
                    text: 'A bigger deposit means a smaller loan and less interest for the whole life of the loan. Waiting is a decision, not indecision.',
                },
            },
        ],
        lesson: '"Rent is wasted money" ignores that interest, maintenance and being unable to move are costs too. Both answers are defensible; only doing neither the saving nor the investing is not.',
        repeatable: false,
    },
    {
        id: 'sq_lifestyle_creep',
        title: 'You got a raise',
        category: 'decision',
        minLevel: 4,
        narrator: 'fin',
        scenario: 'Your income goes up by 4,200 a month. Your life currently costs exactly what it did yesterday.',
        choices: [
            {
                id: 'upgrade',
                label: 'Upgrade your lifestyle to match',
                outcome: {
                    cash: 0,
                    xp: 20,
                    gems: 0,
                    quality: 'poor',
                    text: 'Your income rose and your surplus did not. This is how people earn substantially more for years without ever feeling better off.',
                },
            },
            {
                id: 'save_all',
                label: 'Save the entire raise',
                outcome: {
                    cash: 420000,
                    xp: 45,
                    gems: 3,
                    quality: 'good',
                    text: 'Your surplus jumps immediately, because you never adjusted to the money in the first place.',
                },
            },
            {
                id: 'half',
                label: 'Save half, enjoy half',
                outcome: {
                    cash: 210000,
                    xp: 55,
                    gems: 4,
                    quality: 'good',
                    text: 'The version most people actually keep to. You feel the raise and still bank a permanently larger surplus.',
                },
            },
        ],
        lesson: 'Lifestyle creep is not one bad decision — it is the absence of a decision. Choosing what a raise is for, before it arrives, is the whole trick.',
        repeatable: false,
    },
    {
        id: 'sq_insurance',
        title: 'A boring monthly cost',
        category: 'emergency',
        minLevel: 3,
        narrator: 'benny',
        scenario: 'Insurance on your house costs 280 a month. Nothing has ever gone wrong.',
        choices: [
            {
                id: 'skip',
                label: 'Skip it and keep the 280',
                outcome: {
                    cash: -1750000,
                    xp: 20,
                    gems: 0,
                    quality: 'poor',
                    text: 'A pipe burst. The repair was 17,500, all of it yours. You saved 3,360 a year against a loss you could not absorb.',
                },
            },
            {
                id: 'buy',
                label: 'Pay it',
                outcome: {
                    cash: -28000,
                    xp: 50,
                    gems: 4,
                    quality: 'good',
                    text: 'Nothing happened this year, which is what paying for insurance normally looks like. You bought protection against the outcome you could not survive.',
                },
            },
        ],
        lesson: 'Insurance is not an investment and is not supposed to pay off. You are buying out of the small number of outcomes that would wipe you out.',
        repeatable: false,
    },
    {
        id: 'sq_all_eggs',
        title: 'One very good year',
        category: 'market',
        minLevel: 7,
        narrator: 'fin',
        scenario: 'One holding has done so well that it is now 70% of your portfolio. You did nothing to make that happen.',
        choices: [
            {
                id: 'let_ride',
                label: 'Leave it — it is winning',
                outcome: {
                    cash: 0,
                    xp: 20,
                    gems: 0,
                    quality: 'poor',
                    text: 'Your portfolio is now essentially one bet. You never chose that level of risk; it accumulated while you were not looking.',
                },
            },
            {
                id: 'rebalance',
                label: 'Trim it back and top up the rest',
                outcome: {
                    cash: 140000,
                    xp: 60,
                    gems: 6,
                    quality: 'good',
                    text: 'You sold some of what had grown and bought what had not, which is rebalancing. It feels like punishing your best decision, and it is what keeps your risk where you set it.',
                },
            },
            {
                id: 'add_more',
                label: 'Buy even more of it',
                outcome: {
                    cash: -420000,
                    xp: 15,
                    gems: 0,
                    quality: 'poor',
                    text: 'You increased a position that was already dominant because it had gone up. Past performance was your entire reason, and it is not one.',
                },
            },
        ],
        lesson: 'Allocation drifts on its own. If you never rebalance, your portfolio slowly becomes a concentrated bet chosen by luck rather than by you.',
        repeatable: true,
    },
];

export const SIDE_QUEST_BY_ID: Record<string, SideQuest> = SIDE_QUESTS.reduce((acc, q) => {
    acc[q.id] = q;
    return acc;
}, {} as Record<string, SideQuest>);

export function questsAvailableAt(financeLevel: number): SideQuest[] {
    return SIDE_QUESTS.filter((q) => q.minLevel <= financeLevel);
}

/** Client-safe quest: outcomes are hidden until a choice is made. */
export function publicQuest(quest: SideQuest) {
    return {
        id: quest.id,
        title: quest.title,
        category: quest.category,
        minLevel: quest.minLevel,
        scenario: quest.scenario,
        narrator: quest.narrator,
        repeatable: quest.repeatable,
        choices: quest.choices.map((c) => ({ id: c.id, label: c.label })),
    };
}
