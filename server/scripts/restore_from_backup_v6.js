/**
 * restore_from_backup_v6.js
 * Comprehensive deduplication and normalization.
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

        console.log('🧹 Clearing ALL target tables (Deep Clean)...');
        await prisma.facultyAssignment.deleteMany({});
        await prisma.faculty.deleteMany({});
        await prisma.student.deleteMany({});
        await prisma.subject.deleteMany({});
        await prisma.department.deleteMany({}); // Delete depts too to be safe

        // 1. Departments (Deduplicate by Name AND Code)
        console.log('⏳ Restoring Depts...');
        const deptNameMap = new Map();
        const deptCodeMap = new Map();
        for (const d of bDeptList) {
            if (!d.name || !d.code) continue;
            const normName = d.name.trim().toLowerCase();
            const normCode = d.code.trim().toUpperCase();
            
            if (deptNameMap.has(normName) || deptCodeMap.has(normCode)) continue;

            try {
                const created = await prisma.department.create({
                    data: { name: d.name.trim(), code: normCode, degree: d.degree || 'B.E.' }
                });
                deptNameMap.set(normName, created.id);
                deptCodeMap.set(normCode, created.id);
            } catch (e) {
                console.warn(`⚠️ Dept Error (${d.name}): ${e.message}`);
            }
        }

        // 2. Subjects (Deduplicate by Code)
        console.log('⏳ Restoring Subjects...');
        const oldSubIdToNew = {};
        const subCodeMap = new Map();
        for (const s of bSubList) {
            if (!s.code) continue;
            const normCode = s.code.trim().toUpperCase();
            
            if (subCodeMap.has(normCode)) {
                oldSubIdToNew[s.id] = subCodeMap.get(normCode);
                continue;
            }
            try {
                const created = await prisma.subject.create({
                    data: { 
                        code: normCode,
                        name: (s.name || s.code).trim(),
                        semester: parseInt(s.semester || 1),
                        credits: parseInt(s.credits || 3),
                        type: s.type || 'DEPARTMENT'
                    }
                });
                subCodeMap.set(normCode, created.id);
                oldSubIdToNew[s.id] = created.id;
            } catch (e) {
                console.warn(`⚠️ Subject Error (${s.code}): ${e.message}`);
            }
        }

        // 3. Faculty
        console.log('⏳ Migrating Faculty...');
        const oldUserIdToNewFacultyId = {};
        const staffIdMap = new Set();
        for (const u of bUserList) {
            if (u.role === 'FACULTY' && u.username) {
                const normStaffId = u.username.trim().toUpperCase();
                if (staffIdMap.has(normStaffId)) continue;
                
                try {
                    const fac = await prisma.faculty.create({
                        data: {
                            staffId: u.username.trim(),
                            fullName: (u.fullName || u.username).trim(),
                            password: u.password,
                            department: u.department,
                            role: 'FACULTY'
                        }
                    });
                    oldUserIdToNewFacultyId[u.id] = fac.id;
                    staffIdMap.add(normStaffId);
                } catch (e) {
                    console.warn(`⚠️ Faculty Error (${u.username}): ${e.message}`);
                }
            }
        }

        // 4. Students
        console.log('⏳ Restoring Students...');
        const studentRollMap = new Set();
        for (const st of bStudentList) {
            if (!st.rollNo) continue;
            const normRoll = st.rollNo.trim().toUpperCase();
            if (studentRollMap.has(normRoll)) continue;

            try {
                await prisma.student.create({
                    data: {
                        rollNo: st.rollNo.trim(),
                        registerNumber: st.registerNumber ? st.registerNumber.trim() : null,
                        name: st.name ? st.name.trim() : 'Unknown',
                        department: st.department,
                        year: parseInt(st.year || 1),
                        section: st.section || 'A',
                        semester: parseInt(st.semester || 1)
                    }
                });
                studentRollMap.add(normRoll);
            } catch (e) { /* silent jump */ }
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
                            section: a.section || 'A',
                            department: a.department
                        }
                    });
                } catch (e) { /* skip duplicates */ }
            }
        }

        console.log('✨ Restoration successfully finished!');

    } catch (e) {
        console.error('❌ CRITICAL FAILURE:', e.message);
    } finally {
        db.close();
        await prisma.$disconnect();
    }
}

main();
