/**
 * The News app.
 *
 * There is no NewsItem model: a headline is a view of something that already
 * happened — a macro event, a price move, a payment leaving the player's
 * account — and storing a second copy of it would only give the two a way to
 * disagree. The feed is assembled per request from those sources.
 */

import { Router } from 'express';
import { prisma } from '@fincraft/database';
import { CATEGORY_LABELS, hasFeature } from '@fincraft/shared';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate } from '../middleware/auth';

const router = Router();

interface NewsItem {
    id: string;
    headline: string;
    body: string;
    category: 'market' | 'macro' | 'property' | 'personal';
    sentiment: 'positive' | 'negative' | 'neutral';
    timestamp: Date;
}

/**
 * GET /api/news
 * Most recent first, capped at a readable length.
 */
router.get('/', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const limit = Math.min(40, parseInt((req.query.limit as string) || '20', 10) || 20);

    const gameState = await prisma.gameState.findUnique({ where: { userId } });
    if (!gameState) throw createError('Game state not found', 404, 'NOT_FOUND');

    const items: NewsItem[] = [];

    // --- Macro events currently running ---
    const macro = await prisma.activeMacroEvent.findMany({
        where: { isActive: true },
        orderBy: { startDate: 'desc' },
        take: 10,
    });

    for (const event of macro) {
        const affected = [...event.affectedCategories, ...event.affectedSymbols]
            .map((c) => CATEGORY_LABELS[c] ?? c)
            .join(', ');
        items.push({
            id: `macro_${event.id}`,
            headline: event.eventName,
            body: affected
                ? `${event.description} Affected: ${affected}.`
                : event.description,
            category: 'macro',
            sentiment:
                event.marketImpact === 'bear'
                    ? 'negative'
                    : event.marketImpact === 'neutral'
                    ? 'neutral'
                    : 'positive',
            timestamp: event.startDate,
        });
    }

    // --- Market movers, only once the market means anything to the player ---
    if (hasFeature(gameState.financeLevel, 'index_funds')) {
        const assets = await prisma.asset.findMany({
            where: { isActive: true, category: { not: 'fd' } },
        });

        for (const asset of assets) {
            const history = await prisma.priceHistory.findMany({
                where: { assetId: asset.id },
                orderBy: { timestamp: 'desc' },
                take: 2,
            });
            if (history.length < 2 || history[1].price === 0) continue;

            const change = ((history[0].price - history[1].price) / history[1].price) * 100;
            // Only genuinely notable moves become headlines, or the feed is noise.
            if (Math.abs(change) < 4) continue;

            const up = change > 0;
            items.push({
                id: `move_${asset.id}_${history[0].timestamp.getTime()}`,
                headline: `${asset.name} ${up ? 'climbs' : 'falls'} ${Math.abs(change).toFixed(1)}%`,
                body: `${asset.symbol} ${up ? 'rose to' : 'dropped to'} ${(history[0].price / 100).toFixed(2)} in the latest session. ${
                    up
                        ? 'A single session tells you very little about a holding you bought for years.'
                        : 'A falling price is only a loss if you sell.'
                }`,
                category: 'market',
                sentiment: up ? 'positive' : 'negative',
                timestamp: history[0].timestamp,
            });
        }
    }

    // --- The player's own financial life ---
    const transactions = await prisma.transaction.findMany({
        where: {
            userId,
            type: { in: ['rent_income', 'emi', 'interest', 'tax', 'fd_maturity', 'sip', 'event_cost'] },
        },
        orderBy: { timestamp: 'desc' },
        take: 15,
    });

    const personalHeadline: Record<string, (amount: number) => { headline: string; body: string }> = {
        rent_income: (a) => ({
            headline: 'Rent received',
            body: `A tenant paid ${(a / 100).toFixed(2)}. Rent counts as income, so it adds to your taxable total.`,
        }),
        emi: (a) => ({
            headline: 'EMI collected',
            body: `${(Math.abs(a) / 100).toFixed(2)} left your account. Early in a loan most of that is interest, not principal.`,
        }),
        interest: (a) => ({
            headline: 'Savings interest credited',
            body: `${(a / 100).toFixed(2)} added to your savings. Small, and it compounds on itself.`,
        }),
        tax: (a) => ({
            headline: 'Tax deducted',
            body: `${(Math.abs(a) / 100).toFixed(2)} in income tax. Only the money inside each band pays that band's rate.`,
        }),
        fd_maturity: (a) => ({
            headline: 'Fixed deposit matured',
            body: `${(a / 100).toFixed(2)} returned to you — principal plus every month of compounded interest.`,
        }),
        sip: (a) => ({
            headline: 'SIP instalment invested',
            body: `${(Math.abs(a) / 100).toFixed(2)} invested automatically. No decision required, which is the point.`,
        }),
        event_cost: (a) => ({
            headline: 'An unexpected expense',
            body: `${(Math.abs(a) / 100).toFixed(2)} gone without warning. This is what an emergency fund is for.`,
        }),
    };

    for (const tx of transactions) {
        const build = personalHeadline[tx.type];
        if (!build) continue;
        const { headline, body } = build(tx.amount);
        items.push({
            id: `tx_${tx.id}`,
            headline,
            body: tx.description ? `${body}` : body,
            category: 'personal',
            sentiment: tx.amount >= 0 ? 'positive' : 'negative',
            timestamp: tx.timestamp,
        });
    }

    items.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    res.json({ success: true, data: items.slice(0, limit) });
}));

export default router;
