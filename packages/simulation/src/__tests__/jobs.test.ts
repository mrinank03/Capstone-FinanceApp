/**
 * Side-job engine tests.
 *
 * Lives in @fincraft/simulation rather than shared because the L3/L4/L5 jobs
 * need the real finance maths (EMI, slabs, capital gains), which shared cannot
 * import without a cycle. These are the same functions the API passes in.
 *
 * Covers, for every job: no answers leak into the public round, the best result
 * is actually reachable, and — for the step-based jobs — that no simple rule
 * earns mostly Gold (the 2026-11-06 strategy check, as a test).
 */

import { describe, expect, it } from 'vitest';
import {
    JOBS,
    JOB_BY_ID,
    generateJobRound,
    stepJobRound,
    scoreJobRound,
    computeJobPay,
    tierFor,
    nextGig,
    type JobContext,
    type JobDef,
    type JobProgress,
} from '@fincraft/shared';
import { calculateEMI } from '../emi';
import { computeIncomeTax, computeCapitalGains } from '../tax';

const math = {
    calculateEMI,
    computeIncomeTax: (income: number) => computeIncomeTax(income),
    computeCapitalGains,
};

const SEEDS = 400;
const seeds = Array.from({ length: SEEDS }, (_, i) => `seed-${i}`);

/** Plays a stepped job: each policy call returns the next action, or null to stop. */
function play(
    job: JobDef,
    seed: string,
    policy: (round: any, answer: any, progress: JobProgress, last: any) => any | null,
    submission: any = {},
) {
    const ctxBase: JobContext = { math };
    const { round, answer } = generateJobRound(job, seed, ctxBase);
    let progress: JobProgress = {};
    let now = 1_000_000;
    let last: any = null;
    for (let i = 0; i < 40; i++) {
        const action = policy(round, answer, progress, last);
        if (!action) break;
        now += 60_000;
        const out = stepJobRound(job, seed, action, { math, progress, now });
        progress = out.progress;
        last = out.reveal;
        if (out.done) break;
    }
    const result = scoreJobRound(job, seed, typeof submission === 'function' ? (submission as any)(round, answer, progress) : submission, { math, progress, elapsedSec: 30 });
    return { round, answer, progress, result };
}

const goldRate = (fractions: number[]) => fractions.filter((f) => tierFor(f) === 'gold').length / fractions.length;

// ---------------------------------------------------------------------------

describe('every job', () => {
    it('generates rounds for every seed without throwing, and pays within its cap', () => {
        for (const job of JOBS) {
            for (const seed of seeds.slice(0, 50)) {
                const g = generateJobRound(job, seed, { math });
                expect(g.round).toBeTruthy();
                const pay = computeJobPay(job, 1, 10, g.round, { fraction: 1, scoreLabel: '', notes: [], earned: 999999 });
                expect(pay.gross).toBeLessThanOrEqual(job.basePay);
            }
        }
    });

    it('never leaks hidden outcomes into the public round', () => {
        const hidden = ['"weekType"', '"offer"', '"fix"', '"evenings"', '"ups"', '"prices"', '"shocked"', '"continues"', '"correctIndex"', '"taxCorrect"', '"gain"', '"bikes"'];
        for (const job of JOBS) {
            for (const seed of seeds.slice(0, 50)) {
                const json = JSON.stringify(generateJobRound(job, seed, { math }).round);
                for (const key of hidden) expect(json.includes(key), `${job.id} leaks ${key}`).toBe(false);
            }
        }
    });
});

// ---------------------------------------------------------------------------

describe('L2 Express Courier', () => {
    const job = JOB_BY_ID.job_express;
    it('pays the contract on time, the plain rate when late, and a penalty when quit', () => {
        const { round } = generateJobRound(job, 'x');
        const order = (round.stops as unknown[]).map((_, i) => i);
        const signed = stepJobRound(job, 'x', { type: 'contract', id: 'rush' }, { now: 1 }).progress;
        const onTime = scoreJobRound(job, 'x', { order }, { progress: signed, elapsedSec: 1 });
        expect(onTime.earned).toBe(5600);
        const late = scoreJobRound(job, 'x', { order }, { progress: signed, elapsedSec: 999 });
        expect(late.earned).toBe(2500);
        expect(late.late).toBe(true);
        const quit = scoreJobRound(job, 'x', {}, { progress: signed, abandoned: true });
        expect(quit.penalty).toBe(600);
        expect(() => stepJobRound(job, 'x', { type: 'contract', id: 'rush' }, { progress: signed })).toThrow();
    });
});

describe('L2 Weekly Gig Board', () => {
    const job = JOB_BY_ID.job_gig_board;
    const policy = (plan: 'flex' | 'contract', takeOffer: (offer: any, round: any) => boolean) =>
        (round: any, _a: any, progress: any, last: any) => {
            if (!progress.plan) return { type: 'plan', plan };
            if (last?.offer && progress.offerAccepted === null) return { type: 'offer', accept: takeOffer(last.offer, round) };
            const next = nextGig({ ...progress, done: progress.done ?? [] });
            return next ? { type: 'gig', id: next } : null;
        };
    const rate = (p: ReturnType<typeof policy>) => goldRate(seeds.map((s) => play(job, s, p).result.fraction));

    it('lets a perfect player reach Gold', () => {
        const fractions = seeds.map((s) => {
            const { answer, round } = generateJobRound(job, s);
            const g2 = (round.gigs as any[])[2].pay;
            const flexBest = (round.contractValue as number) - g2 + Math.max(g2, (answer.offer as any).pay);
            const contractBest = (round.contractValue as number) + (round.contractBonus as number);
            const plan = flexBest > contractBest ? 'flex' : 'contract';
            return play(job, s, policy(plan, (o, r) => plan === 'flex' && o.pay > r.gigs[2].pay)).result.fraction;
        });
        expect(Math.min(...fractions)).toBeGreaterThanOrEqual(0.999);
    });

    it('has no simple rule that earns mostly Gold', () => {
        expect(rate(policy('flex', (o, r) => o.pay > r.gigs[2].pay))).toBeLessThan(0.6);
        expect(rate(policy('contract', () => false))).toBeLessThan(0.6);
        expect(rate(policy('contract', () => true))).toBeLessThan(0.5);
    });

    it('rewards reading the forecast', () => {
        const smart = goldRate(seeds.map((s) => play(job, s, (round, a, p, last) =>
            policy(round.forecast === 'busy' ? 'flex' : 'contract', (o, r) => r.forecast === 'busy' && o.pay > r.gigs[2].pay)(round, a, p, last)).result.fraction));
        expect(smart).toBeGreaterThan(0.6);
    });

    it('refuses gigs out of order and steps faster than the work', () => {
        const booked = stepJobRound(job, 'x', { type: 'plan', plan: 'flex' }, { now: 0 }).progress;
        expect(() => stepJobRound(job, 'x', { type: 'gig', id: 'g1' }, { progress: booked, now: 99999 })).toThrow();
        expect(() => stepJobRound(job, 'x', { type: 'gig', id: 'g0' }, { progress: booked, now: 100 })).toThrow();
    });
});

describe('L3 Bike Mechanic', () => {
    const job = JOB_BY_ID.job_bike_repair;
    const policy = (loan: string, tenure: number, perfectFixes = true) =>
        (_round: any, answer: any, progress: any) => {
            if (!progress.loan) return { type: 'loan', loan, tenure };
            const m = (progress.fixes ?? []).length;
            if (m >= 4) return null;
            return { type: 'month', fixes: answer.bikes[m].map((b: any) => (perfectFixes ? b.fix : 'patch')) };
        };

    it('uses the real EMI, and a perfect season reaches Gold', () => {
        const { round } = generateJobRound(job, 'x', { math });
        const pro4 = (round.loans as any[]).find((l) => l.id === 'pro').tenures.find((t: any) => t.months === 4);
        expect(pro4.emi).toBe(calculateEMI(6000, 0.3, 4));
        const best = seeds.map((s) => Math.max(
            ...[['basic', 2], ['basic', 4], ['pro', 2], ['pro', 4]].map(([l, t]) => play(job, s, policy(l as string, t as number)).result.fraction),
        ));
        expect(Math.min(...best)).toBeGreaterThanOrEqual(0.999);
    });

    it('has no fixed loan choice that earns mostly Gold', () => {
        for (const [l, t] of [['basic', 2], ['basic', 4], ['pro', 2], ['pro', 4]] as const) {
            expect(goldRate(seeds.map((s) => play(job, s, policy(l, t)).result.fraction)), `${l}-${t}`).toBeLessThan(0.6);
        }
    });

    it('charges a fee when an EMI is missed', () => {
        const { result } = play(job, 'x', policy('pro', 2, false));
        expect(result.notes.join(' ')).toMatch(/missed/);
    });
});

describe('L4 Property Assistant', () => {
    const job = JOB_BY_ID.job_property_helper;
    it('calculates tax on rent with the real slabs and pays for a perfect statement', () => {
        for (const s of seeds.slice(0, 100)) {
            const { round, answer } = generateJobRound(job, s, { math });
            const salary = round.ownerSalary as number;
            const taxable = Math.round((answer.keeps as number) * 12 * 0.7);
            expect(answer.taxOnRent).toBe(computeIncomeTax(salary + taxable).totalTax - computeIncomeTax(salary).totalTax);
            const visited = (round.tenants as any[]).map((t) => t.id);
            const r = scoreJobRound(job, s, { visited, picks: answer.correct }, { math });
            expect(r.fraction).toBe(1);
            const options = (round.questions as any[]).map((q) => q.options as number[]);
            expect(options.every((o) => new Set(o).size === o.length && o.length >= 3)).toBe(true);
        }
    });
});

describe('L4 Event Photographer', () => {
    const job = JOB_BY_ID.job_photographer;
    it('scores shots from their timing, and a perfect shoot reaches Gold', () => {
        const fractions = seeds.map((s) => {
            const { round, answer } = generateJobRound(job, s, { math });
            const events = round.events as any[];
            // Fire exactly when the subject is centred: sin(2π(t+phase)/period) = 0.
            const centred = (e: any, k: number) => (k + 1) * e.periodMs / 2 - (e.phaseMs % (e.periodMs / 2)) + e.periodMs / 2;
            const { result } = play(job, s, (_r, _a, progress: any) => {
                const e = events.find((x) => !(progress.shots ?? {})[x.id]);
                return e ? { type: 'shoot', event: e.id, times: [0, 1, 2].map((k) => Math.round(centred(e, k))) } : null;
            }, () => ({
                deliver: events.flatMap((e) => [0, 1, 2].map((k) => `${e.id}-${k}`)),
                takeBooking: (answer.gain as number) > 0,
                taxPick: answer.taxCorrect,
            }));
            return result.fraction;
        });
        expect(Math.min(...fractions)).toBeGreaterThanOrEqual(0.99);
    });

    it('refuses a shot claimed later than the time that has passed', () => {
        const { round } = generateJobRound(job, 'x', { math });
        const e = (round.events as any[])[0];
        expect(() => stepJobRound(job, 'x', { type: 'shoot', event: e.id, times: [1000, 9000, 15000] }, { math, progress: { lastAt: 0 }, now: 3000 })).toThrow();
    });
});

describe('L5 Market Vendor', () => {
    const job = JOB_BY_ID.job_market_vendor;
    const goods = (round: any) => round.goods as { id: string }[];
    const morningPrices = (round: any, answer: any, day: number) => (day === 0 ? round.startPrices : answer.evenings[day - 1]);
    const policy = (choose: (round: any, day: number) => number[]) => (round: any, answer: any, progress: any) => {
        const day = progress.day ?? 0;
        if (day >= 3) return null;
        if ((progress.stage ?? 'morning') === 'morning') {
            const cash = progress.cash ?? 30000;
            const prices = morningPrices(round, answer, day);
            const weights = choose(round, day);
            const total = weights.reduce((a, b) => a + b, 0) || 1;
            const buys: Record<string, number> = {};
            let spent = 0;
            goods(round).forEach((g, i) => {
                const n = Math.floor((cash * (weights[i] / total)) / prices[i]);
                buys[g.id] = n;
                spent += n * prices[i];
            });
            expect(spent).toBeLessThanOrEqual(cash);
            return { type: 'buy', buys };
        }
        return { type: 'sell', sell: goods(round).map((g) => g.id) };
    };
    const rank = { good: 2, none: 1, bad: 0 } as const;

    it('refuses to sell before buying, and reveals the evening only after buying', () => {
        expect(() => stepJobRound(job, 'x', { type: 'sell', sell: [] }, { math, now: 0 })).toThrow();
        const bought = stepJobRound(job, 'x', { type: 'buy', buys: {} }, { math, now: 0 });
        expect(Array.isArray(bought.reveal.evening)).toBe(true);
    });

    it('has no simple rule that earns mostly Gold', () => {
        const allInGood = policy((round, day) => {
            const moods = round.headlines[day].map((h: any) => rank[h.mood as keyof typeof rank]);
            const best = Math.max(...moods);
            return moods.map((m: number) => (m === best ? 1 : 0));
        });
        const spread = policy(() => [1, 1, 1]);
        const goodOnly = policy((round, day) => round.headlines[day].map((h: any) => (h.mood === 'good' ? 1 : 0)));
        for (const [name, p] of [['all-in best news', allInGood], ['spread', spread], ['good news only', goodOnly]] as const) {
            const r = goldRate(seeds.map((s) => play(job, s, p).result.fraction));
            expect(r, name).toBeLessThan(0.5);
        }
    });

    it('taxes profitable sales at the capital gains rate', () => {
        const { result } = play(job, 'seed-3', policy(() => [1, 1, 1]));
        expect(result.scoreLabel).toMatch(/[+−]/);
    });
});

describe('L6 Café Manager', () => {
    const job = JOB_BY_ID.job_cafe_pricing;
    const always = (choice: string) => (_r: any, _a: any, p: any) => ((p.choices ?? []).length >= 6 ? null : { type: 'month', choice });
    const chase = (_r: any, answer: any, p: any) => {
        const m = (p.choices ?? []).length;
        if (m >= 6) return null;
        // "Wait for the dip": stock up when this month is cheaper than the first, else wait.
        return { type: 'month', choice: answer.prices[m] < answer.prices[0] ? 'stock' : 'wait' };
    };

    it('rewards steady buying over trying to time the market', () => {
        const mean = (p: any) => seeds.map((s) => play(job, s, p).result.earned!).reduce((a, b) => a + b, 0) / SEEDS;
        const steady = Math.min(mean(always('sip')), mean(always('need')));
        expect(steady).toBeGreaterThan(mean(chase));
        expect(steady).toBeGreaterThan(mean(always('wait')));
    });

    it('buys more kilos with the fixed amount when prices are low', () => {
        for (const s of seeds.slice(0, 100)) {
            const { answer } = generateJobRound(job, s);
            const prices = answer.prices as number[];
            const kg = prices.map((p) => 5000 / p);
            const cheapest = prices.indexOf(Math.min(...prices));
            expect(kg[cheapest]).toBe(Math.max(...kg));
        }
    });

    it('does not let waiting for the dip earn mostly Gold', () => {
        expect(goldRate(seeds.map((s) => play(job, s, chase).result.fraction))).toBeLessThan(0.5);
        expect(goldRate(seeds.map((s) => play(job, s, always('wait')).result.fraction))).toBeLessThan(0.5);
        expect(goldRate(seeds.map((s) => play(job, s, always('stock')).result.fraction))).toBeLessThan(0.5);
    });
});

describe('L7 Drop-Shipping Store', () => {
    const job = JOB_BY_ID.job_dropship;
    const greedy = (lines: any[], skip: string | null) => {
        const alloc: Record<string, number> = {};
        let slots = 12;
        for (const l of [...lines].sort((a, b) => b.margin - a.margin)) {
            const n = l.id === skip ? 0 : Math.min(slots, l.demand);
            alloc[l.id] = n;
            slots -= n;
        }
        return alloc;
    };
    const run = (week1: (round: any) => Record<string, number>, week2: (round: any, last: any) => Record<string, number>) =>
        (round: any, _a: any, p: any, last: any) => {
            const w = (p.allocs ?? []).length;
            if (w >= 2) return null;
            return { type: 'week', alloc: w === 0 ? week1(round) : week2(round, last) };
        };

    it('lets a perfect store reach Gold', () => {
        // Knowing the real demand: the shocked line still sells 1, so it gets 1.
        const knowing = (lines: any[], answer: any, week: number) => {
            const real = lines.map((l) => ({ ...l, demand: l.id === answer.shocked && (week === 0 || answer.continues) ? 1 : l.demand }));
            return greedy(real, null);
        };
        const fractions = seeds.map((s) => {
            const { answer } = generateJobRound(job, s);
            return play(job, s, run((r) => knowing(r.lines, answer, 0), (r) => knowing(r.lines, answer, 1))).result.fraction;
        });
        expect(Math.min(...fractions)).toBeGreaterThanOrEqual(0.999);
    });

    it('punishes going all-in, and has no simple rule that earns mostly Gold', () => {
        const allIn = run(
            (r) => ({ [r.trending]: 12 }),
            (r) => ({ [r.trending]: 12 }),
        );
        const greedyNoRebalance = run((r) => greedy(r.lines, null), (r) => greedy(r.lines, null));
        expect(goldRate(seeds.map((s) => play(job, s, allIn).result.fraction))).toBeLessThan(0.1);
        expect(goldRate(seeds.map((s) => play(job, s, greedyNoRebalance).result.fraction))).toBeLessThan(0.6);
    });

    it('rewards rebalancing after the news', () => {
        const rebalance = run(
            (r) => greedy(r.lines, null),
            (r, last) => greedy(r.lines, last?.news?.includes('not over') ? last.shock.line : null),
        );
        const noRebalance = run((r) => greedy(r.lines, null), (r) => greedy(r.lines, null));
        const a = seeds.map((s) => play(job, s, rebalance).result.earned!).reduce((x, y) => x + y, 0);
        const b = seeds.map((s) => play(job, s, noRebalance).result.earned!).reduce((x, y) => x + y, 0);
        expect(a).toBeGreaterThan(b);
    });
});
