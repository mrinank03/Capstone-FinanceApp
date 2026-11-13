/**
 * Car Dealership: the catalogue, and a financing page for buying a car.
 *
 * The catalogue, prices and finance terms come from the server
 * (GET /api/dealership). Clicking Buy opens the financing page: choose a down
 * payment and a loan term, see the EMI, the interest and the total cost, and
 * whether the bank would approve it. The server re-checks everything on
 * POST /api/dealership/buy, takes the down payment from cash and opens the car
 * loan. Owned cars are server-side; equipping one is a local choice.
 */

import { useEffect, useMemo, useState } from 'react';
import { Car, Check, Coins, Zap, ArrowLeft, AlertTriangle, Lock } from 'lucide-react';
import { api, formatCoins } from '../../services/api';
import { useGameStore } from '../../stores/game';
import { useCustomizationStore } from '../../stores/customization';
import { VEHICLE_LOOKS } from '../../game3d/cosmetics';

interface DealerCar {
    id: string;
    name: string;
    price: number;
    speedBoost: number;
    description: string;
}

interface DealerData {
    cars: DealerCar[];
    owned: string[];
    cash: number;
    monthlyIncome: number;
    committedEmi: number;
    financeUnlocked: boolean;
    finance: {
        minDownPaymentRatio: number;
        terms: { months: number; apr: number }[];
        maxEmiToIncome: number;
    };
}

/** Standard amortising-loan instalment, in whole coins. */
function emiFor(principal: number, apr: number, months: number): number {
    if (principal <= 0) return 0;
    const r = apr / 12;
    if (r === 0) return Math.round(principal / months);
    const f = Math.pow(1 + r, months);
    return Math.round((principal * r * f) / (f - 1));
}

const pct = (x: number, digits = 0) => `${(x * 100).toFixed(digits)}%`;

function Swatch({ id, size = 'md' }: { id: string; size?: 'md' | 'lg' }) {
    const color = VEHICLE_LOOKS[id]?.color ?? '#64748b';
    // Black paint vanishes on a dark tile, so dark cars sit on a light one.
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    const dark = 0.2126 * r + 0.7152 * g + 0.0722 * b < 60;
    return (
        <div
            className={`${size === 'lg' ? 'w-20 h-14' : 'w-16 h-12'} relative rounded-xl flex items-center justify-center shrink-0 ring-1 ring-black/10`}
            style={{ backgroundColor: dark ? '#cbd5e1' : color + '33' }}
        >
            <Car className={size === 'lg' ? 'w-9 h-9' : 'w-7 h-7'} style={{ color, filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.5))' }} />
        </div>
    );
}

export default function DealershipOverlay(_props: { onClose: () => void }) {
    const [data, setData] = useState<DealerData | null>(null);
    const [error, setError] = useState('');
    const [buying, setBuying] = useState<DealerCar | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const { vehicle, equipVehicle, setOwnedVehicles } = useCustomizationStore();
    const refreshGameState = useGameStore((s) => s.refreshGameState);

    const load = async () => {
        try {
            const r = await api.get('/api/dealership');
            setData(r.data.data);
            setOwnedVehicles(r.data.data.owned);
        } catch {
            setError('Could not reach the dealership.');
        }
    };
    useEffect(() => { void load(); }, []);

    if (!data) {
        return error ? (
            <p className="text-sm text-rose-600 dark:text-rose-300">{error}</p>
        ) : (
            <div className="flex justify-center py-16">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary-500 border-t-transparent" />
            </div>
        );
    }

    if (buying) {
        return (
            <FinancingPage
                car={buying}
                data={data}
                onBack={() => setBuying(null)}
                onBought={async (message) => {
                    setBuying(null);
                    setNotice(message);
                    await Promise.all([load(), refreshGameState()]);
                    equipVehicle(buying.id);
                }}
            />
        );
    }

    const active = data.cars.find((c) => c.id === vehicle);

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2.5">
                <span className="text-xs text-slate-500 dark:text-slate-400">Cash available</span>
                <span className="flex items-center gap-1 font-bold text-slate-900 dark:text-white tabular-nums">
                    <Coins className="w-4 h-4 text-amber-500" /> {formatCoins(data.cash)}
                </span>
            </div>

            {notice && (
                <p className="rounded-xl bg-emerald-50 dark:bg-emerald-900/25 border border-emerald-300 dark:border-emerald-700 px-3 py-2.5 text-sm text-emerald-700 dark:text-emerald-300 leading-snug">
                    {notice}
                </p>
            )}

            {active && (
                <div className="flex items-center justify-between rounded-xl p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800">
                    <span className="font-semibold text-sm text-emerald-800 dark:text-emerald-200">{active.name} equipped</span>
                    <button
                        onClick={() => equipVehicle(null)}
                        className="text-xs font-semibold min-h-[36px] px-3 rounded-lg bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-600 transition-colors cursor-pointer"
                    >
                        Unequip
                    </button>
                </div>
            )}

            <div className="space-y-2.5">
                {data.cars.map((car) => {
                    const owned = data.owned.includes(car.id);
                    const isActive = vehicle === car.id;
                    return (
                        <div
                            key={car.id}
                            className={`flex items-center gap-3 rounded-2xl p-3 border transition-colors ${
                                isActive
                                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20'
                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
                            }`}
                        >
                            <div className="relative">
                                <Swatch id={car.id} />
                                {owned && (
                                    <span className="absolute -top-1.5 -right-1.5 bg-emerald-500 text-white rounded-full p-0.5 shadow">
                                        <Check className="w-2.5 h-2.5" />
                                    </span>
                                )}
                            </div>
                            <div className="flex-1 min-w-0">
                                <h4 className="font-bold text-sm text-slate-900 dark:text-white truncate">{car.name}</h4>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">{car.description}</p>
                                <div className="flex items-center gap-3 mt-1">
                                    <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">{formatCoins(car.price)}</span>
                                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                                        <Zap className="w-3 h-3" /> +{Math.round(car.speedBoost * 100)}% speed
                                    </span>
                                </div>
                            </div>
                            {owned ? (
                                <button
                                    onClick={() => equipVehicle(isActive ? null : car.id)}
                                    className={`shrink-0 min-h-[40px] px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                        isActive
                                            ? 'bg-emerald-600 text-white'
                                            : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-600'
                                    }`}
                                >
                                    {isActive ? 'Driving' : 'Equip'}
                                </button>
                            ) : (
                                <button
                                    onClick={() => { setNotice(null); setBuying(car); }}
                                    className="shrink-0 min-h-[40px] px-4 rounded-xl text-xs font-bold bg-primary-600 hover:bg-primary-500 text-white transition-colors cursor-pointer"
                                >
                                    Buy
                                </button>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

function FinancingPage({
    car,
    data,
    onBack,
    onBought,
}: {
    car: DealerCar;
    data: DealerData;
    onBack: () => void;
    onBought: (message: string) => void | Promise<void>;
}) {
    const { finance } = data;
    const minDown = Math.ceil(car.price * finance.minDownPaymentRatio);
    const [mode, setMode] = useState<'finance' | 'full'>(data.financeUnlocked ? 'finance' : 'full');
    const [downPct, setDownPct] = useState(Math.max(20, Math.round(finance.minDownPaymentRatio * 100)));
    const [months, setMonths] = useState(finance.terms.find((t) => t.months === 48)?.months ?? finance.terms[0].months);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const financing = mode === 'finance';
    const down = financing ? Math.max(minDown, Math.round((car.price * downPct) / 100)) : car.price;
    const loan = car.price - down;
    const term = finance.terms.find((t) => t.months === months)!;
    const emi = financing ? emiFor(loan, term.apr, months) : 0;
    const totalPaid = down + emi * (financing ? months : 0);
    const interest = financing ? totalPaid - car.price : 0;

    const income = data.monthlyIncome;
    const limit = Math.floor(income * finance.maxEmiToIncome);
    const afterEmi = data.committedEmi + emi;
    const ratio = income > 0 ? afterEmi / income : 1;
    const affordable = !financing || afterEmi <= limit;
    const enoughCash = data.cash >= down;
    const canBuy = enoughCash && affordable && !busy;

    const quickDowns = useMemo(
        () => [10, 20, 30, 50].filter((p) => p >= finance.minDownPaymentRatio * 100),
        [finance.minDownPaymentRatio],
    );

    const buy = async () => {
        setBusy(true);
        setError('');
        try {
            await api.post('/api/dealership/buy', {
                carId: car.id,
                downPayment: down,
                months: financing && loan > 0 ? months : undefined,
            });
            await onBought(
                financing && loan > 0
                    ? `You bought the ${car.name}: ${formatCoins(down)} down and a ${months}-month loan of ${formatCoins(loan)} at ${pct(term.apr, 1)} APR. ${formatCoins(emi)} will be taken on the 1st of each month.`
                    : `You bought the ${car.name} outright for ${formatCoins(car.price)}.`,
            );
        } catch (e: any) {
            setError(e.response?.data?.error ?? 'The purchase did not go through.');
        } finally {
            setBusy(false);
        }
    };

    const row = (label: string, value: string, strong = false) => (
        <div className="flex items-center justify-between py-1">
            <dt className={strong ? 'font-bold text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'}>{label}</dt>
            <dd className={`tabular-nums ${strong ? 'font-extrabold text-slate-900 dark:text-white' : 'font-semibold text-slate-900 dark:text-white'}`}>{value}</dd>
        </div>
    );

    return (
        <div className="space-y-4">
            <button onClick={onBack} className="flex items-center gap-1 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer">
                <ArrowLeft className="w-4 h-4" /> All cars
            </button>

            <div className="flex items-center gap-3">
                <Swatch id={car.id} size="lg" />
                <div className="min-w-0">
                    <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white leading-tight">{car.name}</h3>
                    <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">{formatCoins(car.price)}</p>
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">+{Math.round(car.speedBoost * 100)}% top speed</p>
                </div>
            </div>

            {/* Pay in full / finance */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                {(['finance', 'full'] as const).map((m) => {
                    const locked = m === 'finance' && !data.financeUnlocked;
                    return (
                        <button
                            key={m}
                            disabled={locked}
                            onClick={() => setMode(m)}
                            className={`flex items-center justify-center gap-1 py-2 rounded-lg text-sm font-bold transition-colors ${
                                mode === m
                                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow'
                                    : 'text-slate-500 dark:text-slate-400'
                            } ${locked ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                        >
                            {locked && <Lock className="w-3.5 h-3.5" />}
                            {m === 'finance' ? 'Finance' : 'Pay in full'}
                        </button>
                    );
                })}
            </div>
            {!data.financeUnlocked && (
                <p className="text-xs text-slate-500 dark:text-slate-400">Car loans unlock at Level 3, together with the rest of the bank's loans.</p>
            )}

            {financing && (
                <>
                    {/* Down payment */}
                    <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
                        <div className="flex items-baseline justify-between">
                            <p className="text-sm font-bold text-slate-900 dark:text-white">Down payment</p>
                            <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                                {formatCoins(down)} <span className="text-slate-500 dark:text-slate-400 font-semibold">({Math.round((down / car.price) * 100)}%)</span>
                            </p>
                        </div>
                        <input
                            type="range"
                            min={Math.round(finance.minDownPaymentRatio * 100)}
                            max={90}
                            step={1}
                            value={downPct}
                            onChange={(e) => setDownPct(parseInt(e.target.value, 10))}
                            className="w-full mt-3 accent-primary-500"
                        />
                        <div className="flex gap-1.5 mt-2">
                            {quickDowns.map((p) => (
                                <button
                                    key={p}
                                    onClick={() => setDownPct(p)}
                                    className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                                        downPct === p ? 'bg-primary-600 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                                    }`}
                                >
                                    {p}%
                                </button>
                            ))}
                        </div>
                        <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                            Lenders want at least {pct(finance.minDownPaymentRatio)} down. More down means a smaller loan and less interest.
                        </p>
                    </section>

                    {/* Term */}
                    <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
                        <p className="text-sm font-bold text-slate-900 dark:text-white">Loan term</p>
                        <div className="grid grid-cols-3 gap-1.5 mt-2">
                            {finance.terms.map((t) => (
                                <button
                                    key={t.months}
                                    onClick={() => setMonths(t.months)}
                                    className={`py-2 rounded-lg text-center transition-colors cursor-pointer ${
                                        months === t.months
                                            ? 'bg-primary-600 text-white'
                                            : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                                    }`}
                                >
                                    <span className="block text-xs font-bold">{t.months} months</span>
                                    <span className={`block text-[10px] ${months === t.months ? 'text-white/80' : 'text-slate-500 dark:text-slate-400'}`}>
                                        {pct(t.apr, 1)} APR
                                    </span>
                                </button>
                            ))}
                        </div>
                        <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                            Longer terms lower the monthly payment but carry a higher rate and much more interest overall.
                        </p>
                    </section>
                </>
            )}

            {/* Summary */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
                <dl className="text-sm">
                    {row('Car price', formatCoins(car.price))}
                    {row(financing ? 'Down payment (from cash)' : 'Paid from cash', formatCoins(down))}
                    {financing && (
                        <>
                            {row('Loan amount', formatCoins(loan))}
                            {row('Interest rate', `${pct(term.apr, 1)} APR, fixed`)}
                            {row('Monthly payment (EMI)', `${formatCoins(emi)} × ${months}`)}
                            {row('Total interest', formatCoins(interest))}
                        </>
                    )}
                    <div className="mt-1.5 pt-1.5 border-t border-slate-200 dark:border-slate-700">
                        {row('Total cost of the car', formatCoins(totalPaid), true)}
                    </div>
                </dl>
            </section>

            {/* Affordability */}
            {financing && (
                <section className={`rounded-xl border p-3 ${affordable ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20' : 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-900/20'}`}>
                    <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-600 dark:text-slate-300">All loan payments vs income</span>
                        <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                            {pct(Math.min(ratio, 9.99))} of {pct(finance.maxEmiToIncome)} allowed
                        </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div
                            className={`h-full ${affordable ? 'bg-emerald-500' : 'bg-rose-500'}`}
                            style={{ width: `${Math.min(100, (ratio / finance.maxEmiToIncome) * 100)}%` }}
                        />
                    </div>
                    <p className={`mt-2 text-xs ${affordable ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}`}>
                        {affordable
                            ? `The bank would approve this. Income ${formatCoins(income)} a month; loan payments would total ${formatCoins(afterEmi)}.`
                            : `The bank would refuse: payments of ${formatCoins(afterEmi)} exceed ${formatCoins(limit)} (half your income). Put more down or pick a longer term.`}
                    </p>
                </section>
            )}

            {!enoughCash && (
                <p className="flex items-start gap-2 text-xs text-rose-600 dark:text-rose-300">
                    <AlertTriangle className="w-4 h-4 shrink-0" /> You have {formatCoins(data.cash)} in cash, which is not enough for {financing ? 'this down payment' : 'the full price'}.
                </p>
            )}
            {error && (
                <p className="flex items-start gap-2 text-xs text-rose-600 dark:text-rose-300">
                    <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
                </p>
            )}

            <button
                onClick={buy}
                disabled={!canBuy}
                className="w-full py-3 rounded-xl bg-primary-600 hover:bg-primary-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold transition-colors cursor-pointer"
            >
                {busy ? 'Processing…' : financing ? `Buy with ${formatCoins(down)} down` : `Pay ${formatCoins(car.price)}`}
            </button>
        </div>
    );
}
