const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
    try {
        await prisma.$connect();
        console.log('Connected to PostgreSQL successfully.');
        const count = await prisma.user.count();
        console.log('Current User count:', count);
    } catch (e) {
        console.error('Connection failed:', e.message);
    } finally {
        await prisma.$disconnect();
    }
}
main();
