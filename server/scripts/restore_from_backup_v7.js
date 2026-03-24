/**
 * restore_from_backup_v7.js
 * Comprehensive restoration with full relational ID resolution.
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

        console.log('🧹 Clearing all academic tables...');
        await prisma.facultyAssignment.deleteMany({});
        await prisma.faculty.deleteMany({});
        await prisma.student.deleteMany({});
        await prisma.subject.deleteMany({});
        await prisma.section.deleteMany({});
        // await prisma.department.deleteMany({}); // Let's recreate them for clean IDs

        // 1. Resolve/Create Academic Year
        let activeAY = await prisma.academicYear.findFirst({ where: { isActive: true } });
        if (!activeAY) {
            activeAY = await prisma.academicYear.create({ data: { year: '2024-2025', isActive: true } });
        }
        const ayId = activeAY.id;

        // 2. Departments
        console.log('⏳ Restoring Departments...');
        const deptMap = new Map(); // name/code -> ID
        for (const d of bDeptList) {
            const created = await prisma.department.upsert({
                where: { name: d.name },
                update: {},
                create: { 
                    name: d.name, 
                    code: d.code, 
                    degree: d.degree || 'B.E.', 
                    type: d.type || 'Academic', 
                    sections: d.sections || 'A,B',
                    years: d.years || '1,2,3,4'
                }
            });
            deptMap.set(d.name.toUpperCase(), created.id);
            deptMap.set(d.code.toUpperCase(), created.id);
        }

        // 3. Subjects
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
            const created = await prisma.subject.create({
                data: {
                    code: normCode,
                    name: (s.name || s.code).trim(),
                    shortName: s.shortName,
                    department: s.department,
                    semester: parseInt(s.semester || 1),
                    credits: parseInt(s.credits || 3),
                    type: s.type || 'DEPARTMENT'
                }
            });
            subCodeMap.set(normCode, created.id);
            oldSubIdToNew[s.id] = created.id;
        }

        // 4. Faculty (Migrate from legacy User table)
        console.log('⏳ Migrating Faculty...');
        const oldUserIdToNewFacultyId = {};
        const staffIdMap = new Set();
        for (const u of bUserList) {
            if (u.role === 'FACULTY' && u.username) {
                const normStaffId = u.username.trim().toUpperCase();
                if (staffIdMap.has(normStaffId)) continue;
                
                const dText = u.department ? u.department.trim().toUpperCase() : '';
                const dId = deptMap.get(dText) || null;

                const fac = await prisma.faculty.create({
                    data: {
                        staffId: u.username.trim(),
                        fullName: (u.fullName || u.username).trim(),
                        password: u.password,
                        department: u.department,
                        departmentId: dId,
                        role: 'FACULTY',
                        isActive: true
                    }
                });
                oldUserIdToNewFacultyId[u.id] = fac.id;
                staffIdMap.add(normStaffId);
            }
        }

        // 5. Students & Sections
        console.log('⏳ Restoring Students & Sections...');
        const studentRollMap = new Set();
        const sectionMap = new Map(); // name_sem_deptID -> ID

        for (const st of bStudentList) {
            if (!st.rollNo) continue;
            const normRoll = st.rollNo.trim().toUpperCase();
            if (studentRollMap.has(normRoll)) continue;

            const dText = st.department ? st.department.trim().toUpperCase() : '';
            const dId = deptMap.get(dText) || null;
            const sem = parseInt(st.semester || 1);
            const secName = (st.section || 'A').trim().toUpperCase();

            // Resolve/Create Section
            const secKey = `${secName}_${sem}_${dId}`;
            let sId = sectionMap.get(secKey);
            if (!sId) {
                const isFirstYear = sem <= 2;
                const newSec = await prisma.section.create({
                    data: {
                        name: secName,
                        semester: sem,
                        type: isFirstYear ? 'COMMON' : 'DEPARTMENT',
                        departmentId: isFirstYear ? null : dId,
                        academicYearId: ayId
                    }
                });
                sId = newSec.id;
                sectionMap.set(secKey, sId);
            }

            await prisma.student.create({
                data: {
                    rollNo: st.rollNo.trim(),
                    registerNumber: st.registerNumber ? st.registerNumber.trim() : null,
                    name: (st.name || 'Unknown').trim(),
                    department: st.department,
                    departmentId: dId,
                    year: parseInt(st.year || 1),
                    section: secName,
                    sectionId: sId,
                    semester: sem,
                    currentSemester: sem,
                    academicYearId: ayId,
                    status: 'ACTIVE'
                }
            });
            studentRollMap.add(normRoll);
        }

        // 6. Assignments
        console.log('⏳ Restoring Assignments...');
        for (const a of bAssignList) {
            const newFacId = oldUserIdToNewFacultyId[a.facultyId];
            const newSubId = oldSubIdToNew[a.subjectId];
            if (newFacId && newSubId) {
                await prisma.facultyAssignment.create({
                    data: {
                        facultyId: newFacId,
                        subjectId: newSubId,
                        section: a.section || 'A',
                        department: a.department
                    }
                });
            }
        }

        console.log('✨ Restoration Final Success!');

    } catch (e) {
        console.error('❌ Migration Critical Error:', e.message);
    } finally {
        db.close();
        await prisma.$disconnect();
    }
}

main();
