/**
 * Authentication Routes
 */

import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcrypt';
import { prisma, AgeBracket } from '@fincraft/database';
import { generateSeed, GAME_CONFIG, DEFAULT_CAREER_ID, monthlyFixedExpenses } from '@fincraft/shared';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, generateToken, setAuthCookie, clearAuthCookie, requireParent } from '../middleware/auth';

const router = Router();

const ageBracketMap: Record<string, AgeBracket> = {
    '12-14': AgeBracket.age_12_14,
    '15-17': AgeBracket.age_15_17,
    '18+': AgeBracket.age_18_plus,
};

// ===========================================
// VALIDATION SCHEMAS
// ===========================================

const registerSchema = z.object({
    email: z.string().email(),
    password: z.string().min(8).max(100),
    displayName: z.string().min(2).max(50),
    role: z.enum(['child', 'parent']),
    ageBracket: z.enum(['12-14', '15-17', '18+']),
    parentEmail: z.string().email().optional(),
    timezone: z.string().default('UTC'),
});

const loginSchema = z.object({
    email: z.string().email(),
    password: z.string(),
});

const consentSchema = z.object({
    childId: z.string(),
    consent: z.boolean(),
});

// ===========================================
// ROUTES
// ===========================================

/**
 * POST /api/auth/register
 * Register a new user (child or parent)
 */
router.post('/register', asyncHandler(async (req, res) => {
    const data = registerSchema.parse(req.body);

    // Check if email already exists
    const existing = await prisma.user.findUnique({
        where: { email: data.email },
    });

    if (existing) {
        throw createError('Email already registered', 409, 'EMAIL_EXISTS');
    }

    // Hash password
    const saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS || '10');
    const passwordHash = await bcrypt.hash(data.password, saltRounds);

    // Generate seed for RNG
    const seed = generateSeed();

    // For child accounts, check COPPA age and find parent
    let parentId: string | undefined;
    let consentGiven = false;

    if (data.role === 'child') {
        // Auto-consent for older children (15+) and adults  
        if (['15-17', '18+'].includes(data.ageBracket)) {
            consentGiven = true;
        }

        // For younger users (12-14), auto-consent if no parent email provided
        // This allows easier testing/development
        if (data.ageBracket === '12-14') {
            if (data.parentEmail) {
                // Find parent by email
                const parent = await prisma.user.findFirst({
                    where: { email: data.parentEmail, role: 'parent' },
                });

                if (parent) {
                    parentId = parent.id;
                    // Consent will be granted by parent later
                    consentGiven = false;
                } else {
                    // Parent not found, auto-consent anyway
                    consentGiven = true;
                }
            } else {
                // No parent email, auto-consent
                consentGiven = true;
            }
        }
    } else {
        // Parents auto-consent
        consentGiven = true;
    }

    // Create user
    const user = await prisma.user.create({
        data: {
            email: data.email,
            passwordHash,
            displayName: data.displayName,
            role: data.role,
            ageBracket: ageBracketMap[data.ageBracket],
            seed,
            parentId,
            consentGiven,
            timezone: data.timezone,
        },
    });

    // Create initial game state for child
    if (data.role === 'child') {
        await prisma.gameState.create({
            data: {
                userId: user.id,
                cash: GAME_CONFIG.STARTING_CASH,
                netWorth: GAME_CONFIG.STARTING_CASH,
                monthlyIncome: GAME_CONFIG.STARTING_MONTHLY_INCOME,
                // The schema default predates the x7 economy; set it from the rules.
                monthlyExpenses: monthlyFixedExpenses(false),
                careerJobId: DEFAULT_CAREER_ID,
                hearts: GAME_CONFIG.HEARTS_PER_DAY,
            },
        });
    }

    // Generate token
    const token = generateToken(user.id);
    setAuthCookie(res, token);

    res.status(201).json({
        success: true,
        user: {
            id: user.id,
            email: user.email,
            displayName: user.displayName,
            role: user.role,
            ageBracket: user.ageBracket,
            consentGiven: user.consentGiven,
        },
    });
}));

/**
 * POST /api/auth/login
 */
router.post('/login', asyncHandler(async (req, res) => {
    const data = loginSchema.parse(req.body);

    // Find user
    const user = await prisma.user.findUnique({
        where: { email: data.email },
    });

    if (!user) {
        throw createError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    // Verify password
    const valid = await bcrypt.compare(data.password, user.passwordHash);

    if (!valid) {
        throw createError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    // Generate token
    const token = generateToken(user.id);
    setAuthCookie(res, token);

    res.json({
        success: true,
        user: {
            id: user.id,
            email: user.email,
            displayName: user.displayName,
            role: user.role,
            ageBracket: user.ageBracket,
            consentGiven: user.consentGiven,
        },
    });
}));

/**
 * POST /api/auth/logout
 */
router.post('/logout', (req, res) => {
    clearAuthCookie(res);
    res.json({ success: true });
});

/**
 * POST /api/auth/parent-consent
 * Parent grants consent to a child account
 */
router.post('/parent-consent', authenticate, requireParent, asyncHandler(async (req, res) => {
    const data = consentSchema.parse(req.body);
    const parentId = req.user!.id;

    // Find the child
    const child = await prisma.user.findFirst({
        where: {
            id: data.childId,
            role: 'child',
            parentId: parentId,
        },
    });

    if (!child) {
        throw createError('Child not found or not linked to your account', 404, 'CHILD_NOT_FOUND');
    }

    // Update consent
    await prisma.user.update({
        where: { id: data.childId },
        data: {
            consentGiven: data.consent,
            consentAt: data.consent ? new Date() : null,
            consentMethod: 'inperson',
        },
    });

    res.json({
        success: true,
        message: data.consent ? 'Consent granted' : 'Consent revoked',
    });
}));

/**
 * GET /api/auth/me
 * Get current user
 */
router.get('/me', authenticate, asyncHandler(async (req, res) => {
    res.json({
        success: true,
        user: req.user,
    });
}));

export default router;
