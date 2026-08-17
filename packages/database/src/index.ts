// Database package - exports Prisma client and types
export * from '@prisma/client';
import { PrismaClient } from '@prisma/client';

// Repository adapters implementing ports declared in @fincraft/simulation.
export * from './repos/market';
export * from './repos/ledger';

// Singleton pattern for Prisma client
const globalForPrisma = globalThis as unknown as {
    prisma: PrismaClient | undefined;
};

export const prisma =
    globalForPrisma.prisma ??
    new PrismaClient({
        log: process.env.NODE_ENV === 'development'
            ? ['query', 'error', 'warn']
            : ['error'],
    });

if (process.env.NODE_ENV !== 'production') {
    globalForPrisma.prisma = prisma;
}

export default prisma;
