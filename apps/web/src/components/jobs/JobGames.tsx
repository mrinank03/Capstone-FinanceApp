/**
 * The playable half of each side job. (The dog walk, the deliveries, rent
 * collection and the photo shoots have no phone screen — they are played in
 * the 3D city, see game3d/JobWorld.tsx and CityTasks.tsx.)
 *
 * Every game gets the public round from the server and calls `onSubmit` with
 * what the player picked. None of them know the answers — scoring happens on
 * the server — so they only enforce "you have picked something for each item".
 * All of them are sized for the phone screen.
 */

import { formatCoins } from '../../services/api';
import { Card, Choice, Step, SubmitButton, useStepper, type GameProps } from './ui';
import { BikeWorkshopGame, CafeManagerGame, DropshipStoreGame, GigBookingGame, MarketTradingGame } from './SteppedGames';

export type { GameProps } from './ui';

// ===========================================
// L0 — CASHIER
// ===========================================

export function CashierGame({ round, onSubmit, busy }: GameProps) {
    const customers = round.customers as { item: string; emoji: string; price: number; paid: number }[];
    const denoms = round.denominations as number[];
    const s = useStepper<number[]>(customers.length, []);
    const c = customers[s.index];
    const total = s.value.reduce((a, b) => a + b, 0);

    const next = () => {
        if (s.last) onSubmit({ change: s.values.map((v) => v.reduce((a, b) => a + b, 0)) });
        else s.setIndex(s.index + 1);
    };

    return (
        <div className="space-y-3">
            <Step index={s.index} total={customers.length} />
            <Card className="text-center">
                <p className="text-4xl">{c.emoji}</p>
                <p className="text-white font-bold mt-1">{c.item}</p>
                <div className="flex justify-center gap-6 mt-2 text-[13px]">
                    <div><p className="text-slate-500 text-[10px]">PRICE</p><p className="text-white font-bold">{formatCoins(c.price)}</p></div>
                    <div><p className="text-slate-500 text-[10px]">PAID WITH</p><p className="text-emerald-400 font-bold">{formatCoins(c.paid)}</p></div>
                </div>
            </Card>

            <Card>
                <div className="flex items-center justify-between">
                    <span className="text-slate-400 text-xs">Change in your hand</span>
                    <span className="text-xl font-bold text-amber-300 tabular-nums">{formatCoins(total)}</span>
                </div>
                <div className="flex flex-wrap gap-1 mt-2 min-h-[1.5rem]">
                    {s.value.map((d, i) => (
                        <button key={i} onClick={() => s.set(s.value.filter((_, k) => k !== i))} title="Take back"
                            className="text-[11px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-500/40 cursor-pointer">
                            {formatCoins(d)} ✕
                        </button>
                    ))}
                </div>
            </Card>

            <div className="grid grid-cols-5 gap-1.5">
                {denoms.map((d) => (
                    <button key={d} onClick={() => s.set([...s.value, d])}
                        className={`py-2.5 rounded-lg text-[12px] font-bold cursor-pointer active:scale-95 transition-transform ${d >= 500 ? 'bg-emerald-700/60 text-emerald-100 border border-emerald-500/50' : 'bg-amber-700/50 text-amber-100 border border-amber-500/50 rounded-full'}`}>
                        {formatCoins(d).replace('.00', '')}
                    </button>
                ))}
            </div>
            <div className="flex gap-2">
                <button onClick={() => s.set([])} className="px-3 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer">Clear</button>
                <div className="flex-1">
                    <SubmitButton busy={busy} label={s.last ? 'Hand over & finish' : 'Hand over change'} onClick={next} />
                </div>
            </div>
        </div>
    );
}

// ===========================================
// L1 — TUTOR / L4 — PROPERTY HELPER (multiple choice)
// ===========================================

function MultipleChoice({ questions, header, onSubmit, busy, money }: {
    questions: { text: string; options: number[] }[];
    header: (i: number) => React.ReactNode;
    onSubmit: GameProps['onSubmit'];
    busy: boolean;
    money?: boolean;
}) {
    const s = useStepper<number>(questions.length, -1);
    const q = questions[s.index];
    return (
        <div className="space-y-3">
            <Step index={s.index} total={questions.length} />
            {header(s.index)}
            <Card><p className="text-white text-sm font-medium">{q.text}</p></Card>
            <div className="grid grid-cols-2 gap-2">
                {q.options.map((o, i) => (
                    <Choice key={i} selected={s.value === i} onClick={() => s.set(i)}>
                        <span className="font-bold tabular-nums">{money ? formatCoins(o) : o}</span>
                    </Choice>
                ))}
            </div>
            <SubmitButton busy={busy} disabled={s.value < 0} label={s.last ? 'Finish' : 'Next'}
                onClick={() => (s.last ? onSubmit({ picks: s.values }) : s.setIndex(s.index + 1))} />
        </div>
    );
}

export function TutorGame({ round, onSubmit, busy }: GameProps) {
    const questions = round.questions as { student: string; text: string; options: number[] }[];
    return (
        <MultipleChoice questions={questions} onSubmit={onSubmit} busy={busy}
            header={(i) => (
                <div className="flex items-end gap-2">
                    <span className="text-3xl leading-none">🧑‍🎓</span>
                    <div className="rounded-2xl rounded-bl-sm bg-violet-500/20 border border-violet-400/40 px-3 py-1.5">
                        <p className="text-[10px] font-bold text-violet-300">{questions[i].student}</p>
                        <p className="text-[12px] text-violet-100">Can you help me with this one?</p>
                    </div>
                </div>
            )} />
    );
}

/**
 * Screens by job kind. L0/L1 screens submit once; the L2+ ones (SteppedGames)
 * step through the server and submit at the end. Property and the photographer
 * have no phone screen: they are played in the city (CityTasks).
 */
export const GAMES: Record<string, (p: GameProps) => JSX.Element> = {
    cashier: CashierGame,
    tutor: TutorGame,
    gig_board: GigBookingGame,
    bike_repair: BikeWorkshopGame,
    market_vendor: MarketTradingGame,
    cafe_pricing: CafeManagerGame,
    dropship: DropshipStoreGame,
};
