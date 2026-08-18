/**
 * Forgot Password Page
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Coins, Mail, ArrowLeft, Send, CheckCircle } from 'lucide-react';
import { api } from '../services/api';

export default function ForgotPassword() {
    const [email, setEmail] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setIsLoading(true);

        try {
            await api.post('/api/auth/forgot-password', { email });
            setIsSubmitted(true);
        } catch (err: any) {
            setError(err.response?.data?.error || 'Something went wrong. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-primary-500 via-primary-600 to-primary-700 flex items-center justify-center p-4">
            {/* Decorative elements */}
            <div className="absolute inset-0 overflow-hidden">
                <div className="absolute top-20 left-10 w-72 h-72 bg-accent-400/20 rounded-full blur-3xl animate-float" />
                <div className="absolute bottom-20 right-10 w-96 h-96 bg-primary-400/20 rounded-full blur-3xl animate-float" style={{ animationDelay: '1s' }} />
            </div>

            <div className="relative w-full max-w-md">
                {/* Logo */}
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-20 h-20 bg-white rounded-2xl shadow-xl mb-4">
                        <Coins className="w-12 h-12 text-accent-500" />
                    </div>
                    <h1 className="font-display text-4xl font-bold text-white mb-2">
                        FinCraft
                    </h1>
                    <p className="text-primary-100">
                        Learn finance the fun way! 🚀
                    </p>
                </div>

                {/* Card */}
                <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl p-8">
                    {isSubmitted ? (
                        /* Success State */
                        <div className="text-center py-4">
                            <div className="inline-flex items-center justify-center w-16 h-16 bg-success-100 dark:bg-success-900/30 rounded-full mb-5">
                                <CheckCircle className="w-8 h-8 text-success-500" />
                            </div>
                            <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-3">
                                Check Your Email
                            </h2>
                            <p className="text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
                                If an account exists for <strong className="text-slate-800 dark:text-slate-200">{email}</strong>, we've sent a password reset link. It expires in 15 minutes.
                            </p>
                            <p className="text-sm text-slate-500 dark:text-slate-500 mb-6">
                                Didn't receive it? Check your spam folder or try again.
                            </p>
                            <div className="space-y-3">
                                <button
                                    onClick={() => { setIsSubmitted(false); setEmail(''); }}
                                    className="btn-secondary w-full py-3"
                                >
                                    Try Another Email
                                </button>
                                <Link
                                    to="/login"
                                    className="btn-ghost w-full py-3 flex items-center justify-center gap-2"
                                >
                                    <ArrowLeft className="w-4 h-4" />
                                    Back to Login
                                </Link>
                            </div>
                        </div>
                    ) : (
                        /* Form State */
                        <>
                            <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2 text-center">
                                Forgot Password?
                            </h2>
                            <p className="text-slate-500 dark:text-slate-400 text-center mb-6 text-sm">
                                No worries! Enter your email and we'll send you a reset link.
                            </p>

                            {error && (
                                <div className="mb-5 p-4 bg-danger-50 dark:bg-danger-900/30 border border-danger-200 dark:border-danger-800 rounded-xl flex items-center gap-3">
                                    <p className="text-danger-700 dark:text-danger-300 text-sm">{error}</p>
                                    <button onClick={() => setError(null)} className="ml-auto text-danger-500 hover:text-danger-700">
                                        ×
                                    </button>
                                </div>
                            )}

                            <form onSubmit={handleSubmit} className="space-y-5">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                                        Email Address
                                    </label>
                                    <div className="relative">
                                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                                        <input
                                            type="email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            className="input pl-12"
                                            placeholder="you@example.com"
                                            required
                                            autoFocus
                                        />
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={isLoading}
                                    className="btn-accent w-full py-3 text-lg"
                                >
                                    {isLoading ? (
                                        <span className="flex items-center justify-center gap-2">
                                            <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                            Sending...
                                        </span>
                                    ) : (
                                        <span className="flex items-center justify-center gap-2">
                                            <Send className="w-5 h-5" />
                                            Send Reset Link
                                        </span>
                                    )}
                                </button>
                            </form>

                            <p className="mt-6 text-center">
                                <Link
                                    to="/login"
                                    className="text-primary-600 dark:text-primary-400 font-medium hover:underline inline-flex items-center gap-1.5 text-sm"
                                >
                                    <ArrowLeft className="w-4 h-4" />
                                    Back to Login
                                </Link>
                            </p>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
