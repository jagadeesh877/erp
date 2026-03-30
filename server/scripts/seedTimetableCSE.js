const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const ALICE_ID = 26;
  const DEPT = 'CSE'; // Changed from ECE
  const SEM = 3;
  const YEAR = 2;

  console.log('Updating Subjects to CSE...');
  await prisma.subject.updateMany({
    where: { code: { in: ['EC3351', 'EC3361', 'CS3391'] } },
    data: { department: DEPT }
  });

  const subjects = await prisma.subject.findMany({
    where: { code: { in: ['EC3351', 'EC3361', 'CS3391'] } }
  });

  const sections = ['A', 'B', 'C'];
  const days = ['MON', 'TUE', 'WED', 'THU', 'FRI'];

  console.log('Ensuring Faculty Assignments exist for CSE...');
  for (const sec of sections) {
    for (const sub of subjects) {
       const existing = await prisma.facultyAssignment.findFirst({
         where: { facultyId: ALICE_ID, subjectId: sub.id, section: sec }
       });
       if (!existing) {
         await prisma.facultyAssignment.create({
           data: { facultyId: ALICE_ID, subjectId: sub.id, section: sec, department: DEPT }
         });
       } else {
         await prisma.facultyAssignment.update({
           where: { id: existing.id },
           data: { department: DEPT }
         });
       }
    }
  }

  console.log('Seeding Timetable for CSE...');
  const schedule = [
    { period: 1, A: subjects.find(s=>s.code==='EC3351').id, B: subjects.find(s=>s.code==='CS3391').id, C: subjects.find(s=>s.code==='EC3361').id },
    { period: 2, A: subjects.find(s=>s.code==='EC3361').id, B: subjects.find(s=>s.code==='EC3351').id, C: subjects.find(s=>s.code==='CS3391').id },
    { period: 3, A: subjects.find(s=>s.code==='CS3391').id, B: subjects.find(s=>s.code==='EC3361').id, C: subjects.find(s=>s.code==='EC3351').id }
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

  console.log('Successfully updated Timetable and Assignments to CSE for Alice.');
}

main().finally(() => prisma.$disconnect());
