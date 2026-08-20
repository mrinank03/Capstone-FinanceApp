/**
 * Tax.
 *
 * The route returns the per-band working rather than a single number, because
 * the Level 4 lesson is the mechanism: only the money inside a band pays that
 * band's rate, so a raise never leaves you worse off and your effective rate is
 * always below your top band.
 */

import { Router } from 'express';
import { prisma } from '@fincraft/database';
import {
    INCOME_TAX_SLABS,
    CAPITAL_GAINS_RATE,
    LONG_TERM_CAPITAL_GAINS_RATE,
    LONG_TERM_HOLDING_DAYS,
    RENTAL_TAXABLE_SHARE,
    hasFeature,
} from '@fincraft/shared';
import { computeIncomeTax, taxableRentalIncome, monthlyTaxDeduction } from '@fincraft/simulation';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate } from '../middleware/auth';

const router = Router();

/**
 * GET /api/tax/summary
 *
 * Available before Level 4 in a reduced form: Level 0 asks the player to look at
 * how much tax they pay without explaining it, so the bill is returned but the
 * band breakdown is withheld until the level that teaches it.
 */
router.get('/summary', authenticate, asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const [gameState, properties] = await Promise.all([
        prisma.gameState.findUnique({ where: { userId } }),
        prisma.property.findMany({ where: { userId, isRented: true } }),
    ]);
    if (!gameState) throw createError('Game state not found', 404, 'NOT_FOUND');

    const annualSalary = gameState.monthlyIncome * 12;
    const annualRent = properties.reduce((sum, p) => sum + p.monthlyRent, 0) * 12;
    const taxableRent = taxableRentalIncome(annualRent);

    const salaryOnly = computeIncomeTax(annualSalary);
    const withRent = computeIncomeTax(annualSalary + taxableRent);
    const explained = hasFeature(gameState.financeLevel, 'taxes');

    res.json({
        success: true,
        data: {
            explained,
            annualSalary,
            annualRent,
            taxableRent,
            rentalTaxableShare: RENTAL_TAXABLE_SHARE,
            grossTaxableIncome: annualSalary + taxableRent,
            totalTax: withRent.totalTax,
            monthlyTax: monthlyTaxDeduction(annualSalary + taxableRent),
            netAnnualIncome: withRent.netAnnualIncome,
            paidThisYear: gameState.taxPaidThisYear,

            // Withheld until Level 4. Before then the player is shown the number
            // and told, deliberately, that they will learn how it works later.
            effectiveRate: explained ? withRent.effectiveRate : null,
            marginalRate: explained ? withRent.marginalRate : null,
            bands: explained ? withRent.bands : null,
            slabs: explained ? INCOME_TAX_SLABS : null,

            // What the rent costs in extra tax, which is the point of the Level 4
            // rental objective.
            taxOnRent: explained ? withRent.totalTax - salaryOnly.totalTax : null,

            capitalGains: explained
                ? {
                      realisedThisYear: gameState.capitalGainsYTD,
                      shortTermRate: CAPITAL_GAINS_RATE,
                      longTermRate: LONG_TERM_CAPITAL_GAINS_RATE,
                      longTermAfterDays: LONG_TERM_HOLDING_DAYS,
                  }
                : null,
        },
    });
}));

/**
 * GET /api/tax/whatif?income=
 * Shows what a different income would be taxed at.
 *
 * This exists purely to kill the "a raise pushed me into a higher band so I take
 * home less" misconception — the player can try it and watch net income rise.
 */
router.get('/whatif', authenticate, asyncHandler(async (req, res) => {
    const income = Math.max(0, parseInt((req.query.income as string) || '0', 10) || 0);
    const current = await prisma.gameState.findUnique({ where: { userId: req.user!.id } });

    const proposed = computeIncomeTax(income);
    const now = computeIncomeTax((current?.monthlyIncome ?? 0) * 12);

    res.json({
        success: true,
        data: {
            current: now,
            proposed,
            extraGross: proposed.grossAnnualIncome - now.grossAnnualIncome,
            extraTax: proposed.totalTax - now.totalTax,
            extraNet: proposed.netAnnualIncome - now.netAnnualIncome,
        },
    });
}));

export default router;
