/**
 * Stock Chart Component
 * Displays a mini line chart showing stock price history
 */

import { useEffect, useRef } from 'react';

interface StockChartProps {
    priceHistory: { date: string; price: number }[];
    currentPrice: number;
    width?: number;
    height?: number;
}

export default function StockChart({ priceHistory, currentPrice, width = 200, height = 80 }: StockChartProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || priceHistory.length === 0) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Set canvas size
        canvas.width = width;
        canvas.height = height;

        // Clear canvas
        ctx.clearRect(0, 0, width, height);

        // Data processing
        const prices = priceHistory.map(p => p.price);
        const minPrice = Math.min(...prices);
        const maxPrice = Math.max(...prices);
        const priceRange = maxPrice - minPrice || 1;
        const firstPrice = prices[0];
        const lastPrice = prices[prices.length - 1];
        const isPositive = lastPrice >= firstPrice;

        // Padding
        const padding = 10;
        const chartWidth = width - 2 * padding;
        const chartHeight = height - 2 * padding;

        // Scale functions
        const scaleX = (index: number) => padding + (index / (prices.length - 1)) * chartWidth;
        const scaleY = (price: number) => height - padding - ((price - minPrice) / priceRange) * chartHeight;

        // Draw line
        ctx.beginPath();
        ctx.strokeStyle = isPositive ? '#10b981' : '#ef4444'; // Green if up, red if down
        ctx.lineWidth = 2;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        prices.forEach((price, index) => {
            const x = scaleX(index);
            const y = scaleY(price);
            if (index === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
        });
        ctx.stroke();

        // Draw gradient fill underneath
        const gradient = ctx.createLinearGradient(0, 0, 0, height);
        gradient.addColorStop(0, isPositive ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)');
        gradient.addColorStop(1, isPositive ? 'rgba(16, 185, 129, 0)' : 'rgba(239, 68, 68, 0)');

        ctx.beginPath();
        prices.forEach((price, index) => {
            const x = scaleX(index);
            const y = scaleY(price);
            if (index === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
        });
        ctx.lineTo(scaleX(prices.length - 1), height - padding);
        ctx.lineTo(scaleX(0), height - padding);
        ctx.closePath();
        ctx.fillStyle = gradient;
        ctx.fill();

    }, [priceHistory, width, height, currentPrice]);

    if (priceHistory.length === 0) {
        return (
            <div className="flex items-center justify-center text-xs text-slate-400" style={{ width, height }}>
                No data
            </div>
        );
    }

    const firstPrice = priceHistory[0].price;
    const percentChange = ((currentPrice - firstPrice) / firstPrice) * 100;

    return (
        <div className="relative">
            <canvas ref={canvasRef} className="rounded" />
            <div className={`text-xs font-medium mt-1 ${percentChange >= 0 ? 'text-success-600' : 'text-danger-600'}`}>
                {percentChange >= 0 ? '+' : ''}{percentChange.toFixed(2)}%
            </div>
        </div>
    );
}
