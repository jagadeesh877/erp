/**
 * hallTicketController.js
 * Hall Ticket generation for end-semester exams.
 * Queries student exam allocations (HallAllocation) and produces PDF.
 */

const prisma = require('../lib/prisma');
const pdfService = require('../services/pdf.service.js');
const { logger } = require('../utils/logger');
const { handleError } = require('../utils/errorUtils');

/**
 * GET /api/hall-ticket/generate?department=CSE&semester=4&section=A&examSessionId=1
 * Generates hall tickets for all students in a given exam session.
 */
exports.generateHallTickets = async (req, res) => {
    try {
        const { department, semester, section, examSessionId } = req.query;
        if (!examSessionId) {
            return res.status(400).json({ message: 'examSessionId is required' });
        }

        // 1. Get exam session with subjects
        const examSession = await prisma.examSession.findUnique({
            where: { id: parseInt(examSessionId) },
            include: {
                subjects: { include: { subject: true } }
            }
        });
        if (!examSession) return res.status(404).json({ message: 'Exam session not found' });

        // 2. Build Student Filter
        const studentWhere = { status: 'ACTIVE' };
        if (department) {
            studentWhere.OR = [
                { department: department },
                { departmentRef: { code: department } },
                { departmentRef: { name: department } }
            ];
        }
        if (semester) {
            studentWhere.semester = parseInt(semester);
        }
        if (section) {
            studentWhere.section = section;
        }

        // 3. Fetch Students with their Marks (Registrations) and existing Allocations
        const students = await prisma.student.findMany({
            where: studentWhere,
            include: {
                departmentRef: true,
                marks: {
                    include: { subject: true }
                },
                hallAllocations: {
                    where: { examSessionId: parseInt(examSessionId) },
                    include: { hall: true }
                },
                eligibility: {
                    where: { semester: parseInt(semester) || undefined }
                },
                arrears: {
                    where: { isCleared: false },
                    include: { subject: true }
                }
            },
            orderBy: { rollNo: 'asc' }
        });

        if (!students.length) {
            return res.status(404).json({ message: 'No students found for criteria.' });
        }

        // 4. Map students to their subjects for this session
        const sessionSubjectIds = new Set(examSession.subjects.map(s => s.subjectId));
        const hallTicketData = [];

        for (const student of students) {
            // Include ALL current semester subjects (from Marks) + Arrear subjects THAT ARE IN THE SESSION
            const currentSemesterSubjects = student.marks.map(m => m.subject).filter(Boolean);
            const arrearSubjectsInSession = student.arrears
                .map(a => a.subject)
                .filter(sub => sub && sessionSubjectIds.has(sub.id));

            const totalSubjects = [...currentSemesterSubjects, ...arrearSubjectsInSession];

            // If a student has NO subjects at all, skip them
            if (totalSubjects.length === 0) continue;

            const ticketSubjects = totalSubjects.map(subject => {
                // Check attendance eligibility (SA Check)
                const eligibility = student.eligibility?.find(e => e.subjectId === subject.id);
                const isDetained = eligibility && eligibility.status === 'DETAINED' && !eligibility.isException;

                // Find allocation for hall/seat if it exists
                const alloc = student.hallAllocations.find(a => a.subjectId === subject.id);

                // Determine Date: SessionSubject-specific date > Session global date
                const sessionSub = examSession.subjects.find(s => s.subjectId === subject.id);
                const rawDate = sessionSub?.examDate || examSession.examDate || examSession.date || null;
                const formattedDate = rawDate 
                    ? new Date(rawDate).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' })
                    : '';

                return {
                    code: subject.code,
                    name: subject.name,
                    subjectCategory: subject.subjectCategory || 'THEORY',
                    semester: subject.semester,
                    examDate: formattedDate,
                    session: examSession.session || 'FN',
                    hallNumber: alloc?.hall?.hallName || alloc?.hall?.name || (subject.subjectCategory === 'LAB' ? 'LAB' : '-'),
                    seatNumber: alloc?.seatNumber || '-',
                    isDetained
                };
            }).filter(s => !s.isDetained); // Filter out detained subjects from hall ticket

            if (ticketSubjects.length > 0) {
                hallTicketData.push({
                    ...student,
                    subjects: ticketSubjects
                });
            }
        }

        if (!hallTicketData.length) {
            return res.status(404).json({ message: 'No eligible students for hall tickets in this session.' });
        }

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=hall_tickets_sem${semester}_${department || 'ALL'}.pdf`);
        
        const headerTitle = examSession.month && examSession.year 
            ? `(${examSession.month} ${examSession.year})`
            : examSession.examName || '';
            
        pdfService.generateHallTicket(res, { students: hallTicketData, sessionName: headerTitle });

        logger.info(`Hall tickets generated for ${hallTicketData.length} students — Session ${examSessionId}`);

    } catch (error) {
        handleError(res, error, "Failed to generate hall tickets");
    }
};

/**
 * GET /api/hall-ticket/status?examSessionId=1
 * Returns hall allocation status summary for an exam session.
 */
exports.getHallTicketStatus = async (req, res) => {
    try {
        const { examSessionId } = req.query;
        const sessionId = parseInt(examSessionId);

        const [session, allocCount, studentCount] = await Promise.all([
            prisma.examSession.findUnique({
                where: { id: sessionId },
                include: { subjects: { include: { subject: { select: { code: true, name: true } } } } }
            }),
            prisma.hallAllocation.count({ where: { examSessionId: sessionId } }),
            prisma.hallAllocation.findMany({
                where: { examSessionId: sessionId },
                distinct: ['studentId']
            }).then(r => r.length)
        ]);

        res.json({
            session,
            totalAllocations: allocCount,
            totalStudents: studentCount,
            isReady: allocCount > 0
        });
    } catch (error) {
        handleError(res, error, "Failed to get hall ticket status");
    }
};

exports.generateHallApplication = async (req, res) => {
    try {
        const { department, semester, section, examSessionId } = req.query;
        if (!examSessionId) return res.status(400).json({ message: 'examSessionId is required' });

        const examSession = await prisma.examSession.findUnique({
            where: { id: parseInt(examSessionId) },
            include: { subjects: { include: { subject: true } } }
        });
        if (!examSession) return res.status(404).json({ message: 'Exam session not found' });

        const whereS = { status: 'ACTIVE' };
        const andS = [];
        if (department) {
            andS.push({
                OR: [
                    { department: department },
                    { departmentRef: { code: department } },
                    { departmentRef: { name: department } }
                ]
            });
        }
        if (semester) {
            andS.push({
                OR: [
                    { semester: parseInt(semester) },
                    { currentSemester: parseInt(semester) }
                ]
            });
        }
        if (section) {
            andS.push({
                OR: [
                    { section: section },
                    { sectionRef: { name: section } }
                ]
            });
        }
        if (andS.length > 0) whereS.AND = andS;

        const students = await prisma.student.findMany({
            where: whereS,
            include: {
                departmentRef: true,
                marks: {
                    include: { subject: true }
                },
                arrears: {
                    where: { isCleared: false },
                    include: { subject: true }
                },
                eligibility: {
                    where: { semester: parseInt(semester) }
                }
            },
            orderBy: { rollNo: 'asc' }
        });

        if (!students.length) return res.status(404).json({ message: 'No students found.' });

        const studentData = students.map(s => {
            const currentSubjects = s.marks
                .filter(m => {
                    // Filter out DETAINED subjects without exception
                    const eligibility = s.eligibility?.find(e => e.subjectId === m.subjectId);
                    if (eligibility && eligibility.status === 'DETAINED' && !eligibility.isException) {
                        return false;
                    }
                    return true;
                })
                .map(m => ({
                    code: m.subject?.code,
                    name: m.subject?.name,
                    subjectCategory: m.subject?.subjectCategory || 'THEORY',
                    semester: m.subject?.semester,
                    isArrear: false
                }));

            const arrearSubjects = s.arrears.map(a => ({
                code: a.subject?.code,
                name: a.subject?.name,
                subjectCategory: a.subject?.subjectCategory || 'THEORY',
                semester: a.subject?.semester,
                isArrear: true
            }));

            return {
                ...s,
                subjects: [...currentSubjects, ...arrearSubjects]
            };
        });

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=hall_application_sem${semester}_${department || 'ALL'}.pdf`);
        const sessionName = examSession.month && examSession.year 
            ? `${examSession.month} - ${examSession.year}`
            : examSession.examName || '';

        pdfService.generateHallApplication(res, { students: studentData, sessionName });

    } catch (error) {
        handleError(res, error, "Failed to generate hall application");
    }
};
