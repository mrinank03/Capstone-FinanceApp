/**
 * Last-resort quiz questions.
 *
 * These used to live in apps/api/src/routes/quiz.ts as four hardcoded easy
 * questions, served to every player regardless of age -- the function took an
 * ageBracket and ignored it. Content belongs beside the generator that stands
 * in for the model, not in a route handler.
 */

import type { AgeBracket } from '@fincraft/shared';
import type { GeneratedQuizQuestion } from '../interface';

type StaticQuestion = Omit<GeneratedQuizQuestion, 'id'>;

export const STATIC_QUIZ_BANK: Record<AgeBracket, StaticQuestion[]> = {
    '8-11': [
        {
            question: 'What is saving money?',
            options: ['Spending it all at once', 'Keeping some for later', 'Giving it away', 'Hiding it forever'],
            correctIndex: 1,
            explanation: 'Saving means keeping money aside so you can use it later, for something you want or for a surprise.',
            category: 'saving',
            difficulty: 'easy',
        },
        {
            question: 'You get 100 coins of pocket money. What is a want, not a need?',
            options: ['Lunch at school', 'A new toy', 'A warm coat in winter', 'Your bus fare'],
            correctIndex: 1,
            explanation: 'A need is something you must have. A want is something nice to have. Toys are fun, but you can live without one.',
            category: 'spending',
            difficulty: 'easy',
        },
        {
            question: 'What is a budget?',
            options: ['A kind of wallet', 'A plan for your money', 'A shop', 'A type of coin'],
            correctIndex: 1,
            explanation: 'A budget is a plan: how much comes in, how much goes out, and how much is left.',
            category: 'budgeting',
            difficulty: 'easy',
        },
        {
            question: 'You want a game that costs 500 coins and you save 100 a week. How long until you can buy it?',
            options: ['1 week', '3 weeks', '5 weeks', '10 weeks'],
            correctIndex: 2,
            explanation: '500 divided by 100 is 5. Saving a little every week adds up faster than it feels.',
            category: 'saving',
            difficulty: 'medium',
        },
        {
            question: 'Why is it good to save money?',
            options: ['To buy things later', 'For emergencies', 'To reach a goal', 'All of these'],
            correctIndex: 3,
            explanation: 'Saving does all three at once: it pays for later plans, it covers surprises, and it gets you to a goal.',
            category: 'saving',
            difficulty: 'easy',
        },
        {
            question: 'Your friend says you should spend all your coins now. What is the risk?',
            options: ['Nothing, coins are for spending', 'You will have none if something breaks', 'You will get more coins anyway', 'Shops will close'],
            correctIndex: 1,
            explanation: 'Spending everything leaves nothing for a surprise, like needing to replace something that broke.',
            category: 'spending',
            difficulty: 'medium',
        },
    ],
    '12-14': [
        {
            question: 'What is a budget?',
            options: ['A type of wallet', 'A plan for spending and saving', 'A kind of loan', 'A shop discount'],
            correctIndex: 1,
            explanation: 'A budget tracks what comes in and what goes out, so you know what is actually left to spend.',
            category: 'budgeting',
            difficulty: 'easy',
        },
        {
            question: 'You earn 2000 coins a month and spend 1800. What is your savings rate?',
            options: ['10%', '18%', '20%', '90%'],
            correctIndex: 0,
            explanation: 'You keep 200 out of 2000, which is 10%. Savings rate is what you keep divided by what you earn.',
            category: 'saving',
            difficulty: 'medium',
        },
        {
            question: 'Which is the smartest way to spend?',
            options: ['Buy whatever looks cool immediately', 'Compare needs and wants first', 'Always buy the most expensive option', 'Never save, just spend'],
            correctIndex: 1,
            explanation: 'Separating needs from wants before you buy is what stops money leaking on things you forget about a week later.',
            category: 'spending',
            difficulty: 'medium',
        },
        {
            question: 'Why does keeping money in a savings account beat keeping it in your pocket?',
            options: ['It looks tidier', 'It earns interest', 'It is harder to count', 'It is worth more coins'],
            correctIndex: 1,
            explanation: 'Money in a pocket earns nothing. In a savings account it earns interest, so it grows while you do nothing.',
            category: 'saving',
            difficulty: 'medium',
        },
        {
            question: 'An emergency fund is money set aside for what?',
            options: ['A planned holiday', 'Unexpected costs', 'Buying shares', 'Paying school fees'],
            correctIndex: 1,
            explanation: 'An emergency fund covers the thing you did not plan for, so a surprise does not force you to sell an investment.',
            category: 'saving',
            difficulty: 'medium',
        },
        {
            question: 'You put every coin you have into one company. What is the danger?',
            options: ['You pay more tax', 'One bad month wipes you out', 'You earn less interest', 'There is no danger'],
            correctIndex: 1,
            explanation: 'Everything in one place means one bad result takes everything. Spreading money out is what limits the damage.',
            category: 'investing',
            difficulty: 'hard',
        },
    ],
    '15-17': [
        {
            question: 'You earn 5000 coins a month and want a 20% savings rate. How much do you save?',
            options: ['200 coins', '500 coins', '1000 coins', '2000 coins'],
            correctIndex: 2,
            explanation: '20% of 5000 is 1000. Setting the number before you spend is what makes the rate hold.',
            category: 'saving',
            difficulty: 'medium',
        },
        {
            question: 'What does diversification actually protect you from?',
            options: ['Paying tax', 'One asset falling hard', 'Inflation', 'Bank fees'],
            correctIndex: 1,
            explanation: 'Diversification does not raise your return. It limits how much a single bad result can cost you.',
            category: 'investing',
            difficulty: 'medium',
        },
        {
            question: 'A fixed deposit pays a guaranteed 6% a year. A share might return 12% or lose 20%. What is the real difference?',
            options: ['The FD is always better', 'The share is always better', 'The FD trades return for certainty', 'They are the same'],
            correctIndex: 2,
            explanation: 'The FD gives up upside to remove uncertainty. Which is right depends on when you need the money.',
            category: 'investing',
            difficulty: 'hard',
        },
        {
            question: 'What is opportunity cost?',
            options: ['A bank charge', 'What you give up by choosing one option', 'The price of a share', 'Tax on profit'],
            correctIndex: 1,
            explanation: 'Every coin spent on one thing is a coin not available for another. That forgone option is the real cost.',
            category: 'budgeting',
            difficulty: 'medium',
        },
        {
            question: 'You have a 3-month emergency fund and 10000 coins spare. What is usually the better next step?',
            options: ['Spend it, you are covered', 'Invest it for the long term', 'Add it to the emergency fund', 'Keep it as cash'],
            correctIndex: 1,
            explanation: 'Once the emergency fund is full, extra cash sitting idle loses value. That is the money that should be working.',
            category: 'investing',
            difficulty: 'hard',
        },
        {
            question: 'Why does a budget fail most often?',
            options: ['The maths is wrong', 'It ignores irregular costs', 'It is written down', 'It has too few categories'],
            correctIndex: 1,
            explanation: 'Rent and food are easy to plan. It is the once-a-year costs nobody budgeted for that break the month.',
            category: 'budgeting',
            difficulty: 'hard',
        },
    ],
    '18+': [
        {
            question: 'You borrow 100000 coins at 12% a year. Roughly what is the interest in the first year?',
            options: ['1200 coins', '12000 coins', '120 coins', '20000 coins'],
            correctIndex: 1,
            explanation: '12% of 100000 is 12000. Interest is the price of using money you do not have yet.',
            category: 'budgeting',
            difficulty: 'medium',
        },
        {
            question: 'What makes compound interest different from simple interest?',
            options: ['It is charged monthly', 'You earn interest on your interest', 'It applies only to loans', 'It is always lower'],
            correctIndex: 1,
            explanation: 'Compounding means last period gains join the balance and earn too. Over years that gap becomes the whole story.',
            category: 'investing',
            difficulty: 'medium',
        },
        {
            question: 'A credit card charges 36% a year and you carry a balance. What does that mean in practice?',
            options: ['It is a cheap loan', 'The debt roughly doubles in two years if unpaid', 'The rate applies only after a year', 'You pay no interest if you pay the minimum'],
            correctIndex: 1,
            explanation: 'At 36% compounding, an unpaid balance grows faster than almost anything you could invest in. It is paid first.',
            category: 'budgeting',
            difficulty: 'hard',
        },
        {
            question: 'Why does a SIP work even when the market falls?',
            options: ['It is guaranteed', 'A fixed amount buys more units when prices are low', 'It avoids tax', 'Falls are refunded'],
            correctIndex: 1,
            explanation: 'Buying the same amount every month means low prices buy more units. The falling months are what lower your average cost.',
            category: 'investing',
            difficulty: 'hard',
        },
        {
            question: 'You pay tax on rental income and on capital gains. What is the difference?',
            options: ['There is none', 'Rent is taxed as it arrives, gains when you sell', 'Gains are never taxed', 'Rent is never taxed'],
            correctIndex: 1,
            explanation: 'Rental income is taxed in the year it is received. A capital gain is only taxed once you actually sell the asset.',
            category: 'investing',
            difficulty: 'hard',
        },
        {
            question: 'What should an emergency fund normally hold?',
            options: ['One week of income', 'Three to six months of expenses', 'One year of income', 'Whatever is left over'],
            correctIndex: 1,
            explanation: 'It is sized on expenses, not income, because expenses are what keep running when income stops.',
            category: 'saving',
            difficulty: 'medium',
        },
    ],
};
