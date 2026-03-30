const prisma = require('../src/lib/prisma');

async function main() {
    console.log("🧹 Starting Semester 1 Data Cleanup...");

    // 1. Find all Semester 1 students
    const sem1Students = await prisma.student.findMany({
        where: { semester: 1 },
        select: { id: true, registerNumber: true, rollNo: true }
    });
    const studentIds = sem1Students.map(s => s.id);
    console.log(`Found ${studentIds.length} students in Semester 1.`);

    // 2. Find all Semester 1 subjects
    const subjects = await prisma.subject.findMany({
        where: { semester: 1 },
        select: { id: true, code: true }
    });
    const subIds = subjects.map(s => s.id);
    console.log(`Found ${subIds.length} subjects in Semester 1.`);

    if (subIds.length === 0 && studentIds.length === 0) {
        console.log("No Semester 1 students or subjects found. Nothing to clear.");
        return;
    }

    // 3. Delete External Marks
    const studentRegNos = sem1Students.map(s => s.registerNumber || s.rollNo).filter(Boolean);
    if (studentRegNos.length > 0) {
        const deletedExternals = await prisma.externalMark.deleteMany({
            where: {
                OR: [
                    { dummyNumber: { in: studentRegNos } },
                    { dummyNumber: { in: studentRegNos.map(r => r.toString().trim()) } }
                ]
            }
        });
        console.log(`- Removed ${deletedExternals.count} external mark records.`);
    }

    // 4. Delete related academic records
    console.log("Deleting academic records linked to Sem 1 students/subjects...");

    // Marks
    const marksRes = await prisma.marks.deleteMany({
        where: { 
            OR: [
                { subjectId: { in: subIds } },
                { studentId: { in: studentIds } }
            ]
        }
    });
    console.log(`- Deleted ${marksRes.count} Marks records.`);

    // Attendance
    const attRes = await prisma.studentAttendance.deleteMany({
        where: {
            OR: [
                { subjectId: { in: subIds } },
                { studentId: { in: studentIds } }
            ]
        }
    });
    console.log(`- Deleted ${attRes.count} Attendance records.`);

    // Attendance Eligibility
    const eligRes = await prisma.attendanceEligibility.deleteMany({
        where: { subjectId: { in: subIds } }
    });
    console.log(`- Deleted ${eligRes.count} Attendance Eligibility records.`);

    // Hall Allocations
    const allocRes = await prisma.hallAllocation.deleteMany({
        where: { subjectId: { in: subIds } }
    });
    console.log(`- Deleted ${allocRes.count} Hall Allocation records.`);

    // Exam Session Links
    const linkRes = await prisma.examSessionSubjects.deleteMany({
        where: { subjectId: { in: subIds } }
    });
    console.log(`- Deleted ${linkRes.count} Exam Session Subject links.`);

    // Dummy Mappings
    const dummyRes = await prisma.subjectDummyMapping.deleteMany({
        where: { subjectId: { in: subIds } }
    });
    console.log(`- Deleted ${dummyRes.count} Dummy Mappings.`);

    // Timetable
    const ttRes = await prisma.timetable.deleteMany({
        where: { subjectId: { in: subIds } }
    });
    console.log(`- Deleted ${ttRes.count} Timetable entries.`);

    // 3. Delete the subjects themselves?
    // The user said "REMOVE THE SEM 1 ALL SUBJECTS"
    const subRes = await prisma.subject.deleteMany({
        where: { id: { in: subIds } }
    });
    console.log(`- Deleted ${subRes.count} Subject records.`);

    console.log("✅ Semester 1 Data Cleanup Complete!");
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
