/**
 * Backfill: migrate 8-11 users to 12-14.
 *
 * The 8-11 age bracket was removed with the audience decision in
 * docs/story-mode-design.md §16.1. Any existing row still holding the old value
 * would fail to deserialise against the narrowed enum, so it is rewritten to the
 * nearest surviving bracket before the new schema is pushed.
 *
 * Idempotent and re-runnable: it matches on the stored string, so a second run
 * finds nothing to do. Safe to run against a database that never had 8-11 users.
 *
 * Usage:
 *   npm run backfill:age -w @fincraft/database
 *
 * MongoDB is queried through the raw command API deliberately — Prisma's typed
 * client no longer knows the "8-11" variant exists, so it cannot express the
 * filter we need.
 */

import { prisma } from '../src/index';

const OLD_VALUE = '8-11';
const NEW_VALUE = '12-14';

async function main(): Promise<void> {
    const affected = await prisma.$runCommandRaw({
        count: 'User',
        query: { ageBracket: OLD_VALUE },
    }) as { n?: number };

    const count = affected.n ?? 0;

    if (count === 0) {
        console.log('✅ No users on the retired 8-11 bracket. Nothing to do.');
        return;
    }

    console.log(`Found ${count} user(s) on the retired "${OLD_VALUE}" bracket.`);

    const result = await prisma.$runCommandRaw({
        update: 'User',
        updates: [
            {
                q: { ageBracket: OLD_VALUE },
                u: { $set: { ageBracket: NEW_VALUE } },
                multi: true,
            },
        ],
    }) as { nModified?: number };

    console.log(`✅ Migrated ${result.nModified ?? 0} user(s) to "${NEW_VALUE}".`);
}

main()
    .catch((error) => {
        console.error('❌ Backfill failed:', error);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
