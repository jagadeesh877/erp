/**
 * restore_from_backup_v3.js
 * Restores and maps data with explicit field selection to avoid Prisma relation/meta field errors.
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
        const bDept = await queryBackup('Department');
        const bSub = await queryBackup('Subject');
        const bUser = await queryBackup('User');
        const bStudent = await queryBackup('Student');
        const bAssign = await queryBackup('FacultyAssignment');

        console.log('🧹 Preparing database...');
        await prisma.facultyAssignment.deleteMany({});
        await prisma.faculty.deleteMany({});
        await prisma.student.deleteMany({});
        await prisma.subject.deleteMany({});

        // 1. Departments
        console.log('⏳ Restoring Depts...');
        for (const d of bDept) {
            await prisma.department.upsert({
                where: { name: d.name },
                update: {},
                create: { 
                    name: d.name, 
                    code: d.code, 
                    type: d.type || 'Academic',
                    degree: d.degree || 'B.E.',
                    sections: d.sections || 'A,B',
                    years: d.years || '2,3,4'
                }
            });
        }

        // 2. Subjects
        console.log('⏳ Restoring Subjects...');
        const oldSubIdToNew = {};
        for (const s of bSub) {
            const created = await prisma.subject.upsert({
                where: { code: s.code },
                update: {},
                create: { 
                    code: s.code,
                    name: s.name,
                    shortName: s.shortName,
                    department: s.department,
                    semester: parseInt(s.semester),
                    credits: parseInt(s.credits || 3),
                    type: s.type || 'DEPARTMENT',
                    subjectCategory: s.subjectCategory || 'THEORY'
                }
            });
            oldSubIdToNew[s.id] = created.id;
        }

        // 3. Faculty (Migration from User table)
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
            }
        }

        // 4. Students
        console.log('⏳ Restoring Students...');
        for (const st of bStudent) {
            await prisma.student.create({
                data: {
                    rollNo: st.rollNo,
                    registerNumber: st.registerNumber,
                    name: st.name,
                    department: st.department,
                    year: parseInt(st.year),
                    section: st.section,
                    semester: parseInt(st.semester),
                    regulation: st.regulation,
                    batch: st.batch,
                    status: st.status || 'ACTIVE',
                    address: st.address,
                    admissionYear: st.admissionYear,
                    email: st.emailDetail || st.email, // using common emails
                    phoneNumber: st.phoneNumber,
                    password: st.password,
                    gender: st.gender,
                    fatherName: st.fatherName,
                    motherName: st.motherName,
                    dateOfBirth: st.dateOfBirth
                }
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

        console.log('✨ Data restoration finished successfully!');

    } catch (e) {
        console.error('❌ Migration Error:', e.message);
    } finally {
        db.close();
        await prisma.$disconnect();
    }
}

main();
