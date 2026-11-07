/**
 * Authentication Middleware
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '@fincraft/database';
import { createError } from './error-handler';

export interface AuthUser {
    id: string;
    email: string;
    displayName: string;
    role: 'child' | 'parent';
    ageBracket: string;
    consentGiven: boolean;
}

declare global {
    namespace Express {
        interface Request {
            user?: AuthUser;
        }
    }
}

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';

/**
 * Verify JWT token and attach user to request
 */
export async function authenticate(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        // Get token from cookie or header
        const token = req.cookies?.token || req.headers.authorization?.replace('Bearer ', '');

        if (!token) {
            throw createError('Authentication required', 401, 'UNAUTHORIZED');
        }

        // Verify token
        const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };

        // Get user from database
        const user = await prisma.user.findUnique({
            where: { id: decoded.userId },
            select: {
                id: true,
                email: true,
                // /api/auth/me returns req.user as the client's user, and the
                // HUD shows displayName; without it a reload read "Player".
                displayName: true,
                role: true,
                ageBracket: true,
                consentGiven: true,
            },
        });

        if (!user) {
            throw createError('User not found', 401, 'USER_NOT_FOUND');
        }

        // Attach user to request
        req.user = {
            id: user.id,
            email: user.email,
            displayName: user.displayName,
            role: user.role,
            ageBracket: user.ageBracket,
            consentGiven: user.consentGiven,
        };

        next();
    } catch (error) {
        if (error instanceof jwt.JsonWebTokenError) {
            return next(createError('Invalid token', 401, 'INVALID_TOKEN'));
        }
        next(error);
    }
}

/**
 * Require parental consent for certain operations
 */
export function requireConsent(
    req: Request,
    res: Response,
    next: NextFunction
) {
    if (!req.user) {
        return next(createError('Authentication required', 401, 'UNAUTHORIZED'));
    }

    if (!req.user.consentGiven) {
        return next(createError('Parental consent required', 403, 'CONSENT_REQUIRED'));
    }

    next();
}

/**
 * Require parent role
 */
export function requireParent(
    req: Request,
    res: Response,
    next: NextFunction
) {
    if (!req.user) {
        return next(createError('Authentication required', 401, 'UNAUTHORIZED'));
    }

    if (req.user.role !== 'parent') {
        return next(createError('Parent account required', 403, 'PARENT_REQUIRED'));
    }

    next();
}

/**
 * Generate JWT token
 */
export function generateToken(userId: string): string {
    return jwt.sign(
        { userId },
        JWT_SECRET,
        { expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as any }
    );
}

/**
 * Set auth cookie
 */
export function setAuthCookie(res: Response, token: string): void {
    res.cookie('token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });
}

/**
 * Clear auth cookie
 */
export function clearAuthCookie(res: Response): void {
    res.clearCookie('token');
}
