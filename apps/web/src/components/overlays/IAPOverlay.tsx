/**
 * In-App Purchases (IAP) Overlay
 * Displays affordable pricing in INR for coins and diamonds, marked as "Coming Soon".
 */

import { Gem, Coins, Lock } from 'lucide-react';
import { formatCoins } from '../../services/api';

const IAP_PACKS = [
    { id: 'starter_coins', type: 'coins', amount: 50000, price: '₹49', popular: false },
    { id: 'pro_coins', type: 'coins', amount: 250000, price: '₹149', popular: true },
    { id: 'mega_coins', type: 'coins', amount: 1000000, price: '₹499', popular: false },
    { id: 'starter_gems', type: 'gems', amount: 500, price: '₹89', popular: false },
    { id: 'pro_gems', type: 'gems', amount: 2000, price: '₹249', popular: true },
    { id: 'mega_gems', type: 'gems', amount: 10000, price: '₹999', popular: false },
];

export default function IAPOverlay({ onClose: _onClose }: { onClose: () => void }) {
    return (
        <div className="space-y-6">
            <div className="text-center mt-6">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-100 text-amber-500 mb-4">
                    <Lock className="w-8 h-8" />
                </div>
                <h2 className="text-2xl font-display font-bold text-slate-900 dark:text-white">Store Opening Soon</h2>
                <p className="text-slate-500 max-w-sm mx-auto mt-2">
                    In-app purchases are currently disabled during the Beta phase. Here is a sneak peek at our affordable pricing!
                </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
                {IAP_PACKS.map(pack => (
                    <div 
                        key={pack.id}
                        className={`relative p-4 rounded-2xl border-2 flex flex-col items-center text-center transition-all opacity-75
                            ${pack.popular ? 'border-amber-400 bg-amber-50 dark:bg-amber-900/10' : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50'}
                        `}
                    >
                        {pack.popular && (
                            <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-amber-400 text-white text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full shadow-sm">
                                Most Popular
                            </span>
                        )}
                        
                        <div className="my-4">
                            {pack.type === 'coins' ? (
                                <Coins className="w-12 h-12 text-amber-500" />
                            ) : (
                                <Gem className="w-12 h-12 text-cyan-400" />
                            )}
                        </div>
                        
                        <h3 className="font-bold text-lg text-slate-900 dark:text-white">
                            {pack.type === 'coins' ? formatCoins(pack.amount) : `${pack.amount} Gems`}
                        </h3>
                        
                        <button disabled className="mt-4 w-full py-2.5 rounded-xl font-bold bg-slate-200 dark:bg-slate-700 text-slate-500 cursor-not-allowed">
                            {pack.price}
                        </button>
                    </div>
                ))}
            </div>
        </div>
    );
}
