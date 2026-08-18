/**
 * Reset Password Page
 * 
 * Accessed via the reset link from the email: /reset-password?token=...
 */

import { useState, useEffect } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { Coins, Lock, ShieldCheck, CheckCircle, AlertCircle, ArrowLeft } from 'lucide-react';
import { api } from '../services/api';

export default function ResetPassword() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const token = searchParams.get('token');

    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [countdown, setCountdown] = useState(5);

    // Redirect to login after success
    useEffect(() => {
        if (!isSuccess) return;

        const timer = setInterval(() => {
            setCountdown((prev) => {
                if (prev <= 1) {
                    clearInterval(timer);
                    navigate('/login');
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(timer);
    }, [isSuccess, navigate]);

    // No token in URL
    if (!token) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-primary-500 via-primary-600 to-primary-700 flex items-center justify-center p-4">
                <div className="absolute inset-0 overflow-hidden">
                    <div className="absolute top-20 left-10 w-72 h-72 bg-accent-400/20 rounded-full blur-3xl animate-float" />
                    <div className="absolute bottom-20 right-10 w-96 h-96 bg-primary-400/20 rounded-full blur-3xl animate-float" style={{ animationDelay: '1s' }} />
                </div>

                <div className="relative w-full max-w-md">
                    <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl p-8 text-center">
                        <div className="inline-flex items-center justify-center w-16 h-16 bg-danger-100 dark:bg-danger-900/30 rounded-full mb-5">
                            <AlertCircle className="w-8 h-8 text-danger-500" />
                        </div>
                        <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-3">
                            Invalid Reset Link
                        </h2>
                        <p className="text-slate-600 dark:text-slate-400 mb-6">
                            This reset link is missing or malformed. Please request a new one.
                        </p>
                        <Link to="/forgot-password" className="btn-accent w-full py-3 inline-flex items-center justify-center gap-2">
                            Request New Link
                        </Link>
                        <p className="mt-4">
                            <Link to="/login" className="text-primary-600 dark:text-primary-400 font-medium hover:underline text-sm inline-flex items-center gap-1.5">
                                <ArrowLeft className="w-4 h-4" />
                                Back to Login
                            </Link>
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        // Client-side validation
        if (newPassword.length < 8) {
            setError('Password must be at least 8 characters long.');
            return;
        }

        if (newPassword !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }

        setIsLoading(true);

        try {
            await api.post('/api/auth/reset-password', {
                token,
                newPassword,
            });
            setIsSuccess(true);
        } catch (err: any) {
            const errorMsg = err.response?.data?.error || 'Something went wrong. Please try again.';
            setError(errorMsg);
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
                    {isSuccess ? (
                        /* Success State */
                        <div className="text-center py-4">
                            <div className="inline-flex items-center justify-center w-16 h-16 bg-success-100 dark:bg-success-900/30 rounded-full mb-5">
                                <CheckCircle className="w-8 h-8 text-success-500" />
                            </div>
                            <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-3">
                                Password Reset!
                            </h2>
                            <p className="text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
                                Your password has been updated successfully. You can now log in with your new password.
                            </p>
                            <p className="text-sm text-slate-500 dark:text-slate-500 mb-6">
                                Redirecting to login in <strong className="text-primary-600 dark:text-primary-400">{countdown}s</strong>...
                            </p>
                            <Link to="/login" className="btn-accent w-full py-3 inline-flex items-center justify-center gap-2">
                                Go to Login Now
                            </Link>
                        </div>
                    ) : (
                        /* Form State */
                        <>
                            <div className="text-center mb-6">
                                <div className="inline-flex items-center justify-center w-12 h-12 bg-primary-100 dark:bg-primary-900/30 rounded-full mb-4">
                                    <ShieldCheck className="w-6 h-6 text-primary-600 dark:text-primary-400" />
                                </div>
                                <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
                                    Set New Password
                                </h2>
                                <p className="text-slate-500 dark:text-slate-400 text-sm">
                                    Choose a strong password with at least 8 characters.
                                </p>
                            </div>

                            {error && (
                                <div className="mb-5 p-4 bg-danger-50 dark:bg-danger-900/30 border border-danger-200 dark:border-danger-800 rounded-xl flex items-center gap-3">
                                    <AlertCircle className="w-5 h-5 text-danger-500 flex-shrink-0" />
                                    <p className="text-danger-700 dark:text-danger-300 text-sm">{error}</p>
                                    <button onClick={() => setError(null)} className="ml-auto text-danger-500 hover:text-danger-700">
                                        ×
                                    </button>
                                </div>
                            )}

                            <form onSubmit={handleSubmit} className="space-y-5">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                                        New Password
                                    </label>
                                    <div className="relative">
                                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                                        <input
                                            type="password"
                                            value={newPassword}
                                            onChange={(e) => setNewPassword(e.target.value)}
                                            className="input pl-12"
                                            placeholder="••••••••"
                                            required
                                            minLength={8}
                                            autoFocus
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                                        Confirm Password
                                    </label>
                                    <div className="relative">
                                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                                        <input
                                            type="password"
                                            value={confirmPassword}
                                            onChange={(e) => setConfirmPassword(e.target.value)}
                                            className="input pl-12"
                                            placeholder="••••••••"
                                            required
                                            minLength={8}
                                        />
                                    </div>
                                    {confirmPassword && newPassword !== confirmPassword && (
                                        <p className="mt-1.5 text-xs text-danger-500">Passwords don't match</p>
                                    )}
                                </div>

                                <button
                                    type="submit"
                                    disabled={isLoading || (confirmPassword !== '' && newPassword !== confirmPassword)}
                                    className="btn-accent w-full py-3 text-lg"
                                >
                                    {isLoading ? (
                                        <span className="flex items-center justify-center gap-2">
                                            <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                            Resetting...
                                        </span>
                                    ) : (
                                        <span className="flex items-center justify-center gap-2">
                                            <ShieldCheck className="w-5 h-5" />
                                            Reset Password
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
