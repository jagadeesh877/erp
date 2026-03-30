const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Starting subject data cleanup...');

  try {
    // 1. Delete dependent tables first
    console.log('Cleaning up Faculty Assignments and Timetable...');
    await prisma.facultyAssignment.deleteMany();
    await prisma.timetable.deleteMany();
    await prisma.questionPaper.deleteMany();
    await prisma.material.deleteMany();
    
    // 2. Clear Exam and External Marks related
    console.log('Cleaning up Exam-related data...');
    if (prisma.examSessionSubjects) await prisma.examSessionSubjects.deleteMany();
    if (prisma.externalMarkAssignment) await prisma.externalMarkAssignment.deleteMany();
    if (prisma.externalMark) await prisma.externalMark.deleteMany();
    
    // 3. Ensure related mappings are cleared
    console.log('Ensuring clinical mappings are cleared...');
    await prisma.subjectDummyMapping.deleteMany();
    await prisma.marks.deleteMany();
    await prisma.arrear.deleteMany();
    await prisma.studentAttendance.deleteMany();
    await prisma.attendanceEligibility.deleteMany();
    await prisma.hallAllocation.deleteMany();
    
    // 3. Delete all subjects
    console.log('Deleting all subjects...');
    const result = await prisma.subject.deleteMany();
    
    console.log(`Successfully deleted ${result.count} subjects and all related assignments.`);

  } catch (error) {
    console.error('Error during cleanup:', error);
  } finally {
    await prisma.$disconnect();
  }
}

main();
