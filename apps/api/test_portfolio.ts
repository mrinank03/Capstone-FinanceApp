import { prisma } from '@fincraft/database';

async function main() {
    const user = await prisma.user.findFirst();
    const userId = user.id;

    const investments = await prisma.investment.findMany({
        where: { userId },
        include: { asset: true },
    });
    console.log('investments:', investments.length);
}

main().catch(console.error);
