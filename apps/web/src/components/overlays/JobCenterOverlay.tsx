/**
 * Job Center Overlay — Finance-themed rotating tasks
 * Each task presents a real financial scenario with multiple-choice answers.
 * Tasks rotate: 2 active at a time, with cooldowns and new-task notifications.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { Clock, Coins, CheckCircle, XCircle, RefreshCw } from 'lucide-react';
import { api, formatCoins } from '../../services/api';
import { useGameStore } from '../../stores/game';
import { pushTaskNotification } from '../hud/TaskNotification';

// ─── Finance Task Definitions ──────────────────────────────────────────────

interface TaskOption {
    text: string;
    correct: boolean;
    explanation: string;
}

interface FinanceTask {
    id: string;
    title: string;
    emoji: string;
    category: string;
    scenario: string;
    options: TaskOption[];
    reward: number;     // coins (internal: multiply by 100 already done)
    xpReward: number;
    cooldown: number;   // seconds until this task can appear again
    timeLimit: number;   // seconds to answer
}

// Dynamic scenario generators — each call returns a fresh question
function generateBudgetTask(): FinanceTask {
    const incomes = [3000, 5000, 8000, 10000];
    const income = incomes[Math.floor(Math.random() * incomes.length)];
    const rent = Math.round(income * (0.25 + Math.random() * 0.1));
    const food = Math.round(income * (0.1 + Math.random() * 0.05));
    const remaining = income - rent - food;
    const savingsTarget = Math.round(remaining * 0.5);
    const wrongAnswers = [
        Math.round(savingsTarget * 0.5),
        Math.round(savingsTarget * 1.5),
        Math.round(remaining * 0.9),
    ];

    return {
        id: 'budget',
        title: 'Budget Challenge',
        emoji: '💰',
        category: 'Budgeting',
        scenario: `You earn ${income} coins/month. Rent is ${rent} and food is ${food}. After essentials, you have ${remaining} coins left. What's a smart savings target (about 50% of remaining)?`,
        options: shuffle([
            { text: `${savingsTarget} coins`, correct: true, explanation: `Saving ~50% of discretionary income (${remaining} remaining) = ${savingsTarget} coins. Great budgeting!` },
            { text: `${wrongAnswers[0]} coins`, correct: false, explanation: `That's only ~25% of your remaining income. Try to save at least 50% for financial security.` },
            { text: `${wrongAnswers[1]} coins`, correct: false, explanation: `That's about 75% — ambitious but leaves very little for enjoyment. Balance is key!` },
            { text: `${wrongAnswers[2]} coins`, correct: false, explanation: `Saving 90% is unrealistic long-term. A sustainable target is around 50%.` },
        ]),
        reward: 8000,
        xpReward: 20,
        cooldown: 120,
        timeLimit: 30,
    };
}

function generateInterestTask(): FinanceTask {
    const principals = [1000, 2000, 5000, 10000];
    const rates = [5, 7, 8, 10];
    const principal = principals[Math.floor(Math.random() * principals.length)];
    const rate = rates[Math.floor(Math.random() * rates.length)];
    const years = Math.floor(Math.random() * 3) + 1;
    const interest = Math.round(principal * rate * years / 100);
    const total = principal + interest;

    const wrongTotals = [
        principal + Math.round(interest * 0.5),
        principal + Math.round(interest * 2),
        principal,
    ];

    return {
        id: 'interest',
        title: 'Interest Calculator',
        emoji: '🧮',
        category: 'Savings',
        scenario: `You deposit ${principal} coins in a bank at ${rate}% simple interest per year. How much will you have after ${years} year${years > 1 ? 's' : ''}?`,
        options: shuffle([
            { text: `${total} coins`, correct: true, explanation: `Simple interest = Principal × Rate × Time = ${principal} × ${rate}% × ${years} = ${interest}. Total = ${total} coins!` },
            { text: `${wrongTotals[0]} coins`, correct: false, explanation: `You calculated only half the interest. Remember: Interest = P × R × T / 100.` },
            { text: `${wrongTotals[1]} coins`, correct: false, explanation: `That's double the actual interest. Double-check your calculation!` },
            { text: `${wrongTotals[2]} coins`, correct: false, explanation: `That's just the principal! Your money earns interest in the bank.` },
        ]),
        reward: 6000,
        xpReward: 15,
        cooldown: 120,
        timeLimit: 25,
    };
}

function generateStockPickerTask(): FinanceTask {
    const stocks = [
        { name: 'NovaTech', pe: 25, growth: 15, risk: 'High' },
        { name: 'SafeBank', pe: 12, growth: 5, risk: 'Low' },
        { name: 'GreenEnergy', pe: 30, growth: 20, risk: 'High' },
        { name: 'FoodCorp', pe: 15, growth: 8, risk: 'Medium' },
        { name: 'CloudAI', pe: 40, growth: 25, risk: 'Very High' },
        { name: 'SteelWorks', pe: 10, growth: 3, risk: 'Low' },
    ];
    const picked = shuffle([...stocks]).slice(0, 3);
    // Best value = lowest PE with decent growth
    const scored = picked.map(s => ({ ...s, score: s.growth / s.pe }));
    scored.sort((a, b) => b.score - a.score);
    const best = scored[0];

    return {
        id: 'stockpicker',
        title: 'Smart Investor',
        emoji: '📊',
        category: 'Investing',
        scenario: `Which stock looks like the best value? Consider both growth potential and valuation (P/E ratio).`,
        options: scored.map((s, i) => ({
            text: `${s.name} — P/E: ${s.pe}, Growth: ${s.growth}%, Risk: ${s.risk}`,
            correct: i === 0,
            explanation: i === 0
                ? `${s.name} has the best growth-to-valuation ratio (${s.growth}% growth at P/E ${s.pe}). Lower P/E with solid growth = better value!`
                : `${s.name} has a growth/PE ratio of ${(s.growth / s.pe).toFixed(2)}, which isn't as attractive as ${best.name}'s ${(best.growth / best.pe).toFixed(2)}.`,
        })),
        reward: 10000,
        xpReward: 25,
        cooldown: 180,
        timeLimit: 30,
    };
}

function generatePriceComparisonTask(): FinanceTask {
    const items = ['cereal', 'juice', 'rice', 'shampoo', 'pasta', 'soap'];
    const item = items[Math.floor(Math.random() * items.length)];
    const units = ['500g', '1kg', '750ml', '250g'];
    const weights = [500, 1000, 750, 250];
    const idx = Math.floor(Math.random() * units.length);
    
    const basePrice = Math.round(10 + Math.random() * 40);
    const prices = [
        { size: units[0], amount: weights[0], price: basePrice },
        { size: units[1], amount: weights[1], price: Math.round(basePrice * 1.7) },
        { size: units[2], amount: weights[2], price: Math.round(basePrice * 1.6) },
    ];
    
    const perUnit = prices.map(p => ({ ...p, unitPrice: p.price / p.amount }));
    perUnit.sort((a, b) => a.unitPrice - b.unitPrice);
    const best = perUnit[0];

    return {
        id: 'pricecompare',
        title: 'Bargain Hunter',
        emoji: '🏷️',
        category: 'Smart Spending',
        scenario: `You're shopping for ${item}. Which is the best deal per unit?`,
        options: perUnit.map((p, i) => ({
            text: `${p.size} for ${p.price} coins (${(p.unitPrice * 100).toFixed(1)} per 100g)`,
            correct: i === 0,
            explanation: i === 0
                ? `At ${(p.unitPrice * 100).toFixed(1)} coins per 100g, this is the cheapest per unit. Always compare unit prices!`
                : `This costs ${(p.unitPrice * 100).toFixed(1)} per 100g — more expensive than the best deal at ${(best.unitPrice * 100).toFixed(1)}.`,
        })),
        reward: 5000,
        xpReward: 10,
        cooldown: 90,
        timeLimit: 20,
    };
}

function generateTaxTask(): FinanceTask {
    const incomes = [50000, 75000, 100000, 120000];
    const rates = [10, 15, 20, 25];
    const income = incomes[Math.floor(Math.random() * incomes.length)];
    const rate = rates[Math.floor(Math.random() * rates.length)];
    const tax = Math.round(income * rate / 100);
    const takeHome = income - tax;
    
    const wrongAnswers = [
        income - Math.round(tax * 0.5),
        income - Math.round(tax * 1.5),
        income,
    ];

    return {
        id: 'tax',
        title: 'Tax Estimator',
        emoji: '💸',
        category: 'Taxes',
        scenario: `Your annual income is ${(income / 100).toFixed(0)} coins and the tax rate is ${rate}%. What's your take-home pay?`,
        options: shuffle([
            { text: `${(takeHome / 100).toFixed(0)} coins`, correct: true, explanation: `Tax = ${(income / 100).toFixed(0)} × ${rate}% = ${(tax / 100).toFixed(0)}. Take-home = ${(takeHome / 100).toFixed(0)} coins.` },
            { text: `${(wrongAnswers[0] / 100).toFixed(0)} coins`, correct: false, explanation: `You underestimated the taxes. Remember to multiply income by the full tax rate.` },
            { text: `${(wrongAnswers[1] / 100).toFixed(0)} coins`, correct: false, explanation: `That's too much tax! Only ${rate}% of your income goes to taxes.` },
            { text: `${(wrongAnswers[2] / 100).toFixed(0)} coins`, correct: false, explanation: `That's your gross income! You need to subtract ${rate}% for taxes.` },
        ]),
        reward: 7000,
        xpReward: 15,
        cooldown: 150,
        timeLimit: 25,
    };
}

function generateSavingsGoalTask(): FinanceTask {
    const goals = [
        { name: 'new bike', cost: 5000 },
        { name: 'gaming console', cost: 15000 },
        { name: 'vacation trip', cost: 25000 },
        { name: 'laptop', cost: 40000 },
    ];
    const goal = goals[Math.floor(Math.random() * goals.length)];
    const months = Math.floor(Math.random() * 6) + 3;
    const monthly = Math.round(goal.cost / months);

    const wrongAnswers = [
        Math.round(monthly * 0.6),
        Math.round(monthly * 1.8),
        Math.round(goal.cost / 2),
    ];

    return {
        id: 'savingsgoal',
        title: 'Savings Planner',
        emoji: '🎯',
        category: 'Goal Setting',
        scenario: `You want to buy a ${goal.name} that costs ${(goal.cost / 100).toFixed(0)} coins. You have ${months} months. How much should you save each month?`,
        options: shuffle([
            { text: `${(monthly / 100).toFixed(0)} coins/month`, correct: true, explanation: `${(goal.cost / 100).toFixed(0)} ÷ ${months} months = ${(monthly / 100).toFixed(0)} coins per month. You'll reach your goal right on time!` },
            { text: `${(wrongAnswers[0] / 100).toFixed(0)} coins/month`, correct: false, explanation: `That's too little — you'd only save ${(wrongAnswers[0] * months / 100).toFixed(0)} in ${months} months, not enough for ${(goal.cost / 100).toFixed(0)}.` },
            { text: `${(wrongAnswers[1] / 100).toFixed(0)} coins/month`, correct: false, explanation: `That's more than needed. You'd reach your goal faster, but it might strain your budget.` },
            { text: `${(wrongAnswers[2] / 100).toFixed(0)} coins/month`, correct: false, explanation: `That would mean saving it all in 2 months — not spread across ${months}.` },
        ]),
        reward: 9000,
        xpReward: 20,
        cooldown: 180,
        timeLimit: 25,
    };
}

// Utility: shuffle array
function shuffle<T>(arr: T[]): T[] {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

// Task generators pool
const TASK_GENERATORS = [
    generateBudgetTask,
    generateInterestTask,
    generateStockPickerTask,
    generatePriceComparisonTask,
    generateTaxTask,
    generateSavingsGoalTask,
];

// ─── Component ──────────────────────────────────────────────────────────────

interface ActiveTask {
    task: FinanceTask;
    state: 'available' | 'active' | 'correct' | 'wrong' | 'timeout';
    selectedOption: number | null;
    timeLeft: number;
}

export default function JobCenterOverlay({ onClose: _onClose }: { onClose: () => void }) {
    const { refreshGameState } = useGameStore();
    const [activeTasks, setActiveTasks] = useState<ActiveTask[]>([]);
    const [cooldowns, setCooldowns] = useState<Record<string, number>>({});
    const [currentTask, setCurrentTask] = useState<ActiveTask | null>(null);
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const notifiedRef = useRef<Set<string>>(new Set());

    // Generate 2 random tasks initially, avoiding cooldowns
    const generateTasks = useCallback(() => {
        const available = TASK_GENERATORS.filter(gen => {
            const sample = gen();
            return !cooldowns[sample.id] || cooldowns[sample.id] <= 0;
        });

        const selected = shuffle(available).slice(0, 2);
        const tasks: ActiveTask[] = selected.map(gen => ({
            task: gen(),
            state: 'available',
            selectedOption: null,
            timeLeft: 0,
        }));

        setActiveTasks(tasks);

        // Notify for new tasks (only ones we haven't notified about yet)
        tasks.forEach(t => {
            const key = t.task.id + '_' + Date.now();
            if (!notifiedRef.current.has(t.task.id)) {
                pushTaskNotification(t.task.emoji, t.task.title, t.task.reward);
                notifiedRef.current.add(t.task.id);
                // Clear the notified flag after cooldown so it can notify again
                setTimeout(() => notifiedRef.current.delete(t.task.id), (t.task.cooldown + 10) * 1000);
            }
        });
    }, [cooldowns]);

    useEffect(() => {
        generateTasks();
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // Cooldown ticker
    useEffect(() => {
        const interval = setInterval(() => {
            setCooldowns(prev => {
                const next = { ...prev };
                let changed = false;
                Object.keys(next).forEach(key => {
                    next[key] = Math.max(0, next[key] - 1);
                    if (next[key] === 0) {
                        delete next[key];
                        changed = true;
                    }
                });
                return changed ? next : prev;
            });
        }, 1000);
        return () => clearInterval(interval);
    }, []);

    // Auto-regenerate tasks when all are completed/on cooldown
    useEffect(() => {
        if (activeTasks.length === 0 || activeTasks.every(t => t.state !== 'available')) {
            const timer = setTimeout(() => {
                generateTasks();
            }, 3000);
            return () => clearTimeout(timer);
        }
    }, [activeTasks, generateTasks]);

    // Task rotation: every 90 seconds, swap out one task
    useEffect(() => {
        const rotateInterval = setInterval(() => {
            setActiveTasks(prev => {
                const availableTasks = prev.filter(t => t.state === 'available');
                if (availableTasks.length < 2) {
                    // Generate new tasks
                    const available = TASK_GENERATORS.filter(gen => {
                        const sample = gen();
                        return !cooldowns[sample.id] || cooldowns[sample.id] <= 0;
                    });
                    if (available.length > 0) {
                        const gen = shuffle(available)[0];
                        const newTask: ActiveTask = {
                            task: gen(),
                            state: 'available',
                            selectedOption: null,
                            timeLeft: 0,
                        };
                        pushTaskNotification(newTask.task.emoji, newTask.task.title, newTask.task.reward);
                        return [...prev.filter(t => t.state === 'available'), newTask].slice(0, 2);
                    }
                }
                return prev;
            });
        }, 90000);
        return () => clearInterval(rotateInterval);
    }, [cooldowns]);

    const startTask = useCallback((task: ActiveTask) => {
        const active: ActiveTask = {
            ...task,
            state: 'active',
            timeLeft: task.task.timeLimit,
        };
        setCurrentTask(active);

        timerRef.current = setInterval(() => {
            setCurrentTask(prev => {
                if (!prev) return null;
                if (prev.timeLeft <= 1) {
                    if (timerRef.current) clearInterval(timerRef.current);
                    return { ...prev, timeLeft: 0, state: 'timeout' };
                }
                return { ...prev, timeLeft: prev.timeLeft - 1 };
            });
        }, 1000);
    }, []);

    const selectAnswer = useCallback(async (optionIndex: number) => {
        if (!currentTask || currentTask.state !== 'active') return;
        if (timerRef.current) clearInterval(timerRef.current);

        const isCorrect = currentTask.task.options[optionIndex].correct;
        const newState: ActiveTask = {
            ...currentTask,
            state: isCorrect ? 'correct' : 'wrong',
            selectedOption: optionIndex,
        };
        setCurrentTask(newState);

        if (isCorrect) {
            // Award coins via the API if possible, otherwise just refresh
            try {
                await api.post('/api/sim/reward', {
                    amount: currentTask.task.reward,
                    reason: `Completed task: ${currentTask.task.title}`,
                });
            } catch {
                // If endpoint doesn't exist, that's ok — the game state refresh will handle it
            }
            refreshGameState();
        }

        // Set cooldown for this task
        setCooldowns(cd => ({ ...cd, [currentTask.task.id]: currentTask.task.cooldown }));

        // Remove from active tasks
        setActiveTasks(prev => prev.filter(t => t.task.id !== currentTask.task.id));
    }, [currentTask, refreshGameState]);

    const backToList = useCallback(() => {
        setCurrentTask(null);
        if (timerRef.current) clearInterval(timerRef.current);
    }, []);

    useEffect(() => {
        return () => {
            if (timerRef.current) clearInterval(timerRef.current);
        };
    }, []);

    // ─── Active Task View ───
    if (currentTask) {
        const task = currentTask.task;
        const isDone = currentTask.state === 'correct' || currentTask.state === 'wrong' || currentTask.state === 'timeout';

        // Result screen
        if (isDone) {
            return (
                <div className="space-y-5 py-4">
                    <div className="text-center">
                        <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-3 ${
                            currentTask.state === 'correct'
                                ? 'bg-emerald-100 dark:bg-emerald-900/30'
                                : 'bg-rose-100 dark:bg-rose-900/30'
                        }`}>
                            {currentTask.state === 'correct'
                                ? <CheckCircle className="w-10 h-10 text-emerald-500" />
                                : <XCircle className="w-10 h-10 text-rose-500" />
                            }
                        </div>
                        <h3 className="text-2xl font-display font-bold text-slate-900 dark:text-white">
                            {currentTask.state === 'correct' ? 'Correct! 🎉' : currentTask.state === 'timeout' ? 'Time\'s Up! ⏰' : 'Not Quite! 📚'}
                        </h3>
                    </div>

                    {/* Show reward or explanation */}
                    {currentTask.state === 'correct' && (
                        <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-4 text-center">
                            <div className="flex items-center justify-center gap-2">
                                <Coins className="w-6 h-6 text-amber-500" />
                                <span className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                                    +{formatCoins(task.reward)}
                                </span>
                            </div>
                        </div>
                    )}

                    {/* Explanation */}
                    <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4">
                        <p className="text-sm font-medium text-blue-800 dark:text-blue-300 mb-1">💡 Learn:</p>
                        <p className="text-sm text-blue-700 dark:text-blue-400">
                            {currentTask.selectedOption !== null
                                ? task.options[currentTask.selectedOption].explanation
                                : task.options.find(o => o.correct)?.explanation
                            }
                        </p>
                    </div>

                    <button onClick={backToList} className="btn-primary w-full py-3">
                        Back to Tasks
                    </button>
                </div>
            );
        }

        // Active question
        return (
            <div className="space-y-5 py-2">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <span className="text-2xl">{task.emoji}</span>
                        <div>
                            <h3 className="font-bold text-slate-900 dark:text-white">{task.title}</h3>
                            <span className="text-xs text-slate-500 bg-slate-100 dark:bg-slate-700 px-2 py-0.5 rounded-full">{task.category}</span>
                        </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <Clock className={`w-5 h-5 ${currentTask.timeLeft <= 5 ? 'text-rose-500' : 'text-slate-500'}`} />
                        <span className={`text-xl font-mono font-bold ${
                            currentTask.timeLeft <= 5 ? 'text-rose-500 animate-pulse' : 'text-slate-700 dark:text-slate-200'
                        }`}>
                            {currentTask.timeLeft}s
                        </span>
                    </div>
                </div>

                {/* Scenario */}
                <div className="bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-800 dark:to-slate-700 rounded-xl p-4">
                    <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">{task.scenario}</p>
                </div>

                {/* Reward preview */}
                <div className="flex items-center gap-1.5 text-sm">
                    <Coins className="w-4 h-4 text-amber-500" />
                    <span className="text-amber-600 dark:text-amber-400 font-semibold">+{formatCoins(task.reward)} reward</span>
                </div>

                {/* Options */}
                <div className="space-y-2">
                    {task.options.map((option, i) => (
                        <button
                            key={i}
                            onClick={() => selectAnswer(i)}
                            className="w-full text-left p-4 rounded-xl border-2 border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 hover:border-primary-400 dark:hover:border-primary-500 hover:bg-primary-50 dark:hover:bg-primary-900/20 transition-all active:scale-[0.98]"
                        >
                            <div className="flex items-start gap-3">
                                <span className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-sm font-bold text-slate-600 dark:text-slate-300 shrink-0 mt-0.5">
                                    {String.fromCharCode(65 + i)}
                                </span>
                                <span className="text-sm text-slate-700 dark:text-slate-200">{option.text}</span>
                            </div>
                        </button>
                    ))}
                </div>
            </div>
        );
    }

    // ─── Task List View ───
    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <p className="text-slate-500 dark:text-slate-400 text-sm">
                    Complete finance challenges to earn coins and learn!
                </p>
                <button
                    onClick={generateTasks}
                    className="text-xs text-primary-500 hover:text-primary-400 flex items-center gap-1 font-medium"
                >
                    <RefreshCw className="w-3 h-3" /> Refresh
                </button>
            </div>

            {activeTasks.length === 0 ? (
                <div className="text-center py-10 text-slate-500 dark:text-slate-400">
                    <Clock className="w-12 h-12 mx-auto mb-3 opacity-40" />
                    <p className="font-medium">All tasks on cooldown</p>
                    <p className="text-sm mt-1">New tasks will appear shortly!</p>
                </div>
            ) : (
                activeTasks.map(activeTask => {
                    const task = activeTask.task;
                    const isOnCooldown = (cooldowns[task.id] || 0) > 0;

                    return (
                        <div
                            key={task.id}
                            className="card p-5 border border-slate-200 dark:border-slate-700 hover:border-amber-300 dark:hover:border-amber-600 transition-colors"
                        >
                            <div className="flex items-start gap-4">
                                <div className="w-14 h-14 bg-gradient-to-br from-amber-100 to-amber-200 dark:from-amber-900/40 dark:to-amber-800/30 rounded-xl flex items-center justify-center text-2xl flex-shrink-0 shadow-sm">
                                    {task.emoji}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h4 className="font-bold text-slate-900 dark:text-white">{task.title}</h4>
                                    <span className="text-[10px] text-slate-500 bg-slate-100 dark:bg-slate-700 px-1.5 py-0.5 rounded-full">
                                        {task.category}
                                    </span>
                                    <div className="flex items-center gap-3 mt-2 text-xs">
                                        <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold">
                                            <Coins className="w-3.5 h-3.5" />
                                            +{formatCoins(task.reward)}
                                        </span>
                                        <span className="flex items-center gap-1 text-slate-500">
                                            <Clock className="w-3.5 h-3.5" />
                                            {task.timeLimit}s
                                        </span>
                                    </div>
                                </div>
                                <button
                                    onClick={() => startTask(activeTask)}
                                    disabled={isOnCooldown}
                                    className={`flex-shrink-0 px-4 py-2.5 rounded-xl font-semibold text-sm transition-all ${
                                        isOnCooldown
                                            ? 'bg-slate-200 dark:bg-slate-700 text-slate-400 cursor-not-allowed'
                                            : 'bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:from-amber-600 hover:to-orange-600 active:scale-95 shadow-md'
                                    }`}
                                >
                                    {isOnCooldown ? `${cooldowns[task.id]}s` : 'Start'}
                                </button>
                            </div>
                        </div>
                    );
                })
            )}

            {/* Cooldown info */}
            {Object.keys(cooldowns).length > 0 && (
                <div className="text-center text-xs text-slate-400 pt-2">
                    {Object.keys(cooldowns).length} task{Object.keys(cooldowns).length > 1 ? 's' : ''} on cooldown — new tasks rotate in automatically
                </div>
            )}
        </div>
    );
}
