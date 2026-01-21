/**
 * Events Page
 */

import { useEffect, useState } from 'react';
import { Bell, TrendingUp, TrendingDown, Calendar } from 'lucide-react';
import { api, formatCoins } from '../services/api';

interface GameEvent {
    id: string;
    name: string;
    description: string;
    severity: string;
    impact: number;
    isNegative: boolean;
    tags: string[];
    occurredAt: string;
}

export default function Events() {
    const [events, setEvents] = useState<GameEvent[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        fetchEvents();
    }, []);

    const fetchEvents = async () => {
        try {
            const response = await api.get('/api/events/recent?limit=50');
            setEvents(response.data.data || []);
        } catch (error) {
            console.error('Failed to fetch events:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const getSeverityColor = (severity: string) => {
        switch (severity) {
            case 'minor': return 'badge-primary';
            case 'moderate': return 'badge-warning';
            case 'major': return 'badge-danger';
            case 'catastrophic': return 'badge-danger';
            default: return 'badge-primary';
        }
    };

    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent" />
            </div>
        );
    }

    return (
        <div className="space-y-6 pb-20 lg:pb-0">
            {/* Header */}
            <div className="flex items-center gap-3">
                <div className="p-3 bg-primary-100 dark:bg-primary-900/30 rounded-xl">
                    <Bell className="w-6 h-6 text-primary-500" />
                </div>
                <div>
                    <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-white">
                        Life Events
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400">
                        Things that happened along your journey
                    </p>
                </div>
            </div>

            {/* Events List */}
            {events.length === 0 ? (
                <div className="card p-12 text-center">
                    <Calendar className="w-16 h-16 text-slate-400 mx-auto mb-4" />
                    <h2 className="text-xl font-semibold text-slate-900 dark:text-white mb-2">
                        No Events Yet
                    </h2>
                    <p className="text-slate-500">
                        Events will appear here as you progress in the game.
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {events.map((event) => (
                        <div key={event.id} className="card p-4 hover:shadow-lg transition-shadow">
                            <div className="flex items-start gap-4">
                                {/* Icon */}
                                <div className={`p-3 rounded-xl ${event.isNegative
                                        ? 'bg-danger-100 dark:bg-danger-900/30'
                                        : 'bg-success-100 dark:bg-success-900/30'
                                    }`}>
                                    {event.isNegative ? (
                                        <TrendingDown className="w-6 h-6 text-danger-500" />
                                    ) : (
                                        <TrendingUp className="w-6 h-6 text-success-500" />
                                    )}
                                </div>

                                {/* Content */}
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                        <h3 className="font-semibold text-slate-900 dark:text-white">
                                            {event.name.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                                        </h3>
                                        <span className={`badge ${getSeverityColor(event.severity)}`}>
                                            {event.severity}
                                        </span>
                                    </div>
                                    <p className="text-slate-600 dark:text-slate-400 text-sm mb-2">
                                        {event.description}
                                    </p>
                                    <div className="flex flex-wrap gap-2">
                                        {event.tags.map((tag) => (
                                            <span key={tag} className="text-xs px-2 py-1 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400 rounded">
                                                {tag}
                                            </span>
                                        ))}
                                    </div>
                                </div>

                                {/* Impact */}
                                <div className="text-right">
                                    <p className={`font-bold text-lg ${event.impact >= 0 ? 'text-success-600' : 'text-danger-600'
                                        }`}>
                                        {event.impact >= 0 ? '+' : ''}{formatCoins(event.impact)}
                                    </p>
                                    <p className="text-xs text-slate-500 mt-1">
                                        {formatDate(event.occurredAt)}
                                    </p>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
