const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const ALICE_ID = 26;
  const DE_ID = 9;
  const LAB_ID = 10;
  const OOP_ID = 11;
  const DEPT = 'ECE';
  const SEM = 3;
  const YEAR = 2;

  const subjects = [
    { id: DE_ID, code: 'EC3351', name: 'Digital Electronics' },
    { id: LAB_ID, code: 'EC3361', name: 'Electronic Devices and Circuits Lab' },
    { id: OOP_ID, code: 'CS3391', name: 'Object Oriented Programming' }
  ];

  const sections = ['A', 'B', 'C'];
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

  console.log('Ensuring Faculty Assignments exist...');
  for (const sec of sections) {
    for (const sub of subjects) {
      await prisma.facultyAssignment.upsert({
        where: {
          id: -1, // Dummy ID to force check or use find + create
        },
        // findFirst check is better since we don't have unique constraint on all fields together in a way we can easy upsert without ID
        create: {
          facultyId: ALICE_ID,
          subjectId: sub.id,
          section: sec,
          department: DEPT
        },
        update: {}
      }).catch(async () => {
         const existing = await prisma.facultyAssignment.findFirst({
           where: { facultyId: ALICE_ID, subjectId: sub.id, section: sec }
         });
         if (!existing) {
           await prisma.facultyAssignment.create({
             data: { facultyId: ALICE_ID, subjectId: sub.id, section: sec, department: DEPT }
           });
         }
      });
    }
  }

  console.log('Seeding Timetable...');
  // Simple rotation for periods to avoid Alice having overlapping classes in different sections at the same time
  // P1: A(Sub1), B(Sub2), C(Sub3)
  // P2: A(Sub2), B(Sub3), C(Sub1)
  // P3: A(Sub3), B(Sub1), C(Sub2)

  const schedule = [
    { period: 1, A: DE_ID, B: OOP_ID, C: LAB_ID },
    { period: 2, A: LAB_ID, B: DE_ID, C: OOP_ID },
    { period: 3, A: OOP_ID, B: LAB_ID, C: DE_ID }
  ];

  for (const day of days) {
    for (const entry of schedule) {
      for (const sec of sections) {
        const subId = entry[sec];
        const sub = subjects.find(s => s.id === subId);
        
        await prisma.timetable.upsert({
          where: {
            department_year_semester_section_day_period: {
              department: DEPT,
              year: YEAR,
              semester: SEM,
              section: sec,
              day: day,
              period: entry.period
            }
          },
          update: {
            subjectId: subId,
            facultyId: ALICE_ID,
            subjectName: sub.name,
            facultyName: 'Dr. Alice (CSE)'
          },
          create: {
            department: DEPT,
            year: YEAR,
            semester: SEM,
            section: sec,
            day: day,
            period: entry.period,
            subjectId: subId,
            facultyId: ALICE_ID,
            subjectName: sub.name,
            facultyName: 'Dr. Alice (CSE)'
          }
        });
      }
    }
  }

  console.log('Successfully seeded Timetable and Assignments for Alice.');
}

main().finally(() => prisma.$disconnect());
