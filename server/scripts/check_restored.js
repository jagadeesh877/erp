const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
    const fac = await prisma.faculty.findFirst();
    if (fac) console.log('Sample Faculty ID:', fac.staffId);
    else console.log('No faculty found.');
}
main().finally(() => prisma.$disconnect());
