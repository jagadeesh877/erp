/**
 * restore_from_backup_final.js
 * Restores and maps data from backup dev.db to the new schema.
 */
const { PrismaClient } = require('@prisma/client');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const prisma = new PrismaClient();
const backupPath = 'c:/Users/JAGADEESH/OneDrive/Desktop/erp/CollegeErp/server/src/prisma/backups/dev (3).db';

const db = new sqlite3.Database(backupPath, sqlite3.OPEN_READONLY);

async function queryBackup(table) {
    return new Promise((resolve, reject) => {
        db.all(`SELECT * FROM ${table}`, [], (err, rows) => {
            if (err) reject(err); else resolve(rows);
        });
    });
}

async function main() {
    try {
        console.log('🔄 Fetching data from backup...');
        const bDept = await queryBackup('Department');
        const bSub = await queryBackup('Subject');
        const bUser = await queryBackup('User');
        const bStudent = await queryBackup('Student');
        const bAssign = await queryBackup('FacultyAssignment');

        console.log('🧹 Clearing current tables (preserving Admin)...');
        await prisma.facultyAssignment.deleteMany({});
        await prisma.faculty.deleteMany({});
        await prisma.student.deleteMany({});
        await prisma.subject.deleteMany({});
        // We keep departments for now or upsert.

        // 1. Depts
        console.log('⏳ Restoring Depts...');
        for (const d of bDept) {
            await prisma.department.upsert({
                where: { name: d.name },
                update: {},
                create: { ...d, id: undefined, sectionRefs: undefined, students: undefined }
            });
        }

        // 2. Subjects
        console.log('⏳ Restoring Subjects...');
        const oldSubIdToNew = {};
        for (const s of bSub) {
            const created = await prisma.subject.upsert({
                where: { code: s.code },
                update: {},
                create: { ...s, id: undefined, arrears: undefined, eligibility: undefined, examSessionLinks: undefined, externalMarks: undefined, externalStaffTasks: undefined, facultyAssignments: undefined, hallAllocations: undefined, marks: undefined, materials: undefined, attendance: undefined, dummyMappings: undefined, timetables: undefined, questionPapers: undefined }
            });
            oldSubIdToNew[s.id] = created.id;
        }

        // 3. Faculty (from User table where role=FACULTY)
        console.log('⏳ Migrating Faculty from User table...');
        const oldUserIdToNewFacultyId = {};
        for (const u of bUser) {
            if (u.role === 'FACULTY') {
                const fac = await prisma.faculty.create({
                    data: {
                        staffId: u.username,
                        fullName: u.fullName || u.username,
                        password: u.password,
                        department: u.department,
                        role: 'FACULTY',
                        email: u.email,
                        phone: u.phoneNumber,
                        designation: u.designation
                    }
                });
                oldUserIdToNewFacultyId[u.id] = fac.id;
            } else if (u.role === 'ADMIN') {
                // Keep current admin, but maybe sync password from backup? 
                // Let's not touch admin for now to avoid locking out the user if they forgot backup pass.
            }
        }

        // 4. Students
        console.log('⏳ Restoring Students...');
        for (const st of bStudent) {
            await prisma.student.create({
                data: { ...st, id: undefined, arrears: undefined, eligibility: undefined, hallAllocations: undefined, marks: undefined, results: undefined, academicYear: undefined, sectionRef: undefined, departmentRef: undefined, attendance: undefined, dummyMappings: undefined }
            });
        }

        // 5. Assignments
        console.log('⏳ Restoring Assignments...');
        for (const a of bAssign) {
            const newFacId = oldUserIdToNewFacultyId[a.facultyId];
            const newSubId = oldSubIdToNew[a.subjectId];
            if (newFacId && newSubId) {
                await prisma.facultyAssignment.create({
                    data: {
                        facultyId: newFacId,
                        subjectId: newSubId,
                        section: a.section,
                        department: a.department
                    }
                });
            }
        }

        console.log('✨ Restoration complete!');

    } catch (e) {
        console.error('❌ Error during restoration:', e.message);
    } finally {
        db.close();
        await prisma.$disconnect();
    }
}

main();
