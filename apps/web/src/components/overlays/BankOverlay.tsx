/**
 * The bank — Benny's counter.
 *
 * Three things live here, in the order the curriculum introduces them: the
 * savings account (Level 1), fixed deposits (Level 2) and the credit card
 * (Level 3). Anything not yet unlocked is drawn with the level that opens it
 * rather than hidden, so the player can see what is coming.
 *
 * Note the deposit form quotes the maturity figure before the money is
 * committed, and each open deposit shows what breaking it now would pay after
 * the penalty (a quarter of the interest earned). Feeling that once, here, is the entire point of Level 2.
 *
 * This panel is the reference for light-mode correctness: the overlay shell is
 * `bg-white dark:bg-slate-900`, so every colour needs a light value or the panel
 * renders white on white.
 */

import { useEffect, useState } from 'react';
import { PiggyBank, Clock, Lock, AlertTriangle, CreditCard, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { api, formatCoins } from '../../services/api';
import { useGameStore } from '../../stores/game';
import { useProgressionStore } from '../../stores/progression';
import { useNarratorStore } from '../../stores/narrator';
import NarratorButton from '../narrator/NarratorButton';
import { MONTH_LENGTH_MS, DAYS_PER_MONTH } from '../../game/clock';

interface FDProduct {
    id: string;
    name: string;
    termMonths: number;
    apy: number;
    minAmount: number;
    description: string;
    maturityAmount: number | null;
    interestEarned: number | null;
    earlyBreakPenalty: number;
}

interface Deposit {
    assetId: string;
    investmentId?: string;
    name: string;
    principal?: number;
    apy?: number;
    maturityDate?: string;
    isMatured?: boolean;
    startDate?: string;
    termMonths?: number;
    deposited?: number;
    interestEarned?: number;
    earlyBreakPayout?: number;
    earlyBreakPenalty?: number;
}

/** "15 Jan 2031". simTime is a calendar date, read in UTC like the rest of the game. */
const gameDate = (iso?: string) =>
    iso
        ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
        : '—';

export default function BankOverlay({ onClose: _onClose }: { onClose: () => void }) {
    const [account, setAccount] = useState<any>(null);
    const [products, setProducts] = useState<FDProduct[]>([]);
    const [deposits, setDeposits] = useState<Deposit[]>([]);
    const [transferAmount, setTransferAmount] = useState('');
    const [fdAmount, setFdAmount] = useState('');
    const [selectedProduct, setSelectedProduct] = useState<string | null>(null);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const { gameState, refreshGameState } = useGameStore();
    const progression = useProgressionStore((s) => s.progression);
    const sync = useProgressionStore((s) => s.sync);
    const say = useNarratorStore((s) => s.sayOnce);

    const level = progression?.financeLevel ?? 0;
    const fdUnlocked = level >= 2;

    const load = async () => {
        try {
            const [accountRes, portfolioRes] = await Promise.all([
                api.get('/api/bank/account'),
                api.get('/api/portfolio'),
            ]);
            setAccount(accountRes.data.data);
            setDeposits(
                (portfolioRes.data.data?.holdings ?? []).filter((h: any) => h.category === 'fd')
            );
        } catch {
            setError('Could not reach the bank.');
        }
    };

    useEffect(() => { void load(); }, []);

    // Interest, wages and expenses land once per in-game day. Fetching only on
    // open meant the balances sat still while the panel was up, which is exactly
    // when a Level 1 player is watching for their first interest to arrive.
    useEffect(() => {
        const id = setInterval(() => {
            api.get('/api/bank/account').then((r) => setAccount(r.data.data)).catch(() => {});
            // Deposit values compound on the 1st; keep the cards current too.
            api.get('/api/portfolio')
                .then((r) => setDeposits((r.data.data?.holdings ?? []).filter((h: any) => h.category === 'fd')))
                .catch(() => {});
        }, MONTH_LENGTH_MS / DAYS_PER_MONTH);
        return () => clearInterval(id);
    }, []);

    // Quote every deposit against the amount typed, so the maturity figure is on
    // screen before the money is locked away rather than after.
    useEffect(() => {
        const coins = (parseInt(fdAmount, 10) || 0) * 100;
        api.get(`/api/invest/fd/products?amount=${coins}`)
            .then((r) => setProducts(r.data.data))
            .catch(() => setProducts([]));
    }, [fdAmount]);

    const move = async (direction: 'deposit' | 'withdraw') => {
        const coins = (parseInt(transferAmount, 10) || 0) * 100;
        if (coins <= 0) { setError('Enter an amount.'); return; }
        setBusy(true);
        setError('');
        try {
            await api.post(`/api/bank/${direction}`, { amount: coins });
            setTransferAmount('');
            setNotice(direction === 'deposit' ? 'Moved into savings.' : 'Moved back into cash.');
            await Promise.all([load(), refreshGameState(), sync()]);
        } catch (e: any) {
            setError(e.response?.data?.error ?? 'That did not go through.');
        } finally {
            setBusy(false);
        }
    };

    const openDeposit = async () => {
        const coins = (parseInt(fdAmount, 10) || 0) * 100;
        if (!selectedProduct || coins <= 0) { setError('Pick a term and an amount.'); return; }
        setBusy(true);
        setError('');
        try {
            // The route is mounted under /api/invest, not /api/fd.
            await api.post('/api/invest/fd/open', { fdType: selectedProduct, amount: coins });
            setFdAmount('');
            setSelectedProduct(null);
            setNotice('Deposit opened. That money is locked until maturity.');
            await Promise.all([load(), refreshGameState(), sync()]);
        } catch (e: any) {
            setError(e.response?.data?.error ?? 'Could not open the deposit.');
        } finally {
            setBusy(false);
        }
    };

    const closeDeposit = async (deposit: Deposit) => {
        if (!deposit.investmentId) return;
        setBusy(true);
        setError('');
        try {
            const response = await api.post(`/api/invest/fd/${deposit.investmentId}/close`);
            const result = response.data.data;

            if (result.isPremature) {
                setNotice(
                    `Broken early. ${formatCoins(result.payout)} is back in your cash: your ` +
                    `${formatCoins(result.deposited)} plus ${formatCoins(result.interest - result.penalty)} interest, after a ` +
                    `${formatCoins(result.penalty)} penalty (25% of the ${formatCoins(result.interest)} you had earned).`
                );
                say('l2_broke_early');
            } else {
                setNotice(`Matured. ${formatCoins(result.payout)} is back in your account.`);
            }
            await Promise.all([load(), refreshGameState(), sync()]);
        } catch (e: any) {
            setError(e.response?.data?.error ?? 'Could not close the deposit.');
        } finally {
            setBusy(false);
        }
    };

    if (!account) {
        return (
            <div className="flex justify-center py-16">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary-500 border-t-transparent" />
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* Balances */}
            <div className="grid grid-cols-2 gap-2" data-tutorial="bank-balances">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Cash in pocket
                    </p>
                    <p className="text-xl font-display font-extrabold text-slate-900 dark:text-white tabular-nums">
                        {formatCoins(account.cash)}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">Earns nothing</p>
                </div>
                <div className="rounded-xl bg-blue-50 dark:bg-blue-900/25 border border-blue-200 dark:border-blue-800 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-blue-600 dark:text-blue-400">
                        Savings
                    </p>
                    <p className="text-xl font-display font-extrabold text-slate-900 dark:text-white tabular-nums">
                        {formatCoins(account.savings)}
                    </p>
                    <p className="text-[10px] text-blue-600 dark:text-blue-400">
                        {(account.savingsApy * 100).toFixed(2)}% a year
                    </p>
                </div>
            </div>

            {notice && (
                <p className="rounded-xl bg-emerald-50 dark:bg-emerald-900/25 border border-emerald-300 dark:border-emerald-700 px-3 py-2.5 text-sm text-emerald-700 dark:text-emerald-300 leading-snug">
                    {notice}
                </p>
            )}
            {error && (
                <p className="flex items-start gap-2 rounded-xl bg-rose-50 dark:bg-rose-900/25 border border-rose-300 dark:border-rose-700 px-3 py-2.5 text-sm text-rose-700 dark:text-rose-300">
                    <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /> {error}
                </p>
            )}

            {/* Savings */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
                <div className="flex items-center gap-2 mb-1">
                    <PiggyBank className="w-5 h-5 text-blue-500" />
                    <h3 className="font-display font-bold text-slate-900 dark:text-white">Savings account</h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Earned so far {formatCoins(account.interestEarned)} · about{' '}
                    {formatCoins(account.dailyInterest)} a day at your current balance. Withdraw any time —
                    instant access is the whole point of this account.
                </p>

                <div className="flex gap-2 mt-3">
                    <input
                        type="number"
                        value={transferAmount}
                        onChange={(e) => setTransferAmount(e.target.value)}
                        placeholder="Amount"
                        className="flex-1 min-w-0 px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    />
                    <button
                        onClick={() => move('deposit')}
                        disabled={busy}
                        className="flex items-center gap-1 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-sm font-bold transition-colors cursor-pointer"
                    >
                        <ArrowDownLeft className="w-4 h-4" /> In
                    </button>
                    <button
                        onClick={() => move('withdraw')}
                        disabled={busy}
                        className="flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 disabled:opacity-40 text-slate-900 dark:text-white text-sm font-bold transition-colors cursor-pointer"
                    >
                        <ArrowUpRight className="w-4 h-4" /> Out
                    </button>
                </div>

                {level >= 1 && (
                    <div className="mt-2 space-y-1" data-tutorial="bank-rate-question">
                        <NarratorButton
                            dialogueId="l1_rate"
                            label="What does this interest rate actually mean?"
                        />
                        {account.interestEarned > 0 && (
                            <NarratorButton
                                dialogueId="l1_first_interest"
                                label="Why is the interest so small?"
                            />
                        )}
                    </div>
                )}
            </section>

            {/* Fixed deposits */}
            <section data-tutorial="bank-fd" className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
                <div className="flex items-center gap-2 mb-1">
                    <Clock className="w-5 h-5 text-emerald-500" />
                    <h3 className="font-display font-bold text-slate-900 dark:text-white">Fixed deposits</h3>
                    {!fdUnlocked && <Lock className="w-3.5 h-3.5 text-slate-400" />}
                </div>

                {!fdUnlocked ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        Unlocks at Level 2, once Benny has explained what you are agreeing to.
                    </p>
                ) : (
                    <>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                            A better rate in exchange for not touching the money. Break one early and you
                            give up {products[0] ? (products[0].earlyBreakPenalty * 100).toFixed(0) : '25'}% of the
                            interest earned so far. Your principal always comes back in full.
                        </p>

                        <NarratorButton
                            dialogueId="l2_terms"
                            label="Benny: what exactly am I agreeing to?"
                            className="mt-2"
                        />

                        {/* Open one */}
                        <input
                            type="number"
                            value={fdAmount}
                            onChange={(e) => setFdAmount(e.target.value)}
                            placeholder="How much do you want to lock away?"
                            className="w-full mt-3 px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                        />

                        <div className="mt-2 space-y-1.5">
                            {products.map((product) => (
                                <button
                                    key={product.id}
                                    onClick={() => setSelectedProduct(product.id)}
                                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm border transition-colors cursor-pointer ${
                                        selectedProduct === product.id
                                            ? 'bg-emerald-500 border-emerald-500 text-white'
                                            : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-400'
                                    }`}
                                >
                                    <span className="font-semibold">
                                        {product.termMonths} months · {(product.apy * 100).toFixed(1)}%
                                    </span>
                                    {product.maturityAmount !== null && (
                                        <span className="text-right">
                                            <span className="block font-bold tabular-nums">
                                                {formatCoins(product.maturityAmount)}
                                            </span>
                                            <span className={`block text-[10px] ${selectedProduct === product.id ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'}`}>
                                                +{formatCoins(product.interestEarned ?? 0)} interest
                                            </span>
                                        </span>
                                    )}
                                </button>
                            ))}
                        </div>

                        <button
                            onClick={openDeposit}
                            disabled={busy || !selectedProduct || !fdAmount}
                            className="w-full mt-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold transition-colors cursor-pointer"
                        >
                            Open this deposit
                        </button>

                        {/* Existing deposits */}
                        {deposits.length > 0 && (
                            <div className="mt-4 space-y-2">
                                {deposits.map((deposit) => {
                                    const now = gameState?.simTime ? new Date(gameState.simTime).getTime() : Date.now();
                                    const start = deposit.startDate ? new Date(deposit.startDate).getTime() : now;
                                    const end = deposit.maturityDate ? new Date(deposit.maturityDate).getTime() : now;
                                    const matured = deposit.isMatured || now >= end;
                                    const progress = end > start ? Math.min(1, Math.max(0, (now - start) / (end - start))) : 1;
                                    const value = deposit.principal ?? 0;
                                    const deposited = deposit.deposited ?? value;
                                    const interest = deposit.interestEarned ?? Math.max(0, value - deposited);
                                    return (
                                        <div
                                            key={deposit.investmentId ?? deposit.assetId}
                                            className="rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3"
                                        >
                                            <div className="flex items-baseline justify-between gap-2">
                                                <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                                    {deposit.name}
                                                </p>
                                                <p className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                                                    {deposit.termMonths ? `${deposit.termMonths} months · ` : ''}
                                                    {((deposit.apy ?? 0) * 100).toFixed(1)}% a year
                                                </p>
                                            </div>

                                            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
                                                <div>
                                                    <dt className="text-slate-500 dark:text-slate-400">Deposited on</dt>
                                                    <dd className="font-semibold text-slate-900 dark:text-white">{gameDate(deposit.startDate)}</dd>
                                                </div>
                                                <div>
                                                    <dt className="text-slate-500 dark:text-slate-400">Matures on</dt>
                                                    <dd className="font-semibold text-slate-900 dark:text-white">{gameDate(deposit.maturityDate)}</dd>
                                                </div>
                                                <div>
                                                    <dt className="text-slate-500 dark:text-slate-400">Amount deposited</dt>
                                                    <dd className="font-semibold text-slate-900 dark:text-white tabular-nums">{formatCoins(deposited)}</dd>
                                                </div>
                                                <div>
                                                    <dt className="text-slate-500 dark:text-slate-400">Current value</dt>
                                                    <dd className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                                        {formatCoins(value)}
                                                        <span className="ml-1 font-semibold text-[10px]">+{formatCoins(interest)}</span>
                                                    </dd>
                                                </div>
                                            </dl>

                                            <div className="mt-2 h-1 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                                                <div className="h-full bg-emerald-500" style={{ width: `${progress * 100}%` }} />
                                            </div>

                                            <div className="mt-2.5 flex items-center justify-between gap-2">
                                                <p className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">
                                                    {matured
                                                        ? 'Matured. The full value is yours.'
                                                        : `Break now: get ${formatCoins(deposit.earlyBreakPayout ?? value)} (−${formatCoins(deposit.earlyBreakPenalty ?? 0)} penalty)`}
                                                </p>
                                                <button
                                                    onClick={() => closeDeposit(deposit)}
                                                    disabled={busy}
                                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                                                        matured
                                                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                                            : 'bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300 hover:bg-rose-200 dark:hover:bg-rose-900/60'
                                                    }`}
                                                >
                                                    {matured ? 'Collect' : 'Break early'}
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        <NarratorButton
                            dialogueId="l2_maturity"
                            label="What is that maturity figure?"
                            className="mt-2"
                        />
                    </>
                )}
            </section>

            {/* Credit card */}
            {account.creditCard && (
                <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
                    <div className="flex items-center gap-2 mb-1">
                        <CreditCard className="w-5 h-5 text-rose-500" />
                        <h3 className="font-display font-bold text-slate-900 dark:text-white">Credit card</h3>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        Balance {formatCoins(account.creditCard.balance)} of a{' '}
                        {formatCoins(account.creditCard.limit)} limit, at{' '}
                        {(account.creditCard.apr * 100).toFixed(0)}% a year.{' '}
                        {account.creditCard.balance > 0
                            ? 'Clearing it in full is what makes a card free.'
                            : 'Clear — this card is currently costing you nothing.'}
                    </p>
                    <NarratorButton
                        dialogueId="l3_credit_card"
                        label="Benny: how does a card actually cost me money?"
                        className="mt-2"
                    />

                    {account.creditCard.balance > 0 && (
                        <button
                            onClick={async () => {
                                setBusy(true);
                                try {
                                    await api.post('/api/bank/card/repay', { amount: account.creditCard.balance });
                                    setNotice('Card cleared.');
                                    await Promise.all([load(), refreshGameState()]);
                                } catch (e: any) {
                                    setError(e.response?.data?.error ?? 'Could not repay the card.');
                                } finally {
                                    setBusy(false);
                                }
                            }}
                            disabled={busy || (gameState?.cash ?? 0) < account.creditCard.balance}
                            className="w-full mt-3 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-bold transition-colors cursor-pointer"
                        >
                            Pay it off in full
                        </button>
                    )}
                </section>
            )}
        </div>
    );
}
