const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
    const s = await prisma.student.findFirst({
        include: { departmentRef: true, sectionRef: true, academicYear: true }
    });
    if (s) {
        console.log('Sample Student:', s.name);
        console.log('Dept:', s.departmentRef?.name || 'NULL');
        console.log('Sec:', s.sectionRef?.name || 'NULL');
        console.log('AY:', s.academicYear?.year || 'NULL');
        console.log('Status:', s.status);
    } else {
        console.log('No student found.');
    }

    const f = await prisma.faculty.findFirst({
        include: { assignments: true }
    });
    if (f) {
        console.log('\nSample Faculty:', f.fullName);
        console.log('DeptID:', f.departmentId || 'NULL');
        console.log('Assignments:', f.assignments.length);
    } else {
        console.log('No faculty found.');
    }
}
main().finally(() => prisma.$disconnect());
