/**
 * Landing page: full-screen background video, FinCraft title on the left,
 * and a frosted-glass login / sign-up panel that pops up over the video.
 *
 * The video lives in public/assets/landing/ (hero.mp4, plus a hero.jpg poster). If the file is missing the page falls back to a gradient
 * in the in-game palette, so it never renders blank.
 *
 * Colours follow the in-game overlay theme (.overlay-theme in index.css):
 * charcoal #191C24 for surfaces; actions use the gold-to-orange coin colours.
 */

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Coins, Mail, Lock, User, LogIn, UserPlus, AlertCircle, X } from 'lucide-react';
import { useAuthStore } from '../stores/auth';

type Mode = 'login' | 'signup';

const VIDEO_MP4 = '/assets/landing/hero.mp4';
const POSTER = '/assets/landing/hero.jpg';

const inputClass =
    'w-full rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 pl-11 text-white placeholder-white/45 ' +
    'focus:outline-none focus:ring-2 focus:ring-[#FB923C] focus:border-transparent transition';
const selectClass =
    'w-full rounded-xl border border-white/15 bg-[#191C24]/70 px-3 py-2.5 text-white ' +
    'focus:outline-none focus:ring-2 focus:ring-[#FB923C] focus:border-transparent';
const labelClass = 'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/70';

export default function Landing({ initialMode }: { initialMode?: Mode }) {
    const navigate = useNavigate();
    const { user, login, register, isLoading, error, clearError } = useAuthStore();

    const [open, setOpen] = useState(Boolean(initialMode));
    const [mode, setMode] = useState<Mode>(initialMode ?? 'login');
    const [videoFailed, setVideoFailed] = useState(false);
    const videoRef = useRef<HTMLVideoElement>(null);

    const [form, setForm] = useState({
        email: '',
        password: '',
        displayName: '',
        role: 'child' as 'child' | 'parent',
        ageBracket: '12-14',
        parentEmail: '',
    });

    useEffect(() => {
        if (user) navigate('/', { replace: true });
    }, [user, navigate]);

    // Respect reduced-motion: keep the first frame, do not loop the video.
    useEffect(() => {
        const media = window.matchMedia('(prefers-reduced-motion: reduce)');
        if (media.matches) videoRef.current?.pause();
    }, []);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open]);

    const openAs = (m: Mode) => {
        clearError();
        setMode(m);
        setOpen(true);
    };

    const switchMode = (m: Mode) => {
        clearError();
        setMode(m);
    };

    const onChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
        setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

    const onSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            if (mode === 'login') {
                await login(form.email, form.password);
            } else {
                await register({
                    email: form.email,
                    password: form.password,
                    displayName: form.displayName,
                    role: form.role,
                    ageBracket: form.ageBracket,
                    parentEmail: form.parentEmail || undefined,
                });
            }
            navigate('/');
        } catch {
            // Error is shown from the auth store.
        }
    };

    const needsParentEmail = mode === 'signup' && form.role === 'child' && form.ageBracket === '12-14';

    return (
        <div className="relative min-h-screen w-full overflow-hidden bg-[#0C0D11] text-white">
            {/* Background video, with a gradient fallback underneath */}
            <div className="absolute inset-0 bg-gradient-to-br from-[#34071D] via-[#191C24] to-[#0C0D11]" />
            {!videoFailed && (
                <video
                    ref={videoRef}
                    className="absolute inset-0 h-full w-full object-cover"
                    autoPlay
                    muted
                    loop
                    playsInline
                    poster={POSTER}
                >
                    {/* Only one source, and the error listener sits on it alone: React
                        bubbles a <source> error up to the <video>'s onError, so a missing
                        fallback format would otherwise hide a video that plays fine. */}
                    <source src={VIDEO_MP4} type="video/mp4" onError={() => setVideoFailed(true)} />
                </video>
            )}

            {/* Darken the left side so the title reads over a bright sky */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#0C0D11]/85 via-[#0C0D11]/40 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#0C0D11]/70 to-transparent" />

            {/* Hero */}
            <main className="relative z-10 flex min-h-screen items-center px-6 sm:px-12 lg:px-20">
                <div className="max-w-xl">
                    <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#FBBF24]/40 bg-[#FBBF24]/10 px-3 py-1 text-sm font-medium text-[#FCD34D] backdrop-blur-sm">
                        <Coins className="h-4 w-4" />
                        Learn money by living it
                    </div>
                    <h1 className="font-display text-6xl font-extrabold leading-none tracking-tight drop-shadow-[0_4px_24px_rgba(0,0,0,0.5)] sm:text-7xl lg:text-8xl">
                        Fin<span className="bg-gradient-to-r from-[#FCD34D] via-[#FBBF24] to-[#F97316] bg-clip-text text-transparent">Craft</span>
                    </h1>
                    <p className="mt-5 max-w-md text-lg text-white/80 sm:text-xl">
                        Earn a salary, pay your taxes, invest, and build a life in your own city.
                    </p>
                    <div className="mt-8 flex flex-wrap gap-3">
                        <button
                            onClick={() => openAs('login')}
                            className="rounded-xl bg-gradient-to-r from-[#FBBF24] to-[#F97316] px-7 py-3 text-lg font-bold text-[#191C24] shadow-lg shadow-[#F97316]/30 transition hover:brightness-110 active:brightness-95"
                        >
                            Start playing
                        </button>
                        <button
                            onClick={() => openAs('signup')}
                            className="rounded-xl border border-white/30 bg-white/10 px-7 py-3 text-lg font-semibold backdrop-blur-md transition hover:bg-white/20"
                        >
                            Sign up
                        </button>
                    </div>
                </div>
            </main>

            {/* Login / sign-up pop-up */}
            {open && (
                <div
                    className="fixed inset-0 z-20 flex items-center justify-center p-4 sm:justify-end sm:pr-12 lg:pr-24"
                    onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label={mode === 'login' ? 'Log in' : 'Sign up'}
                        className="landing-pop relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl border border-white/15 bg-[#191C24]/55 p-7 shadow-2xl backdrop-blur-xl"
                    >
                        <button
                            onClick={() => setOpen(false)}
                            className="absolute right-4 top-4 rounded-lg p-1.5 text-white/60 transition hover:bg-white/10 hover:text-white"
                            aria-label="Close"
                        >
                            <X className="h-5 w-5" />
                        </button>

                        {/* Tabs */}
                        <div className="mb-6 mr-9 grid grid-cols-2 rounded-xl bg-black/25 p-1">
                            {(['login', 'signup'] as const).map((m) => (
                                <button
                                    key={m}
                                    onClick={() => switchMode(m)}
                                    className={`rounded-lg py-2 text-sm font-semibold transition ${
                                        mode === m ? 'bg-gradient-to-r from-[#FBBF24] to-[#F97316] text-[#191C24] shadow' : 'text-white/60 hover:text-white'
                                    }`}
                                >
                                    {m === 'login' ? 'Log in' : 'Sign up'}
                                </button>
                            ))}
                        </div>

                        <h2 className="mb-5 font-display text-2xl font-bold">
                            {mode === 'login' ? 'Welcome back' : 'Create your account'}
                        </h2>

                        {error && (
                            <div className="mb-5 flex items-center gap-3 rounded-xl border border-[#F05662]/40 bg-[#AB2E3C]/25 p-3">
                                <AlertCircle className="h-5 w-5 flex-shrink-0 text-[#F6848E]" />
                                <p className="text-sm text-[#FAD8DB]">{error}</p>
                            </div>
                        )}

                        <form onSubmit={onSubmit} className="space-y-4">
                            {mode === 'signup' && (
                                <div>
                                    <label className={labelClass}>Display name</label>
                                    <div className="relative">
                                        <User className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-white/50" />
                                        <input
                                            name="displayName"
                                            value={form.displayName}
                                            onChange={onChange}
                                            className={inputClass}
                                            placeholder="Your name"
                                            minLength={2}
                                            required
                                        />
                                    </div>
                                </div>
                            )}

                            <div>
                                <label className={labelClass}>Email</label>
                                <div className="relative">
                                    <Mail className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-white/50" />
                                    <input
                                        type="email"
                                        name="email"
                                        value={form.email}
                                        onChange={onChange}
                                        className={inputClass}
                                        placeholder="you@example.com"
                                        autoComplete="email"
                                        required
                                    />
                                </div>
                            </div>

                            <div>
                                <label className={labelClass}>Password</label>
                                <div className="relative">
                                    <Lock className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-white/50" />
                                    <input
                                        type="password"
                                        name="password"
                                        value={form.password}
                                        onChange={onChange}
                                        className={inputClass}
                                        placeholder={mode === 'signup' ? 'At least 8 characters' : '••••••••'}
                                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                                        minLength={mode === 'signup' ? 8 : undefined}
                                        required
                                    />
                                </div>
                            </div>

                            {mode === 'signup' && (
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className={labelClass}>I am a</label>
                                        <select name="role" value={form.role} onChange={onChange} className={selectClass}>
                                            <option value="child">Student</option>
                                            <option value="parent">Parent</option>
                                        </select>
                                    </div>
                                    {form.role === 'child' && (
                                        <div>
                                            <label className={labelClass}>Age group</label>
                                            <select
                                                name="ageBracket"
                                                value={form.ageBracket}
                                                onChange={onChange}
                                                className={selectClass}
                                            >
                                                <option value="12-14">12-14</option>
                                                <option value="15-17">15-17</option>
                                                <option value="18+">18+</option>
                                            </select>
                                        </div>
                                    )}
                                </div>
                            )}

                            {needsParentEmail && (
                                <div>
                                    <label className={labelClass}>Parent's email (optional)</label>
                                    <div className="relative">
                                        <Mail className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-white/50" />
                                        <input
                                            type="email"
                                            name="parentEmail"
                                            value={form.parentEmail}
                                            onChange={onChange}
                                            className={inputClass}
                                            placeholder="parent@example.com"
                                        />
                                    </div>
                                    <p className="mt-1.5 text-xs text-white/55">
                                        Your parent will need to give consent for full access.
                                    </p>
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={isLoading}
                                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FBBF24] to-[#F97316] py-3 text-lg font-bold text-[#191C24] shadow-lg shadow-[#F97316]/30 transition hover:brightness-110 active:brightness-95 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {isLoading ? (
                                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#191C24]/30 border-t-[#191C24]" />
                                ) : mode === 'login' ? (
                                    <LogIn className="h-5 w-5" />
                                ) : (
                                    <UserPlus className="h-5 w-5" />
                                )}
                                {mode === 'login' ? 'Log in' : 'Create account'}
                            </button>
                        </form>

                        <p className="mt-5 text-center text-sm text-white/65">
                            {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
                            <button
                                onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}
                                className="font-semibold text-[#FB923C] hover:underline"
                            >
                                {mode === 'login' ? 'Sign up' : 'Log in'}
                            </button>
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
}
