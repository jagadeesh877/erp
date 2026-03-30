const { PrismaClient } = require('@prisma/client');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const prisma = new PrismaClient();
const dbPath = path.join(__dirname, '../src/prisma/dev.db');
const sqliteDb = new sqlite3.Database(dbPath);

const tables = [
    'User', 'Department', 'AcademicYear', 'SystemSetting', 'GradeSettings',
    'Faculty', 'Subject', 'Section', 'Student',
    'Timetable', 'Announcement', 'Material', 'FacultyAssignment', 'Marks',
    'EndSemMarks', 'SemesterControl', 'SemesterResult', 'Arrear',
    'ArrearAttempt', 'ExternalMarkAssignment', 'FacultyAbsence', 'Substitution',
    'StudentAttendance', 'SubjectDummyMapping', 'ExternalMark', 'ExamSession',
    'ExamSessionSubjects', 'Hall', 'HallColumn', 'HallBench', 'HallAllocation',
    'MarkAuditLog', 'AttendanceEligibility', 'QuestionPaper', 'Notification'
];

// Map of tables and their boolean fields
const booleanFieldsMap = {
    'User': ['isDisabled', 'forcePasswordChange'],
    'Faculty': ['isActive', 'isFirstLogin'],
    'AcademicYear': ['isActive'],
    'Subject': ['hasRelativeGrade'],
    'Marks': ['isLocked', 'isApproved', 'isLocked_cia1', 'isLocked_cia2', 'isLocked_cia3', 'isApproved_cia1', 'isApproved_cia2', 'isApproved_cia3'],
    'EndSemMarks': ['isPublished', 'isLocked'],
    'SemesterControl': ['markEntryOpen', 'isPublished', 'isLocked', 'isFrozen'],
    'SemesterResult': ['isLocked'],
    'Arrear': ['isCleared'],
    'SubjectDummyMapping': ['isAbsent', 'mappingLocked'],
    'ExternalMark': ['locked', 'isApproved'],
    'ExamSession': ['isLocked'],
    'Hall': ['isActive'],
    'AttendanceEligibility': ['isException', 'isLocked'],
    'Notification': ['isRead']
};

// Map of tables and their DateTime fields
const dateFieldsMap = {
    'User': ['lastPasswordChange', 'lastLogin', 'createdAt'],
    'Faculty': ['createdAt', 'updatedAt'],
    'ActivityLog': ['timestamp'],
    'Department': ['createdAt', 'updatedAt'],
    'SystemSetting': ['createdAt', 'updatedAt'],
    'Student': ['createdAt'],
    'Timetable': ['updatedAt'],
    'Announcement': ['createdAt', 'updatedAt'],
    'Material': ['createdAt', 'updatedAt'],
    'Marks': ['approvedAt', 'updatedAt'],
    'EndSemMarks': ['updatedAt'],
    'GradeSettings': ['createdAt', 'updatedAt'],
    'SemesterControl': ['publishedAt', 'createdAt', 'updatedAt'],
    'SemesterResult': ['createdAt', 'updatedAt'],
    'Arrear': ['createdAt', 'updatedAt'],
    'ArrearAttempt': ['examDate', 'createdAt'],
    'ExternalMarkAssignment': ['deadline', 'createdAt', 'updatedAt'],
    'FacultyAbsence': ['createdAt'],
    'Substitution': ['createdAt'],
    'StudentAttendance': ['createdAt'],
    'SubjectDummyMapping': ['createdAt'],
    'ExternalMark': ['submittedAt'],
    'ExamSession': ['examDate', 'createdAt', 'updatedAt'],
    'ExamSessionSubjects': ['examDate'],
    'Hall': ['createdAt', 'updatedAt'],
    'HallAllocation': ['createdAt', 'examDate'],
    'MarkAuditLog': ['timestamp'],
    'AttendanceEligibility': ['createdAt', 'updatedAt'],
    'QuestionPaper': ['createdAt', 'updatedAt'],
    'Notification': ['createdAt']
};

async function queryAll(table) {
    return new Promise((resolve, reject) => {
        sqliteDb.all(`SELECT * FROM ${table}`, [], (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
        });
    });
}

async function migrate() {
    console.log('--- Starting Data Migration (SQLite -> PostgreSQL) ---');

    for (const table of tables) {
        try {
            console.log(`Migrating ${table}...`);
            const rows = await queryAll(table);
            
            if (rows.length === 0) {
                console.log(`  No data in ${table}.`);
                continue;
            }

            const boolFields = booleanFieldsMap[table] || [];
            const dateFields = dateFieldsMap[table] || [];

            for (const row of rows) {
                const data = { ...row };
                
                boolFields.forEach(field => {
                    if (data[field] !== undefined && data[field] !== null) {
                        data[field] = data[field] === 1;
                    }
                });

                dateFields.forEach(field => {
                    if (data[field] !== undefined && data[field] !== null) {
                        data[field] = new Date(data[field]);
                    }
                });

                Object.keys(data).forEach(key => {
                    if (data[key] === null) delete data[key];
                });

                await prisma[table.charAt(0).toLowerCase() + table.slice(1)].create({
                    data: data
                });
            }
            console.log(`  Successfully migrated ${rows.length} rows.`);
        } catch (error) {
            console.error(`  Error migrating ${table}:`, error.message);
        }
    }

    console.log('--- Migration Completed ---');
    await prisma.$disconnect();
    sqliteDb.close();
}

migrate();
