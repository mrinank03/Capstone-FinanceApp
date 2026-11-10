/**
 * Level guides: a short walkthrough the first time the player reaches each
 * level, run by the same director as the first-run tutorial (Tutorial.tsx).
 *
 * Every guide follows the same shape, so a returning player always knows what
 * to expect:
 *   1. the level's guide says what this level is about;
 *   2. the new phone app or panel is spotlighted, and the player opens it;
 *   3. where it matters, a beacon in the city leads to the building;
 *   4. one question to the guide is spotlighted (it ticks an objective);
 *   5. the gigs that just opened are shown in the Gigs app, with a beacon to
 *      their building where they have one;
 *   6. the objective list, then a finish card.
 *
 * Guides can be skipped. Either way the server marks `guide_l<level>` seen, so
 * a guide never starts twice. They save no step: a reload restarts the guide.
 */

import { useOverlayStore } from '../../stores/overlay';
import { usePhoneStore } from '../../stores/phone';
import { useNarratorStore } from '../../stores/narrator';
import {
    ALL_HUD,
    MOVE_KEYS,
    distanceTo,
    openPhoneTo,
    overlayIs,
    walkPrompt,
    type TutorialLine,
    type TutorialStep,
} from './steps';

type Speaker = TutorialLine['speaker'];
const say = (speaker: Speaker, ...texts: string[]): TutorialLine[] => texts.map((text) => ({ speaker, text }));

const closeAll = () => {
    useOverlayStore.getState().closeOverlay();
    usePhoneStore.getState().setOpen(false);
};

/** Scroll a spotlight target into view once its panel has had a moment to render. */
const scrollTo = (id: string) =>
    setTimeout(() => document.querySelector(`[data-tutorial="${id}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 200);

/** Open the phone on the home screen and spotlight one app. */
function phoneApp(id: string, appId: string, lines: TutorialLine[], prompt: string): TutorialStep {
    return {
        id,
        hud: ALL_HUD,
        enter: () => openPhoneTo(null),
        lines,
        spotlight: `phone-app-${appId}`,
        prompt,
        done: () => usePhoneStore.getState().appId === appId,
    };
}

/** Inside a phone app, spotlight the button that opens a panel. */
function phoneButton(id: string, appId: string, spotlight: string, overlay: string, lines: TutorialLine[], prompt: string): TutorialStep {
    return {
        id,
        hud: ALL_HUD,
        enter: () => {
            if (overlayIs(overlay)) return;
            openPhoneTo(appId);
            scrollTo(spotlight);
        },
        lines,
        spotlight,
        overlays: [overlay],
        prompt,
        done: () => overlayIs(overlay),
    };
}

/** A beacon on an interactive building: walk there and click it. */
function walkTo(id: string, buildingId: string, name: string, overlay: string, lines: TutorialLine[]): TutorialStep {
    return {
        id,
        hud: ALL_HUD,
        enter: () => { if (!overlayIs(overlay)) closeAll(); },
        lines,
        world: buildingId,
        keys: [...MOVE_KEYS, 'f'],
        overlays: [overlay],
        prompt: walkPrompt(buildingId, name),
        done: () => overlayIs(overlay),
    };
}

/** A beacon on a gig venue: just get there. */
function walkNear(id: string, buildingId: string, name: string, lines: TutorialLine[]): TutorialStep {
    return {
        id,
        hud: ALL_HUD,
        enter: closeAll,
        lines,
        world: buildingId,
        keys: [...MOVE_KEYS, 'f'],
        prompt: () => {
            const { d } = distanceTo(buildingId);
            return `Walk to ${name} — follow the arrow (${Math.round(d)} m)`;
        },
        done: () => distanceTo(buildingId).near,
    };
}

/** With a panel open, spotlight one of the guide's questions and have the player ask it. */
function askInPanel(id: string, overlay: string, spotlight: string, dialogueId: string, lines: TutorialLine[], prompt: string): TutorialStep[] {
    return [
        {
            id,
            hud: ALL_HUD,
            enter: () => {
                usePhoneStore.getState().setOpen(false);
                if (!overlayIs(overlay)) useOverlayStore.getState().openOverlay(overlay);
                scrollTo(spotlight);
            },
            lines,
            spotlight,
            overlays: [overlay],
            prompt,
            done: () => useNarratorStore.getState().active?.id === dialogueId,
        },
        {
            id: `${id}-read`,
            hud: ALL_HUD,
            lines: [],
            spotlight: 'narrator-panel',
            overlays: [overlay],
            keys: [' ', 'enter'],
            prompt: 'Read the answer — Space or Next to continue',
            done: () => useNarratorStore.getState().active?.id !== dialogueId,
        },
    ];
}

/** With a panel open, point at one part of it. Talk only. */
function showInPanel(id: string, overlay: string, spotlight: string, lines: TutorialLine[]): TutorialStep {
    return {
        id,
        hud: ALL_HUD,
        enter: () => {
            usePhoneStore.getState().setOpen(false);
            if (!overlayIs(overlay)) useOverlayStore.getState().openOverlay(overlay);
            scrollTo(spotlight);
        },
        lines,
        spotlight,
        overlays: [overlay],
    };
}

/** Open Gigs and spotlight a newly unlocked job; done once its brief is open. */
function newGig(id: string, jobId: string, lines: TutorialLine[]): TutorialStep {
    return {
        id,
        hud: ALL_HUD,
        enter: () => {
            useOverlayStore.getState().closeOverlay();
            openPhoneTo('jobs');
            scrollTo(`gig-${jobId}`);
        },
        lines,
        spotlight: `gig-${jobId}`,
        prompt: 'Tap the new gig to read about it',
        done: () => Boolean(document.querySelector('[data-tutorial="gig-brief"]')),
    };
}

function objectives(speaker: Speaker, ...texts: string[]): TutorialStep {
    return { id: 'objectives', hud: ALL_HUD, enter: closeAll, spotlight: 'objectives', lines: say(speaker, ...texts) };
}

const finish: TutorialStep = { id: 'complete', hud: ALL_HUD, widget: 'complete', lines: [] };

// =====================================================================

export const LEVEL_GUIDES: Record<number, TutorialStep[]> = {
    // ---------------- Level 1: savings ----------------
    1: [
        {
            id: 'l1-intro', hud: ALL_HUD, enter: closeAll,
            lines: say('benny',
                'Level 1! You earn money now. This level is about making it earn something too.',
                'Cash in your pocket earns nothing. Money in savings earns interest every single day. Let me show you where.'),
        },
        phoneApp('l1-banking', 'banking', say('benny', 'You have a new app: Banking. Your savings, interest and any loans, all in one place.'), 'Open the Banking app'),
        phoneButton('l1-open-bank', 'banking', 'phone-open-bank', 'bank', say('benny', 'You can open the bank right from your phone. No walking needed.'), 'Tap "Open the bank"'),
        ...askInPanel('l1-rate', 'bank', 'bank-rate-question', 'l1_rate',
            say('benny', 'This is your savings account. Ask me what that interest rate really means — it is on your list.'),
            'Tap the question about the interest rate'),
        showInPanel('l1-move', 'bank', 'bank-balances', say('benny', 'Use "In" to move cash into savings. Even a little starts earning tonight.')),
        newGig('l1-gigs', 'job_delivery', say('fin',
            'Two new gigs have opened for you: Delivery Runner and Maths Tutor.',
            'Deliveries start at the Depot and the tutoring at the School. Have a look.')),
        objectives('benny', 'Your Level 1 list is here. Save, earn your first interest, and finish a side quest.'),
        finish,
    ],

    // ---------------- Level 2: fixed deposits ----------------
    2: [
        {
            id: 'l2-intro', hud: ALL_HUD, enter: closeAll,
            lines: say('benny',
                'Level 2: fixed deposits. Lock money away for a while and the bank pays you a better rate for the wait.',
                'Break it early and you lose most of that. Come to the bank — follow the light.'),
        },
        walkTo('l2-bank', 'bank', 'the bank', 'bank', []),
        showInPanel('l2-fd', 'bank', 'bank-fd', say('benny',
            'Fixed deposits live here. Read the terms first: how long, what rate, and what breaking it costs.',
            'Then open one and check what it will be worth when it matures.')),
        newGig('l2-gigs', 'job_express', say('fin',
            'New gigs that work the same way: Express Courier contracts and the Weekly Gig Board.',
            'Commit for longer or harder and you earn more. Break the deal and it costs you.')),
        objectives('benny', 'Your Level 2 list: read the terms, open a deposit, check its maturity value.'),
        finish,
    ],

    // ---------------- Level 3: loans and property ----------------
    3: [
        {
            id: 'l3-intro', hud: ALL_HUD, enter: closeAll,
            lines: say('benny',
                'Level 3: borrowing. A loan lets you buy something big today and pay for it month by month.',
                'Every month is an EMI, and some of it is interest. Let us compare a few offers before you sign anything.'),
        },
        phoneApp('l3-property', 'realestate', say('benny', 'New app: Property. What you own, and what it earns.'), 'Open the Property app'),
        phoneButton('l3-loans', 'banking', 'phone-open-loans', 'loans', say('benny', 'Loans open from Banking now. Tap Loans to see the offers.'), 'Open Banking, then tap "Loans"'),
        newGig('l3-gigs', 'job_bike_repair', say('fin',
            'A new gig: Bike Mechanic. You borrow for tools, and the shop has to earn enough to pay the EMI.',
            'It runs at the Bike Workshop. Let me show you where that is.')),
        walkNear('l3-workshop', 'workshop', 'the Bike Workshop', say('fin', 'Follow the light to the Bike Workshop. Your shift starts at the door.')),
        objectives('benny', 'Your Level 3 list: compare offers, take a home loan, buy your house and pay your first EMI.'),
        finish,
    ],

    // ---------------- Level 4: tax and rent ----------------
    4: [
        {
            id: 'l4-intro', hud: ALL_HUD, enter: closeAll,
            lines: say('fin',
                'Level 4: tax. Income is taxed in bands, and only the money inside a band pays that band’s rate.',
                'Rent counts too. Let us open your tax picture.'),
        },
        phoneApp('l4-tax', 'tax', say('fin', 'New app: Tax. Your bands, your bill and your real rate.'), 'Open the Tax app'),
        phoneButton('l4-office', 'tax', 'phone-open-tax', 'tax', say('fin', 'For the full breakdown, open the tax office.'), 'Tap "Open the tax office"'),
        ...askInPanel('l4-slabs', 'tax', 'tax-slabs-question', 'l4_slabs',
            say('fin', 'Ask me how the bands work. It is the one idea this level rests on.'),
            'Tap the question about the bands'),
        newGig('l4-gigs', 'job_property_helper', say('fin',
            'Two new gigs: Property Assistant (collect rent door to door, then do the owner’s tax) and Event Photographer.',
            'Both send you around the city.')),
        objectives('fin', 'Your Level 4 list: understand the bands, buy a second property, and put it on rent.'),
        finish,
    ],

    // ---------------- Level 5: investing ----------------
    5: [
        {
            id: 'l5-intro', hud: ALL_HUD, enter: closeAll,
            lines: say('milo',
                'Milo here. Level 5 is investing: index funds, commodities, and the tax on profits.',
                'Prices move every day. News changes the odds, not the result. Come and see the market.'),
        },
        walkTo('l5-market', 'stock_market', 'the Stock Market', 'stock_market', []),
        {
            id: 'l5-market-talk', hud: ALL_HUD, overlays: ['stock_market'],
            lines: say('milo', 'Start with an index fund: one buy, a whole slice of the market. Then try a commodity.'),
        },
        newGig('l5-gigs', 'job_market_vendor', say('milo',
            'A new gig: Market Vendor. Trade crates for three days on the news.',
            'It runs at the Sunday Market. Here is the way.')),
        walkNear('l5-sunday', 'market', 'the Sunday Market', say('milo', 'Follow the light to the Sunday Market.')),
        objectives('milo', 'Your Level 5 list: buy an index fund and a commodity, and learn about capital gains tax.'),
        finish,
    ],

    // ---------------- Level 6: SIP ----------------
    6: [
        {
            id: 'l6-intro', hud: ALL_HUD, enter: closeAll,
            lines: say('milo',
                'Level 6: the SIP. A fixed amount every month, whatever the price.',
                'It buys more when prices are low and less when they are high. Let me show you.'),
        },
        {
            id: 'l6-sip', hud: ALL_HUD, enter: closeAll,
            lines: say('milo', 'SIP has its own button down here now.'),
            spotlight: 'bar-sip', overlays: ['sip'], prompt: 'Tap SIP', done: () => overlayIs('sip'),
        },
        ...askInPanel('l6-calc', 'sip', 'sip-calc-question', 'l6_sip_calc',
            say('milo', 'Ask me why the long horizon pulls so far ahead. Compounding is the whole trick.'),
            'Tap the question about the long horizon'),
        newGig('l6-gigs', 'job_cafe_pricing', say('milo',
            'A new gig: Café Manager. Six months of buying beans at moving prices.',
            'Steady buying against guessing the dip. It runs at the Café.')),
        walkNear('l6-cafe', 'cafe', 'the Café', say('milo', 'Follow the light to the Café.')),
        objectives('milo', 'Your Level 6 list: buy an equity and a debt fund, use the calculator, and start a SIP.'),
        finish,
    ],

    // ---------------- Level 7: diversification ----------------
    7: [
        {
            id: 'l7-intro', hud: ALL_HUD, enter: closeAll,
            lines: say('fin',
                'Level 7: putting it all together. Spread your money so one bad day cannot sink you.',
                'Let us look at what you hold.'),
        },
        phoneApp('l7-advisor', 'advisor', say('fin', 'New app: Advisor. Feedback on the decisions you actually made.'), 'Open the Advisor app'),
        phoneButton('l7-portfolio', 'stocks', 'phone-open-portfolio', 'portfolio',
            say('fin', 'Your full portfolio opens from the Market app. Tap it to see how spread out you are.'),
            'Open Market, then tap "Full portfolio"'),
        newGig('l7-gigs', 'job_dropship', say('fin',
            'A new gig: Drop-Shipping Store. Spread stock across product lines, take a shock, then rebalance.',
            'It runs right here on your phone.')),
        objectives('fin', 'Your Level 7 list: hold four kinds of asset, read the crypto warning, and rebalance.'),
        finish,
    ],
};

/** The guide for a level, if it has one. */
export const guideFor = (level: number): TutorialStep[] | null => LEVEL_GUIDES[level] ?? null;
