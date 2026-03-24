/**
 * restore_from_backup_v5.js
 * Robust restoration with per-table deduplication and detailed error logging.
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
        console.log('🔄 Fetching raw data...');
        const bDeptList = await queryBackup('Department');
        const bSubList = await queryBackup('Subject');
        const bUserList = await queryBackup('User');
        const bStudentList = await queryBackup('Student');
        const bAssignList = await queryBackup('FacultyAssignment');

        console.log('🧹 Clearing current data...');
        await prisma.facultyAssignment.deleteMany({});
        await prisma.faculty.deleteMany({});
        await prisma.student.deleteMany({});
        await prisma.subject.deleteMany({});
        // await prisma.department.deleteMany({}); // Optional, let's use upsert

        // 1. Departments
        console.log('⏳ Restoring Depts...');
        const deptNameMap = new Map();
        for (const d of bDeptList) {
            if (!d.name || deptNameMap.has(d.name)) continue;
            try {
                const created = await prisma.department.upsert({
                    where: { name: d.name },
                    update: {},
                    create: { name: d.name, code: d.code, degree: d.degree || 'B.E.' }
                });
                deptNameMap.set(d.name, created.id);
            } catch (e) {
                console.warn(`⚠️ Skill Dept ${d.name}: ${e.message}`);
            }
        }

        // 2. Subjects
        console.log('⏳ Restoring Subjects...');
        const oldSubIdToNew = {};
        const subCodeMap = new Map();
        for (const s of bSubList) {
            if (!s.code || subCodeMap.has(s.code)) {
                if (s.code) oldSubIdToNew[s.id] = subCodeMap.get(s.code);
                continue;
            }
            try {
                const created = await prisma.subject.create({
                    data: { 
                        code: s.code,
                        name: s.name,
                        semester: parseInt(s.semester),
                        credits: parseInt(s.credits || 3),
                        type: s.type || 'DEPARTMENT'
                    }
                });
                subCodeMap.set(s.code, created.id);
                oldSubIdToNew[s.id] = created.id;
            } catch (e) {
                console.warn(`⚠️ Skip Subject ${s.code}: ${e.message}`);
            }
        }

        // 3. Faculty
        console.log('⏳ Migrating Faculty...');
        const oldUserIdToNewFacultyId = {};
        const staffIdMap = new Set();
        for (const u of bUserList) {
            if (u.role === 'FACULTY' && u.username && !staffIdMap.has(u.username)) {
                try {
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
                    staffIdMap.add(u.username);
                } catch (e) {
                    console.warn(`⚠️ Skip Faculty ${u.username}: ${e.message}`);
                }
            }
        }

        // 4. Students
        console.log('⏳ Restoring Students...');
        const rollNoMap = new Set();
        for (const st of bStudentList) {
            if (!st.rollNo || rollNoMap.has(st.rollNo)) continue;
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
                rollNoMap.add(st.rollNo);
            } catch (e) { /* silent skip */ }
        }

        // 5. Assignments
        console.log('⏳ Restoring Assignments...');
        for (const a of bAssignList) {
            const newFacId = oldUserIdToNewFacultyId[a.facultyId];
            const newSubId = oldSubIdToNew[a.subjectId];
            if (newFacId && newSubId) {
                try {
                    await prisma.facultyAssignment.create({
                        data: {
                            facultyId: newFacId,
                            subjectId: newSubId,
                            section: a.section,
                            department: a.department
                        }
                    });
                } catch (e) { /* skip */ }
            }
        }

        console.log('✨ Restoration process finished.');

    } catch (e) {
        console.error('❌ FATAL ERROR:', e.message);
    } finally {
        db.close();
        await prisma.$disconnect();
    }
}

main();
