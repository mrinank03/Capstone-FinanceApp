/**
 * Last-resort quiz questions.
 *
 * These used to live in apps/api/src/routes/quiz.ts as four hardcoded easy
 * questions, served to every player regardless of age -- the function took an
 * ageBracket and ignored it. Content belongs beside the generator that stands
 * in for the model, not in a route handler.
 *
 * Written for 14 and up, which is who the app is for. The brackets still
 * differ, but the youngest is a fourteen-year-old with a part-time job rather
 * than a child with pocket money, and every amount is in dollars: the ledger
 * runs on coins, but a question that reasons in coins teaches nothing the
 * player can use outside the game.
 */

import type { AgeBracket } from '@fincraft/shared';
import type { GeneratedQuizQuestion } from '../interface';

type StaticQuestion = Omit<GeneratedQuizQuestion, 'id'>;

/**
 * The two youngest brackets share one bank. The app is for 14 and up, so there
 * is no separate child-level set to fall back to.
 */
const TEEN_BANK: StaticQuestion[] = [
    {
        question: 'You get paid $320 for a month of weekend shifts. What is the first thing worth deciding?',
        options: ['What to buy with it', 'How much of it you are not going to spend', 'Which shop has a sale', 'Whether to tell anyone'],
        correctIndex: 1,
        explanation: 'Deciding what you keep before you start spending is the whole trick. Whatever is left at the end of the month is never the same number.',
        category: 'saving',
        difficulty: 'medium',
    },
    {
        question: 'A budget is best described as which of these?',
        options: ['A limit someone sets for you', 'A plan for money that has not arrived yet', 'A record of what you already spent', 'A savings account'],
        correctIndex: 1,
        explanation: 'A budget is forward-looking: it gives every dollar a job before it lands. Tracking what already left is useful, but it is not the same thing.',
        category: 'budgeting',
        difficulty: 'medium',
    },
    {
        question: 'You want a $450 phone and can put aside $75 a month. Your friend offers to lend you the $450 now if you pay back $520 in six months. What is the cost of not waiting?',
        options: ['Nothing, you get it sooner', '$70', '$450', '$75 a month'],
        correctIndex: 1,
        explanation: 'You pay $520 for a $450 phone, so speed costs $70. That is interest -- the price of having something before you have the money for it.',
        category: 'spending',
        difficulty: 'hard',
    },
    {
        question: 'Why does $500 sitting in a savings account beat $500 in a drawer?',
        options: ['It is safer from theft', 'It earns interest, so it grows on its own', 'It is easier to spend', 'It counts for more'],
        correctIndex: 1,
        explanation: 'Money in a drawer earns nothing and quietly buys less each year. In an account it earns interest while you do nothing at all.',
        category: 'saving',
        difficulty: 'medium',
    },
    {
        question: 'An emergency fund is money set aside for what exactly?',
        options: ['A trip you are planning', 'Costs you did not see coming', 'Buying stocks when they dip', 'Your monthly phone bill'],
        correctIndex: 1,
        explanation: 'It exists so an unplanned cost does not force you to borrow or sell something at the worst possible moment. Planned costs belong in the budget.',
        category: 'saving',
        difficulty: 'medium',
    },
    {
        question: 'You put all $800 of your savings into one company because a video said it would double. What is the real problem?',
        options: ['You will pay more tax', 'One bad result takes everything you have', 'You will earn less interest', 'Nothing, it might double'],
        correctIndex: 1,
        explanation: 'It is not that the company will definitely fall -- it is that you have no cushion if it does. Spreading money out is what limits the damage.',
        category: 'investing',
        difficulty: 'hard',
    },
];

export const STATIC_QUIZ_BANK: Record<AgeBracket, StaticQuestion[]> = {
    '8-11': TEEN_BANK,
    '12-14': TEEN_BANK,
    '15-17': [
        {
            question: 'You make $600 a month from a part-time job and spend $540. What is your savings rate?',
            options: ['6%', '10%', '54%', '90%'],
            correctIndex: 1,
            explanation: 'You keep $60 of $600, which is 10%. Savings rate is what you keep divided by what you earn -- not the amount, which tells you nothing on its own.',
            category: 'saving',
            difficulty: 'medium',
        },
        {
            question: 'You have $2,000 saved and no emergency fund. Your friend has doubled their money on one stock in a month. What is the strongest argument against copying them?',
            options: ['Stocks always fall eventually', 'One month of results says nothing about the odds you took', 'Investing is only for adults', 'Their broker must be better'],
            correctIndex: 1,
            explanation: 'A big win does not prove a good decision -- it proves one outcome. With no emergency fund, a forced sale at the wrong moment is the risk that actually costs you.',
            category: 'investing',
            difficulty: 'hard',
        },
        {
            question: 'A savings account pays a guaranteed 6% a year. A stock might return 12% or lose 20%. What are you actually choosing between?',
            options: ['A good option and a bad one', 'Return and certainty', 'Two identical options', 'Lower tax and higher tax'],
            correctIndex: 1,
            explanation: 'The account gives up upside to remove uncertainty. Which one is right depends entirely on when you need the money back.',
            category: 'investing',
            difficulty: 'hard',
        },
        {
            question: 'You spend $180 on headphones instead of putting it toward a $900 laptop fund. What is the opportunity cost?',
            options: ['$180 in cash', 'The interest on $180', 'Being one fifth further from the laptop', 'Nothing, you own the headphones'],
            correctIndex: 2,
            explanation: 'Opportunity cost is the option you gave up, not the amount you spent. Every dollar has exactly one job, and this one just changed jobs.',
            category: 'budgeting',
            difficulty: 'medium',
        },
        {
            question: 'Your emergency fund covers three months of expenses and you have $1,000 spare. What usually makes the most sense?',
            options: ['Spend it, you are covered', 'Invest it for the long term', 'Add it to the emergency fund', 'Leave it in checking'],
            correctIndex: 1,
            explanation: 'Once the fund is sized, extra cash sitting idle quietly loses value to inflation. That is the money that should be invested.',
            category: 'investing',
            difficulty: 'hard',
        },
        {
            question: 'Most budgets break for the same reason. Which one?',
            options: ['The arithmetic is wrong', 'They ignore costs that only appear a few times a year', 'They have too few categories', 'They are written down'],
            correctIndex: 1,
            explanation: 'Rent and groceries are easy to plan. Insurance, repairs and annual fees are what blow up a month nobody budgeted for.',
            category: 'budgeting',
            difficulty: 'hard',
        },
    ],
    '18+': [
        {
            question: 'You borrow $10,000 at 12% a year. Roughly what does the first year of interest cost you?',
            options: ['$120', '$1,200', '$2,000', '$12,000'],
            correctIndex: 1,
            explanation: '12% of $10,000 is $1,200. Interest is the price of using money you do not have yet, and it is charged whether or not the thing you bought worked out.',
            category: 'budgeting',
            difficulty: 'medium',
        },
        {
            question: 'What actually separates compound interest from simple interest?',
            options: ['It is charged monthly', 'Your interest earns interest', 'It applies only to loans', 'It is always the lower rate'],
            correctIndex: 1,
            explanation: 'Compounding folds each period gain back into the balance, so the next one is calculated on a bigger number. Over a decade that gap is the whole story.',
            category: 'investing',
            difficulty: 'medium',
        },
        {
            question: 'You carry a $3,000 balance on a card charging 36% a year while also holding an index fund returning about 10%. What is the right move?',
            options: ['Keep both, the fund is growing', 'Clear the card first', 'Invest more to outrun the interest', 'Pay the minimum and invest the rest'],
            correctIndex: 1,
            explanation: 'Clearing 36% debt is a guaranteed 36% return. No investment reliably beats that, which is why expensive debt is paid before anything else.',
            category: 'budgeting',
            difficulty: 'hard',
        },
        {
            question: 'You invest $200 a month through a SIP and the market falls for six months. What has actually happened to your position?',
            options: ['You lost the six payments', 'Each payment bought more units than the last', 'The plan paused automatically', 'Your average cost went up'],
            correctIndex: 1,
            explanation: 'A fixed amount buys more units when prices are low. The falling months are exactly the ones that pull your average cost down.',
            category: 'investing',
            difficulty: 'hard',
        },
        {
            question: 'You earn $9,000 in rent this year and your property is up $40,000 on paper. What is taxable now?',
            options: ['Both', 'Neither', 'The rent only', 'The gain only'],
            correctIndex: 2,
            explanation: 'Rent is taxed in the year it arrives. A gain on paper is not income -- it becomes taxable as a capital gain only when you sell.',
            category: 'investing',
            difficulty: 'hard',
        },
        {
            question: 'Your take-home is $4,000 a month and your expenses are $2,500. How big should your emergency fund be?',
            options: ['$4,000', '$7,500 to $15,000', '$12,000 to $24,000', 'Whatever is left over'],
            correctIndex: 1,
            explanation: 'Three to six months of expenses, not income: $2,500 x 3 to $2,500 x 6. Expenses are what keep running after the income stops.',
            category: 'saving',
            difficulty: 'medium',
        },
    ],
};
