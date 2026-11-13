/**
 * The monthly quiz at the Quiz Hall.
 *
 * Once per in-game calendar month, from Level 1 on. Five questions drawn from
 * the bank for the player's current level: the same topics as the level quiz
 * that gates the *next* level (at Level 1, the Level 1 -> 2 quiz), but never
 * the same questions, so it is revision rather than a leak of the answer key.
 *
 * Thirty questions per level (1-8 here, 9-30 in monthlyquiz-extra.ts): six
 * quizzes of five without a repeat. The API deals them in that order per player.
 *
 * Rewards are diamonds (gems): 2 per correct answer per level, so a Level 3
 * player earns 6 a question, plus 30% on top for a perfect five. No hearts.
 */

import type { LevelQuizQuestion } from './levelquiz';
import { MONTHLY_QUIZ_EXTRA } from './monthlyquiz-extra';

export const MONTHLY_QUIZ_QUESTIONS = 5;
export const MONTHLY_QUIZ_MIN_LEVEL = 1;
export const MONTHLY_QUIZ_MAX_LEVEL = 7;
/** Extra share of the diamonds earned for getting all five right. */
export const MONTHLY_QUIZ_PERFECT_BONUS = 0.3;

/** The bank used at a finance level: Level 8 (the terminal rank) revises Level 7. */
export function monthlyQuizLevel(financeLevel: number): number {
    return Math.min(MONTHLY_QUIZ_MAX_LEVEL, financeLevel);
}

/** Diamonds per correct answer: Lv1 2, Lv2 4 ... Lv7 14. */
export function monthlyQuizGemsPerCorrect(financeLevel: number): number {
    return 2 * monthlyQuizLevel(financeLevel);
}

export function monthlyQuizReward(financeLevel: number, correct: number, total: number) {
    const base = correct * monthlyQuizGemsPerCorrect(financeLevel);
    const bonus = total > 0 && correct === total ? Math.round(base * MONTHLY_QUIZ_PERFECT_BONUS) : 0;
    return { base, bonus, total: base + bonus };
}

const CORE: Record<number, LevelQuizQuestion[]> = {
    1: [
        {
            id: 'm1_1',
            question: 'Your savings account pays 4% a year. Roughly how much interest does 1,000 earn in a year?',
            options: ['4', '40', '400', 'Nothing until you withdraw it'],
            correctIndex: 1,
            explanation: '4% of 1,000 is 40 a year, credited a little at a time rather than all at once.',
        },
        {
            id: 'm1_2',
            question: 'You have 2,000 in your pocket and nothing planned for it. What is the cost of leaving it there?',
            options: [
                'None, cash is the safest place',
                'The interest it could have earned in savings',
                'A monthly fee from the bank',
                'Tax on unused cash',
            ],
            correctIndex: 1,
            explanation: 'Cash earns nothing. The interest you skip is a real, if invisible, cost.',
        },
        {
            id: 'm1_3',
            question: 'Two friends save the same amount at the same rate. One starts five years earlier. Who ends up with more?',
            options: [
                'They end up equal',
                'The one who started earlier, by more than five years of deposits',
                'The one who started later, because rates rise',
                'It depends only on luck',
            ],
            correctIndex: 1,
            explanation: 'Early money has longer to compound. The head start keeps growing, not just the deposits.',
        },
        {
            id: 'm1_4',
            question: 'What is an emergency fund for?',
            options: [
                'Buying shares when prices dip',
                'Covering surprise costs like repairs or a lost income',
                'Paying for holidays',
                'Earning the highest return',
            ],
            correctIndex: 1,
            explanation: 'It is a cushion. It needs to be safe and reachable, which is why it lives in savings.',
        },
        {
            id: 'm1_5',
            question: 'Interest on your savings is calculated on:',
            options: [
                'Only the money you first deposited',
                'Your current balance, including interest already added',
                'Your salary',
                'The bank\'s profits',
            ],
            correctIndex: 1,
            explanation: 'Because past interest joins the balance, it earns interest too. That is compounding.',
        },
        {
            id: 'm1_6',
            question: 'Why is a savings account not the best place for money you will not touch for 20 years?',
            options: [
                'It is unsafe',
                'Its rate is low; other options can grow faster over long periods',
                'Banks close accounts after 10 years',
                'You cannot withdraw from it',
            ],
            correctIndex: 1,
            explanation: 'Savings is built for access, not growth. Long-horizon money can afford to aim higher.',
        },
        {
            id: 'm1_7',
            question: 'You move 3,000 from cash into savings. What happens to your total money right away?',
            options: [
                'It goes up by the interest rate',
                'It stays the same; it just starts earning interest',
                'It goes down by a transfer fee',
                'It doubles',
            ],
            correctIndex: 1,
            explanation: 'Moving money does not create money. The difference is that it now earns while it waits.',
        },
        {
            id: 'm1_8',
            question: 'Halving your savings balance does what to the interest you earn?',
            options: ['Doubles it', 'Roughly halves it', 'Leaves it the same', 'Stops it completely'],
            correctIndex: 1,
            explanation: 'Interest is a percentage of the balance. Half the balance, roughly half the interest.',
        },
    ],
    2: [
        {
            id: 'm2_1',
            question: 'What is the "maturity date" of a fixed deposit?',
            options: [
                'The day you open it',
                'The day the agreed term ends and you get the full amount back',
                'The day interest is first added',
                'The day the rate changes',
            ],
            correctIndex: 1,
            explanation: 'Maturity is the end of the tenure. Wait until then and you get everything promised.',
        },
        {
            id: 'm2_2',
            question: 'A bank offers 3.5% on savings and 6.5% on a 12-month FD. What are you giving up for the extra 3%?',
            options: [
                'Safety of your principal',
                'The ability to take the money out whenever you want',
                'Interest on the first month',
                'Nothing at all',
            ],
            correctIndex: 1,
            explanation: 'The higher rate is payment for locking the money away. Access is the price.',
        },
        {
            id: 'm2_3',
            question: 'You break a deposit early after earning 200 interest. With a 25% penalty on interest earned, what do you lose?',
            options: ['Nothing', '50', '200', 'Your whole deposit'],
            correctIndex: 1,
            explanation: 'A quarter of 200 is 50. The principal comes back in full; the penalty comes out of the growth.',
        },
        {
            id: 'm2_4',
            question: 'Which is the best candidate for a 24-month fixed deposit?',
            options: [
                'Next month\'s rent',
                'Money saved for something two years away',
                'Your emergency fund',
                'Cash for groceries',
            ],
            correctIndex: 1,
            explanation: 'Match the lock to when you need the money. Money due in two years fits a two-year term.',
        },
        {
            id: 'm2_5',
            question: 'Generally, a longer fixed-deposit term comes with:',
            options: ['A lower rate', 'A higher rate', 'No interest', 'A variable rate'],
            correctIndex: 1,
            explanation: 'The longer you commit, the more the bank is willing to pay.',
        },
        {
            id: 'm2_6',
            question: 'What is the "principal" of a fixed deposit?',
            options: [
                'The interest you earn',
                'The amount you put in',
                'The penalty for breaking it',
                'The bank manager',
            ],
            correctIndex: 1,
            explanation: 'Principal is your starting sum. Interest is what grows on top of it.',
        },
        {
            id: 'm2_7',
            question: 'Why might someone split savings into several smaller FDs instead of one big one?',
            options: [
                'Small FDs pay more interest',
                'If they need some money early, they only break one, not all of it',
                'Banks require it',
                'To avoid tax completely',
            ],
            correctIndex: 1,
            explanation: 'Splitting keeps flexibility: an early need costs the penalty on one deposit, not on everything.',
        },
        {
            id: 'm2_8',
            question: 'Can the value of a fixed deposit fall because the stock market crashes?',
            options: [
                'Yes, it moves with shares',
                'No, the rate and maturity amount are fixed when you open it',
                'Only for long terms',
                'Only if you check it often',
            ],
            correctIndex: 1,
            explanation: 'An FD is not linked to the market. That certainty is what it sells.',
        },
    ],
    3: [
        {
            id: 'm3_1',
            question: 'Over a loan\'s life, the share of each EMI that pays off principal:',
            options: ['Shrinks', 'Grows', 'Stays exactly the same', 'Is always zero'],
            correctIndex: 1,
            explanation: 'As the balance falls, less interest is due, so more of the same EMI chips away at principal.',
        },
        {
            id: 'm3_2',
            question: 'Which loan usually has the lowest interest rate?',
            options: ['Credit card balance', 'Personal loan', 'Home loan', 'They are all the same'],
            correctIndex: 2,
            explanation: 'A home loan is secured by the house, so the bank takes less risk and charges less.',
        },
        {
            id: 'm3_3',
            question: 'You only pay the minimum due on your credit card each month. What happens?',
            options: [
                'The card stays free',
                'Interest builds on the remaining balance at a high rate',
                'The bank forgives the rest',
                'Your limit doubles',
            ],
            correctIndex: 1,
            explanation: 'The minimum keeps you out of default, not out of interest. The rest grows at the card\'s steep rate.',
        },
        {
            id: 'm3_4',
            question: 'A bank refuses a loan because the EMI would be more than half your income. Why?',
            options: [
                'Banks dislike large loans',
                'Too much of your income would go to repayments, leaving little for life and surprises',
                'Your income is taxed',
                'It is a random rule',
            ],
            correctIndex: 1,
            explanation: 'Affordability limits protect you as well as the bank: a bad month should not mean a missed EMI.',
        },
        {
            id: 'm3_5',
            question: 'Same loan amount and tenure, but a higher interest rate. The EMI will be:',
            options: ['Lower', 'Higher', 'The same', 'Zero'],
            correctIndex: 1,
            explanation: 'More interest each month means a bigger fixed payment to clear the loan in the same time.',
        },
        {
            id: 'm3_6',
            question: 'What does a down payment do?',
            options: [
                'Pays the bank\'s fees',
                'Covers part of the price yourself, so you borrow less',
                'Increases your interest rate',
                'Replaces the EMI',
            ],
            correctIndex: 1,
            explanation: 'Every unit you pay upfront is a unit you do not pay interest on for years.',
        },
        {
            id: 'm3_7',
            question: 'Shortening a loan from 20 years to 10 years (same rate) means:',
            options: [
                'Higher EMI, much less total interest',
                'Lower EMI, more total interest',
                'Same EMI, same interest',
                'No interest at all',
            ],
            correctIndex: 0,
            explanation: 'A shorter loan hurts more each month but costs far less overall.',
        },
        {
            id: 'm3_8',
            question: 'Missing an EMI usually leads to:',
            options: [
                'Nothing, it is skipped',
                'Penalties and damage to your credit record',
                'A lower interest rate',
                'The loan being cancelled',
            ],
            correctIndex: 1,
            explanation: 'A missed payment costs money and makes future borrowing harder and dearer.',
        },
    ],
    4: [
        {
            id: 'm4_1',
            question: 'Income up to 300,000 is taxed at 0% and the next band at 5%. You earn 400,000. How much is taxed at 5%?',
            options: ['400,000', '100,000', '300,000', 'None of it'],
            correctIndex: 1,
            explanation: 'Only the slice above 300,000, which is 100,000, sits in the 5% band.',
        },
        {
            id: 'm4_2',
            question: 'Can a pay rise ever leave you with less money after tax?',
            options: [
                'Yes, if it pushes you into a higher band',
                'No, only the extra income is taxed at the higher rate',
                'Yes, always',
                'Only for rental income',
            ],
            correctIndex: 1,
            explanation: 'Bands are slices. The higher rate only touches the new money, so you always keep more.',
        },
        {
            id: 'm4_3',
            question: 'Your top tax band is 20% but your effective rate is 9%. Why the gap?',
            options: [
                'A mistake in the calculation',
                'Lower slices of your income were taxed at lower rates',
                'Effective rate ignores salary',
                'Rent is untaxed',
            ],
            correctIndex: 1,
            explanation: 'The effective rate averages all the bands you pass through, so it sits below your top rate.',
        },
        {
            id: 'm4_4',
            question: 'You earn 1,000 a month in rent. Which figure should you plan your budget around?',
            options: [
                'The full 1,000',
                'What is left after tax and costs like maintenance',
                'Double the rent',
                'Zero',
            ],
            correctIndex: 1,
            explanation: 'Rent is taxable income and properties cost money to keep. Plan with the net figure.',
        },
        {
            id: 'm4_5',
            question: 'A rented property sits empty for two months a year. This is called:',
            options: ['Appreciation', 'Vacancy', 'Equity', 'A dividend'],
            correctIndex: 1,
            explanation: 'Vacancy is the gap between tenants, and it eats into the rent you actually collect.',
        },
        {
            id: 'm4_6',
            question: 'Buying your own home to live in mainly saves you:',
            options: ['Income tax', 'Rent', 'Interest', 'Insurance'],
            correctIndex: 1,
            explanation: 'Living in a home you own replaces the rent you would otherwise pay each month.',
        },
        {
            id: 'm4_7',
            question: 'Gross salary is 50,000 and tax is 5,000. Your take-home pay is:',
            options: ['55,000', '45,000', '50,000', '5,000'],
            correctIndex: 1,
            explanation: 'Take-home is gross minus tax. That is the number that actually arrives.',
        },
        {
            id: 'm4_8',
            question: 'Adding rental income on top of your salary means:',
            options: [
                'Your salary is no longer taxed',
                'Your total taxable income rises, and some of it may hit a higher band',
                'Rent replaces salary tax',
                'Nothing changes',
            ],
            correctIndex: 1,
            explanation: 'Income is taxed together. Rent stacks on top of salary, so it fills the higher bands first.',
        },
    ],
    5: [
        {
            id: 'm5_1',
            question: 'An index fund tracking 500 companies drops 1% when one of them goes bust. Why so little?',
            options: [
                'The fund is insured',
                'That company was only a tiny slice of the whole fund',
                'Index funds cannot fall',
                'The government covers losses',
            ],
            correctIndex: 1,
            explanation: 'Spreading across hundreds of companies means one failure barely registers.',
        },
        {
            id: 'm5_2',
            question: 'A mutual fund charges a 2% yearly fee and returns 8% before fees. What do you actually get?',
            options: ['8%', 'About 6%', '10%', '2%'],
            correctIndex: 1,
            explanation: 'Fees come out every year, win or lose. Over decades that gap compounds into a lot.',
        },
        {
            id: 'm5_3',
            question: 'Gold earns no profits or interest. Why might it still belong in a portfolio?',
            options: [
                'It always rises',
                'It often moves differently from shares, smoothing the ride',
                'It pays a dividend',
                'It is tax-free',
            ],
            correctIndex: 1,
            explanation: 'Its value is in disagreeing with your other holdings when markets wobble.',
        },
        {
            id: 'm5_4',
            question: 'When do you pay capital gains tax on a fund?',
            options: [
                'Every day the price rises',
                'When you sell it for more than you paid',
                'When you buy it',
                'Never',
            ],
            correctIndex: 1,
            explanation: 'Gains are taxed when realised, which means when you sell at a profit.',
        },
        {
            id: 'm5_5',
            question: 'Holding an investment for longer than a year often means:',
            options: [
                'A higher tax rate on the gain',
                'A lower long-term capital gains rate',
                'No gain is possible',
                'You must sell',
            ],
            correctIndex: 1,
            explanation: 'Patience is rewarded: long-term gains are usually taxed more gently than short-term ones.',
        },
        {
            id: 'm5_6',
            question: 'Who chooses what an index fund holds?',
            options: [
                'A star fund manager',
                'The index rules: it simply copies the market',
                'You pick each company',
                'The government',
            ],
            correctIndex: 1,
            explanation: 'No one is guessing. That is why index funds are cheap to run.',
        },
        {
            id: 'm5_7',
            question: 'Your fund drops 15% in a bad month, but you do not sell. Have you lost money for tax purposes?',
            options: [
                'Yes, the loss is locked in',
                'No, it is only a paper loss until you sell',
                'Yes, and you owe tax',
                'Only if the fund closes',
            ],
            correctIndex: 1,
            explanation: 'Like a paper gain, a paper loss only becomes real when you sell.',
        },
        {
            id: 'm5_8',
            question: 'Which is the safer first investment for a beginner?',
            options: [
                'All your money in one exciting company',
                'A broad fund spread across many companies',
                'A loan to buy shares',
                'Whatever rose most last week',
            ],
            correctIndex: 1,
            explanation: 'A broad fund means you do not need to be right about any single company.',
        },
    ],
    6: [
        {
            id: 'm6_1',
            question: 'A company you own shares in doubles its profits. What tends to happen to your shares?',
            options: [
                'Nothing, profits go to lenders',
                'Their value tends to rise, because you own part of the business',
                'They are converted to bonds',
                'They pay a fixed interest',
            ],
            correctIndex: 1,
            explanation: 'As an owner you share in the upside, and in the downside too.',
        },
        {
            id: 'm6_2',
            question: 'A company runs into trouble. Who gets paid back first?',
            options: ['Shareholders', 'Lenders holding its debt', 'Customers', 'Nobody'],
            correctIndex: 1,
            explanation: 'Debt holders stand ahead of shareholders in the queue. That is why debt is steadier.',
        },
        {
            id: 'm6_3',
            question: 'Which usually swings more in price over a year?',
            options: ['A government bond', 'Shares in a single company', 'A fixed deposit', 'A savings account'],
            correctIndex: 1,
            explanation: 'Higher potential return comes with a wider range of outcomes, including bad ones.',
        },
        {
            id: 'm6_4',
            question: 'Your SIP buys 1,000 worth of a fund every month. The price halves. What happens next month?',
            options: [
                'The SIP stops',
                'The same 1,000 buys twice as many units',
                'You buy half as many units',
                'You must add more money',
            ],
            correctIndex: 1,
            explanation: 'Low prices mean more units for the same amount. Averaging works for you automatically.',
        },
        {
            id: 'm6_5',
            question: 'Why do many people prefer a SIP to investing everything at once?',
            options: [
                'It guarantees profit',
                'It removes the need to guess the perfect moment to buy',
                'It avoids all fees',
                'It is tax-free',
            ],
            correctIndex: 1,
            explanation: 'Investing a steady amount on a schedule takes timing, and emotion, out of the decision.',
        },
        {
            id: 'm6_6',
            question: 'A friend offers 30% a year, "totally safe". What is the sensible reaction?',
            options: [
                'Invest everything',
                'Be very sceptical: high return with no risk is a warning sign',
                'Borrow to invest more',
                'Ask for 40%',
            ],
            correctIndex: 1,
            explanation: 'Return and risk travel together. A promise that separates them is leaving something out.',
        },
        {
            id: 'm6_7',
            question: 'You run the same SIP for 10 years instead of 5. Your final amount is likely:',
            options: [
                'Exactly double',
                'More than double, because returns compound on earlier returns',
                'Less than double',
                'The same',
            ],
            correctIndex: 1,
            explanation: 'Contributions double, but compounding has longer to work, so the result grows faster.',
        },
        {
            id: 'm6_8',
            question: 'A bond pays a fixed amount each year. It is an example of:',
            options: ['Equity', 'Debt', 'A commodity', 'Crypto'],
            correctIndex: 1,
            explanation: 'Lending money for a fixed return is debt. Owning a piece of a business is equity.',
        },
    ],
    7: [
        {
            id: 'm7_1',
            question: 'Your plan is 60% equity, 40% debt. After a strong year it is 75% / 25%. What has happened?',
            options: [
                'Nothing important',
                'Your portfolio has drifted and is now riskier than you planned',
                'You lost money',
                'Your debt holdings disappeared',
            ],
            correctIndex: 1,
            explanation: 'The winners grew into a bigger share. You took on more risk without choosing to.',
        },
        {
            id: 'm7_2',
            question: 'To rebalance a portfolio that drifted to 75% equity from a 60% target, you would:',
            options: [
                'Buy more equity',
                'Sell some equity and buy more of the other assets',
                'Sell everything',
                'Do nothing',
            ],
            correctIndex: 1,
            explanation: 'Trim what grew, top up what lagged, and you are back on plan.',
        },
        {
            id: 'm7_3',
            question: 'Which mix is most diversified?',
            options: [
                'Five tech companies',
                'Equity funds, bonds, gold and some cash',
                'All in one crypto coin',
                'Two banks\' shares',
            ],
            correctIndex: 1,
            explanation: 'Diversification means holding things that behave differently, not just more of the same.',
        },
        {
            id: 'm7_4',
            question: 'What usually matters most for a portfolio\'s long-term results?',
            options: [
                'Picking the single best stock',
                'How the money is split across asset types',
                'Checking prices every day',
                'The colour of the app',
            ],
            correctIndex: 1,
            explanation: 'Asset allocation drives most of the outcome. Individual picks matter far less.',
        },
        {
            id: 'm7_5',
            question: 'How much of your money should go into crypto?',
            options: [
                'All of it, for the highest return',
                'Only an amount you could lose entirely without derailing your plans',
                'Your emergency fund',
                'Borrowed money',
            ],
            correctIndex: 1,
            explanation: 'Nothing underneath crypto supports its price. Size it so a total loss would not hurt your plans.',
        },
        {
            id: 'm7_6',
            question: 'Why does rebalancing often feel uncomfortable?',
            options: [
                'It has high fees',
                'It means selling what is doing well and buying what is lagging',
                'It is illegal',
                'It takes years',
            ],
            correctIndex: 1,
            explanation: 'It goes against the instinct to chase winners, which is exactly why it helps.',
        },
        {
            id: 'm7_7',
            question: 'Two of your holdings always rise and fall together. Holding both gives you:',
            options: [
                'Lots of diversification',
                'Very little extra diversification',
                'Guaranteed profit',
                'Lower fees',
            ],
            correctIndex: 1,
            explanation: 'If they move in lockstep, the second one is mostly more of the same bet.',
        },
        {
            id: 'm7_8',
            question: 'As you get closer to needing your money, it usually makes sense to:',
            options: [
                'Take more risk to catch up',
                'Shift gradually towards steadier assets',
                'Move everything to crypto',
                'Stop tracking it',
            ],
            correctIndex: 1,
            explanation: 'Less time to recover from a fall means less room for big swings.',
        },
    ],
};

/** All thirty questions per level. */
export const MONTHLY_QUIZ_BANK: Record<number, LevelQuizQuestion[]> = Object.fromEntries(
    Object.entries(CORE).map(([level, core]) => [level, [...core, ...(MONTHLY_QUIZ_EXTRA[Number(level)] ?? [])]]),
);

/** Quizzes per level before any question repeats. */
export const MONTHLY_QUIZ_SETS = 6;
