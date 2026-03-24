const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
    const depts = await prisma.department.findMany();
    const years = await prisma.academicYear.findMany();
    const count = await prisma.faculty.count();
    const students = await prisma.student.count();
    console.log('Departments:', depts.map(d => ({ id: d.id, name: d.name, code: d.code })));
    console.log('Academic Years:', years.map(y => ({ id: y.id, year: y.year, isActive: y.isActive })));
    console.log('Current Faculty Count:', count);
    console.log('Current Student Count:', students);
}
main().finally(() => prisma.$disconnect());
