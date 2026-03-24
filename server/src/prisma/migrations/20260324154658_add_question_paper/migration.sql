/*
  Warnings:

  - A unique constraint covering the columns `[examSessionId,studentId,subjectId]` on the table `HallAllocation` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[examSessionId,hallId,seatNumber,examDate,session]` on the table `HallAllocation` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "HallAllocation_examSessionId_hallId_seatNumber_key";

-- DropIndex
DROP INDEX "HallAllocation_examSessionId_studentId_key";

-- AlterTable
ALTER TABLE "ExamSessionSubjects" ADD COLUMN "examDate" DATETIME;

-- AlterTable
ALTER TABLE "HallAllocation" ADD COLUMN "examDate" DATETIME;
ALTER TABLE "HallAllocation" ADD COLUMN "session" TEXT;

-- AlterTable
ALTER TABLE "SemesterControl" ADD COLUMN "publishedAt" DATETIME;
ALTER TABLE "SemesterControl" ADD COLUMN "publishedBy" INTEGER;

-- AlterTable
ALTER TABLE "Student" ADD COLUMN "aadharNumber" TEXT;
ALTER TABLE "Student" ADD COLUMN "umisNumber" TEXT;

-- CreateTable
CREATE TABLE "SystemSetting" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "QuestionPaper" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "facultyId" INTEGER,
    "subjectId" INTEGER,
    "subjectCode" TEXT NOT NULL,
    "subjectName" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "semester" TEXT NOT NULL,
    "programme" TEXT NOT NULL,
    "ciaType" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "session" TEXT NOT NULL DEFAULT 'FN',
    "academicYear" TEXT NOT NULL,
    "commonTo" TEXT,
    "permittingNotes" TEXT,
    "questionsJson" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "rejectionNote" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "QuestionPaper_facultyId_fkey" FOREIGN KEY ("facultyId") REFERENCES "Faculty" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "QuestionPaper_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Arrear" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "studentId" INTEGER NOT NULL,
    "subjectId" INTEGER NOT NULL,
    "semester" INTEGER NOT NULL,
    "attemptCount" INTEGER NOT NULL DEFAULT 1,
    "isCleared" BOOLEAN NOT NULL DEFAULT false,
    "clearedInSem" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Arrear_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Arrear_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Arrear" ("attemptCount", "clearedInSem", "createdAt", "id", "isCleared", "semester", "studentId", "subjectId", "updatedAt") SELECT "attemptCount", "clearedInSem", "createdAt", "id", "isCleared", "semester", "studentId", "subjectId", "updatedAt" FROM "Arrear";
DROP TABLE "Arrear";
ALTER TABLE "new_Arrear" RENAME TO "Arrear";
CREATE UNIQUE INDEX "Arrear_studentId_subjectId_key" ON "Arrear"("studentId", "subjectId");
CREATE TABLE "new_ArrearAttempt" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "arrearId" INTEGER NOT NULL,
    "semester" INTEGER NOT NULL,
    "internalMarks" REAL,
    "externalMarks" REAL,
    "totalMarks" REAL,
    "grade" TEXT,
    "resultStatus" TEXT,
    "examDate" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ArrearAttempt_arrearId_fkey" FOREIGN KEY ("arrearId") REFERENCES "Arrear" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_ArrearAttempt" ("arrearId", "createdAt", "examDate", "externalMarks", "grade", "id", "internalMarks", "resultStatus", "semester", "totalMarks") SELECT "arrearId", "createdAt", "examDate", "externalMarks", "grade", "id", "internalMarks", "resultStatus", "semester", "totalMarks" FROM "ArrearAttempt";
DROP TABLE "ArrearAttempt";
ALTER TABLE "new_ArrearAttempt" RENAME TO "ArrearAttempt";
CREATE TABLE "new_Department" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "type" TEXT NOT NULL DEFAULT 'Academic',
    "hodId" INTEGER,
    "hodName" TEXT,
    "degree" TEXT NOT NULL DEFAULT 'B.E.',
    "sections" TEXT NOT NULL DEFAULT 'A,B,C',
    "years" TEXT NOT NULL DEFAULT '2,3,4',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Department" ("code", "createdAt", "degree", "hodId", "hodName", "id", "name", "sections", "updatedAt", "years") SELECT "code", "createdAt", "degree", "hodId", "hodName", "id", "name", "sections", "updatedAt", "years" FROM "Department";
DROP TABLE "Department";
ALTER TABLE "new_Department" RENAME TO "Department";
CREATE UNIQUE INDEX "Department_name_key" ON "Department"("name");
CREATE UNIQUE INDEX "Department_code_key" ON "Department"("code");
CREATE TABLE "new_EndSemMarks" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "marksId" INTEGER NOT NULL,
    "externalMarks" REAL,
    "totalMarks" REAL,
    "grade" TEXT,
    "resultStatus" TEXT,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "isLocked" BOOLEAN NOT NULL DEFAULT false,
    "attendanceSnapshot" REAL,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "EndSemMarks_marksId_fkey" FOREIGN KEY ("marksId") REFERENCES "Marks" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_EndSemMarks" ("attendanceSnapshot", "externalMarks", "grade", "id", "isLocked", "isPublished", "marksId", "resultStatus", "totalMarks", "updatedAt") SELECT "attendanceSnapshot", "externalMarks", "grade", "id", "isLocked", "isPublished", "marksId", "resultStatus", "totalMarks", "updatedAt" FROM "EndSemMarks";
DROP TABLE "EndSemMarks";
ALTER TABLE "new_EndSemMarks" RENAME TO "EndSemMarks";
CREATE UNIQUE INDEX "EndSemMarks_marksId_key" ON "EndSemMarks"("marksId");
CREATE INDEX "EndSemMarks_marksId_idx" ON "EndSemMarks"("marksId");
CREATE TABLE "new_ExamSession" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "examName" TEXT NOT NULL,
    "examDate" DATETIME,
    "month" TEXT,
    "year" TEXT,
    "session" TEXT,
    "examMode" TEXT NOT NULL DEFAULT 'CIA',
    "isLocked" BOOLEAN NOT NULL DEFAULT false,
    "createdBy" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ExamSession_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_ExamSession" ("createdAt", "createdBy", "examDate", "examMode", "examName", "id", "isLocked", "session", "updatedAt") SELECT "createdAt", "createdBy", "examDate", "examMode", "examName", "id", "isLocked", "session", "updatedAt" FROM "ExamSession";
DROP TABLE "ExamSession";
ALTER TABLE "new_ExamSession" RENAME TO "ExamSession";
CREATE TABLE "new_ExternalMark" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "subjectId" INTEGER NOT NULL,
    "dummyNumber" TEXT NOT NULL,
    "component" TEXT NOT NULL DEFAULT 'THEORY',
    "rawExternal100" REAL NOT NULL,
    "convertedExternal60" REAL NOT NULL,
    "submittedBy" INTEGER NOT NULL,
    "submittedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "locked" BOOLEAN NOT NULL DEFAULT false,
    "isApproved" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    CONSTRAINT "ExternalMark_submittedBy_fkey" FOREIGN KEY ("submittedBy") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ExternalMark_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_ExternalMark" ("component", "convertedExternal60", "dummyNumber", "id", "isApproved", "locked", "rawExternal100", "subjectId", "submittedAt", "submittedBy") SELECT "component", "convertedExternal60", "dummyNumber", "id", "isApproved", "locked", "rawExternal100", "subjectId", "submittedAt", "submittedBy" FROM "ExternalMark";
DROP TABLE "ExternalMark";
ALTER TABLE "new_ExternalMark" RENAME TO "ExternalMark";
CREATE INDEX "ExternalMark_dummyNumber_idx" ON "ExternalMark"("dummyNumber");
CREATE INDEX "ExternalMark_subjectId_idx" ON "ExternalMark"("subjectId");
CREATE UNIQUE INDEX "ExternalMark_subjectId_dummyNumber_component_key" ON "ExternalMark"("subjectId", "dummyNumber", "component");
CREATE TABLE "new_Faculty" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "staffId" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "department" TEXT,
    "role" TEXT NOT NULL DEFAULT 'FACULTY',
    "photo" TEXT,
    "dateOfBirth" TEXT,
    "gender" TEXT,
    "bloodGroup" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "designation" TEXT,
    "qualification" TEXT,
    "address" TEXT,
    "departmentId" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isFirstLogin" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Faculty" ("address", "bloodGroup", "createdAt", "dateOfBirth", "department", "departmentId", "designation", "email", "fullName", "gender", "id", "isActive", "isFirstLogin", "password", "phone", "photo", "qualification", "role", "staffId", "updatedAt") SELECT "address", "bloodGroup", "createdAt", "dateOfBirth", "department", "departmentId", "designation", "email", "fullName", "gender", "id", "isActive", "isFirstLogin", "password", "phone", "photo", "qualification", "role", "staffId", "updatedAt" FROM "Faculty";
DROP TABLE "Faculty";
ALTER TABLE "new_Faculty" RENAME TO "Faculty";
CREATE UNIQUE INDEX "Faculty_staffId_key" ON "Faculty"("staffId");
CREATE TABLE "new_FacultyAbsence" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "facultyId" INTEGER NOT NULL,
    "date" TEXT NOT NULL,
    "period" INTEGER NOT NULL DEFAULT 0,
    "reason" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FacultyAbsence_facultyId_fkey" FOREIGN KEY ("facultyId") REFERENCES "Faculty" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_FacultyAbsence" ("createdAt", "date", "facultyId", "id", "period", "reason") SELECT "createdAt", "date", "facultyId", "id", "period", "reason" FROM "FacultyAbsence";
DROP TABLE "FacultyAbsence";
ALTER TABLE "new_FacultyAbsence" RENAME TO "FacultyAbsence";
CREATE UNIQUE INDEX "FacultyAbsence_facultyId_date_period_key" ON "FacultyAbsence"("facultyId", "date", "period");
CREATE TABLE "new_FacultyAssignment" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "facultyId" INTEGER NOT NULL,
    "subjectId" INTEGER NOT NULL,
    "section" TEXT NOT NULL,
    "department" TEXT,
    CONSTRAINT "FacultyAssignment_facultyId_fkey" FOREIGN KEY ("facultyId") REFERENCES "Faculty" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "FacultyAssignment_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_FacultyAssignment" ("department", "facultyId", "id", "section", "subjectId") SELECT "department", "facultyId", "id", "section", "subjectId" FROM "FacultyAssignment";
DROP TABLE "FacultyAssignment";
ALTER TABLE "new_FacultyAssignment" RENAME TO "FacultyAssignment";
CREATE TABLE "new_Hall" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "hallName" TEXT NOT NULL,
    "blockName" TEXT NOT NULL,
    "examSessionId" INTEGER,
    "totalRows" INTEGER,
    "benchesPerRow" INTEGER,
    "totalBenches" INTEGER NOT NULL DEFAULT 0,
    "capacityCIA" INTEGER NOT NULL DEFAULT 0,
    "capacityEND" INTEGER NOT NULL DEFAULT 0,
    "capacity" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Hall_examSessionId_fkey" FOREIGN KEY ("examSessionId") REFERENCES "ExamSession" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Hall" ("benchesPerRow", "blockName", "capacity", "capacityCIA", "capacityEND", "createdAt", "hallName", "id", "isActive", "totalBenches", "totalRows", "updatedAt") SELECT "benchesPerRow", "blockName", "capacity", "capacityCIA", "capacityEND", "createdAt", "hallName", "id", "isActive", "totalBenches", "totalRows", "updatedAt" FROM "Hall";
DROP TABLE "Hall";
ALTER TABLE "new_Hall" RENAME TO "Hall";
CREATE TABLE "new_Marks" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "studentId" INTEGER NOT NULL,
    "subjectId" INTEGER NOT NULL,
    "cia1_test" REAL,
    "cia1_assignment" REAL,
    "cia1_attendance" REAL,
    "cia2_test" REAL,
    "cia2_assignment" REAL,
    "cia2_attendance" REAL,
    "cia3_test" REAL,
    "cia3_assignment" REAL,
    "cia3_attendance" REAL,
    "lab_attendance" REAL,
    "lab_observation" REAL,
    "lab_record" REAL,
    "lab_model" REAL,
    "lab_assessment" REAL,
    "internal" REAL,
    "isLocked" BOOLEAN NOT NULL DEFAULT false,
    "isApproved" BOOLEAN NOT NULL DEFAULT false,
    "isLocked_cia1" BOOLEAN NOT NULL DEFAULT false,
    "isLocked_cia2" BOOLEAN NOT NULL DEFAULT false,
    "isLocked_cia3" BOOLEAN NOT NULL DEFAULT false,
    "isApproved_cia1" BOOLEAN NOT NULL DEFAULT false,
    "isApproved_cia2" BOOLEAN NOT NULL DEFAULT false,
    "isApproved_cia3" BOOLEAN NOT NULL DEFAULT false,
    "approvedBy" INTEGER,
    "approvedAt" DATETIME,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Marks_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Marks_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Marks_approvedBy_fkey" FOREIGN KEY ("approvedBy") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Marks" ("approvedAt", "approvedBy", "cia1_assignment", "cia1_attendance", "cia1_test", "cia2_assignment", "cia2_attendance", "cia2_test", "cia3_assignment", "cia3_attendance", "cia3_test", "id", "internal", "isApproved", "isApproved_cia1", "isApproved_cia2", "isApproved_cia3", "isLocked", "isLocked_cia1", "isLocked_cia2", "isLocked_cia3", "lab_assessment", "lab_attendance", "lab_model", "lab_observation", "lab_record", "studentId", "subjectId", "updatedAt") SELECT "approvedAt", "approvedBy", "cia1_assignment", "cia1_attendance", "cia1_test", "cia2_assignment", "cia2_attendance", "cia2_test", "cia3_assignment", "cia3_attendance", "cia3_test", "id", "internal", "isApproved", "isApproved_cia1", "isApproved_cia2", "isApproved_cia3", "isLocked", "isLocked_cia1", "isLocked_cia2", "isLocked_cia3", "lab_assessment", "lab_attendance", "lab_model", "lab_observation", "lab_record", "studentId", "subjectId", "updatedAt" FROM "Marks";
DROP TABLE "Marks";
ALTER TABLE "new_Marks" RENAME TO "Marks";
CREATE INDEX "Marks_studentId_isApproved_idx" ON "Marks"("studentId", "isApproved");
CREATE INDEX "Marks_subjectId_idx" ON "Marks"("subjectId");
CREATE UNIQUE INDEX "Marks_studentId_subjectId_key" ON "Marks"("studentId", "subjectId");
CREATE TABLE "new_Material" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "fileUrl" TEXT,
    "subjectId" INTEGER NOT NULL,
    "instructorId" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Material_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Material_instructorId_fkey" FOREIGN KEY ("instructorId") REFERENCES "Faculty" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Material" ("createdAt", "description", "fileUrl", "id", "instructorId", "subjectId", "title", "updatedAt") SELECT "createdAt", "description", "fileUrl", "id", "instructorId", "subjectId", "title", "updatedAt" FROM "Material";
DROP TABLE "Material";
ALTER TABLE "new_Material" RENAME TO "Material";
CREATE TABLE "new_SemesterResult" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "studentId" INTEGER NOT NULL,
    "semester" INTEGER NOT NULL,
    "gpa" REAL NOT NULL,
    "cgpa" REAL NOT NULL,
    "totalCredits" INTEGER NOT NULL,
    "earnedCredits" INTEGER NOT NULL,
    "resultStatus" TEXT NOT NULL,
    "isLocked" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SemesterResult_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_SemesterResult" ("cgpa", "createdAt", "earnedCredits", "gpa", "id", "isLocked", "resultStatus", "semester", "studentId", "totalCredits", "updatedAt") SELECT "cgpa", "createdAt", "earnedCredits", "gpa", "id", "isLocked", "resultStatus", "semester", "studentId", "totalCredits", "updatedAt" FROM "SemesterResult";
DROP TABLE "SemesterResult";
ALTER TABLE "new_SemesterResult" RENAME TO "SemesterResult";
CREATE UNIQUE INDEX "SemesterResult_studentId_semester_key" ON "SemesterResult"("studentId", "semester");
CREATE TABLE "new_StudentAttendance" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "studentId" INTEGER NOT NULL,
    "subjectId" INTEGER NOT NULL,
    "facultyId" INTEGER NOT NULL,
    "date" TEXT NOT NULL,
    "period" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StudentAttendance_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "StudentAttendance_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "StudentAttendance_facultyId_fkey" FOREIGN KEY ("facultyId") REFERENCES "Faculty" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_StudentAttendance" ("createdAt", "date", "facultyId", "id", "period", "status", "studentId", "subjectId") SELECT "createdAt", "date", "facultyId", "id", "period", "status", "studentId", "subjectId" FROM "StudentAttendance";
DROP TABLE "StudentAttendance";
ALTER TABLE "new_StudentAttendance" RENAME TO "StudentAttendance";
CREATE UNIQUE INDEX "StudentAttendance_studentId_subjectId_date_period_key" ON "StudentAttendance"("studentId", "subjectId", "date", "period");
CREATE TABLE "new_SubjectDummyMapping" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "studentId" INTEGER NOT NULL,
    "originalRegisterNo" TEXT NOT NULL,
    "subjectId" INTEGER NOT NULL,
    "subjectCode" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "semester" INTEGER NOT NULL,
    "section" TEXT NOT NULL,
    "academicYear" TEXT NOT NULL,
    "dummyNumber" TEXT,
    "answerScriptNo" TEXT,
    "isAbsent" BOOLEAN NOT NULL DEFAULT false,
    "boardCode" TEXT,
    "qpCode" TEXT,
    "marks" REAL,
    "mappingLocked" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SubjectDummyMapping_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SubjectDummyMapping_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_SubjectDummyMapping" ("academicYear", "answerScriptNo", "boardCode", "createdAt", "department", "dummyNumber", "id", "isAbsent", "mappingLocked", "marks", "originalRegisterNo", "qpCode", "section", "semester", "studentId", "subjectCode", "subjectId") SELECT "academicYear", "answerScriptNo", "boardCode", "createdAt", "department", "dummyNumber", "id", "isAbsent", "mappingLocked", "marks", "originalRegisterNo", "qpCode", "section", "semester", "studentId", "subjectCode", "subjectId" FROM "SubjectDummyMapping";
DROP TABLE "SubjectDummyMapping";
ALTER TABLE "new_SubjectDummyMapping" RENAME TO "SubjectDummyMapping";
CREATE INDEX "SubjectDummyMapping_dummyNumber_idx" ON "SubjectDummyMapping"("dummyNumber");
CREATE INDEX "SubjectDummyMapping_studentId_idx" ON "SubjectDummyMapping"("studentId");
CREATE INDEX "SubjectDummyMapping_subjectId_idx" ON "SubjectDummyMapping"("subjectId");
CREATE UNIQUE INDEX "SubjectDummyMapping_studentId_subjectId_key" ON "SubjectDummyMapping"("studentId", "subjectId");
CREATE UNIQUE INDEX "SubjectDummyMapping_subjectId_dummyNumber_key" ON "SubjectDummyMapping"("subjectId", "dummyNumber");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "SystemSetting_key_key" ON "SystemSetting"("key");

-- CreateIndex
CREATE UNIQUE INDEX "HallAllocation_examSessionId_studentId_subjectId_key" ON "HallAllocation"("examSessionId", "studentId", "subjectId");

-- CreateIndex
CREATE UNIQUE INDEX "HallAllocation_examSessionId_hallId_seatNumber_examDate_session_key" ON "HallAllocation"("examSessionId", "hallId", "seatNumber", "examDate", "session");
