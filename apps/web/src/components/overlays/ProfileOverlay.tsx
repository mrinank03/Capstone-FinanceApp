/**
 * Profile — opened from the player card, top left of the HUD.
 *
 * Who the player is (photo, name, account), how far they have come (curriculum
 * level, XP, achievements) and what they are worth right now. Net worth is the
 * server's live figure from /api/user/profile, so it already counts savings,
 * holdings at today's prices and property, less loans and card debt.
 *
 * Every colour carries a light value: the overlay shell is
 * `bg-white dark:bg-slate-900` (see BankOverlay).
 */

import { useEffect, useRef, useState } from 'react';
import { Camera, Trash2, Pencil, Check, X, Star, Trophy, Target, Briefcase, Flame, CalendarDays, Gem } from 'lucide-react';
import { formatCoins } from '../../services/api';
import { useProfileStore, resizeToAvatar } from '../../stores/profile';
import { useAuthStore } from '../../stores/auth';
import PlayerAvatar from '../PlayerAvatar';

// Prisma hands back the enum member names, not their @map'd database values.
const AGE_LABEL: Record<string, string> = {
    age_8_11: '8–11',
    age_12_14: '12–14',
    age_15_17: '15–17',
    age_18_plus: '18+',
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
            <h3 className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-3">{title}</h3>
            {children}
        </section>
    );
}

function Stat({ label, value, tone = 'default', icon }: {
    label: string;
    value: React.ReactNode;
    tone?: 'default' | 'positive' | 'negative' | 'accent';
    icon?: React.ReactNode;
}) {
    const toneClass = {
        default: 'text-slate-900 dark:text-white',
        positive: 'text-emerald-600 dark:text-emerald-400',
        negative: 'text-rose-600 dark:text-rose-400',
        accent: 'text-blue-600 dark:text-blue-400',
    }[tone];
    return (
        <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 px-3 py-2">
            <p className="flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                {icon}
                {label}
            </p>
            <p className={`mt-0.5 font-display font-extrabold tabular-nums ${toneClass}`}>{value}</p>
        </div>
    );
}

export default function ProfileOverlay({ onClose: _onClose }: { onClose: () => void }) {
    const { profile, fetch, setAvatar, rename } = useProfileStore();
    const checkAuth = useAuthStore((s) => s.checkAuth);
    const fileInput = useRef<HTMLInputElement>(null);
    const [editing, setEditing] = useState(false);
    const [name, setName] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    // Refetch on open: money and progress move every in-game day.
    useEffect(() => { void fetch(); }, [fetch]);

    if (!profile) {
        return (
            <div className="flex justify-center py-16">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary-500 border-t-transparent" />
            </div>
        );
    }

    const { progress, money, activity } = profile;

    const run = async (action: () => Promise<void>) => {
        setBusy(true);
        setError('');
        try {
            await action();
        } catch (e: any) {
            setError(e?.response?.data?.error ?? e?.message ?? 'That did not save.');
        } finally {
            setBusy(false);
        }
    };

    const onPickPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = ''; // so picking the same file again still fires
        if (!file) return;
        void run(async () => setAvatar(await resizeToAvatar(file)));
    };

    const saveName = () =>
        run(async () => {
            await rename(name.trim());
            await checkAuth(); // keep the auth user's name in step
            setEditing(false);
        });

    return (
        <div className="space-y-4">
            {/* Identity */}
            <div className="flex items-center gap-4">
                <div className="relative">
                    <PlayerAvatar photo={profile.avatar} size={88} className="rounded-2xl" />
                    <button
                        type="button"
                        onClick={() => fileInput.current?.click()}
                        disabled={busy}
                        title="Change photo"
                        className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white flex items-center justify-center shadow-md border-2 border-white dark:border-slate-900 cursor-pointer"
                    >
                        <Camera className="w-4 h-4" />
                    </button>
                    <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onPickPhoto} />
                </div>

                <div className="min-w-0 flex-1">
                    {editing ? (
                        <div className="flex items-center gap-1.5">
                            <input
                                autoFocus
                                value={name}
                                maxLength={50}
                                onChange={(e) => setName(e.target.value)}
                                onKeyDown={(e) => {
                                    // Keep Escape from closing the whole panel mid-edit.
                                    if (e.key === 'Escape') { e.stopPropagation(); setEditing(false); }
                                    if (e.key === 'Enter' && name.trim().length >= 2) void saveName();
                                }}
                                className="min-w-0 flex-1 px-2 py-1 rounded-lg text-sm font-bold bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white"
                            />
                            <button
                                type="button"
                                onClick={() => void saveName()}
                                disabled={busy || name.trim().length < 2}
                                title="Save"
                                className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white cursor-pointer"
                            >
                                <Check className="w-4 h-4" />
                            </button>
                            <button
                                type="button"
                                onClick={() => setEditing(false)}
                                title="Cancel"
                                className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    ) : (
                        <div className="flex items-center gap-1.5">
                            <h3 className="text-xl font-display font-extrabold text-slate-900 dark:text-white truncate">
                                {profile.displayName}
                            </h3>
                            <button
                                type="button"
                                onClick={() => { setName(profile.displayName); setEditing(true); }}
                                title="Change name"
                                className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                                <Pencil className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    )}
                    <p className="text-sm text-slate-500 dark:text-slate-400 truncate">{profile.email}</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className="capitalize">{profile.role}</span> · Age {AGE_LABEL[profile.ageBracket] ?? profile.ageBracket} ·
                        Joined {new Date(profile.memberSince).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                    </p>
                    {profile.avatar && (
                        <button
                            type="button"
                            onClick={() => void run(() => setAvatar(null))}
                            disabled={busy}
                            className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline disabled:opacity-40 cursor-pointer"
                        >
                            <Trash2 className="w-3 h-3" /> Remove photo
                        </button>
                    )}
                </div>
            </div>

            {error && (
                <p className="rounded-xl bg-rose-50 dark:bg-rose-900/25 border border-rose-300 dark:border-rose-700 px-3 py-2 text-sm text-rose-700 dark:text-rose-300">
                    {error}
                </p>
            )}

            {/* Progress */}
            <Section title="Progress">
                <div className="flex items-center gap-2 mb-3">
                    <Star className="w-5 h-5 text-amber-500 fill-amber-400" />
                    <p className="font-display font-bold text-slate-900 dark:text-white">
                        Level {progress.financeLevel} · {progress.levelName}
                    </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <Stat label="Levels passed" value={`${progress.levelsPassed} / 8`} />
                    <Stat label="XP" value={`Lv ${progress.xpLevel} · ${progress.xp.toLocaleString()}`} tone="accent" />
                    <Stat
                        label="Achievements"
                        icon={<Trophy className="w-3 h-3" />}
                        value={`${progress.achievements} / ${progress.achievementsTotal}`}
                    />
                    <Stat label="Quiz streak" icon={<Flame className="w-3 h-3" />} value={progress.quizStreak} />
                    <Stat label="Side quests done" icon={<Target className="w-3 h-3" />} value={progress.questsCompleted} />
                    <Stat label="Shifts worked" icon={<Briefcase className="w-3 h-3" />} value={progress.jobsWorked} />
                </div>
            </Section>

            {/* Money */}
            <Section title="Money">
                <div className="rounded-lg bg-emerald-50 dark:bg-emerald-900/25 border border-emerald-200 dark:border-emerald-800 px-3 py-2.5 mb-2">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">Net worth</p>
                    <p className={`text-2xl font-display font-extrabold tabular-nums ${money.netWorth < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
                        {formatCoins(money.netWorth)}
                    </p>
                    <p className="text-[10px] text-emerald-700/80 dark:text-emerald-400/80">
                        Cash + savings + investments + property − what you owe
                    </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <Stat label="Coins (cash)" value={formatCoins(money.cash)} />
                    <Stat label="Savings" value={formatCoins(money.savings)} tone="accent" />
                    <Stat label="Investments" value={formatCoins(money.investments)} />
                    <Stat label="Property" value={formatCoins(money.property)} />
                    <Stat label="Owed" value={formatCoins(money.debt)} tone={money.debt > 0 ? 'negative' : 'default'} />
                    <Stat label="Gems" icon={<Gem className="w-3 h-3" />} value={money.gems.toLocaleString()} />
                    <Stat label="Monthly income" value={formatCoins(money.monthlyIncome)} tone="positive" />
                    <Stat label="Interest earned" value={formatCoins(money.interestEarned)} tone="positive" />
                </div>
            </Section>

            {/* Activity */}
            <Section title="Activity">
                <div className="grid grid-cols-3 gap-2">
                    <Stat label="In-game day" icon={<CalendarDays className="w-3 h-3" />} value={activity.simDay} />
                    <Stat label="Days played" value={activity.activeDays} />
                    <Stat label="Monthly quiz" icon={<Gem className="w-3 h-3" />} value={activity.monthlyQuiz === 'done' ? 'Done' : activity.monthlyQuiz === 'locked' ? 'Locked' : 'Ready'} />
                </div>
            </Section>
        </div>
    );
}
