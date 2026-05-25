/**
 * Animated Coin Counter — Shows +/- float animations on value change
 */

import { useEffect, useState, useRef } from 'react';
import { Coins } from 'lucide-react';
import { formatCoins } from '../../services/api';

interface CoinCounterProps {
    value: number;
    compact?: boolean;
}

interface FloatAnimation {
    id: number;
    delta: number;
    opacity: number;
}

export default function CoinCounter({ value, compact = false }: CoinCounterProps) {
    const [floats, setFloats] = useState<FloatAnimation[]>([]);
    const prevValue = useRef(value);
    const nextId = useRef(0);

    useEffect(() => {
        const delta = value - prevValue.current;
        if (delta !== 0 && prevValue.current !== 0) {
            const id = nextId.current++;
            setFloats(prev => [...prev, { id, delta, opacity: 1 }]);

            // Remove after animation
            setTimeout(() => {
                setFloats(prev => prev.filter(f => f.id !== id));
            }, 1200);
        }
        prevValue.current = value;
    }, [value]);

    return (
        <div className="relative flex items-center gap-1.5">
            <div className="w-7 h-7 bg-gradient-to-br from-amber-400 to-amber-600 rounded-full flex items-center justify-center shadow-md">
                <Coins className="w-4 h-4 text-white" />
            </div>
            <span className="font-display font-bold text-white text-sm lg:text-base tabular-nums">
                {compact ? formatCoinsCompact(value) : formatCoins(value)}
            </span>

            {/* Float animations */}
            {floats.map(f => (
                <span
                    key={f.id}
                    className={`absolute left-1/2 -translate-x-1/2 font-bold text-sm pointer-events-none animate-coin-float ${
                        f.delta > 0 ? 'text-emerald-400' : 'text-red-400'
                    }`}
                >
                    {f.delta > 0 ? '+' : ''}{formatCoins(f.delta)}
                </span>
            ))}
        </div>
    );
}

function formatCoinsCompact(coins: number): string {
    const val = coins / 100;
    if (val >= 1000000) return (val / 1000000).toFixed(1) + 'M';
    if (val >= 1000) return (val / 1000).toFixed(1) + 'K';
    return val.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}
