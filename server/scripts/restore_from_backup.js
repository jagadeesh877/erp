/**
 * restore_from_backup.js
 * Restores essential tables from a backup SQLite file.
 */
const { PrismaClient } = require('@prisma/client');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const prisma = new PrismaClient();
const backupPath = path.join(__dirname, '../src/prisma/backups/dev (3).db');

const db = new sqlite3.Database(backupPath, sqlite3.OPEN_READONLY, (err) => {
    if (err) { console.error('❌ Could not connect to backup DB:', err.message); process.exit(1); }
    console.log('📂 Connected to backup database.');
});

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
        const departments = await queryBackup('Department');
        const subjects = await queryBackup('Subject');
        const faculty = await queryBackup('Faculty');
        const students = await queryBackup('Student');
        const assignments = await queryBackup('FacultyAssignment');

        console.log(`📦 Found: ${departments.length} Depts, ${subjects.length} Subjects, ${faculty.length} Faculty, ${students.length} Students.`);

        // 1. Restore Departments
        console.log('⏳ Restoring Departments...');
        for (const d of departments) {
            await prisma.department.upsert({
                where: { name: d.name },
                update: {},
                create: { ...d, id: undefined } // let prisma handle new IDs to avoid conflicts if needed, but upsert helps
            });
        }

        // 2. Restore Subjects
        console.log('⏳ Restoring Subjects...');
        for (const s of subjects) {
            await prisma.subject.upsert({
                where: { code: s.code },
                update: {},
                create: { ...s, id: undefined }
            });
        }

        // 3. Restore Faculty
        console.log('⏳ Restoring Faculty...');
        for (const f of faculty) {
            await prisma.faculty.upsert({
                where: { staffId: f.staffId },
                update: {},
                create: { ...f, id: undefined }
            });
        }

        // 4. Restore Students
        console.log('⏳ Restoring Students...');
        for (const st of students) {
            await prisma.student.upsert({
                where: { regNo: st.regNo },
                update: {},
                create: { ...st, id: undefined }
            });
        }

        console.log('✅ Restoration successful!');

    } catch (e) {
        console.error('❌ Restoration failed:', e.message);
    } finally {
        db.close();
        await prisma.$disconnect();
    }
}

main();
