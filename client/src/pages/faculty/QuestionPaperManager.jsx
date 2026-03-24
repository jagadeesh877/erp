/**
 * QuestionPaperManager.jsx (Faculty)
 * CIA Question Paper module entry point for faculty.
 */
import React, { useState, useEffect, useContext } from 'react';
import QuestionPaperList from '../shared/QuestionPaperList';
import QuestionPaperForm from '../shared/QuestionPaperForm';
import AuthContext from '../../context/AuthProvider';
import { getFacultyAssignments } from '../../services/faculty.service';

export default function FacultyQuestionPaperManager() {
    const { auth } = useContext(AuthContext);
    const [view, setView] = useState('list'); // 'list' | 'new' | 'edit' | 'view'
    const [activePaper, setActivePaper] = useState(null);
    const [assignedSubjects, setAssignedSubjects] = useState([]);

    useEffect(() => {
        getFacultyAssignments()
            .then(res => setAssignedSubjects(res.data || []))
            .catch(() => {});
    }, []);

    const handleNew = () => { setActivePaper(null); setView('new'); };
    const handleEdit = (p) => { setActivePaper(p); setView('edit'); };
    const handleView = (p) => { setActivePaper(p); setView('view'); };
    const handleBack = () => { setActivePaper(null); setView('list'); };
    const handleSaved = () => { setView('list'); };

    return (
        <div>
            {view === 'list' && (
                <QuestionPaperList isAdmin={false} onNew={handleNew} onEdit={handleEdit} onView={handleView} />
            )}
            {(view === 'new' || view === 'edit') && (
                <QuestionPaperForm
                    paper={view === 'edit' ? activePaper : null}
                    isAdmin={false}
                    assignedSubjects={assignedSubjects}
                    onBack={handleBack}
                    onSaved={handleSaved}
                />
            )}
            {view === 'view' && (
                <QuestionPaperForm
                    paper={activePaper}
                    isAdmin={false}
                    readOnly={true}
                    assignedSubjects={assignedSubjects}
                    onBack={handleBack}
                    onSaved={handleSaved}
                />
            )}
        </div>
    );
}
