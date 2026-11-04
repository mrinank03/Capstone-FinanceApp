/**
 * Last-resort learning topics.
 *
 * Learn had no floor at all: when generation failed the route returned
 * topics: [] and told the player the AI was unavailable, which is a dead panel
 * dressed up as a message. Every topic here opens with a situation, not a
 * definition, because that is the teaching rule the whole curriculum follows.
 */

import type { GeneratedLearnTopic } from '../interface';

type StaticTopic = Omit<GeneratedLearnTopic, 'id'>;

export const STATIC_LEARN_TOPICS: StaticTopic[] = [
    {
        title: 'Where your money goes',
        description: 'Track a month of coins and find the leak before you try to plug it.',
        category: 'basics',
        difficulty: 'beginner',
        unlockLevel: 1,
        content: [
            { type: 'text', title: 'The situation', content: 'You earned 2000 coins this month and you have 60 left. Nothing felt expensive. So where did 1940 coins go?' },
            { type: 'example', title: 'Write it down', content: 'Rent 900. Food 500. Fuel 240. Small things 300. The small things are almost a third of the rent, and they are the part nobody remembers.' },
            { type: 'tip', content: 'Track for one month before you change anything. You cannot cut a cost you have not found.' },
        ],
    },
    {
        title: 'Money in a pocket earns nothing',
        description: 'The same coins, in two places, one year apart.',
        category: 'basics',
        difficulty: 'beginner',
        unlockLevel: 1,
        content: [
            { type: 'text', title: 'The situation', content: 'You have 10000 coins. You can leave them as cash or move them into savings at 6% a year.' },
            { type: 'example', title: 'A year later', content: 'Cash: 10000 coins. Savings: 10600 coins. You did nothing different -- the 600 is the price of the pocket.' },
            { type: 'tip', content: 'Keep only what you will spend this month as cash. The rest should be somewhere it earns.' },
            { type: 'warning', content: 'Savings is not free money. It is slow. It will not beat a bad spending habit.' },
        ],
    },
    {
        title: 'The fund you hope never to use',
        description: 'Why the emergency fund is measured in months of expenses, not coins.',
        category: 'risk',
        difficulty: 'beginner',
        unlockLevel: 2,
        content: [
            { type: 'text', title: 'The situation', content: 'Your income stops for two months. Rent does not stop. Food does not stop. How long can you last?' },
            { type: 'example', title: 'Sizing it', content: 'If you spend 1600 coins a month, three months is 4800 coins. That is the target -- not a round number you picked.' },
            { type: 'tip', content: 'Build it before you invest. Without it, a bad month forces you to sell an investment at exactly the wrong time.' },
            { type: 'warning', content: 'An emergency fund kept in a risky asset is not an emergency fund. It has to be there on the day you need it.' },
        ],
    },
    {
        title: 'Everything in one place',
        description: 'What concentration actually costs, with numbers.',
        category: 'risk',
        difficulty: 'intermediate',
        unlockLevel: 4,
        content: [
            { type: 'text', title: 'The situation', content: 'You put all 20000 coins into one company because it went up last month.' },
            { type: 'example', title: 'The bad week', content: 'It falls 40%. You have 12000 coins. Spread across five holdings, one falling 40% costs you 1600, not 8000.' },
            { type: 'tip', content: 'Diversifying does not raise your return. It caps how much a single mistake can cost you.' },
            { type: 'warning', content: 'Five assets that all move together are not five assets. Check what they have in common.' },
        ],
    },
    {
        title: 'Buying the same amount every month',
        description: 'Why a falling market is the part of a SIP that does the work.',
        category: 'investing',
        difficulty: 'intermediate',
        unlockLevel: 5,
        content: [
            { type: 'text', title: 'The situation', content: 'You invest 1000 coins on the first of every month, whatever the price is.' },
            { type: 'example', title: 'Three months', content: 'Price 100: you buy 10 units. Price 50: you buy 20. Price 100: you buy 10. You own 40 units having paid 3000 -- an average of 75, below the average price of 83.' },
            { type: 'tip', content: 'The cheap months are what pull the average down. Stopping when prices fall throws away the mechanism.' },
        ],
    },
    {
        title: 'Reading a price, not a story',
        description: 'What a candle tells you and what it does not.',
        category: 'market',
        difficulty: 'intermediate',
        unlockLevel: 5,
        content: [
            { type: 'text', title: 'The situation', content: 'An asset opened at 100, touched 130, dropped to 95, and closed at 105. One green candle.' },
            { type: 'example', title: 'What it hides', content: 'The candle says up 5. It does not say that anyone who bought at 130 is down 19% by the close.' },
            { type: 'tip', content: 'The range matters as much as the direction. A wide candle is a warning about how much it moves, not a signal.' },
            { type: 'warning', content: 'One candle is not a trend, and a trend is not a promise.' },
        ],
    },
    {
        title: 'The cost of borrowing',
        description: 'What an interest rate means once you multiply it out.',
        category: 'basics',
        difficulty: 'intermediate',
        unlockLevel: 6,
        content: [
            { type: 'text', title: 'The situation', content: 'You borrow 50000 coins at 12% a year to buy something now instead of in a year.' },
            { type: 'example', title: 'The price of now', content: 'The first year costs 6000 coins in interest. That is what waiting would have saved you.' },
            { type: 'tip', content: 'Compare the rate you pay against the rate you earn. Borrowing at 12% to invest at 6% loses money with certainty.' },
            { type: 'warning', content: 'A credit card at 36% grows faster than almost any investment returns. Clear it first, always.' },
        ],
    },
    {
        title: 'Buying and selling without losing to the spread',
        description: 'Why trading in and out costs more than it looks.',
        category: 'trading',
        difficulty: 'intermediate',
        unlockLevel: 6,
        content: [
            { type: 'text', title: 'The situation', content: 'You buy an asset and sell it the same day for the same price. You have less money than you started with.' },
            { type: 'example', title: 'Where it went', content: 'Every round trip costs something. Twenty round trips at even a small cost each is a real hole, and none of it depended on being right.' },
            { type: 'tip', content: 'Fewer, better-reasoned trades beat many quick ones, because the cost is charged per trade and not per good idea.' },
        ],
    },
];
