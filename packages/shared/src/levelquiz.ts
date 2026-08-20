/**
 * The mandatory level quizzes — the progression gate between curriculum levels.
 *
 * One bank per level, five multiple-choice questions each, drawn only from
 * concepts the player has already lived through in that level. The quiz is an
 * assessment, not the teaching mechanism: if a question covers something the
 * player was never made to *do*, it belongs in the level design, not here.
 *
 * Correct answers are stripped before the bank is sent to the client — see the
 * progression route.
 */

export interface LevelQuizQuestion {
    id: string;
    question: string;
    options: string[];
    /** Index into `options`. Never serialised to the client. */
    correctIndex: number;
    /** Shown after answering, right or wrong. */
    explanation: string;
}

export interface LevelQuiz {
    level: number;
    title: string;
    questions: LevelQuizQuestion[];
}

export const LEVEL_QUIZZES: LevelQuiz[] = [
    {
        level: 0,
        title: 'Financial Foundations',
        questions: [
            {
                id: 'q0_1',
                question: 'Your salary is 3,000 a month. Tax takes 300 and your fixed expenses are 1,800. How much is left to save or invest?',
                options: ['3,000', '2,700', '900', '1,200'],
                correctIndex: 2,
                explanation: '3,000 minus 300 tax minus 1,800 expenses leaves 900. What you earn is not what you have.',
            },
            {
                id: 'q0_2',
                question: 'What makes an expense a "fixed" expense?',
                options: [
                    'It is expensive',
                    'It goes out every month at roughly the same amount, whatever else happens',
                    'It can never be changed',
                    'It is paid by your employer',
                ],
                correctIndex: 1,
                explanation: 'Rent, utilities and transport recur every month regardless of how your month went. That reliability is what makes them dangerous if income stops.',
            },
            {
                id: 'q0_3',
                question: 'Where does your salary go first?',
                options: ['Into your savings account', 'Into investments', 'Into your pocket as cash', 'Into a fixed deposit'],
                correctIndex: 0,
                explanation: 'Income lands in your savings account. Moving it anywhere else is a decision you make afterwards.',
            },
            {
                id: 'q0_4',
                question: 'Is income tax optional?',
                options: [
                    'Yes, you can choose to skip it',
                    'No — it comes out of your income whether you plan for it or not',
                    'Only if you earn a lot',
                    'Only on investments',
                ],
                correctIndex: 1,
                explanation: 'Tax is deducted before the money is yours to allocate. You budget with what is left, not with your headline salary.',
            },
            {
                id: 'q0_5',
                question: 'Which of these is the number you should actually budget around?',
                options: ['Your salary', 'Your net worth', 'Income minus tax minus fixed expenses', 'Your bank balance today'],
                correctIndex: 2,
                explanation: 'That surplus is the only money you genuinely get to decide about each month.',
            },
        ],
    },
    {
        level: 1,
        title: 'Savings & Banking Basics',
        questions: [
            {
                id: 'q1_1',
                question: 'What does a savings account interest rate mean?',
                options: [
                    'What the bank charges you to hold your money',
                    'What the bank pays you, per year, for keeping money there',
                    'A one-off bonus for opening the account',
                    'A tax on your balance',
                ],
                correctIndex: 1,
                explanation: 'It is the annual rate the bank pays on your balance, credited gradually rather than in one lump.',
            },
            {
                id: 'q1_2',
                question: 'You keep 500 as cash and 500 in savings for a year. What happens?',
                options: [
                    'Both grow equally',
                    'The cash grows faster because it is available',
                    'Only the savings balance earns anything',
                    'Both shrink',
                ],
                correctIndex: 2,
                explanation: 'Cash sitting outside an account earns exactly nothing. That is the simplest reason to bank a surplus.',
            },
            {
                id: 'q1_3',
                question: 'Why does interest grow faster over time even if you add nothing?',
                options: [
                    'Banks increase the rate each year',
                    'The interest you earned also starts earning interest',
                    'Inflation adds to it',
                    'It does not — it is always the same amount',
                ],
                correctIndex: 1,
                explanation: 'That is compounding: interest is calculated on the balance, and the balance now includes past interest.',
            },
            {
                id: 'q1_4',
                question: 'What is a savings account best used for?',
                options: [
                    'Growing wealth over decades',
                    'Money you may need at short notice, like an emergency fund',
                    'Beating the stock market',
                    'Avoiding tax',
                ],
                correctIndex: 1,
                explanation: 'Its strength is instant access, not growth. Savings interest keeps you level; it does not make you rich.',
            },
            {
                id: 'q1_5',
                question: 'Doubling your savings balance does what to the interest you earn?',
                options: ['Nothing', 'Roughly doubles it', 'Roughly halves it', 'Makes it random'],
                correctIndex: 1,
                explanation: 'Interest is a percentage of the balance, so twice the balance earns roughly twice the interest at the same rate.',
            },
        ],
    },
    {
        level: 2,
        title: 'Fixed Deposits',
        questions: [
            {
                id: 'q2_1',
                question: 'What is the "tenure" of a fixed deposit?',
                options: [
                    'The amount you deposit',
                    'The interest rate',
                    'How long the money stays locked away',
                    'The bank that holds it',
                ],
                correctIndex: 2,
                explanation: 'Tenure is the agreed period. Maturity is the date at the end of it.',
            },
            {
                id: 'q2_2',
                question: 'Why does an FD pay a higher rate than a savings account?',
                options: [
                    'Because it is riskier',
                    'Because you have promised not to withdraw the money for a set period',
                    'Because the bank likes you',
                    'Because it is taxed more',
                ],
                correctIndex: 1,
                explanation: 'You are trading access for return. The bank can plan around money it knows is staying.',
            },
            {
                id: 'q2_3',
                question: 'You break an FD before maturity. What typically happens?',
                options: [
                    'You get the full maturity amount anyway',
                    'You lose most of the interest you had earned',
                    'You lose the entire principal',
                    'Nothing at all',
                ],
                correctIndex: 1,
                explanation: 'Your principal is safe, but the interest is recalculated at a penalty rate — the growth you were counting on largely disappears.',
            },
            {
                id: 'q2_4',
                question: 'Which money is the WORST candidate for a fixed deposit?',
                options: [
                    'Money you will not need for two years',
                    'Your emergency fund',
                    'A bonus you have no plans for',
                    'Long-term savings',
                ],
                correctIndex: 1,
                explanation: 'An emergency fund exists to be reachable in an emergency. Locking it away defeats its only purpose.',
            },
            {
                id: 'q2_5',
                question: 'The maturity amount shown when you open an FD is:',
                options: [
                    'An estimate that changes with the market',
                    'Fixed in advance — principal plus compounded interest',
                    'The amount you deposited',
                    'Guaranteed to beat inflation',
                ],
                correctIndex: 1,
                explanation: 'Certainty is exactly what an FD sells. It is also its limitation: the number cannot surprise you upward either.',
            },
        ],
    },
    {
        level: 3,
        title: 'Loans, Credit & EMIs',
        questions: [
            {
                id: 'q3_1',
                question: 'What does EMI stand for, and what is it?',
                options: [
                    'Estimated Monthly Interest — the interest portion only',
                    'Equated Monthly Instalment — the same total payment every month',
                    'Extra Money Invested',
                    'Early Maturity Interest',
                ],
                correctIndex: 1,
                explanation: 'The payment stays constant; what changes is how much of it kills principal versus interest.',
            },
            {
                id: 'q3_2',
                question: 'Same loan, same rate, but you stretch the tenure from 10 years to 20. What happens?',
                options: [
                    'Lower EMI and lower total repayment',
                    'Lower EMI but higher total repayment',
                    'Higher EMI and lower total repayment',
                    'Nothing changes',
                ],
                correctIndex: 1,
                explanation: 'A longer loan is a cheaper month and a much more expensive house — you pay interest for twice as long.',
            },
            {
                id: 'q3_3',
                question: 'In the early years of a home loan, most of each EMI goes towards:',
                options: ['Principal', 'Interest', 'Bank fees', 'Insurance'],
                correctIndex: 1,
                explanation: 'Interest is charged on the outstanding balance, which is largest at the start. That is why the balance barely moves at first.',
            },
            {
                id: 'q3_4',
                question: 'A bigger down payment means:',
                options: [
                    'A bigger loan and a bigger EMI',
                    'A smaller loan, smaller EMI and less total interest — but less cash in hand',
                    'No interest at all',
                    'A longer tenure',
                ],
                correctIndex: 1,
                explanation: 'The real decision is not "can I afford the house" but "can I afford it and still survive a bad month".',
            },
            {
                id: 'q3_5',
                question: 'When does a credit card cost you nothing?',
                options: [
                    'Always — cards are free',
                    'When you clear the full balance every month',
                    'When you pay the minimum due',
                    'When you use it for large purchases only',
                ],
                correctIndex: 1,
                explanation: 'Pay in full and it is a free short-term loan. Carry a balance and the rate is several times a home loan.',
            },
        ],
    },
    {
        level: 4,
        title: 'Taxes & Rental Income',
        questions: [
            {
                id: 'q4_1',
                question: 'You move into a higher tax band. What gets taxed at the higher rate?',
                options: [
                    'All of your income',
                    'Only the income inside that band',
                    'Nothing changes',
                    'Your savings as well',
                ],
                correctIndex: 1,
                explanation: 'Bands are slices. Only the money that falls inside a band pays that band\'s rate — which is why a raise never leaves you worse off.',
            },
            {
                id: 'q4_2',
                question: 'What is your "effective tax rate"?',
                options: [
                    'The rate of your highest band',
                    'Total tax divided by total income',
                    'The lowest band rate',
                    'A flat national rate',
                ],
                correctIndex: 1,
                explanation: 'It is always lower than your top band, because the earlier slices were taxed more gently.',
            },
            {
                id: 'q4_3',
                question: 'You rent out a second property. The rent you receive is:',
                options: [
                    'Tax-free because you already paid for the property',
                    'Taxable income',
                    'Taxed only when you sell the property',
                    'Not income at all',
                ],
                correctIndex: 1,
                explanation: 'Rent adds to your taxable total. The money is real, but not all of it is yours.',
            },
            {
                id: 'q4_4',
                question: 'What is the difference between your primary home and an investment property?',
                options: [
                    'Nothing, they are treated identically',
                    'You live in the primary home; the other one can earn rent',
                    'The primary home earns more',
                    'Investment properties cannot be bought with a loan',
                ],
                correctIndex: 1,
                explanation: 'A property you do not live in can work for you instead of sitting there.',
            },
            {
                id: 'q4_5',
                question: 'Why does understanding tax change your decisions?',
                options: [
                    'It does not — tax is fixed',
                    'Because you plan around income after tax, not before it',
                    'Because you can refuse to pay it',
                    'Because tax only applies to investments',
                ],
                correctIndex: 1,
                explanation: 'Every budgeting and investing decision runs on post-tax money. Planning with a pre-tax number overstates what you have.',
            },
        ],
    },
    {
        level: 5,
        title: 'Investing Basics',
        questions: [
            {
                id: 'q5_1',
                question: 'What do you get when you buy an index fund?',
                options: [
                    'Shares in one carefully chosen company',
                    'A small slice of every company in that market',
                    'A guaranteed return',
                    'A savings account with a better rate',
                ],
                correctIndex: 1,
                explanation: 'One purchase, hundreds of businesses. If any single one collapses you barely feel it.',
            },
            {
                id: 'q5_2',
                question: 'How does a mutual fund differ from an index fund?',
                options: [
                    'It is risk-free',
                    'A manager picks the holdings and charges a fee for doing so',
                    'It only holds commodities',
                    'It cannot lose money',
                ],
                correctIndex: 1,
                explanation: 'Sometimes the management fee buys you something. Often it does not — and the fee is charged either way.',
            },
            {
                id: 'q5_3',
                question: 'Why hold commodities like gold alongside funds?',
                options: [
                    'They grow faster than shares',
                    'They often move when funds do not, which softens the swings',
                    'They pay interest',
                    'They are guaranteed by the government',
                ],
                correctIndex: 1,
                explanation: 'Commodities produce no profits, so they do not compound like a business. They earn their place by disagreeing with your other holdings.',
            },
            {
                id: 'q5_4',
                question: 'Your fund is up 20% but you have not sold. What capital gains tax do you owe?',
                options: ['20% of the gain', 'Nothing yet', 'The full tax immediately', 'Half the gain'],
                correctIndex: 1,
                explanation: 'A gain on paper is not a gain. Tax applies when you sell and the profit becomes real.',
            },
            {
                id: 'q5_5',
                question: 'Why start with funds rather than picking individual companies?',
                options: [
                    'Funds always beat individual shares',
                    'Because one bad company cannot sink a diversified fund',
                    'Individual shares are illegal for new investors',
                    'Funds have no fees',
                ],
                correctIndex: 1,
                explanation: 'Almost nobody reliably picks winners, including professionals. Spreading the bet removes the need to.',
            },
        ],
    },
    {
        level: 6,
        title: 'Equities, Debt & SIP',
        questions: [
            {
                id: 'q6_1',
                question: 'When you buy an equity, what do you own?',
                options: [
                    'A loan to the company',
                    'A piece of the company itself',
                    'A government guarantee',
                    'A fixed interest payment',
                ],
                correctIndex: 1,
                explanation: 'Everything good that happens to the business happens to you — and so does everything else.',
            },
            {
                id: 'q6_2',
                question: 'When you buy a debt instrument, you are:',
                options: [
                    'An owner of the business',
                    'A lender, paid before shareholders are',
                    'Guaranteed to beat equities',
                    'Buying a commodity',
                ],
                correctIndex: 1,
                explanation: 'Smaller, steadier return, and you are ahead of shareholders in the queue if things go wrong.',
            },
            {
                id: 'q6_3',
                question: 'An investment promises high returns with no extra risk. What should you conclude?',
                options: [
                    'It is a great opportunity',
                    'Someone is leaving something out',
                    'It must be government-backed',
                    'Returns and risk are unrelated',
                ],
                correctIndex: 1,
                explanation: 'Higher potential return always arrives attached to a wider range of outcomes.',
            },
            {
                id: 'q6_4',
                question: 'What does a SIP do that a one-off investment does not?',
                options: [
                    'Guarantees a profit',
                    'Invests a fixed amount every month, buying more units when prices are low',
                    'Avoids all tax',
                    'Removes market risk entirely',
                ],
                correctIndex: 1,
                explanation: 'You stop trying to time anything, and averaging happens automatically.',
            },
            {
                id: 'q6_5',
                question: 'Same monthly SIP amount, 20 years instead of 5. The final amount is:',
                options: [
                    'About four times as big',
                    'Far more than four times as big',
                    'Exactly four times as big',
                    'The same',
                ],
                correctIndex: 1,
                explanation: 'Contributions grow fourfold, but the returns compound on returns. Time is the ingredient doing the heavy lifting.',
            },
        ],
    },
    {
        level: 7,
        title: 'Portfolio Management & Diversification',
        questions: [
            {
                id: 'q7_1',
                question: 'What is asset allocation?',
                options: [
                    'The single best fund to buy',
                    'What share of your money sits in each kind of asset',
                    'How often you check prices',
                    'Your total net worth',
                ],
                correctIndex: 1,
                explanation: 'Allocation drives your results far more than which particular fund you picked.',
            },
            {
                id: 'q7_2',
                question: 'You hold four different equities in the same industry. Are you diversified?',
                options: [
                    'Yes, four holdings is diversified',
                    'Not really — they will mostly rise and fall together',
                    'Yes, as long as they are large companies',
                    'Diversification only applies to funds',
                ],
                correctIndex: 1,
                explanation: 'Diversification is about holding things that behave differently, not about counting holdings.',
            },
            {
                id: 'q7_3',
                question: 'Why does a portfolio get riskier on its own if you never touch it?',
                options: [
                    'Fees increase over time',
                    'Whatever performed best grows into an outsized share',
                    'Old investments expire',
                    'It does not',
                ],
                correctIndex: 1,
                explanation: 'Drift raises your risk without you ever deciding to take more risk. That is what rebalancing corrects.',
            },
            {
                id: 'q7_4',
                question: 'Rebalancing means:',
                options: [
                    'Selling everything and starting again',
                    'Trimming what has grown and topping up what has not',
                    'Buying more of your best performer',
                    'Moving everything to cash',
                ],
                correctIndex: 1,
                explanation: 'It feels backwards, which is exactly why most people do not do it.',
            },
            {
                id: 'q7_5',
                question: 'What makes crypto different from an equity or a bond?',
                options: [
                    'It is guaranteed by a central bank',
                    'Nothing underneath it — no profits, rent or interest — is obliged to support its price',
                    'It cannot fall in value',
                    'It pays a fixed dividend',
                ],
                correctIndex: 1,
                explanation: 'Its price is what the next buyer will pay. Only hold an amount you could lose entirely without it changing your plans.',
            },
        ],
    },
];

export const LEVEL_QUIZ_BY_LEVEL: Record<number, LevelQuiz> = LEVEL_QUIZZES.reduce((acc, q) => {
    acc[q.level] = q;
    return acc;
}, {} as Record<number, LevelQuiz>);

export function getLevelQuiz(level: number): LevelQuiz | undefined {
    return LEVEL_QUIZ_BY_LEVEL[level];
}

/** The client-safe form: no correct answers, no explanations until answered. */
export function publicQuiz(quiz: LevelQuiz) {
    return {
        level: quiz.level,
        title: quiz.title,
        questions: quiz.questions.map((q) => ({
            id: q.id,
            question: q.question,
            options: q.options,
        })),
    };
}
