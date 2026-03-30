const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const tables = [
    'Notification', 'QuestionPaper', 'AttendanceEligibility', 'MarkAuditLog', 
    'HallAllocation', 'HallBench', 'HallColumn', 'Hall', 'ExamSessionSubjects', 
    'ExamSession', 'ExternalMark', 'SubjectDummyMapping', 'StudentAttendance', 
    'Substitution', 'FacultyAbsence', 'ExternalMarkAssignment', 'ArrearAttempt', 
    'Arrear', 'SemesterResult', 'SemesterControl', 'EndSemMarks', 'Marks', 
    'FacultyAssignment', 'Material', 'Announcement', 'Timetable', 'Student', 
    'Section', 'Subject', 'Faculty', 'GradeSettings', 'SystemSetting', 
    'AcademicYear', 'Department', 'User'
];

async function cleanup() {
    console.log('Cleaning up PostgreSQL tables...');
    for (const table of tables) {
        try {
            await prisma[table.charAt(0).toLowerCase() + table.slice(1)].deleteMany();
            console.log(`  Cleared ${table}`);
        } catch (e) {
            // Some tables might not exist yet or have other issues
        }
    }
    await prisma.$disconnect();
}
cleanup();
