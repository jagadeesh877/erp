/**
 * seed_faculty_demo.js
 * Restores a sample environment (Department, Subject, Faculty)
 * Usage: node scripts/seed_faculty_demo.js
 */
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
    console.log('🌱 Seeding demo data...');

    // 1. Create Department
    const dept = await prisma.department.upsert({
        where: { name: 'Computer Science and Engineering' },
        update: {},
        create: {
            name: 'Computer Science and Engineering',
            code: 'CSE',
            degree: 'B.E.',
            sections: 'A,B',
            years: '1,2,3,4'
        }
    });
    console.log(`✅ Department created: ${dept.code}`);

    // 2. Create Subjects
    const subjects = [
        { code: 'CS8501', name: 'Theory of Computation', semester: 5, dept: 'CSE' },
        { code: 'CS8591', name: 'Computer Networks', semester: 5, dept: 'CSE' },
        { code: 'CS8592', name: 'Object Oriented Analysis and Design', semester: 5, dept: 'CSE' }
    ];

    const createdSubjects = [];
    for (const s of subjects) {
        const sub = await prisma.subject.upsert({
            where: { code: s.code },
            update: {},
            create: {
                code: s.code,
                name: s.name,
                semester: s.semester,
                department: s.dept,
                shortName: s.code
            }
        });
        createdSubjects.push(sub);
    }
    console.log(`✅ ${createdSubjects.length} subjects created.`);

    // 3. Create Faculty
    const fHashed = await bcrypt.hash('faculty123', 10);
    const facultyData = [
        { staffId: 'FAC001', fullName: 'Dr. John Doe', dept: 'CSE' },
        { staffId: 'FAC002', fullName: 'Mrs. Jane Smith', dept: 'CSE' }
    ];

    for (const f of facultyData) {
        const fac = await prisma.faculty.upsert({
            where: { staffId: f.staffId },
            update: { password: fHashed },
            create: {
                staffId: f.staffId,
                fullName: f.fullName,
                password: fHashed,
                department: f.dept,
                role: 'FACULTY'
            }
        });
        console.log(`✅ Faculty created: ${fac.fullName} (${fac.staffId})`);

        // 4. Assign Subjects to Faculty
        // Assign first subject to this faculty for Section A
        await prisma.facultyAssignment.create({
            data: {
                facultyId: fac.id,
                subjectId: createdSubjects[0].id,
                section: 'A',
                department: f.dept
            }
        });
        
        // Assign second subject for Section B
        await prisma.facultyAssignment.create({
            data: {
                facultyId: fac.id,
                subjectId: createdSubjects[1].id,
                section: 'B',
                department: f.dept
            }
        });
    }

    console.log('\n✨ Seeding complete!');
    console.log('   Faculty Login:');
    console.log('   Username: (Staff ID, e.g., FAC001)');
    console.log('   Password: faculty123');
}

main()
    .catch(e => {
        console.error('❌ Error seeding:', e.message);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
