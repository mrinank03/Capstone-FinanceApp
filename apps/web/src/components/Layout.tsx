/**
 * Main Layout Component
 */

import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import {
    LayoutDashboard,
    Wallet,
    ShoppingBag,
    HelpCircle,
    MessageSquare,
    Bell,
    LogOut,
    Coins,
    Heart,
    Star,
    Shield,
    BookOpen
} from 'lucide-react';
import { useAuthStore } from '../stores/auth';
import { useGameStore } from '../stores/game';
import { formatMoney } from '../services/api';
import ThemeToggle from './ThemeToggle';

export default function Layout() {
    const { user, logout } = useAuthStore();
    const { gameState, fetchGameState } = useGameStore();
    const navigate = useNavigate();

    useEffect(() => {
        fetchGameState();
    }, [fetchGameState]);

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    const navItems = [
        ...(user?.role === 'parent' ? [
            { path: '/parent', icon: Shield, label: 'Parent Dashboard' }
        ] : [
            { path: '/', icon: LayoutDashboard, label: 'Dashboard' },
            { path: '/portfolio', icon: Wallet, label: 'Portfolio' },
            { path: '/shop', icon: ShoppingBag, label: 'Shop' },
            { path: '/quiz', icon: HelpCircle, label: 'Quiz' },
            { path: '/learn', icon: BookOpen, label: 'Learn' },
            { path: '/feedback', icon: MessageSquare, label: 'Feedback' },
            { path: '/events', icon: Bell, label: 'Events' },
        ])
    ];

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
            {/* Top Header */}
            <header className="sticky top-0 z-50 bg-white/80 dark:bg-slate-900/80 backdrop-blur-lg border-b border-slate-200 dark:border-slate-700">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center justify-between h-16">
                        {/* Logo */}
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-coin-gradient rounded-full flex items-center justify-center shadow-glow">
                                <Coins className="w-6 h-6 text-white" />
                            </div>
                            <span className="font-display font-bold text-xl bg-gradient-to-r from-accent-500 to-accent-600 bg-clip-text text-transparent">
                                FinCraft
                            </span>
                        </div>

                        {/* Stats Bar */}
                        {gameState && (
                            <div className="hidden md:flex items-center gap-6">
                                {/* Coins */}
                                <div className="flex items-center gap-2 bg-accent-50 dark:bg-accent-900/30 px-4 py-2 rounded-full">
                                    <Coins className="w-5 h-5 text-accent-500" />
                                    <span className="font-display font-bold text-accent-700 dark:text-accent-300">
                                        {formatMoney(gameState.cash)}
                                    </span>
                                </div>

                                {/* Level */}
                                <div className="flex items-center gap-2 bg-primary-50 dark:bg-primary-900/30 px-4 py-2 rounded-full">
                                    <Star className="w-5 h-5 text-primary-500" />
                                    <span className="font-medium text-primary-700 dark:text-primary-300">
                                        Level {gameState.level}
                                    </span>
                                </div>

                                {/* Hearts */}
                                <div className="flex items-center gap-1">
                                    {[...Array(7)].map((_, i) => (
                                        <Heart
                                            key={i}
                                            className={`w-5 h-5 ${i < gameState.hearts
                                                ? 'text-danger-400 fill-danger-400'
                                                : 'text-slate-300 dark:text-slate-600'
                                                }`}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* User Menu */}
                        <div className="flex items-center gap-2 sm:gap-4">
                            <ThemeToggle />

                            <span className="text-sm text-slate-600 dark:text-slate-400 hidden sm:block">
                                Hi, {user?.displayName}!
                            </span>
                            <button
                                onClick={handleLogout}
                                className="btn-ghost p-2"
                                title="Logout"
                            >
                                <LogOut className="w-5 h-5" />
                            </button>
                        </div>
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <div className="flex">
                {/* Sidebar Navigation */}
                <nav className="hidden lg:block w-64 min-h-[calc(100vh-4rem)] bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 p-4">
                    <div className="space-y-2">
                        {navItems.map((item) => (
                            <NavLink
                                key={item.path}
                                to={item.path}
                                end={item.path === '/'}
                                className={({ isActive }) =>
                                    `flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${isActive
                                        ? 'bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 font-medium'
                                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
                                    }`
                                }
                            >
                                <item.icon className="w-5 h-5" />
                                <span>{item.label}</span>
                            </NavLink>
                        ))}
                    </div>
                </nav>

                {/* Page Content */}
                <main className="flex-1 p-4 sm:p-6 lg:p-8">
                    <div className="max-w-6xl mx-auto">
                        <Outlet />
                    </div>
                </main>
            </div>

            {/* Mobile Bottom Navigation */}
            <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 px-2 py-2">
                <div className="flex items-center justify-around">
                    {navItems.slice(0, 5).map((item) => (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            end={item.path === '/'}
                            className={({ isActive }) =>
                                `flex flex-col items-center gap-1 p-2 rounded-lg transition-colors ${isActive
                                    ? 'text-primary-600 dark:text-primary-400'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`
                            }
                        >
                            <item.icon className="w-5 h-5" />
                            <span className="text-xs">{item.label}</span>
                        </NavLink>
                    ))}
                </div>
            </nav>
        </div>
    );
}
