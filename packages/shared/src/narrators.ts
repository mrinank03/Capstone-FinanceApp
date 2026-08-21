/**
 * The four narrators and everything they say.
 *
 * Fin, Benny, Milo and Rex are not interchangeable tutorial avatars — each owns
 * a domain, and the one who speaks tells the player which part of their
 * financial life they are currently in. Dialogue is keyed by id so an objective
 * of kind `acknowledge` can point at the exact script the player has to read.
 *
 * Scripts are written to follow the game's teaching order: a thing happens, the
 * narrator explains what just happened, and the quiz checks it later. They are
 * not definitions delivered up front.
 */

import type { NarratorId } from './levels';

export interface Narrator {
    id: NarratorId;
    name: string;
    role: string;
    /** One line describing what this narrator is for. */
    domain: string;
    /** Tailwind-friendly accent colour, used for the dialogue frame and avatar. */
    color: string;
    /** Emoji stand-in until character art exists. */
    avatar: string;
    /** Topics this narrator covers, used to pick a speaker for ad-hoc events. */
    topics: string[];
}

export const NARRATORS: Record<NarratorId, Narrator> = {
    fin: {
        id: 'fin',
        name: 'Fin',
        role: 'Your financial mentor',
        domain: 'The whole picture — planning, taxes, and how the pieces fit together',
        color: '#22c55e',
        avatar: '🦉',
        topics: ['planning', 'income', 'expenses', 'tax', 'net_worth', 'portfolio', 'financial_health'],
    },
    benny: {
        id: 'benny',
        name: 'Benny',
        role: 'Banker',
        domain: 'Savings, interest, deposits, and everything you can borrow',
        color: '#3b82f6',
        avatar: '🏦',
        topics: ['savings', 'interest', 'fd', 'loan', 'emi', 'credit_card', 'borrowing'],
    },
    milo: {
        id: 'milo',
        name: 'Milo',
        role: 'Market guide',
        domain: 'Investing — funds, commodities, equities, debt and SIPs',
        color: '#f59e0b',
        avatar: '📈',
        topics: ['investing', 'index_fund', 'mutual_fund', 'commodity', 'equity', 'debt', 'sip', 'risk'],
    },
    rex: {
        id: 'rex',
        name: 'Rex',
        role: 'Estate agent',
        domain: 'Property — buying, owning, and renting out',
        color: '#a855f7',
        avatar: '🏠',
        topics: ['property', 'home_loan', 'rent', 'real_estate'],
    },
};

export interface DialogueLine {
    /** Which narrator speaks this line. */
    speaker: NarratorId;
    text: string;
}

export interface Dialogue {
    id: string;
    /** The finance level this belongs to, for ordering the script log. */
    level: number;
    title: string;
    lines: DialogueLine[];
    /**
     * Objective completed by reading this through. Objectives of kind
     * `acknowledge` name a dialogue id in their `target`.
     */
    completesObjective?: string;
}

export const DIALOGUES: Dialogue[] = [
    // ---------------- Level 0 ----------------
    {
        id: 'l0_welcome',
        level: 0,
        title: 'Welcome to the city',
        lines: [
            { speaker: 'fin', text: "There you are. You have a house, a job and a bank account — more than most games hand you on the first day, and about to be more interesting than it sounds." },
            { speaker: 'fin', text: "I am Fin, and I am going to be around whenever you need me. I will not lecture you. You will make your own decisions and we will find out together what they cost." },
            { speaker: 'fin', text: "Start with your house — it is marked on your compass. Take your time; the city is not going anywhere." },
        ],
    },
    {
        id: 'l0_income',
        level: 0,
        title: 'What you earn',
        completesObjective: 'l0_learn_income',
        lines: [
            { speaker: 'fin', text: "Here is your monthly income — what your employer pays you before anyone else takes a share." },
            { speaker: 'fin', text: "Nobody actually receives their whole salary, and that catches everyone out the first time. Tax comes off, then your fixed expenses go out whether you thought about them or not." },
            { speaker: 'fin', text: "So the number worth watching is not what you earn. It is what is still there afterwards." },
        ],
    },
    {
        id: 'l0_expenses',
        level: 0,
        title: 'Money that leaves anyway',
        completesObjective: 'l0_review_expenses',
        lines: [
            { speaker: 'fin', text: "Rent, food, transport, utilities. Same amount, every month, whatever else is going on in your life." },
            { speaker: 'fin', text: "We call them fixed because you do not get to skip one when money is tight — which is exactly what makes them worth knowing before your income ever dips." },
            { speaker: 'fin', text: "Income, minus tax, minus those, is your surplus. Everything we do together from here is about what you choose to do with it." },
        ],
    },
    {
        id: 'l0_tax',
        level: 0,
        title: 'The part that disappears',
        completesObjective: 'l0_review_tax',
        lines: [
            { speaker: 'fin', text: "Some of your salary goes to tax before it ever reaches you. You did not miss anything — it simply never arrives." },
            { speaker: 'fin', text: "I am not going to walk you through the arithmetic today. For now the number is enough, and knowing it is not something you can opt out of." },
            { speaker: 'fin', text: "We will open that box properly at Level 4, once you have something worth taxing. It is more interesting than it sounds, I promise." },
        ],
    },

    // ---------------- Level 1 ----------------
    {
        id: 'l1_intro',
        level: 1,
        title: 'Benny at the counter',
        lines: [
            { speaker: 'benny', text: "So you have a savings account. Do you know what it is doing while you are not looking at it?" },
            { speaker: 'benny', text: "It is paying you. Not much, but it is paying you, every single day, for doing nothing." },
        ],
    },
    {
        id: 'l1_rate',
        level: 1,
        title: 'Your interest rate',
        completesObjective: 'l1_view_rate',
        lines: [
            { speaker: 'benny', text: "That percentage is your annual interest rate. It is what the bank pays you for keeping your money here instead of under your mattress." },
            { speaker: 'benny', text: "It is credited a little at a time as the days pass, and it is calculated on your balance — so a bigger balance earns more, and the interest itself starts earning interest." },
            { speaker: 'benny', text: "Cash in your pocket earns exactly nothing. That is the entire lesson." },
        ],
    },
    {
        id: 'l1_first_interest',
        level: 1,
        title: 'Your first interest payment',
        lines: [
            { speaker: 'benny', text: "There it is. Small, isn't it?" },
            { speaker: 'benny', text: "It is meant to be. Savings interest is not how you get rich — it is how you stop losing ground. Keep your emergency money here and put the rest to work elsewhere." },
        ],
    },

    // ---------------- Level 2 ----------------
    {
        id: 'l2_intro',
        level: 2,
        title: 'Benny has a proposal',
        lines: [
            { speaker: 'benny', text: "Your savings account is doing its job, and its job is not very ambitious. Three and a half percent is what you get for being able to walk in and take the money whenever you like." },
            { speaker: 'benny', text: "Give up that right for a while and I can do considerably better. That is the entire idea behind a fixed deposit." },
            { speaker: 'benny', text: "Come and look at the terms before you agree to anything. Especially the part about breaking one early." },
        ],
    },
    {
        id: 'l2_terms',
        level: 2,
        title: 'The deal a fixed deposit offers',
        completesObjective: 'l2_view_fd_terms',
        lines: [
            { speaker: 'benny', text: "A fixed deposit is a trade. You promise not to touch a sum of money for an agreed period — the tenure — and I pay you a better rate than your savings account." },
            { speaker: 'benny', text: "The money you put in is the principal. The date you get it back is maturity." },
            { speaker: 'benny', text: "Now the part people skip: if you break it early, you lose most of the interest you had earned. Not a fee on top — the interest you thought you had simply is not there." },
            { speaker: 'benny', text: "So only lock away money you are confident you will not need. Try it and see." },
        ],
    },
    {
        id: 'l2_maturity',
        level: 2,
        title: 'What it will be worth',
        completesObjective: 'l2_projection',
        lines: [
            { speaker: 'benny', text: "That maturity figure is your principal plus every month of compounded interest, worked out in advance." },
            { speaker: 'benny', text: "It is fixed. Unlike an investment, this number does not move — which is the whole appeal, and also the whole limitation." },
        ],
    },
    {
        id: 'l2_broke_early',
        level: 2,
        title: 'That is what a penalty feels like',
        lines: [
            { speaker: 'benny', text: "You broke the deposit early, so the penalty rate applied and most of your interest went with it." },
            { speaker: 'benny', text: "I am not annoyed. You needed to feel that once, in a game, rather than for the first time with real money." },
        ],
    },

    // ---------------- Level 3 ----------------
    {
        id: 'l3_intro',
        level: 3,
        title: 'Borrowing',
        lines: [
            { speaker: 'benny', text: "You want a house. You do not have the price of a house. That is not a problem — it is an industry." },
            { speaker: 'benny', text: "I lend you the difference, you pay me back in equal monthly instalments, and I charge you interest for the privilege of having the house now instead of in twenty years." },
        ],
    },
    {
        id: 'l3_emi',
        level: 3,
        title: 'How an EMI works',
        lines: [
            { speaker: 'benny', text: "EMI stands for equated monthly instalment — the same amount, every month, until the loan is gone." },
            { speaker: 'benny', text: "Each payment is split. Part kills off the principal, part is interest. Early on it is mostly interest, which is why the balance barely moves at first." },
            { speaker: 'benny', text: "Stretch the tenure and the monthly payment drops, which feels good. Look at the total repayment before you celebrate — a longer loan is a cheaper month and a much more expensive house." },
        ],
    },
    {
        id: 'l3_downpayment',
        level: 3,
        title: 'The down payment',
        lines: [
            { speaker: 'rex', text: "The down payment is the slice you pay yourself, up front. Everything above it is borrowed." },
            { speaker: 'rex', text: "A bigger down payment means a smaller loan, a smaller EMI and less interest overall. It also means less cash left for emergencies." },
            { speaker: 'benny', text: "Which is the actual decision. Not 'can I afford the house' — 'can I afford the house and still survive a bad month'." },
        ],
    },
    {
        id: 'l3_property',
        level: 3,
        title: 'Rex shows you round',
        lines: [
            { speaker: 'rex', text: "Right. Four walls, a roof, and the largest number you will ever put your name to. Let us be sensible about it." },
            { speaker: 'rex', text: "A house is two things at once: somewhere to live, and an asset that changes value while you live in it. Most people only think about the first." },
            { speaker: 'rex', text: "It is also the least liquid thing you will own. Selling takes months, not minutes, and you cannot sell a third of a house because you had a bad week." },
            { speaker: 'rex', text: "So the question is not just whether you can afford the payments. It is whether you can afford to have that much of your money stuck in one place." },
        ],
    },
    {
        id: 'l3_credit_card',
        level: 3,
        title: 'The card',
        lines: [
            { speaker: 'benny', text: "A credit card is a very short, very expensive loan you can take without asking anyone." },
            { speaker: 'benny', text: "Clear the balance in full each month and it costs nothing. Carry it, and the rate is several times your home loan. That asymmetry is the entire product." },
        ],
    },

    // ---------------- Level 4 ----------------
    {
        id: 'l4_intro',
        level: 4,
        title: 'Opening the box',
        lines: [
            { speaker: 'fin', text: "Back at Level 0 I told you tax was coming out of your salary and that we would get to how it works. We are getting to it." },
            { speaker: 'fin', text: "Most of what people believe about tax bands is wrong, and the wrong version is convincing enough that it talks them out of pay rises. Let us make sure it never does that to you." },
            { speaker: 'rex', text: "And once you understand it, I can show you how to make a property earn rather than just sit there. That income is taxed too, mind." },
        ],
    },
    {
        id: 'l4_slabs',
        level: 4,
        title: 'How tax is actually calculated',
        completesObjective: 'l4_understand_slabs',
        lines: [
            { speaker: 'fin', text: "Here is the thing almost everyone gets wrong. Moving into a higher tax band does not tax all of your income at the higher rate." },
            { speaker: 'fin', text: "Your income is sliced into bands. The first slice is taxed at its rate, the next slice at its rate, and so on. Only the money inside a band pays that band's rate." },
            { speaker: 'fin', text: "So a raise never leaves you worse off. Your effective rate — total tax divided by total income — is always lower than your top band." },
        ],
    },
    {
        id: 'l4_rental',
        level: 4,
        title: 'Rent is income',
        lines: [
            { speaker: 'rex', text: "A property you do not live in can earn instead of sitting there. Put it on rent and a tenant pays you every month." },
            { speaker: 'fin', text: "And because it is income, it is taxed like income. Rent raises your taxable total — the money is real, but it is not all yours." },
        ],
    },

    // ---------------- Level 5 ----------------
    {
        id: 'l4_primary_vs_investment',
        level: 4,
        title: 'The one you live in, and the one that works',
        lines: [
            { speaker: 'rex', text: "You own two properties now, and the game treats them completely differently — because they are completely different things." },
            { speaker: 'rex', text: "Your primary home is where you live. It cannot be let out, it earns you nothing month to month, and what it saves you is the rent you are no longer paying." },
            { speaker: 'rex', text: "The other one is an asset. Put a tenant in it and it pays you every month, whether or not you are thinking about it." },
            { speaker: 'fin', text: "And that income is taxed like any other income. A property that earns is a property the tax office notices." },
            { speaker: 'rex', text: "An empty second property is the worst of both: you paid for it, you are servicing a loan on it, and it is doing nothing. Let it out or sell it." },
        ],
    },
    {
        id: 'l5_intro',
        level: 5,
        title: 'Milo on the trading floor',
        lines: [
            { speaker: 'milo', text: "Right. You have savings, a deposit, a house and a loan. All of that is defence. Now we play some offence." },
            { speaker: 'milo', text: "And no, you are not starting by picking a company. Almost nobody is good at that, including people who do it for a living." },
        ],
    },
    {
        id: 'l5_index',
        level: 5,
        title: 'Index funds and mutual funds',
        lines: [
            { speaker: 'milo', text: "An index fund buys a little of every company in a market. One purchase, hundreds of businesses. If any single one collapses, you barely feel it." },
            { speaker: 'milo', text: "A mutual fund is similar, except a manager chooses the holdings and charges you a fee for the choosing. Sometimes that fee buys you something. Often it does not." },
        ],
    },
    {
        id: 'l5_commodities',
        level: 5,
        title: 'Gold, silver and oil',
        lines: [
            { speaker: 'milo', text: "Commodities are physical things. They do not produce profits, so they do not grow the way a business does." },
            { speaker: 'milo', text: "They are here because they often move when funds do not. Owning things that disagree with each other is the cheapest protection you can buy." },
        ],
    },
    {
        id: 'l5_cgt',
        level: 5,
        title: 'Capital gains tax',
        completesObjective: 'l5_capital_gains',
        lines: [
            { speaker: 'fin', text: "While an investment is going up, you owe nothing. A gain on paper is not a gain." },
            { speaker: 'fin', text: "The moment you sell, the profit becomes real and becomes taxable. That is capital gains tax." },
            { speaker: 'milo', text: "Which is worth remembering before you sell something purely because it moved. The tax comes out of your reason for selling." },
        ],
    },

    // ---------------- Level 6 ----------------
    {
        id: 'l6_intro',
        level: 6,
        title: 'Milo raises the stakes',
        lines: [
            { speaker: 'milo', text: "Funds and commodities were the sensible start. Now the two things underneath all of it: owning a company, and lending to one." },
            { speaker: 'milo', text: "They behave nothing alike, and knowing which you are holding is most of understanding your own portfolio." },
            { speaker: 'milo', text: "Then I am going to show you the least exciting and most effective thing in this entire game. It is a standing instruction that invests the same amount every month whether you feel like it or not." },
        ],
    },
    {
        id: 'l6_equity_debt',
        level: 6,
        title: 'Equity and debt',
        lines: [
            { speaker: 'milo', text: "Buy an equity and you own a piece of one company. Everything good that happens to it happens to you, and so does everything else." },
            { speaker: 'milo', text: "Buy debt and you are the lender instead. You get a smaller, steadier return and you get paid before the shareholders do." },
            { speaker: 'milo', text: "Higher potential return always arrives attached to a wider range of outcomes. Anyone offering you one without the other is selling something." },
        ],
    },
    {
        id: 'l6_sip_calc',
        level: 6,
        title: 'Why a SIP works',
        completesObjective: 'l6_sip_calculator',
        lines: [
            { speaker: 'milo', text: "A SIP is a fixed amount invested every month, automatically, with no decision from you each time." },
            { speaker: 'milo', text: "Two things happen. You buy more units when prices are low and fewer when they are high, without having to be clever. And you stop trying to time anything." },
            { speaker: 'milo', text: "Run the calculator. Same monthly amount, five years versus twenty. The gap is not twice as big — it is far more. That gap is compounding, and the only ingredient it needs is time." },
        ],
    },

    // ---------------- Level 7 ----------------
    {
        id: 'l7_intro',
        level: 7,
        title: 'The whole picture',
        lines: [
            { speaker: 'fin', text: "Look at what you are holding: cash, a deposit, property, funds, commodities, an equity and some debt. You understand every one of them on its own, and that took real work." },
            { speaker: 'fin', text: "Here is the last part. A portfolio is not a list of good decisions — it is how those decisions behave together, which is a different thing entirely." },
        ],
    },
    {
        id: 'l7_allocation',
        level: 7,
        title: 'Asset allocation',
        lines: [
            { speaker: 'fin', text: "Allocation is what share of your money sits in each kind of asset. It drives your results far more than which particular fund you chose." },
            { speaker: 'milo', text: "And it drifts on its own. Whatever performed best quietly grows into an outsized share, so your portfolio gets riskier without you ever deciding to take more risk." },
            { speaker: 'fin', text: "Rebalancing is trimming what has grown and topping up what has not. It feels backwards, which is precisely why most people do not do it." },
        ],
    },
    {
        id: 'l7_crypto',
        level: 7,
        title: 'Crypto — read this properly',
        completesObjective: 'l7_crypto_warning',
        lines: [
            { speaker: 'milo', text: "Crypto is unlocked at the last level for a reason. It is not a reward for finishing — it is the asset that needs the most understanding before you touch it." },
            { speaker: 'milo', text: "It swings several times harder than equities. Drops of well over half its value have happened repeatedly and can happen again." },
            { speaker: 'milo', text: "It is not backed by profits, rent, or interest. Its price is what the next buyer will pay, and nothing underneath is obliged to hold it up." },
            { speaker: 'fin', text: "If you buy it, buy an amount you could lose entirely without it changing your plans. In this game and outside it." },
        ],
    },
];

export const DIALOGUE_BY_ID: Record<string, Dialogue> = DIALOGUES.reduce((acc, d) => {
    acc[d.id] = d;
    return acc;
}, {} as Record<string, Dialogue>);

export function getDialogue(id: string): Dialogue | undefined {
    return DIALOGUE_BY_ID[id];
}

/** The dialogue that opens a level, if it has one. */
export function introDialogueFor(level: number): Dialogue | undefined {
    return DIALOGUES.find((d) => d.level === level && d.id.endsWith('_intro'))
        ?? DIALOGUES.find((d) => d.level === level && d.id.endsWith('_welcome'));
}
