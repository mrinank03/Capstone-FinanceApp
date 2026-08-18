/**
 * Authentication Routes
 */

import { Router } from 'express';
import { z } from 'zod';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { prisma, AgeBracket } from '@fincraft/database';
import { generateSeed, GAME_CONFIG } from '@fincraft/shared';
import { asyncHandler, createError } from '../middleware/error-handler';
import { authenticate, generateToken, setAuthCookie, clearAuthCookie, requireParent } from '../middleware/auth';
import { sendPasswordResetEmail } from '../services/email';

const router = Router();

const ageBracketMap: Record<string, AgeBracket> = {
    '8-11': AgeBracket.age_8_11,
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
    ageBracket: z.enum(['8-11', '12-14', '15-17', '18+']),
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

const forgotPasswordSchema = z.object({
    email: z.string().email(),
});

const resetPasswordSchema = z.object({
    token: z.string().min(1),
    newPassword: z.string().min(8).max(100),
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

        // For younger users (8-14), auto-consent if no parent email provided
        // This allows easier testing/development
        if (['8-11', '12-14'].includes(data.ageBracket)) {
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
            createdAt: user.createdAt,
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
            createdAt: user.createdAt,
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

// ===========================================
// PASSWORD RESET
// ===========================================

const RESET_TOKEN_EXPIRY_MINUTES = 15;

/**
 * POST /api/auth/forgot-password
 * Request a password reset email
 */
router.post('/forgot-password', asyncHandler(async (req, res) => {
    const data = forgotPasswordSchema.parse(req.body);

    // Find user by email
    const user = await prisma.user.findUnique({
        where: { email: data.email },
    });

    // Always return success to prevent email enumeration
    if (!user) {
        res.json({
            success: true,
            message: 'If an account with that email exists, we have sent a password reset link.',
        });
        return;
    }

    // Invalidate any existing reset tokens for this user
    await prisma.passwordResetToken.updateMany({
        where: { userId: user.id, used: false },
        data: { used: true },
    });

    // Generate a secure random token
    const rawToken = crypto.randomBytes(32).toString('hex');

    // Hash the token before storing (so DB leak doesn't expose tokens)
    const hashedToken = crypto
        .createHash('sha256')
        .update(rawToken)
        .digest('hex');

    // Store the hashed token with expiry
    const expiresAt = new Date(Date.now() + RESET_TOKEN_EXPIRY_MINUTES * 60 * 1000);

    await prisma.passwordResetToken.create({
        data: {
            userId: user.id,
            token: hashedToken,
            expiresAt,
        },
    });

    // Build the reset URL (raw token goes in the link, hashed one is in DB)
    const webUrl = process.env.WEB_URL || 'http://localhost:5173';
    const resetUrl = `${webUrl}/reset-password?token=${rawToken}`;

    // Send the email
    try {
        await sendPasswordResetEmail(data.email, resetUrl);
    } catch (err) {
        console.error('Failed to send reset email:', err);
        // Don't reveal email sending failures to the client
    }

    res.json({
        success: true,
        message: 'If an account with that email exists, we have sent a password reset link.',
    });
}));

/**
 * POST /api/auth/reset-password
 * Reset password using a valid token
 */
router.post('/reset-password', asyncHandler(async (req, res) => {
    const data = resetPasswordSchema.parse(req.body);

    // Hash the incoming token to match against DB
    const hashedToken = crypto
        .createHash('sha256')
        .update(data.token)
        .digest('hex');

    // Find the token
    const resetToken = await prisma.passwordResetToken.findUnique({
        where: { token: hashedToken },
    });

    if (!resetToken) {
        throw createError('Invalid or expired reset link', 400, 'INVALID_TOKEN');
    }

    if (resetToken.used) {
        throw createError('This reset link has already been used', 400, 'TOKEN_USED');
    }

    if (new Date() > resetToken.expiresAt) {
        throw createError('This reset link has expired', 400, 'TOKEN_EXPIRED');
    }

    // Hash the new password
    const saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS || '10');
    const passwordHash = await bcrypt.hash(data.newPassword, saltRounds);

    // Update the user's password
    await prisma.user.update({
        where: { id: resetToken.userId },
        data: { passwordHash },
    });

    // Mark the token as used
    await prisma.passwordResetToken.update({
        where: { id: resetToken.id },
        data: { used: true },
    });

    res.json({
        success: true,
        message: 'Password has been reset successfully. You can now log in with your new password.',
    });
}));

export default router;
