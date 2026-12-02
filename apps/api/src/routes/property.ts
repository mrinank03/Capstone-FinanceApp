/**
 * Property — buying, owning and letting.
 *
 * Property lives server-side rather than in a client store because rent is
 * income and income is taxed: the worker has to be able to see what the player
 * owns. `slot` is the index into the city's fixed list of claimable buildings,
 * assigned in purchase order so a property keeps its building across reloads
 * instead of hopping around the map.
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@fincraft/database';
import {
    PROPERTY_LISTINGS,
    PROPERTY_BY_ID,
    propertiesAvailableAt,
    hasFeature,
    monthlyFixedExpenses,
    RENTAL_YIELD,
    VACANCY_RATE,
    LOAN_PRODUCTS,
    MAX_EMI_TO_INCOME_RATIO,
} from '@fincraft/shared';
import { calculateEMI, isAffordable } from '@fincraft/simulation';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, requireConsent } from '../middleware/auth';
import { recordTransaction } from '../services/ledger';
import { syncObjectives } from '../services/progression';

const router = Router();

/**
 * GET /api/property/listings
 * Rex's window. Locked listings are still shown, with the level that opens them
 * — a player should be able to see what they are working towards.
 */
router.get('/listings', authenticate, asyncHandler(async (req, res) => {
    const gameState = await prisma.gameState.findUnique({ where: { userId: req.user!.id } });
    if (!gameState) throw createError('Game state not found', 404, 'NOT_FOUND');

    const owned = await prisma.property.findMany({ where: { userId: req.user!.id } });
    const ownedIds = new Set(owned.map((p) => p.listingId));

    res.json({
        success: true,
        data: {
            // Cheapest first.
            listings: [...PROPERTY_LISTINGS].sort((x, y) => x.price - y.price).map((l) => ({
                ...l,
                locked: l.minLevel > gameState.financeLevel,
                owned: ownedIds.has(l.id),
                annualYield: RENTAL_YIELD,
                vacancyRate: VACANCY_RATE,
            })),
            available: propertiesAvailableAt(gameState.financeLevel).length,
            purchaseUnlocked: hasFeature(gameState.financeLevel, 'property_purchase'),
            rentalUnlocked: hasFeature(gameState.financeLevel, 'rental_income'),
        },
    });
}));

/**
 * GET /api/property
 * What the player owns, and what it earns.
 */
router.get('/', authenticate, asyncHandler(async (req, res) => {
    const properties = await prisma.property.findMany({
        where: { userId: req.user!.id },
        orderBy: { purchasedAt: 'asc' },
    });

    const loans = await prisma.loan.findMany({
        where: { userId: req.user!.id, isClosed: false },
    });

    res.json({
        success: true,
        data: properties.map((p) => ({
            id: p.id,
            listingId: p.listingId,
            name: p.name,
            purchasePrice: p.purchasePrice,
            currentValue: p.currentValue,
            appreciation: p.currentValue - p.purchasePrice,
            isPrimary: p.isPrimary,
            isRented: p.isRented,
            monthlyRent: p.monthlyRent,
            rentCollected: p.rentCollected,
            slot: p.slot,
            purchasedAt: p.purchasedAt,
            loan: loans.find((l) => l.id === p.loanId)
                ? {
                      id: p.loanId,
                      outstanding: loans.find((l) => l.id === p.loanId)!.outstanding,
                      emi: loans.find((l) => l.id === p.loanId)!.emi,
                  }
                : null,
        })),
    });
}));

const buySchema = z.object({
    listingId: z.string(),
    /** Cash paid up front. The rest must be covered by a loan the player has taken. */
    downPayment: z.number().int().min(0),
    /** An already-disbursed loan to attach. Prefer `financeMonths`. */
    loanId: z.string().optional(),
    /**
     * Finance the rest with a home loan over this many months, taken in the same
     * request. The loan goes straight to the seller rather than into cash, and a
     * refused purchase never leaves a loan behind.
     */
    financeMonths: z.number().int().positive().optional(),
    isPrimary: z.boolean().optional(),
});

const HOME_LOAN = LOAN_PRODUCTS.find((p) => p.id === 'LOAN_HOME')!;

/**
 * POST /api/property/buy
 *
 * The purchase is split into a down payment and a loan on purpose: the Level 3
 * objective is not "own a house" but "understand what the two halves cost you".
 * A property may be bought outright by making the down payment the full price.
 */
router.post('/buy', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const data = buySchema.parse(req.body);

    const gameState = await prisma.gameState.findUnique({ where: { userId } });
    if (!gameState) throw createError('Game state not found', 404, 'NOT_FOUND');
    if (!hasFeature(gameState.financeLevel, 'property_purchase')) {
        throw createError('Buying property unlocks at Level 3.', 403, 'FEATURE_LOCKED');
    }

    const listing = PROPERTY_BY_ID[data.listingId];
    if (!listing) throw createError('Unknown listing', 404, 'LISTING_NOT_FOUND');
    if (listing.minLevel > gameState.financeLevel) {
        throw createError(`This property unlocks at Level ${listing.minLevel}.`, 403, 'LISTING_LOCKED');
    }

    const existing = await prisma.property.findMany({ where: { userId } });
    if (existing.some((p) => p.listingId === listing.id)) {
        throw createError('You already own this property', 400, 'ALREADY_OWNED');
    }

    const isPrimary = data.isPrimary ?? !existing.some((p) => p.isPrimary);
    if (isPrimary && !listing.canBePrimary) {
        throw createError('This property cannot be your primary home', 400, 'NOT_PRIMARY_ELIGIBLE');
    }

    if (data.downPayment > listing.price) {
        throw createError('The down payment cannot be more than the price.', 400, 'OVERPAID');
    }

    // ---- Financing ----
    // Either a loan taken here (financeMonths), or one disbursed earlier
    // (loanId). An earlier loan's money already sits in cash, so it is paid
    // over from there along with the down payment.
    let loan: Awaited<ReturnType<typeof prisma.loan.findFirst>> = null;
    let newLoan: { principal: number; months: number; emi: number } | null = null;
    let cashNeeded = data.downPayment;

    if (data.financeMonths) {
        const principal = listing.price - data.downPayment;
        if (principal <= 0) throw createError('Nothing left to borrow — pay in full instead.', 400, 'NOTHING_TO_FINANCE');
        if (!HOME_LOAN.tenures.includes(data.financeMonths)) {
            throw createError(`Available tenures: ${HOME_LOAN.tenures.join(', ')} months`, 400, 'INVALID_TENURE');
        }
        if (principal > HOME_LOAN.maxPrincipal) {
            throw createError(`A home loan lends at most ${HOME_LOAN.maxPrincipal / 100}. Put more down.`, 400, 'OVER_LIMIT');
        }
        const minDown = Math.ceil(listing.price * HOME_LOAN.minDownPaymentRatio);
        if (data.downPayment < minDown) {
            throw createError(`A home loan needs at least ${Math.round(HOME_LOAN.minDownPaymentRatio * 100)}% down (${minDown / 100}).`, 400, 'DOWN_PAYMENT_TOO_LOW');
        }
        const emi = calculateEMI(principal, HOME_LOAN.annualRate, data.financeMonths);
        const existingLoans = await prisma.loan.findMany({ where: { userId, isClosed: false } });
        const committed = existingLoans.reduce((sum, l) => sum + l.emi, 0);
        const affordability = isAffordable(gameState.monthlyIncome, committed, emi);
        if (!affordability.affordable) {
            throw createError(
                `The bank refused: repayments would be ${Math.round(affordability.ratio * 100)}% of your income; the limit is ${Math.round(MAX_EMI_TO_INCOME_RATIO * 100)}%. Put more down, or borrow over a longer tenure.`,
                400,
                'UNAFFORDABLE'
            );
        }
        newLoan = { principal, months: data.financeMonths, emi };
    } else if (data.loanId) {
        // Loans created before propertyId was written explicitly have the field
        // unset, which a `propertyId: null` filter does not match on MongoDB.
        loan = await prisma.loan.findFirst({
            where: { id: data.loanId, userId, isClosed: false, OR: [{ propertyId: null }, { propertyId: { isSet: false } }] },
        });
        if (!loan) throw createError('Loan not found or already used', 404, 'LOAN_NOT_FOUND');
        cashNeeded += loan.principal;
    }

    const covered = data.downPayment + (newLoan?.principal ?? loan?.principal ?? 0);
    if (covered < listing.price) {
        throw createError(
            `Short by ${(listing.price - covered) / 100}. Increase your down payment or borrow more.`,
            400,
            'INSUFFICIENT_FUNDING'
        );
    }
    if (gameState.cash < cashNeeded) {
        throw createError('Not enough cash for the down payment.', 400, 'INSUFFICIENT_FUNDS');
    }

    // Slots are handed out in purchase order against the city's claimable
    // buildings, so an owned property does not move between sessions.
    const slot = existing.length;

    const property = await prisma.property.create({
        data: {
            userId,
            listingId: listing.id,
            name: listing.name,
            purchasePrice: listing.price,
            currentValue: listing.price,
            isPrimary,
            monthlyRent: listing.monthlyRent,
            loanId: loan?.id,
            slot,
        },
    });

    let loanId = loan?.id ?? null;
    if (newLoan) {
        const created = await prisma.loan.create({
            data: {
                userId,
                productId: HOME_LOAN.id,
                kind: HOME_LOAN.kind,
                principal: newLoan.principal,
                outstanding: newLoan.principal,
                annualRate: HOME_LOAN.annualRate,
                tenureMonths: newLoan.months,
                emi: newLoan.emi,
                propertyId: property.id,
            },
        });
        loanId = created.id;
        await prisma.property.update({ where: { id: property.id }, data: { loanId } });
    } else if (loan) {
        await prisma.loan.update({ where: { id: loan.id }, data: { propertyId: property.id } });
    }

    if (cashNeeded > 0) {
        await recordTransaction({
            userId,
            type: 'property_buy',
            amount: -cashNeeded,
            description: loan
                ? `${listing.name}: down payment plus the loan you took earlier`
                : `Down payment on ${listing.name}`,
        });
    }

    // Owning your home ends the rent line. That drop is the clearest reward the
    // level has, so recompute expenses immediately rather than at the next tick.
    if (isPrimary) {
        await prisma.gameState.update({
            where: { userId },
            data: { monthlyExpenses: monthlyFixedExpenses(true) },
        });
    }

    await syncObjectives(userId);

    res.json({
        success: true,
        data: {
            property: {
                id: property.id,
                name: property.name,
                isPrimary: property.isPrimary,
                purchasePrice: property.purchasePrice,
                slot: property.slot,
            },
            downPayment: data.downPayment,
            financed: newLoan?.principal ?? loan?.principal ?? 0,
            loan: newLoan ? { id: loanId, emi: newLoan.emi, months: newLoan.months } : null,
            newMonthlyExpenses: isPrimary ? monthlyFixedExpenses(true) : gameState.monthlyExpenses,
        },
    });
}));

/**
 * POST /api/property/:id/rent
 * Let a property, or take it off the market.
 *
 * Your primary home cannot be let — you live in it. That restriction is what
 * makes the primary/investment distinction concrete at Level 4.
 */
router.post('/:id/rent', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const rent = z.object({ rented: z.boolean() }).parse(req.body);

    const gameState = await prisma.gameState.findUnique({ where: { userId } });
    if (!gameState) throw createError('Game state not found', 404, 'NOT_FOUND');
    if (!hasFeature(gameState.financeLevel, 'rental_income')) {
        throw createError('Renting out property unlocks at Level 4.', 403, 'FEATURE_LOCKED');
    }

    const property = await prisma.property.findFirst({ where: { id: req.params.id, userId } });
    if (!property) throw createError('Property not found', 404, 'PROPERTY_NOT_FOUND');
    if (property.isPrimary && rent.rented) {
        throw createError('You live here. Buy another property to let out.', 400, 'PRIMARY_NOT_RENTABLE');
    }

    await prisma.property.update({
        where: { id: property.id },
        data: { isRented: rent.rented },
    });

    await syncObjectives(userId);

    res.json({
        success: true,
        data: {
            id: property.id,
            isRented: rent.rented,
            monthlyRent: rent.rented ? property.monthlyRent : 0,
            note: rent.rented
                ? 'Rent lands monthly and counts as taxable income.'
                : 'The property is off the market.',
        },
    });
}));

/**
 * POST /api/property/:id/sell
 * Sell a property at its current value. Any loan attached to it must be cleared
 * out of the proceeds first.
 */
router.post('/:id/sell', authenticate, requireConsent, asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const property = await prisma.property.findFirst({ where: { id: req.params.id, userId } });
    if (!property) throw createError('Property not found', 404, 'PROPERTY_NOT_FOUND');

    let loanSettlement = 0;
    if (property.loanId) {
        const loan = await prisma.loan.findFirst({ where: { id: property.loanId, isClosed: false } });
        if (loan) {
            loanSettlement = loan.outstanding;
            if (loanSettlement > property.currentValue) {
                throw createError(
                    'The outstanding loan is larger than the sale price. Prepay some of it first.',
                    400,
                    'UNDERWATER'
                );
            }
            await prisma.loan.update({
                where: { id: loan.id },
                data: { outstanding: 0, isClosed: true, closedAt: new Date() },
            });
        }
    }

    const proceeds = property.currentValue - loanSettlement;
    await prisma.property.delete({ where: { id: property.id } });

    await recordTransaction({
        userId,
        type: 'property_sell',
        amount: proceeds,
        description: `Sold ${property.name}${loanSettlement > 0 ? ' (loan settled)' : ''}`,
    });

    // Selling the home you live in puts you back into rented accommodation.
    if (property.isPrimary) {
        const stillOwnsHome = await prisma.property.count({ where: { userId, isPrimary: true } });
        await prisma.gameState.update({
            where: { userId },
            data: { monthlyExpenses: monthlyFixedExpenses(stillOwnsHome > 0) },
        });
    }

    res.json({
        success: true,
        data: {
            proceeds,
            loanSettled: loanSettlement,
            gain: property.currentValue - property.purchasePrice,
        },
    });
}));

export default router;
