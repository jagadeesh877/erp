const prisma = require('../src/lib/prisma');

async function main() {
    console.log("🚀 Starting Full System Flow Seeding...");

    // 1. Get Subjects for CSE
    const subjects = await prisma.subject.findMany({
        where: { 
            OR: [
                { department: 'CSE' },
                { department: 'Computer Science and Engineering' }
            ]
        }
    });
    console.log(`Found ${subjects.length} subjects for CSE.`);

    // 2. Get Students for CSE
    const students = await prisma.student.findMany({
        where: { 
            OR: [
                { department: 'CSE' },
                { department: 'Computer Science and Engineering' }
            ]
        }
    });
    console.log(`Found ${students.length} students for CSE.`);

    if (subjects.length === 0 || students.length === 0) {
        console.error("❌ No subjects or students found for CSE. Please seed basic data first.");
        return;
    }

    const sIds = subjects.map(s => s.id);

    // 2.5 Get an Admin User for 'createdBy'
    const adminUser = await prisma.user.findFirst({
        where: { role: 'ADMIN' }
    });
    const adminId = adminUser ? adminUser.id : 1;

    // 3. Create Necessary Sessions (CIA 2, CIA 3, LAB)
    // CIA 1 usually exists or we create it
    const sessionModes = ['CIA 1', 'CIA 2', 'CIA 3', 'LAB'];
    for (const mode of sessionModes) {
        const existing = await prisma.examSession.findFirst({ where: { examMode: mode } });
        if (!existing) {
            console.log(`Creating session for ${mode}...`);
            const session = await prisma.examSession.create({
                data: {
                    examName: `${mode} - Mar 2026`,
                    examMode: mode,
                    isLocked: false,
                    createdBy: adminId,
                    subjects: {
                        create: sIds.map(id => ({ subjectId: id }))
                    }
                }
            });
            console.log(`Created session ${session.id} for ${mode}`);
        } else {
            // Ensure subjects are linked
            for (const sId of sIds) {
                const linked = await prisma.examSessionSubjects.findFirst({
                    where: { examSessionId: existing.id, subjectId: sId }
                });
                if (!linked) {
                    await prisma.examSessionSubjects.create({
                        data: { examSessionId: existing.id, subjectId: sId }
                    });
                }
            }
        }
    }

    // 4. Seed Attendance (30 days)
    console.log("Seeding 30 days of attendance...");
    const today = new Date();
    for (let i = 0; i < 30; i++) {
        const date = new Date(today);
        date.setDate(today.getDate() - i);
        
        // Find a valid faculty for each subject to be the 'submitter'
        for (const subject of subjects) {
            const assignment = await prisma.facultyAssignment.findFirst({ where: { subjectId: subject.id } });
            if (!assignment) continue;

            const attendanceExists = await prisma.studentAttendance.findFirst({
                where: {
                    subjectId: subject.id,
                    createdAt: {
                        gte: new Date(new Date(date).setHours(0, 0, 0, 0)),
                        lte: new Date(new Date(date).setHours(23, 59, 59, 999))
                    }
                }
            });

            if (!attendanceExists) {
                const dateStr = date.toISOString().split('T')[0];
                await prisma.studentAttendance.createMany({
                    data: students.map(s => ({
                        studentId: s.id,
                        subjectId: subject.id,
                        facultyId: assignment.facultyId,
                        status: Math.random() > 0.1 ? 'PRESENT' : 'ABSENT',
                        period: 1,
                        date: dateStr,
                        createdAt: date
                    }))
                });
            }
        }
    }

    // 5. Seed marks (CIA 1, 2, 3 and LAB)
    console.log("Seeding marks and locking...");
    for (const subject of subjects) {
        for (const student of students) {
            const marksData = {
                studentId: student.id,
                subjectId: subject.id,
                
                // CIA 1
                cia1_test: Math.floor(Math.random() * 40) + 20,
                cia1_assignment: Math.floor(Math.random() * 10) + 10,
                cia1_attendance: 20,
                isApproved_cia1: true,
                isLocked_cia1: true,

                // CIA 2
                cia2_test: Math.floor(Math.random() * 40) + 20,
                cia2_assignment: Math.floor(Math.random() * 10) + 10,
                cia2_attendance: 20,
                isApproved_cia2: true,
                isLocked_cia2: true,

                // CIA 3
                cia3_test: Math.floor(Math.random() * 40) + 20,
                cia3_assignment: Math.floor(Math.random() * 10) + 10,
                cia3_attendance: 20,
                isApproved_cia3: true,
                isLocked_cia3: true,

                // LAB
                lab_attendance: 25,
                lab_observation: 25,
                lab_record: 25,
                lab_model: 25,
                
                isApproved: true,
                isLocked: true,
                updatedAt: new Date()
            };

            // Calculate internal
            const cia1 = (marksData.cia1_test || 0) + (marksData.cia1_assignment || 0) + (marksData.cia1_attendance || 0);
            const cia2 = (marksData.cia2_test || 0) + (marksData.cia2_assignment || 0) + (marksData.cia2_attendance || 0);
            const cia3 = (marksData.cia3_test || 0) + (marksData.cia3_assignment || 0) + (marksData.cia3_attendance || 0);
            
            // Best of 2 policy (assume 100 max each, normalized if needed, but here we just sum for demo)
            const sorted = [cia1, cia2, cia3].sort((a, b) => b - a);
            marksData.internal = Math.round((sorted[0] + sorted[1]) / 2);

            await prisma.marks.upsert({
                where: {
                    studentId_subjectId: {
                        studentId: student.id,
                        subjectId: subject.id
                    }
                },
                update: marksData,
                create: marksData
            });
        }
    }

    console.log("✅ Full System Flow Seeding Complete!");
    console.log("- Sessions Created/Verified: CIA 1, 2, 3, LAB");
    console.log("- Attendance seeded for 30 days.");
    console.log("- All marks (CIA & LAB) seeded and LOCKED.");
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
