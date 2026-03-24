/**
 * QuestionPaperList.jsx
 * Reusable list view for CIA question papers — used by both faculty and admin.
 */
import React, { useState, useEffect } from 'react';
import { Plus, Eye, Edit2, Trash2, CheckCircle, XCircle, FileText, Download, Clock, Search } from 'lucide-react';
import { listPapers, deletePaper, approvePaper, rejectPaper, downloadExport } from '../../api/questionPaper.api';
import { StatusBadge } from './QuestionPaperForm';

export default function QuestionPaperList({ isAdmin, onNew, onEdit, onView }) {
    const [papers, setPapers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState('');
    const [search, setSearch] = useState('');
    const [rejectModal, setRejectModal] = useState(null); // {id, note}
    const [exporting, setExporting] = useState(null);
    const [error, setError] = useState('');

    const fetchPapers = async () => {
        setLoading(true);
        try {
            const res = await listPapers(statusFilter ? { status: statusFilter } : {});
            setPapers(res.data);
        } catch (e) {
            setError('Failed to load papers.');
        } finally { setLoading(false); }
    };

    useEffect(() => { fetchPapers(); }, [statusFilter]);

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this question paper?')) return;
        try { await deletePaper(id); fetchPapers(); }
        catch (e) { alert('Delete failed: ' + (e.response?.data?.message || e.message)); }
    };

    const handleApprove = async (id) => {
        try { await approvePaper(id); fetchPapers(); }
        catch (e) { alert('Approve failed: ' + (e.response?.data?.message || e.message)); }
    };

    const handleReject = async () => {
        if (!rejectModal) return;
        try { await rejectPaper(rejectModal.id, rejectModal.note); setRejectModal(null); fetchPapers(); }
        catch (e) { alert('Reject failed: ' + (e.response?.data?.message || e.message)); }
    };

    const handleExport = async (paper, type) => {
        setExporting(`${paper.id}_${type}`);
        try {
            const ext = type === 'pdf' ? 'pdf' : 'docx';
            const fname = `${paper.subjectCode}-CIA${paper.ciaType}.${ext}`;
            await downloadExport(paper.id, type, fname);
        } catch (e) { alert('Export failed: ' + e.message); }
        finally { setExporting(null); }
    };

    const filtered = papers.filter(p => {
        if (!search) return true;
        const q = search.toLowerCase();
        return (p.subjectCode||'').toLowerCase().includes(q) ||
               (p.subjectName||'').toLowerCase().includes(q) ||
               (p.department||'').toLowerCase().includes(q) ||
               (p.faculty?.fullName||'').toLowerCase().includes(q);
    });

    const statusOptions = ['', 'DRAFT', 'PENDING', 'APPROVED', 'REJECTED'];

    return (
        <div>
            {/* Header */}
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:24 }}>
                <div>
                    <h1 style={{ fontSize:22, fontWeight:800, color:'#1e3a5f', margin:0 }}>CIA Question Papers</h1>
                    <p style={{ fontSize:13, color:'#6b7280', marginTop:4 }}>Create, manage, and export CIA question papers</p>
                </div>
                <button onClick={onNew}
                    style={{ display:'flex', alignItems:'center', gap:8, background:'linear-gradient(135deg,#1d4ed8,#4f46e5)', color:'#fff', border:'none', borderRadius:10, padding:'10px 20px', cursor:'pointer', fontSize:14, fontWeight:700, boxShadow:'0 4px 14px rgba(29,78,216,0.35)' }}>
                    <Plus size={16}/> New Paper
                </button>
            </div>

            {/* Filters */}
            <div style={{ display:'flex', gap:12, marginBottom:20 }}>
                <div style={{ position:'relative', flex:1 }}>
                    <Search size={15} style={{ position:'absolute', left:10, top:'50%', transform:'translateY(-50%)', color:'#9ca3af' }}/>
                    <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by subject, department, faculty…"
                        style={{ width:'100%', padding:'8px 8px 8px 34px', border:'1px solid #d1d5db', borderRadius:8, fontSize:13, outline:'none' }} />
                </div>
                <select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}
                    style={{ padding:'8px 14px', border:'1px solid #d1d5db', borderRadius:8, fontSize:13, background:'#fff', cursor:'pointer' }}>
                    {statusOptions.map(s => <option key={s} value={s}>{s || 'All Statuses'}</option>)}
                </select>
            </div>

            {error && <div style={{ background:'#fef2f2', color:'#b91c1c', padding:'10px 16px', borderRadius:8, marginBottom:16, fontSize:13 }}>{error}</div>}

            {/* Table */}
            {loading ? (
                <div style={{ textAlign:'center', padding:60, color:'#9ca3af', fontSize:15 }}>Loading papers…</div>
            ) : filtered.length === 0 ? (
                <div style={{ textAlign:'center', padding:60 }}>
                    <FileText size={40} style={{ color:'#d1d5db', display:'block', margin:'0 auto 12px' }} />
                    <p style={{ color:'#9ca3af', fontSize:15 }}>No question papers found.</p>
                    <button onClick={onNew} style={{ marginTop:16, background:'#1d4ed8', color:'#fff', border:'none', borderRadius:8, padding:'8px 20px', cursor:'pointer', fontSize:13, fontWeight:600 }}>Create First Paper</button>
                </div>
            ) : (
                <div style={{ background:'#fff', borderRadius:12, border:'1px solid #e5e7eb', overflow:'hidden', boxShadow:'0 1px 4px rgba(0,0,0,0.05)' }}>
                    <table style={{ width:'100%', borderCollapse:'collapse', fontSize:13 }}>
                        <thead>
                            <tr style={{ background:'#f8fafc', borderBottom:'1px solid #e5e7eb' }}>
                                {['Subject','CIA','Department','Semester',isAdmin&&'Faculty','Date','Status','Actions'].filter(Boolean).map(h => (
                                    <th key={h} style={{ padding:'12px 14px', textAlign:'left', fontWeight:600, color:'#374151', fontSize:12 }}>{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map(p => (
                                <tr key={p.id} style={{ borderBottom:'1px solid #f3f4f6' }} onMouseEnter={e=>e.currentTarget.style.background='#f9fafb'} onMouseLeave={e=>e.currentTarget.style.background=''}>
                                    <td style={{ padding:'12px 14px' }}>
                                        <div style={{ fontWeight:600, color:'#1e3a5f' }}>{p.subjectCode}</div>
                                        <div style={{ fontSize:11, color:'#6b7280', marginTop:2 }}>{p.subjectName}</div>
                                    </td>
                                    <td style={{ padding:'12px 14px' }}><span style={{ background:'#dbeafe', color:'#1e40af', padding:'2px 10px', borderRadius:999, fontWeight:700, fontSize:12 }}>CIA {p.ciaType}</span></td>
                                    <td style={{ padding:'12px 14px', color:'#4b5563' }}>{p.department}</td>
                                    <td style={{ padding:'12px 14px', color:'#4b5563' }}>{p.semester}</td>
                                    {isAdmin && <td style={{ padding:'12px 14px', color:'#4b5563' }}>{p.faculty?.fullName || '—'}<br/><span style={{ fontSize:11, color:'#9ca3af' }}>{p.faculty?.staffId || ''}</span></td>}
                                    <td style={{ padding:'12px 14px', color:'#6b7280' }}>{p.date}</td>
                                    <td style={{ padding:'12px 14px' }}><StatusBadge status={p.status} /></td>
                                    <td style={{ padding:'12px 14px' }}>
                                        <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
                                            {/* View/Edit */}
                                            <ActionBtn icon={<Eye size={13}/>} label="View" color="#6b7280" onClick={() => onView(p)} />
                                            {/* Edit: faculty edits DRAFT/REJECTED; admin edits any */}
                                            {(isAdmin || ['DRAFT','REJECTED'].includes(p.status)) && (
                                                <ActionBtn icon={<Edit2 size={13}/>} label="Edit" color="#2563eb" onClick={() => onEdit(p)} />
                                            )}
                                            {/* Admin: approve/reject PENDING */}
                                            {isAdmin && p.status === 'PENDING' && <>
                                                <ActionBtn icon={<CheckCircle size={13}/>} label="Approve" color="#059669" onClick={() => handleApprove(p.id)} />
                                                <ActionBtn icon={<XCircle size={13}/>} label="Reject" color="#dc2626" onClick={() => setRejectModal({id:p.id,note:''})} />
                                            </>}
                                            {/* Export */}
                                            {(isAdmin || p.status === 'APPROVED') && <>
                                                <ActionBtn icon={<Download size={13}/>} label="PDF" color="#dc2626" loading={exporting===`${p.id}_pdf`} onClick={() => handleExport(p,'pdf')} />
                                                <ActionBtn icon={<Download size={13}/>} label="Word" color="#2563eb" loading={exporting===`${p.id}_word`} onClick={() => handleExport(p,'word')} />
                                            </>}
                                            {/* Delete (admin only) */}
                                            {isAdmin && <ActionBtn icon={<Trash2 size={13}/>} label="Del" color="#dc2626" onClick={() => handleDelete(p.id)} />}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Reject modal */}
            {rejectModal && (
                <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', zIndex:1000, display:'flex', alignItems:'center', justifyContent:'center' }}>
                    <div style={{ background:'#fff', borderRadius:14, padding:28, width:420, boxShadow:'0 8px 32px rgba(0,0,0,0.18)' }}>
                        <h3 style={{ fontWeight:700, fontSize:16, color:'#1e3a5f', marginBottom:16 }}>Reject Paper</h3>
                        <label style={{ fontSize:13, color:'#374151', display:'block', marginBottom:6 }}>Rejection note (optional)</label>
                        <textarea value={rejectModal.note} onChange={e=>setRejectModal(r=>({...r,note:e.target.value}))} rows={3}
                            style={{ width:'100%', border:'1px solid #d1d5db', borderRadius:8, padding:'8px 12px', fontSize:13, outline:'none', boxSizing:'border-box' }}
                            placeholder="Explain what needs to be corrected…" />
                        <div style={{ display:'flex', gap:10, justifyContent:'flex-end', marginTop:16 }}>
                            <button onClick={()=>setRejectModal(null)} style={{ background:'#f3f4f6', border:'none', borderRadius:8, padding:'8px 18px', cursor:'pointer', fontSize:13 }}>Cancel</button>
                            <button onClick={handleReject} style={{ background:'#dc2626', color:'#fff', border:'none', borderRadius:8, padding:'8px 18px', cursor:'pointer', fontSize:13, fontWeight:700 }}>Reject</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function ActionBtn({ icon, label, color, onClick, loading }) {
    return (
        <button onClick={onClick} disabled={loading} title={label}
            style={{ display:'flex', alignItems:'center', gap:4, background:'#f9fafb', border:`1px solid #e5e7eb`, borderRadius:6, padding:'4px 8px', cursor:'pointer', fontSize:11, fontWeight:600, color, opacity:loading?0.6:1 }}>
            {icon} {label}
        </button>
    );
}
