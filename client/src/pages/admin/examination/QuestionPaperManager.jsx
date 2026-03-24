/**
 * QuestionPaperManager.jsx (Admin)
 * CIA Question Paper module entry point for admin.
 */
import React, { useState } from 'react';
import QuestionPaperList from '../../shared/QuestionPaperList';
import QuestionPaperForm from '../../shared/QuestionPaperForm';

export default function AdminQuestionPaperManager() {
    const [view, setView] = useState('list'); // 'list' | 'new' | 'edit' | 'view'
    const [activePaper, setActivePaper] = useState(null);

    const handleNew = () => { setActivePaper(null); setView('new'); };
    const handleEdit = (p) => { setActivePaper(p); setView('edit'); };
    const handleView = (p) => { setActivePaper(p); setView('view'); };
    const handleBack = () => { setActivePaper(null); setView('list'); };
    const handleSaved = () => { setView('list'); };

    return (
        <div>
            {view === 'list' && (
                <QuestionPaperList isAdmin={true} onNew={handleNew} onEdit={handleEdit} onView={handleView} />
            )}
            {(view === 'new' || view === 'edit' || view === 'view') && (
                <QuestionPaperForm
                    paper={activePaper}
                    isAdmin={true}
                    assignedSubjects={null}
                    onBack={handleBack}
                    onSaved={handleSaved}
                />
            )}
        </div>
    );
}
