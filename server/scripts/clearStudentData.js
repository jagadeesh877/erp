const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Starting student data cleanup...');

  try {
    // 1. Delete dependent tables first (though many have Cascade, some might not or are loosely coupled)
    
    console.log('Cleaning up Marks and results...');
    await prisma.endSemMarks.deleteMany();
    await prisma.marks.deleteMany();
    await prisma.semesterResult.deleteMany();
    
    console.log('Cleaning up Arrears...');
    await prisma.arrearAttempt.deleteMany();
    await prisma.arrear.deleteMany();
    
    console.log('Cleaning up Attendance...');
    await prisma.studentAttendance.deleteMany();
    await prisma.attendanceEligibility.deleteMany();
    
    console.log('Cleaning up Examination data...');
    await prisma.subjectDummyMapping.deleteMany();
    await prisma.externalMark.deleteMany();
    await prisma.hallAllocation.deleteMany();
    
    console.log('Cleaning up Audit logs...');
    await prisma.markAuditLog.deleteMany();
    
    // 2. Finally delete the students
    console.log('Deleting all students...');
    const result = await prisma.student.deleteMany();
    
    console.log(`Successfully deleted ${result.count} students and all related data.`);

  } catch (error) {
    console.error('Error during cleanup:', error);
  } finally {
    await prisma.$disconnect();
  }
}

main();
