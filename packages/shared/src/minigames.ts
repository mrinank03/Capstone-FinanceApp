/**
 * Interactive mini-games for the side quest panel.
 *
 * The side quest *scenarios* teach trade-offs — one decision, a consequence, an
 * explanation. These are the other half: short, repeatable, actually played.
 * They drill the things repetition helps with, which a single decision cannot
 * teach — recognising a scam, splitting a budget, reading which asset a piece of
 * news actually moves.
 *
 * Answers live here and never reach the client. `publicMiniGame` strips them and
 * `scoreMiniGame` marks a submission server-side, so a score cannot be posted
 * directly — the player submits what they picked, not how well they did.
 */

export type MiniGameKind = 'allocate' | 'judge' | 'match';

export interface MiniGameReward {
    coins: number;
    gems: number;
    xp: number;
}

// ===========================================
// ALLOCATE — split a budget across categories
// ===========================================

export interface AllocateBucket {
    id: string;
    label: string;
    hint: string;
    /** Share of income this bucket should get, 0..1. */
    ideal: number;
    /** How far off `ideal` is still counted as correct. */
    tolerance: number;
}

// ===========================================
// JUDGE — is this legitimate or not?
// ===========================================

export interface JudgeItem {
    id: string;
    /** What the player is shown — a message, an offer, a pitch. */
    text: string;
    source: string;
    /** true if this is a scam or a bad deal the player should reject. */
    isBad: boolean;
    /** Shown after answering, right or wrong. */
    explanation: string;
}

// ===========================================
// MATCH — which asset does this news move?
// ===========================================

export interface MatchRound {
    id: string;
    /** The headline. */
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
}

export interface MiniGame {
    id: string;
    name: string;
    kind: MiniGameKind;
    icon: string;
    color: string;
    /** One line on the tile. */
    blurb: string;
    /** What the player is being asked to do, shown before they start. */
    brief: string;
    minLevel: number;
    /** Correct answers needed to pass, out of the round count. */
    passMark: number;
    reward: MiniGameReward;
    /** What the player takes away, shown after any attempt. */
    lesson: string;

    buckets?: AllocateBucket[];
    items?: JudgeItem[];
    rounds?: MatchRound[];
    /** For `allocate`: the income being split, in coins. */
    income?: number;
}

export const MINI_GAMES: MiniGame[] = [
    // -------------------------------------------------------------
    {
        id: 'mg_budget_board',
        name: 'Budget Board',
        kind: 'allocate',
        icon: '🧮',
        color: '#22c55e',
        blurb: 'Split one month of income four ways',
        brief:
            'You have one month of income and four places it can go. Move the sliders until the split is one you could actually live with — and repeat next month.',
        minLevel: 1,
        passMark: 3,
        reward: { coins: 105000, gems: 3, xp: 40 },
        income: 2100000,
        lesson:
            'Roughly half for needs, a fifth put away, and something left for wants. The exact numbers matter less than picking a split you will still be following in six months — a perfect budget you abandon loses to a rough one you keep.',
        buckets: [
            {
                id: 'needs',
                label: 'Needs',
                hint: 'Rent, food, transport, utilities — the bills that arrive whatever happens',
                ideal: 0.5,
                tolerance: 0.1,
            },
            {
                id: 'savings',
                label: 'Savings & emergency fund',
                hint: 'Reachable money, for the month something goes wrong',
                ideal: 0.2,
                tolerance: 0.08,
            },
            {
                id: 'invest',
                label: 'Investing',
                hint: 'Money you are deliberately not touching for years',
                ideal: 0.15,
                tolerance: 0.08,
            },
            {
                id: 'wants',
                label: 'Wants',
                hint: 'The part that makes the plan survivable',
                ideal: 0.15,
                tolerance: 0.1,
            },
        ],
    },

    // -------------------------------------------------------------
    {
        id: 'mg_spot_the_scam',
        name: 'Spot the Scam',
        kind: 'judge',
        icon: '🕵️',
        color: '#ef4444',
        blurb: 'Six offers. Which ones are lying to you?',
        brief:
            'Six things land in your inbox. Mark each one safe or a scam. Take your time — the tells are all in the wording.',
        minLevel: 3,
        passMark: 5,
        reward: { coins: 140000, gems: 4, xp: 50 },
        lesson:
            'Almost every scam uses the same two levers: a return that could not exist, and a reason you must act right now. Anything real survives you closing the message and checking tomorrow.',
        items: [
            {
                id: 's1',
                source: 'Message from an unknown number',
                text: '"GUARANTEED 40% monthly returns. Zero risk. Limited spots — send funds in the next 2 hours to secure yours."',
                isBad: true,
                explanation:
                    'Guaranteed, enormous, and urgent. Any one of those is a warning; all three together is not an investment.',
            },
            {
                id: 's2',
                source: 'Your bank',
                text: '"Your fixed deposit matures on 14/09. It will be credited automatically. No action needed."',
                isBad: false,
                explanation:
                    'It asks you for nothing, promises nothing, and matches something you actually did. That is what a real notice looks like.',
            },
            {
                id: 's3',
                source: 'Email: "Bank Security"',
                text: '"Suspicious login detected. Confirm your account by replying with your password and card PIN within 24 hours or your account will be frozen."',
                isBad: true,
                explanation:
                    'No bank ever asks for a PIN or a password. The threat and the deadline are there to stop you thinking.',
            },
            {
                id: 's4',
                source: 'Fund provider',
                text: '"Annual management fee 0.15%. Past performance does not indicate future results. Your capital is at risk."',
                isBad: false,
                explanation:
                    'It states its fee and tells you that you can lose money. Honest products are legally required to be dull like this.',
            },
            {
                id: 's5',
                source: 'A friend of a friend online',
                text: '"My cousin turned 3,500 into 350,000 in three weeks with this coin. Get in before the announcement on Friday."',
                isBad: true,
                explanation:
                    'One anecdote, no mechanism, and a deadline. Acting on unpublished news is also the part that is illegal.',
            },
            {
                id: 's6',
                source: 'Your employer',
                text: '"Payslip for August attached. Gross 2,800.00, tax deducted 319.33, net 2,480.67."',
                isBad: false,
                explanation:
                    'The arithmetic checks out against what you know you earn. Reconciling a payslip is a habit worth having.',
            },
        ],
    },

    // -------------------------------------------------------------
    {
        id: 'mg_market_reaction',
        name: 'Market Reaction',
        kind: 'match',
        icon: '📡',
        color: '#f59e0b',
        blurb: 'A headline drops. What moves?',
        brief:
            'Five headlines. For each, pick what it most likely does to your holdings. You are reasoning about direction, not predicting a price.',
        minLevel: 5,
        passMark: 4,
        reward: { coins: 175000, gems: 5, xp: 60 },
        lesson:
            'News moves different assets in different directions, which is exactly why holding several kinds is protection rather than clutter. And a single day of movement is not a reason to undo a decision you made for years.',
        rounds: [
            {
                id: 'm1',
                prompt: 'Central bank raises interest rates sharply.',
                options: [
                    'Existing bonds become more valuable',
                    'Existing bonds fall in value',
                    'Nothing happens to bonds',
                    'Bonds stop paying interest',
                ],
                correctIndex: 1,
                explanation:
                    'New bonds now pay more, so nobody wants your old lower-paying one at full price. Rates up, existing bond prices down.',
            },
            {
                id: 'm2',
                prompt: 'A major war disrupts oil supply.',
                options: ['Oil falls', 'Oil rises', 'Oil is unaffected', 'Oil becomes risk-free'],
                correctIndex: 1,
                explanation:
                    'Less supply against the same demand pushes the price up. Commodities move on events rather than on profits.',
            },
            {
                id: 'm3',
                prompt: 'One company in your index fund collapses entirely.',
                options: [
                    'Your fund is wiped out',
                    'Your fund barely moves',
                    'Your fund doubles',
                    'Your fund is frozen',
                ],
                correctIndex: 1,
                explanation:
                    'The fund holds hundreds of companies, so one failure is a rounding error. That is what you bought diversification for.',
            },
            {
                id: 'm4',
                prompt: 'The whole market falls 15% in a week. Your own plans have not changed.',
                options: [
                    'Sell everything immediately',
                    'Nothing about your plan needs to change',
                    'Move it all into one stock',
                    'Borrow to buy more',
                ],
                correctIndex: 1,
                explanation:
                    'A falling price is only a loss if you sell. Falls of this size are ordinary, and nothing about why you own the holding has changed.',
            },
            {
                id: 'm5',
                prompt: 'Inflation rises faster than your savings interest rate.',
                options: [
                    'Your savings buy more than before',
                    'Your savings buy less than before',
                    'Your savings are unaffected',
                    'Your bank pays the difference',
                ],
                correctIndex: 1,
                explanation:
                    'The number in the account is the same but each unit buys less. This is why cash alone loses ground over long periods.',
            },
        ],
    },
];

export const MINI_GAME_BY_ID: Record<string, MiniGame> = MINI_GAMES.reduce((acc, g) => {
    acc[g.id] = g;
    return acc;
}, {} as Record<string, MiniGame>);

export function miniGamesAt(financeLevel: number): MiniGame[] {
    return MINI_GAMES.filter((g) => g.minLevel <= financeLevel);
}

/** How many rounds a game is marked out of. */
export function miniGameRounds(game: MiniGame): number {
    if (game.kind === 'allocate') return game.buckets?.length ?? 0;
    if (game.kind === 'judge') return game.items?.length ?? 0;
    return game.rounds?.length ?? 0;
}

/** The client-safe form: every answer removed. */
export function publicMiniGame(game: MiniGame) {
    return {
        id: game.id,
        name: game.name,
        kind: game.kind,
        icon: game.icon,
        color: game.color,
        blurb: game.blurb,
        brief: game.brief,
        minLevel: game.minLevel,
        passMark: game.passMark,
        totalRounds: miniGameRounds(game),
        reward: game.reward,
        income: game.income,
        buckets: game.buckets?.map((b) => ({ id: b.id, label: b.label, hint: b.hint })),
        items: game.items?.map((i) => ({ id: i.id, text: i.text, source: i.source })),
        rounds: game.rounds?.map((r) => ({ id: r.id, prompt: r.prompt, options: r.options })),
    };
}

export interface MiniGameRoundResult {
    id: string;
    correct: boolean;
    explanation: string;
    /** What the right answer was, revealed only after marking. */
    expected?: string;
}

export interface MiniGameResult {
    gameId: string;
    score: number;
    total: number;
    passed: boolean;
    rounds: MiniGameRoundResult[];
    lesson: string;
}

/**
 * Mark a submission.
 *
 * Deliberately takes the player's *answers* rather than a score. A client that
 * could post its own score could post a perfect one, and the rewards are real
 * currency in the player's ledger.
 *
 * `answers` is keyed by round id: a 0..1 share for `allocate`, a boolean
 * "this is bad" for `judge`, an option index for `match`.
 */
export function scoreMiniGame(
    game: MiniGame,
    answers: Record<string, number | boolean>
): MiniGameResult {
    const rounds: MiniGameRoundResult[] = [];

    if (game.kind === 'allocate' && game.buckets) {
        // Shares are marked against a band rather than an exact figure — there is
        // no single correct budget, only splits that are and are not sustainable.
        const total = game.buckets.reduce(
            (sum, b) => sum + Number(answers[b.id] ?? 0),
            0
        );

        for (const bucket of game.buckets) {
            const raw = Number(answers[bucket.id] ?? 0);
            // Normalised, so a player whose sliders do not sum to 100% is judged on
            // proportions rather than punished twice for the same mistake.
            const share = total > 0 ? raw / total : 0;
            const correct = Math.abs(share - bucket.ideal) <= bucket.tolerance;

            rounds.push({
                id: bucket.id,
                correct,
                expected: `${Math.round(bucket.ideal * 100)}% (±${Math.round(bucket.tolerance * 100)})`,
                explanation: correct
                    ? `${Math.round(share * 100)}% — a workable share for ${bucket.label.toLowerCase()}.`
                    : `You put ${Math.round(share * 100)}% here. Around ${Math.round(bucket.ideal * 100)}% is the sustainable range. ${bucket.hint}.`,
            });
        }
    } else if (game.kind === 'judge' && game.items) {
        for (const item of game.items) {
            const said = answers[item.id];
            const correct = said === item.isBad;
            rounds.push({
                id: item.id,
                correct,
                expected: item.isBad ? 'Scam' : 'Legitimate',
                explanation: item.explanation,
            });
        }
    } else if (game.kind === 'match' && game.rounds) {
        for (const round of game.rounds) {
            const correct = Number(answers[round.id]) === round.correctIndex;
            rounds.push({
                id: round.id,
                correct,
                expected: round.options[round.correctIndex],
                explanation: round.explanation,
            });
        }
    }

    const score = rounds.filter((r) => r.correct).length;

    return {
        gameId: game.id,
        score,
        total: rounds.length,
        passed: score >= game.passMark,
        rounds,
        lesson: game.lesson,
    };
}
