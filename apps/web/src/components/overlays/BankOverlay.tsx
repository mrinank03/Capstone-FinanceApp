/**
 * Bank Overlay — Fixed Deposits + Savings management
 * Wired to POST /api/fd/open and GET /api/portfolio
 */

import { useEffect, useState } from 'react';
import { PiggyBank, TrendingUp, Clock, Plus, CheckCircle } from 'lucide-react';
import { api, formatCoins } from '../../services/api';
import { useGameStore } from '../../stores/game';

interface FDHolding {
    assetId: string;
    name: string;
    principal?: number;
    currentValue: number;
    apy?: number;
    maturityDate?: string;
    isMatured?: boolean;
}

const FD_TERMS = [
    { id: 'FD_3M', label: '3 Months', months: 3, rate: 4.5 },
    { id: 'FD_6M', label: '6 Months', months: 6, rate: 5.5 },
    { id: 'FD_12M', label: '1 Year', months: 12, rate: 7.0 },
    { id: 'FD_24M', label: '2 Years', months: 24, rate: 8.5 },
];

export default function BankOverlay({ onClose: _onClose }: { onClose: () => void }) {
    const [deposits, setDeposits] = useState<FDHolding[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [selectedTerm, setSelectedTerm] = useState(FD_TERMS[0]);
    const [amount, setAmount] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const { gameState, refreshGameState } = useGameStore();

    useEffect(() => {
        fetchDeposits();
    }, []);

    const fetchDeposits = async () => {
        try {
            const response = await api.get('/api/portfolio');
            const holdings = response.data.data?.holdings || [];
            setDeposits(holdings.filter((h: FDHolding) => h.name?.includes('FD') || h.apy));
        } catch (err) {
            console.error('Failed to fetch deposits:', err);
        } finally {
            setIsLoading(false);
        }
    };

    const openDeposit = async () => {
        if (!amount || parseInt(amount) <= 0) {
            setError('Enter a valid amount');
            return;
        }
        setError('');
        try {
            await api.post('/api/invest/fd/open', {
                fdType: selectedTerm.id,
                amount: parseInt(amount) * 100,
            });
            setSuccess(`Opened ${selectedTerm.label} FD for ${amount} coins!`);
            setShowForm(false);
            setAmount('');
            refreshGameState();
            fetchDeposits();
            setTimeout(() => setSuccess(''), 3000);
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to open deposit');
        }
    };

    const totalDeposits = deposits.reduce((sum, d) => sum + d.currentValue, 0);

    return (
        <div className="space-y-5">
            {success && (
                <div className="flex items-center gap-2 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 rounded-xl p-3 text-sm">
                    <CheckCircle className="w-4 h-4" />
                    {success}
                </div>
            )}

            {/* Savings Summary */}
            <div className="bg-gradient-to-br from-blue-500 to-blue-700 rounded-2xl p-5 text-white">
                <div className="flex items-center gap-2 mb-3">
                    <PiggyBank className="w-6 h-6" />
                    <span className="font-semibold">Your Savings</span>
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <p className="text-blue-200 text-xs">Cash Balance</p>
                        <p className="text-xl font-bold">{formatCoins(gameState?.cash || 0)}</p>
                    </div>
                    <div>
                        <p className="text-blue-200 text-xs">Total Deposits</p>
                        <p className="text-xl font-bold">{formatCoins(totalDeposits)}</p>
                    </div>
                </div>
            </div>

            {/* Open FD Button */}
            <button
                onClick={() => setShowForm(!showForm)}
                className="w-full btn-accent py-3 gap-2"
            >
                <Plus className="w-4 h-4" />
                Open Fixed Deposit
            </button>

            {/* FD Form */}
            {showForm && (
                <div className="card p-4 border border-amber-200 dark:border-amber-700 space-y-4">
                    <h4 className="font-semibold text-slate-900 dark:text-white">New Fixed Deposit</h4>

                    {/* Term Selection */}
                    <div className="grid grid-cols-2 gap-2">
                        {FD_TERMS.map(term => (
                            <button
                                key={term.id}
                                onClick={() => setSelectedTerm(term)}
                                className={`p-3 rounded-xl text-center transition-all ${
                                    selectedTerm.id === term.id
                                        ? 'bg-blue-500 text-white'
                                        : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600'
                                }`}
                            >
                                <p className="font-semibold text-sm">{term.label}</p>
                                <p className="text-xs mt-0.5 opacity-80">{term.rate}% APY</p>
                            </button>
                        ))}
                    </div>

                    {/* Amount */}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                            Amount (coins)
                        </label>
                        <input
                            type="number"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            className="input"
                            placeholder="Enter deposit amount..."
                            min="100"
                        />
                        <p className="text-xs text-slate-500 mt-1">
                            Available: {formatCoins(gameState?.cash || 0)}
                        </p>
                    </div>

                    {/* Projected Returns */}
                    {amount && parseInt(amount) > 0 && (
                        <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-xl p-3">
                            <div className="flex items-center gap-1.5 mb-1">
                                <TrendingUp className="w-4 h-4 text-emerald-600" />
                                <span className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                                    Projected Returns
                                </span>
                            </div>
                            <p className="text-emerald-600 dark:text-emerald-400 font-bold">
                                +{formatCoins(Math.round(parseInt(amount) * 100 * selectedTerm.rate / 100 * selectedTerm.months / 12))}
                            </p>
                            <p className="text-xs text-emerald-500">
                                after {selectedTerm.months} months at {selectedTerm.rate}% APY
                            </p>
                        </div>
                    )}

                    {error && <p className="text-rose-500 text-sm">{error}</p>}

                    <div className="flex gap-2">
                        <button onClick={() => setShowForm(false)} className="btn-secondary flex-1">Cancel</button>
                        <button onClick={openDeposit} className="btn-accent flex-1">Open Deposit</button>
                    </div>
                </div>
            )}

            {/* Active Deposits */}
            <div>
                <h4 className="font-semibold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-slate-500" />
                    Active Deposits ({deposits.length})
                </h4>

                {isLoading ? (
                    <div className="flex justify-center py-8">
                        <div className="animate-spin rounded-full h-6 w-6 border-2 border-primary-500 border-t-transparent" />
                    </div>
                ) : deposits.length === 0 ? (
                    <div className="text-center py-8 text-slate-500 dark:text-slate-400">
                        <PiggyBank className="w-10 h-10 mx-auto mb-2 opacity-50" />
                        <p>No active deposits. Open one above!</p>
                    </div>
                ) : (
                    <div className="space-y-2">
                        {deposits.map(deposit => (
                            <div key={deposit.assetId} className="card p-4 flex items-center justify-between">
                                <div>
                                    <p className="font-medium text-slate-900 dark:text-white text-sm">{deposit.name}</p>
                                    {deposit.apy && (
                                        <p className="text-xs text-emerald-600 dark:text-emerald-400">{deposit.apy}% APY</p>
                                    )}
                                    {deposit.maturityDate && (
                                        <p className="text-xs text-slate-500">
                                            Matures: {new Date(deposit.maturityDate).toLocaleDateString()}
                                        </p>
                                    )}
                                </div>
                                <div className="text-right">
                                    <p className="font-bold text-slate-900 dark:text-white">{formatCoins(deposit.currentValue)}</p>
                                    {deposit.isMatured && (
                                        <span className="text-xs bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 px-2 py-0.5 rounded-full">
                                            Matured ✓
                                        </span>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
