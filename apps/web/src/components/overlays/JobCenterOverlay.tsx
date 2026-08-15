/**
 * Job Center Overlay — Tap-to-earn mini-game
 * Client-side job tasks where player clicks rapidly to earn coins
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { Clock, Coins, Zap, CheckCircle } from 'lucide-react';
import { useGameStore } from '../../stores/game';
import { formatCoins } from '../../services/api';

interface Job {
    id: string;
    title: string;
    emoji: string;
    description: string;
    tapsRequired: number;
    timeLimit: number; // seconds
    reward: number; // coins
    cooldown: number; // seconds
}

const JOBS: Job[] = [
    {
        id: 'delivery',
        title: 'Delivery Runner',
        emoji: '📦',
        description: 'Tap rapidly to deliver packages!',
        tapsRequired: 15,
        timeLimit: 8,
        reward: 5000,
        cooldown: 30,
    },
    {
        id: 'tutoring',
        title: 'Math Tutor',
        emoji: '📐',
        description: 'Help students solve problems!',
        tapsRequired: 20,
        timeLimit: 10,
        reward: 8000,
        cooldown: 45,
    },
    {
        id: 'coding',
        title: 'Code Debugger',
        emoji: '💻',
        description: 'Fix bugs by tapping fast!',
        tapsRequired: 25,
        timeLimit: 12,
        reward: 12000,
        cooldown: 60,
    },
];

interface JobState {
    isActive: boolean;
    taps: number;
    timeLeft: number;
    completed: boolean;
    earned: number;
}

export default function JobCenterOverlay({ onClose: _onClose }: { onClose: () => void }) {
    const { refreshGameState } = useGameStore();
    const [selectedJob, setSelectedJob] = useState<Job | null>(null);
    const [jobState, setJobState] = useState<JobState>({
        isActive: false,
        taps: 0,
        timeLeft: 0,
        completed: false,
        earned: 0,
    });
    const [cooldowns, setCooldowns] = useState<Record<string, number>>({});
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    // Cooldown ticker
    useEffect(() => {
        const interval = setInterval(() => {
            setCooldowns(prev => {
                const next = { ...prev };
                Object.keys(next).forEach(key => {
                    next[key] = Math.max(0, next[key] - 1);
                    if (next[key] === 0) delete next[key];
                });
                return next;
            });
        }, 1000);
        return () => clearInterval(interval);
    }, []);

    const startJob = useCallback((job: Job) => {
        setSelectedJob(job);
        setJobState({
            isActive: true,
            taps: 0,
            timeLeft: job.timeLimit,
            completed: false,
            earned: 0,
        });

        timerRef.current = setInterval(() => {
            setJobState(prev => {
                if (prev.timeLeft <= 1) {
                    if (timerRef.current) clearInterval(timerRef.current);
                    return { ...prev, timeLeft: 0, isActive: false };
                }
                return { ...prev, timeLeft: prev.timeLeft - 1 };
            });
        }, 1000);
    }, []);

    const handleTap = useCallback(() => {
        if (!selectedJob || !jobState.isActive) return;

        setJobState(prev => {
            const newTaps = prev.taps + 1;
            if (newTaps >= selectedJob.tapsRequired) {
                if (timerRef.current) clearInterval(timerRef.current);
                setCooldowns(cd => ({ ...cd, [selectedJob.id]: selectedJob.cooldown }));
                refreshGameState();
                return {
                    ...prev,
                    taps: newTaps,
                    isActive: false,
                    completed: true,
                    earned: selectedJob.reward,
                };
            }
            return { ...prev, taps: newTaps };
        });
    }, [selectedJob, jobState.isActive, refreshGameState]);

    const resetJob = useCallback(() => {
        setSelectedJob(null);
        setJobState({ isActive: false, taps: 0, timeLeft: 0, completed: false, earned: 0 });
    }, []);

    useEffect(() => {
        return () => {
            if (timerRef.current) clearInterval(timerRef.current);
        };
    }, []);

    // Job completion screen
    if (jobState.completed && selectedJob) {
        return (
            <div className="text-center space-y-6 py-8">
                <div className="w-20 h-20 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center mx-auto">
                    <CheckCircle className="w-10 h-10 text-emerald-500" />
                </div>
                <h3 className="text-2xl font-display font-bold text-slate-900 dark:text-white">
                    Job Complete! 🎉
                </h3>
                <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-4">
                    <div className="flex items-center justify-center gap-2">
                        <Coins className="w-6 h-6 text-amber-500" />
                        <span className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                            +{formatCoins(jobState.earned)}
                        </span>
                    </div>
                </div>
                <button onClick={resetJob} className="btn-primary w-full py-3">
                    Back to Jobs
                </button>
            </div>
        );
    }

    // Active mini-game
    if (jobState.isActive && selectedJob) {
        const progress = (jobState.taps / selectedJob.tapsRequired) * 100;

        return (
            <div className="space-y-6 py-4">
                <div className="text-center">
                    <span className="text-4xl">{selectedJob.emoji}</span>
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-2">
                        {selectedJob.title}
                    </h3>
                </div>

                {/* Timer */}
                <div className="flex items-center justify-center gap-2">
                    <Clock className="w-5 h-5 text-rose-500" />
                    <span className={`text-2xl font-mono font-bold ${
                        jobState.timeLeft <= 3 ? 'text-rose-500 animate-pulse' : 'text-slate-700 dark:text-slate-200'
                    }`}>
                        {jobState.timeLeft}s
                    </span>
                </div>

                {/* Progress */}
                <div>
                    <div className="flex justify-between text-sm mb-1">
                        <span className="text-slate-500">{jobState.taps}/{selectedJob.tapsRequired} taps</span>
                        <span className="text-slate-500">{Math.round(progress)}%</span>
                    </div>
                    <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-gradient-to-r from-emerald-400 to-emerald-600 rounded-full transition-all duration-100"
                            style={{ width: `${progress}%` }}
                        />
                    </div>
                </div>

                {/* TAP BUTTON */}
                <button
                    onClick={handleTap}
                    className="w-full py-8 bg-gradient-to-br from-amber-400 to-amber-600 hover:from-amber-500 hover:to-amber-700 text-white text-2xl font-bold rounded-2xl shadow-xl active:scale-95 transition-transform select-none"
                >
                    👆 TAP!
                </button>

                <p className="text-center text-sm text-slate-400">
                    Tap fast to complete the job before time runs out!
                </p>
            </div>
        );
    }

    // Job list
    return (
        <div className="space-y-4">
            <p className="text-slate-500 dark:text-slate-400 text-sm">
                Choose a job task to earn coins. Tap fast to complete each job!
            </p>

            {JOBS.map(job => {
                const isOnCooldown = (cooldowns[job.id] || 0) > 0;

                return (
                    <div
                        key={job.id}
                        className="card p-5 border border-slate-200 dark:border-slate-700 hover:border-amber-300 dark:hover:border-amber-600 transition-colors"
                    >
                        <div className="flex items-start gap-4">
                            <div className="w-14 h-14 bg-amber-100 dark:bg-amber-900/30 rounded-xl flex items-center justify-center text-2xl flex-shrink-0">
                                {job.emoji}
                            </div>
                            <div className="flex-1">
                                <h4 className="font-bold text-slate-900 dark:text-white">{job.title}</h4>
                                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">{job.description}</p>
                                <div className="flex items-center gap-3 mt-2 text-xs">
                                    <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold">
                                        <Coins className="w-3.5 h-3.5" />
                                        +{formatCoins(job.reward)}
                                    </span>
                                    <span className="flex items-center gap-1 text-slate-500">
                                        <Zap className="w-3.5 h-3.5" />
                                        {job.tapsRequired} taps
                                    </span>
                                    <span className="flex items-center gap-1 text-slate-500">
                                        <Clock className="w-3.5 h-3.5" />
                                        {job.timeLimit}s
                                    </span>
                                </div>
                            </div>
                            <button
                                onClick={() => startJob(job)}
                                disabled={isOnCooldown}
                                className={`flex-shrink-0 px-4 py-2 rounded-xl font-medium text-sm transition-all ${
                                    isOnCooldown
                                        ? 'bg-slate-200 dark:bg-slate-700 text-slate-400 cursor-not-allowed'
                                        : 'bg-gradient-to-r from-amber-500 to-amber-600 text-white hover:from-amber-600 hover:to-amber-700 active:scale-95'
                                }`}
                            >
                                {isOnCooldown ? `${cooldowns[job.id]}s` : 'Start'}
                            </button>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
