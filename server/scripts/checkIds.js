const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const alice = await prisma.faculty.findFirst({ where: { fullName: { contains: 'Alice' } } });
  const subjects = await prisma.subject.findMany();
  console.log(JSON.stringify({ 
    alice: alice ? { id: alice.id, name: alice.fullName } : null,
    subjects: subjects.map(s => ({ id: s.id, code: s.code, name: s.name }))
  }, null, 2));
}

main().finally(() => prisma.$disconnect());
