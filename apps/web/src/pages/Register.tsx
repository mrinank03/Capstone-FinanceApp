/**
 * Register Page
 */

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Coins, Mail, Lock, User, UserPlus, AlertCircle } from 'lucide-react';
import { useAuthStore } from '../stores/auth';

export default function Register() {
    const [formData, setFormData] = useState({
        email: '',
        password: '',
        displayName: '',
        role: 'child' as 'child' | 'parent',
        ageBracket: '12-14',
        parentEmail: '',
    });
    const { register, isLoading, error, clearError } = useAuthStore();
    const navigate = useNavigate();

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await register(formData);
            navigate('/');
        } catch {
            // Error handled in store
        }
    };

    // 13-14 is the only bracket that still needs a parent on file; 15+
    // auto-consents. See docs/story-mode-design.md §16.1.
    const needsParentEmail = formData.role === 'child' && formData.ageBracket === '12-14';

    return (
        <div className="min-h-screen bg-gradient-to-br from-primary-500 via-primary-600 to-primary-700 flex items-center justify-center p-4">
            {/* Decorative elements */}
            <div className="absolute inset-0 overflow-hidden">
                <div className="absolute top-20 right-10 w-72 h-72 bg-accent-400/20 rounded-full blur-3xl animate-float" />
                <div className="absolute bottom-20 left-10 w-96 h-96 bg-primary-400/20 rounded-full blur-3xl animate-float" style={{ animationDelay: '1s' }} />
            </div>

            <div className="relative w-full max-w-md">
                {/* Logo */}
                <div className="text-center mb-6">
                    <div className="inline-flex items-center justify-center w-16 h-16 bg-white rounded-2xl shadow-xl mb-3">
                        <Coins className="w-10 h-10 text-accent-500" />
                    </div>
                    <h1 className="font-display text-3xl font-bold text-white">
                        Join FinCraft
                    </h1>
                </div>

                {/* Register Card */}
                <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl p-8">
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-6 text-center">
                        Create Your Account
                    </h2>

                    {error && (
                        <div className="mb-4 p-3 bg-danger-50 dark:bg-danger-900/30 border border-danger-200 dark:border-danger-800 rounded-xl flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 text-danger-500 flex-shrink-0" />
                            <p className="text-danger-700 dark:text-danger-300 text-sm">{error}</p>
                            <button onClick={clearError} className="ml-auto text-danger-500">×</button>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {/* Display Name */}
                        <div>
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                                Display Name
                            </label>
                            <div className="relative">
                                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                                <input
                                    type="text"
                                    name="displayName"
                                    value={formData.displayName}
                                    onChange={handleChange}
                                    className="input pl-10"
                                    placeholder="Your name"
                                    required
                                />
                            </div>
                        </div>

                        {/* Email */}
                        <div>
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                                Email
                            </label>
                            <div className="relative">
                                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                                <input
                                    type="email"
                                    name="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    className="input pl-10"
                                    placeholder="you@example.com"
                                    required
                                />
                            </div>
                        </div>

                        {/* Password */}
                        <div>
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                                Password
                            </label>
                            <div className="relative">
                                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                                <input
                                    type="password"
                                    name="password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    className="input pl-10"
                                    placeholder="Min 8 characters"
                                    minLength={8}
                                    required
                                />
                            </div>
                        </div>

                        {/* Role & Age */}
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    I am a...
                                </label>
                                <select
                                    name="role"
                                    value={formData.role}
                                    onChange={handleChange}
                                    className="input"
                                >
                                    <option value="child">Student</option>
                                    <option value="parent">Parent</option>
                                </select>
                            </div>

                            {formData.role === 'child' && (
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                                        Age Group
                                    </label>
                                    <select
                                        name="ageBracket"
                                        value={formData.ageBracket}
                                        onChange={handleChange}
                                        className="input"
                                    >
                                        <option value="12-14">12-14 years</option>
                                        <option value="15-17">15-17 years</option>
                                        <option value="18+">18+ years</option>
                                    </select>
                                </div>
                            )}
                        </div>

                        {/* Parent Email (for young users) */}
                        {needsParentEmail && (
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    Parent's Email (optional)
                                </label>
                                <input
                                    type="email"
                                    name="parentEmail"
                                    value={formData.parentEmail}
                                    onChange={handleChange}
                                    className="input"
                                    placeholder="parent@example.com"
                                />
                                <p className="mt-1 text-xs text-slate-500">
                                    Your parent will need to give consent for full access.
                                </p>
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="btn-accent w-full py-3"
                        >
                            {isLoading ? (
                                <span className="flex items-center justify-center gap-2">
                                    <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    Creating account...
                                </span>
                            ) : (
                                <span className="flex items-center justify-center gap-2">
                                    <UserPlus className="w-5 h-5" />
                                    Create Account
                                </span>
                            )}
                        </button>
                    </form>

                    <p className="mt-5 text-center text-slate-600 dark:text-slate-400 text-sm">
                        Already have an account?{' '}
                        <Link to="/login" className="text-primary-600 dark:text-primary-400 font-medium hover:underline">
                            Login
                        </Link>
                    </p>
                </div>
            </div>
        </div>
    );
}
