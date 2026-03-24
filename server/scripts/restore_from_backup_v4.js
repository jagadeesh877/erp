/**
 * restore_from_backup_v4.js
 * Adds deduplication for Subject and Department to handle source data inconsistencies.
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
        console.log('🔄 Fetching raw data from backup...');
        const bDeptList = await queryBackup('Department');
        const bSubList = await queryBackup('Subject');
        const bUserList = await queryBackup('User');
        const bStudentList = await queryBackup('Student');
        const bAssignList = await queryBackup('FacultyAssignment');

        console.log('🧹 Preparing database...');
        await prisma.facultyAssignment.deleteMany({});
        await prisma.faculty.deleteMany({});
        await prisma.student.deleteMany({});
        await prisma.subject.deleteMany({});

        // 1. Departments (Deduplicate)
        console.log('⏳ Restoring Depts...');
        const deptMap = new Map();
        for (const d of bDeptList) {
            if (!deptMap.has(d.name)) {
                const created = await prisma.department.upsert({
                    where: { name: d.name },
                    update: {},
                    create: { name: d.name, code: d.code, degree: d.degree || 'B.E.' }
                });
                deptMap.set(d.name, created.id);
            }
        }

        // 2. Subjects (Deduplicate)
        console.log('⏳ Restoring Subjects...');
        const oldSubIdToNew = {};
        const subCodeMap = new Map();
        for (const s of bSubList) {
            if (!subCodeMap.has(s.code)) {
                const created = await prisma.subject.upsert({
                    where: { code: s.code },
                    update: {},
                    create: { 
                        code: s.code,
                        name: s.name,
                        semester: parseInt(s.semester),
                        credits: parseInt(s.credits || 3),
                        type: s.type || 'DEPARTMENT'
                    }
                });
                subCodeMap.set(s.code, created.id);
                oldSubIdToNew[s.id] = created.id;
            } else {
                oldSubIdToNew[s.id] = subCodeMap.get(s.code);
            }
        }

        // 3. Faculty
        console.log('⏳ Migrating Faculty...');
        const oldUserIdToNewFacultyId = {};
        for (const u of bUserList) {
            if (u.role === 'FACULTY') {
                const fac = await prisma.faculty.create({
                    data: {
                        staffId: u.username,
                        fullName: u.fullName || u.username,
                        password: u.password,
                        department: u.department,
                        role: 'FACULTY'
                    }
                });
                oldUserIdToNewFacultyId[u.id] = fac.id;
            }
        }

        // 4. Students
        console.log('⏳ Restoring Students...');
        for (const st of bStudentList) {
            try {
                await prisma.student.create({
                    data: {
                        rollNo: st.rollNo,
                        registerNumber: st.registerNumber,
                        name: st.name,
                        department: st.department,
                        year: parseInt(st.year),
                        section: st.section,
                        semester: parseInt(st.semester)
                    }
                });
            } catch (se) { /* skip duplicates if random trash in backup */ }
        }

        // 5. Assignments
        console.log('⏳ Restoring Assignments...');
        for (const a of bAssignList) {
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

        console.log('✨ Restoration successful!');

    } catch (e) {
        console.error('❌ Error:', e.message);
    } finally {
        db.close();
        await prisma.$disconnect();
    }
}

main();
