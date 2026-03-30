/**
 * QuestionPaperForm.jsx
 * CIA Question Paper builder — ported from template App.tsx.
 * Works for both Faculty (subject-restricted) and Admin (free form).
 */
import React, { useState, useEffect, useContext, useCallback } from 'react';
import { X, Plus, Trash2, FileText, Loader2, CheckCircle, Download, ChevronLeft } from 'lucide-react';
import AuthContext from '../../context/AuthProvider';
import { createPaper, updatePaper, submitPaper, downloadExport } from '../../api/questionPaper.api';

const CO_OPTIONS = ['CO1','CO2','CO3','CO4','CO5'];
const BTL_OPTIONS_A = ['L1','L2'];
const BTL_OPTIONS_B = ['L2','L3','L4'];

// ── Paste helper ──────────────────────────────────────────────────────────────
const readImageFromClipboard = (e, onImage) => {
    const items = e.clipboardData?.items;
    if (!items) return false;
    for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
            e.preventDefault();
            const file = item.getAsFile();
            if (!file) continue;
            const reader = new FileReader();
            reader.onload = (ev) => { if (ev.target?.result) onImage(ev.target.result); };
            reader.readAsDataURL(file);
            return true;
        }
    }
    return false;
};

// ── Image thumbnail strip ─────────────────────────────────────────────────────
const ImageStrip = ({ images, onRemove }) => {
    if (!images || images.length === 0) return null;
    return (
        <div style={{ display:'flex', flexWrap:'wrap', gap:8, marginTop:8 }}>
            {images.map((src, i) => (
                <div key={i} style={{ position:'relative', display:'inline-block' }}>
                    <img src={src} alt="" style={{ maxHeight:120, maxWidth:'100%', borderRadius:4, border:'1px solid #e5e7eb', display:'block' }} />
                    <button type="button" onClick={() => onRemove(i)}
                        style={{ position:'absolute', top:0, right:0, background:'#ef4444', color:'#fff', border:'none', borderRadius:'50%', width:20, height:20, cursor:'pointer', fontSize:11, display:'flex', alignItems:'center', justifyContent:'center' }}>×</button>
                </div>
            ))}
        </div>
    );
};

const makeQ = () => ({ text:'', images:[], subdivisions:[], co:'CO1', btl:'L2' });

const makePartB = (qNo) => ({ qNo:`${qNo}`, a:makeQ(), b:makeQ() });

export default function QuestionPaperForm({ paper, onBack, onSaved, assignedSubjects, isAdmin }) {
    const { auth } = useContext(AuthContext);
    const editing = !!paper;

    // ── Header state ──────────────────────────────────────────────────────────
    const [header, setHeader] = useState({
        subjectId: '',
        courseCode: '', courseTitle: '',
        department: '', programme: '',
        semester: 'Fourth',
        academicYear: '2025-26',
        ciaType: '1',
        date: '', session: 'FN',
        commonTo: '', permittingNotes: '',
    });

    // ── Questions state ───────────────────────────────────────────────────────
    const [partA, setPartA] = useState(
        Array(6).fill(0).map((_, i) => ({ qNo:`${i+1}`, text:'', images:[], co:'CO1', btl:'L1' }))
    );
    const [partB, setPartB] = useState([7,8,9].map(makePartB));

    // ── UI state ──────────────────────────────────────────────────────────────
    const [saving, setSaving] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [exporting, setExporting] = useState(null); // 'pdf' | 'word' | null
    const [successMsg, setSuccessMsg] = useState('');
    const [errorMsg, setErrorMsg] = useState('');
    const [savedPaper, setSavedPaper] = useState(paper || null);

    // ── Populate from existing paper ──────────────────────────────────────────
    useEffect(() => {
        if (paper) {
            setHeader({
                subjectId: paper.subjectId || '',
                courseCode: paper.subjectCode || '',
                courseTitle: paper.subjectName || '',
                department: paper.department || '',
                programme: paper.programme || '',
                semester: paper.semester || 'Fourth',
                academicYear: paper.academicYear || '2025-26',
                ciaType: paper.ciaType || '1',
                date: paper.date || '',
                session: paper.session || 'FN',
                commonTo: paper.commonTo || '',
                permittingNotes: paper.permittingNotes || '',
            });
            try {
                const { partA: pA, partB: pB } = JSON.parse(paper.questionsJson);
                if (pA) setPartA(pA);
                if (pB) setPartB(pB);
            } catch (_) {}
            setSavedPaper(paper);
        }
    }, [paper]);

    // ── Subject selection populates header ────────────────────────────────────
    const handleSubjectSelect = (e) => {
        const sub = (assignedSubjects || []).find(s => String(s.subject?.id || s.id) === e.target.value);
        if (!sub) { setHeader(h => ({...h, subjectId:'', courseCode:'', courseTitle:''})); return; }
        const subj = sub.subject || sub;
        setHeader(h => ({
            ...h,
            subjectId: subj.id,
            courseCode: subj.code || '',
            courseTitle: subj.name || '',
            department: sub.department || auth?.department || '',
        }));
    };

    // ── Header change ─────────────────────────────────────────────────────────
    const handleHeader = (e) => {
        const { name, value } = e.target;
        const val = name === 'permittingNotes' ? value.replace(/[\r\n]+/g,' ') : value;
        setHeader(h => {
            const next = {...h, [name]: val};
            // Sync department with programme if programme is changed
            if (name === 'programme') next.department = val;
            return next;
        });
    };

    // ── Part A ────────────────────────────────────────────────────────────────
    const setPartAField = (i, field, value) => {
        setPartA(a => a.map((q, idx) => idx === i ? { ...q, [field]: field === 'text' ? value.replace(/[\r\n]+/g, ' ') : value } : q));
    };
    const addPartAImg = (i, src) => {
        setPartA(a => a.map((q, idx) => idx === i ? { ...q, images: [...q.images, src] } : q));
    };
    const removePartAImg = (i, imgIdx) => {
        setPartA(a => a.map((q, idx) => idx === i ? { ...q, images: q.images.filter((_, imIdx) => imIdx !== imgIdx) } : q));
    };

    // ── Part B ────────────────────────────────────────────────────────────────
    const setPartBSub = (qi, sub, field, value) => {
        setPartB(b => b.map((q, idx) => idx === qi ? { ...q, [sub]: { ...q[sub], [field]: field === 'text' ? value.replace(/[\r\n]+/g, ' ') : value } } : q));
    };
    const addPartBImg = (qi, sub, src) => {
        setPartB(b => b.map((q, idx) => idx === qi ? { ...q, [sub]: { ...q[sub], images: [...(q[sub].images || []), src] } } : q));
    };
    const removePartBImg = (qi, sub, imgIdx) => {
        setPartB(b => b.map((q, idx) => idx === qi ? { ...q, [sub]: { ...q[sub], images: (q[sub].images || []).filter((_, imIdx) => imIdx !== imgIdx) } } : q));
    };
    const addSubdivision = (qi, sub) => setPartB(b => b.map((q, idx) => {
        if (idx !== qi) return q;
        const currentSub = q[sub];
        if (currentSub.subdivisions.length === 0) {
            return { ...q, [sub]: { ...currentSub, subdivisions: [{ label: 'i)', text: currentSub.text, marks: '8', images: [] }], text: '' } };
        }
        return { ...q, [sub]: { ...currentSub, subdivisions: [...currentSub.subdivisions, { label: '', text: '', marks: '8', images: [] }] } };
    }));
    const removeSubdivision = (qi, sub, sIdx) => setPartB(b => b.map((q, idx) => {
        if (idx !== qi) return q;
        const currentSub = q[sub];
        if (currentSub.subdivisions.length === 1) {
            return { ...q, [sub]: { ...currentSub, text: currentSub.subdivisions[0].text, subdivisions: [] } };
        }
        return { ...q, [sub]: { ...currentSub, subdivisions: currentSub.subdivisions.filter((_, idx2) => idx2 !== sIdx) } };
    }));
    const setSubdivision = (qi, sub, sIdx, field, value) => setPartB(b => b.map((q, idx) => {
        if (idx !== qi) return q;
        const currentSub = q[sub];
        const newSubs = currentSub.subdivisions.map((sd, idx2) => idx2 === sIdx ? { ...sd, [field]: field === 'text' ? value.replace(/[\r\n]+/g, ' ') : value } : sd);
        return { ...q, [sub]: { ...currentSub, subdivisions: newSubs } };
    }));
    const addSubdivisionImg = (qi, sub, sIdx, src) => setPartB(b => b.map((q, idx) => {
        if (idx !== qi) return q;
        const currentSub = q[sub];
        const newSubs = currentSub.subdivisions.map((sd, idx2) => idx2 === sIdx ? { ...sd, images: [...(sd.images || []), src] } : sd);
        return { ...q, [sub]: { ...currentSub, subdivisions: newSubs } };
    }));
    const removeSubdivisionImg = (qi, sub, sIdx, imgIdx) => setPartB(b => b.map((q, idx) => {
        if (idx !== qi) return q;
        const currentSub = q[sub];
        const newSubs = currentSub.subdivisions.map((sd, idx2) => idx2 === sIdx ? { ...sd, images: (sd.images || []).filter((_, imIdx) => imIdx !== imgIdx) } : sd);
        return { ...q, [sub]: { ...currentSub, subdivisions: newSubs } };
    }));

    // ── Validation ────────────────────────────────────────────────────────────
    const validateForm = () => {
        // 1. Header
        const requiredHeader = [
            { id: 'academicYear', label: 'Academic Year' },
            { id: 'ciaType',      label: 'CIA Type' },
            { id: 'courseCode',   label: 'Course Code' },
            { id: 'courseTitle',  label: 'Course Title' },
            { id: 'programme',    label: 'Programme / Branch' },
            { id: 'date',         label: 'Date' },
            { id: 'session',      label: 'Session' }
        ];
        for (const f of requiredHeader) {
            if (!header[f.id] || String(header[f.id]).trim() === '') {
                throw new Error(`Paper Header: "${f.label}" is required.`);
            }
        }

        // 2. Part A
        for (let i = 0; i < partA.length; i++) {
            const q = partA[i];
            const hasText = q.text && q.text.trim() !== '';
            const hasImages = q.images && q.images.length > 0;
            if (!hasText && !hasImages) {
                throw new Error(`Part A: Question ${i + 1} is empty (needs text or image).`);
            }
        }

        // 3. Part B
        for (let i = 0; i < partB.length; i++) {
            const group = partB[i];
            for (const sub of ['a', 'b']) {
                const q = group[sub];
                if (q.subdivisions && q.subdivisions.length > 0) {
                    for (let j = 0; j < q.subdivisions.length; j++) {
                        const sd = q.subdivisions[j];
                        const hasText = sd.text && sd.text.trim() !== '';
                        const hasImages = sd.images && sd.images.length > 0;
                        if (!hasText && !hasImages) {
                            throw new Error(`Part B: Question ${group.qNo}(${sub}) subdivision ${j + 1} is empty.`);
                        }
                    }
                } else {
                    const hasText = q.text && q.text.trim() !== '';
                    const hasImages = q.images && q.images.length > 0;
                    if (!hasText && !hasImages) {
                        throw new Error(`Part B: Question ${group.qNo}(${sub}) is empty.`);
                    }
                }
            }
        }
    };

    // ── Save / Submit ─────────────────────────────────────────────────────────
    const doSave = async (status) => {
        setErrorMsg(''); setSuccessMsg('');
        try {
            validateForm();
        } catch (err) {
            setErrorMsg(err.message);
            window.scrollTo({ top: 0, behavior: 'smooth' });
            throw err;
        }
        const payload = { header, partA, partB, status };
        try {
            let result;
            if (savedPaper) {
                result = await updatePaper(savedPaper.id, payload);
            } else {
                result = await createPaper(payload);
            }
            setSavedPaper(result.data);
            setSuccessMsg(status === 'PENDING' ? 'Submitted for approval!' : 'Saved as draft!');
            if (onSaved) onSaved(result.data);
            return result.data;
        } catch (e) {
            setErrorMsg(e.response?.data?.message || 'Save failed.');
            throw e;
        }
    };

    const handleSaveDraft = async (e) => {
        e.preventDefault(); setSaving(true);
        try { await doSave('DRAFT'); } finally { setSaving(false); }
    };

    const handleSubmitApproval = async (e) => {
        e.preventDefault(); setSubmitting(true);
        try {
            if (savedPaper && (savedPaper.status === 'DRAFT' || savedPaper.status === 'REJECTED')) {
                // update first then submit
                await updatePaper(savedPaper.id, { header, partA, partB });
                const res = await submitPaper(savedPaper.id);
                setSavedPaper(res.data);
                setSuccessMsg('Submitted for admin approval!');
                if (onSaved) onSaved(res.data);
            } else {
                await doSave('PENDING');
            }
        } catch (e) {
            setErrorMsg(e.response?.data?.message || 'Submit failed.');
        } finally { setSubmitting(false); }
    };

    const handleAdminSave = async (e) => {
        e.preventDefault(); setSaving(true);
        try { await doSave('APPROVED'); } finally { setSaving(false); }
    };

    const handleExport = async (type) => {
        if (!savedPaper) return;
        setErrorMsg('');
        try {
            validateForm();
        } catch (err) {
            setErrorMsg(`Cannot export: ${err.message}`);
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }
        setExporting(type);
        try {
            const ext = type === 'pdf' ? 'pdf' : 'docx';
            const fname = `${header.courseCode || 'paper'}-CIA${header.ciaType}.${ext}`;
            await downloadExport(savedPaper.id, type, fname);
        } catch (e) {
            setErrorMsg(e.message || 'Export failed.');
        } finally { setExporting(null); }
    };

    const canExport = savedPaper && (isAdmin || savedPaper.status === 'APPROVED');
    const isLocked = savedPaper && savedPaper.status === 'PENDING' && !isAdmin;

    // ─────────────────────────────────────────────────────────────────────────
    const inp = "block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500";
    const sel = inp;
    const lbl = "block text-xs font-medium text-gray-600 mb-1";

    return (
        <div style={{ maxWidth:900, margin:'0 auto' }}>
            {/* Top bar */}
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:24 }}>
                <button onClick={onBack} style={{ display:'flex', alignItems:'center', gap:6, background:'none', border:'1px solid #d1d5db', borderRadius:8, padding:'6px 14px', cursor:'pointer', fontSize:14, color:'#374151' }}>
                    <ChevronLeft size={16} /> Back to List
                </button>
                <div style={{ display:'flex', gap:8 }}>
                    {canExport && <>
                        <button onClick={() => handleExport('pdf')} disabled={!!exporting}
                            style={{ display:'flex', alignItems:'center', gap:6, background:'#dc2626', color:'#fff', border:'none', borderRadius:8, padding:'8px 16px', cursor:'pointer', fontSize:13, fontWeight:600, opacity:exporting?0.7:1 }}>
                            {exporting==='pdf' ? <Loader2 size={14} style={{animation:'spin 1s linear infinite'}} /> : <Download size={14} />} PDF
                        </button>
                        <button onClick={() => handleExport('word')} disabled={!!exporting}
                            style={{ display:'flex', alignItems:'center', gap:6, background:'#2563eb', color:'#fff', border:'none', borderRadius:8, padding:'8px 16px', cursor:'pointer', fontSize:13, fontWeight:600, opacity:exporting?0.7:1 }}>
                            {exporting==='word' ? <Loader2 size={14} style={{animation:'spin 1s linear infinite'}} /> : <Download size={14} />} Word
                        </button>
                    </>}
                </div>
            </div>

            {/* Status badge */}
            {savedPaper && (
                <div style={{ marginBottom:16 }}>
                    <StatusBadge status={savedPaper.status} />
                    {savedPaper.rejectionNote && (
                        <div style={{ marginTop:8, background:'#fef2f2', border:'1px solid #fecaca', borderRadius:8, padding:'8px 14px', fontSize:13, color:'#b91c1c' }}>
                            <strong>Rejection note:</strong> {savedPaper.rejectionNote}
                        </div>
                    )}
                </div>
            )}

            {successMsg && <div style={{ background:'#f0fdf4', border:'1px solid #bbf7d0', borderRadius:8, padding:'10px 16px', marginBottom:16, fontSize:13, color:'#166534', display:'flex', alignItems:'center', gap:8 }}><CheckCircle size={16}/> {successMsg}</div>}
            {errorMsg && <div style={{ background:'#fef2f2', border:'1px solid #fecaca', borderRadius:8, padding:'10px 16px', marginBottom:16, fontSize:13, color:'#b91c1c' }}>{errorMsg}</div>}

            <form>
                {/* ── HEADER ── */}
                <Section title="Paper Header">
                    {/* Subject selector for faculty */}
                    {!isAdmin && assignedSubjects && assignedSubjects.length > 0 && (
                        <div style={{ marginBottom:16 }}>
                            <label className={lbl}>Select Subject</label>
                            <select className={sel} value={header.subjectId || ''} onChange={handleSubjectSelect} disabled={isLocked}>
                                <option value="">-- Choose assigned subject --</option>
                                {assignedSubjects.map(a => {
                                    const sub = a.subject || a;
                                    return <option key={sub.id} value={sub.id}>{sub.code} – {sub.name}</option>;
                                })}
                            </select>
                        </div>
                    )}
                    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
                        <Inp lbl="Academic Year" name="academicYear" value={header.academicYear} onChange={handleHeader} disabled={isLocked} />
                        <div>
                            <label className={lbl}>CIA Type</label>
                            <select name="ciaType" value={header.ciaType} onChange={handleHeader} className={sel} disabled={isLocked}>
                                <option value="1">CIA 1</option>
                                <option value="2">CIA 2</option>
                                <option value="3">CIA 3</option>
                            </select>
                        </div>
                        <Inp lbl="Course Code" name="courseCode" value={header.courseCode} onChange={handleHeader} disabled={isLocked} required />
                        <Inp lbl="Course Title" name="courseTitle" value={header.courseTitle} onChange={handleHeader} disabled={isLocked} required />
                        <Inp lbl="Programme / Branch" name="programme" value={header.programme} onChange={handleHeader} disabled={isLocked} required />
                        <Inp lbl="Semester" name="semester" value={header.semester} onChange={handleHeader} disabled={isLocked} required placeholder="e.g. Fourth" />
                        <div>
                            <label className={lbl}>Date</label>
                            <input type="date" name="date" value={header.date} onChange={handleHeader} className={inp} disabled={isLocked} required />
                        </div>
                        <div>
                            <label className={lbl}>Session</label>
                            <select name="session" value={header.session} onChange={handleHeader} className={sel} disabled={isLocked}>
                                <option value="FN">FN (Forenoon)</option>
                                <option value="AN">AN (Afternoon)</option>
                            </select>
                        </div>
                        <Inp lbl="Common To (optional)" name="commonTo" value={header.commonTo} onChange={handleHeader} disabled={isLocked} placeholder="e.g. B.Tech IT" />
                        <div style={{ gridColumn:'1/-1' }}>
                            <label className={lbl}>Permitting Notes (optional)</label>
                            <textarea name="permittingNotes" value={header.permittingNotes} onChange={handleHeader} rows={2} className={inp} disabled={isLocked} placeholder="e.g. Use of PSG Design Data Book is permitted" />
                        </div>
                    </div>
                </Section>

                {/* ── PART A ── */}
                <Section title="PART A – 6 × 2 Marks (Answer All)">
                    <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
                        {partA.map((q, i) => (
                            <div key={i} style={{ display:'grid', gridTemplateColumns:'40px 1fr 90px 90px', gap:10, alignItems:'start', background:'#f9fafb', borderRadius:8, padding:12, border:'1px solid #e5e7eb' }}>
                                <div style={{ fontWeight:700, color:'#6b7280', paddingTop:6, textAlign:'center' }}>Q{i+1}</div>
                                <div>
                                    <label style={{ fontSize:11, color:'#9ca3af' }}>Question Text <span style={{ color:'#93c5fd' }}>(Ctrl+V to paste image)</span></label>
                                    <textarea value={q.text} rows={2} className={inp} disabled={isLocked}
                                        onChange={e => setPartAField(i,'text',e.target.value)}
                                        onPaste={e => readImageFromClipboard(e, src => addPartAImg(i,src))} />
                                    <ImageStrip images={q.images} onRemove={idx => removePartAImg(i,idx)} />
                                </div>
                                <div>
                                    <label style={{fontSize:11,color:'#9ca3af'}}>CO</label>
                                    <select value={q.co} className={sel} disabled={isLocked} onChange={e => setPartAField(i,'co',e.target.value)}>
                                        {CO_OPTIONS.map(o=><option key={o}>{o}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label style={{fontSize:11,color:'#9ca3af'}}>BTL</label>
                                    <select value={q.btl} className={sel} disabled={isLocked} onChange={e => setPartAField(i,'btl',e.target.value)}>
                                        {BTL_OPTIONS_A.map(o=><option key={o}>{o}</option>)}
                                    </select>
                                </div>
                            </div>
                        ))}
                    </div>
                </Section>

                {/* ── PART B ── */}
                <Section title="PART B – 3 × 16 Marks (Either / Or)">
                    <div style={{ display:'flex', flexDirection:'column', gap:20 }}>
                        {partB.map((group, gi) => (
                            <div key={gi} style={{ background:'#eff6ff', borderRadius:10, border:'1px solid #bfdbfe', padding:16 }}>
                                <div style={{ fontWeight:700, color:'#1e40af', fontSize:16, marginBottom:12 }}>Question {group.qNo}</div>
                                {(['a','b']).map(sub => (
                                    <div key={sub} style={{ marginBottom: sub==='a'?12:0 }}>
                                        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', background:'#fff', borderRadius:8, padding:10, border:'1px solid #dbeafe', marginBottom:8 }}>
                                            <div style={{ display:'flex', alignItems:'center', gap:12 }}>
                                                <span style={{ fontWeight:700, fontSize:18, color:'#1d4ed8' }}>({sub})</span>
                                                <div style={{ display:'flex', gap:8 }}>
                                                    <div>
                                                        <label style={{ fontSize:10, color:'#9ca3af', display:'block' }}>CO</label>
                                                        <select value={group[sub].co} className={sel} style={{ width:80 }} disabled={isLocked} onChange={e=>setPartBSub(gi,sub,'co',e.target.value)}>
                                                            {CO_OPTIONS.map(o=><option key={o}>{o}</option>)}
                                                        </select>
                                                    </div>
                                                    <div>
                                                        <label style={{ fontSize:10, color:'#9ca3af', display:'block' }}>BTL</label>
                                                        <select value={group[sub].btl} className={sel} style={{ width:72 }} disabled={isLocked} onChange={e=>setPartBSub(gi,sub,'btl',e.target.value)}>
                                                            {BTL_OPTIONS_B.map(o=><option key={o}>{o}</option>)}
                                                        </select>
                                                    </div>
                                                </div>
                                            </div>
                                            {!isLocked && <button type="button" onClick={()=>addSubdivision(gi,sub)}
                                                style={{ display:'flex', alignItems:'center', gap:4, background:'#2563eb', color:'#fff', border:'none', borderRadius:6, padding:'6px 12px', cursor:'pointer', fontSize:12, fontWeight:600 }}>
                                                <Plus size={12}/> Add Subdivision
                                            </button>}
                                        </div>

                                        {/* Question content */}
                                        <div style={{ paddingLeft:16 }}>
                                            {group[sub].subdivisions.length === 0 ? (
                                                <div style={{ background:'#fff', borderRadius:6, border:'1px solid #e5e7eb', padding:10 }}>
                                                    <label style={{ fontSize:10, color:'#9ca3af' }}>Question Content <span style={{ color:'#93c5fd' }}>(Ctrl+V for image)</span></label>
                                                    <textarea value={group[sub].text} rows={3} className={inp} disabled={isLocked}
                                                        onChange={e=>setPartBSub(gi,sub,'text',e.target.value)}
                                                        onPaste={e=>readImageFromClipboard(e, src=>addPartBImg(gi,sub,src))} />
                                                    <ImageStrip images={group[sub].images||[]} onRemove={idx=>removePartBImg(gi,sub,idx)} />
                                                </div>
                                            ) : (
                                                <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                                                    {group[sub].subdivisions.map((sd, si) => (
                                                        <div key={si} style={{ display:'grid', gridTemplateColumns:'50px 1fr 80px 32px', gap:8, alignItems:'start', background:'#fff', borderRadius:6, padding:10, border:'1px solid #e5e7eb' }}>
                                                            <div>
                                                                <label style={{ fontSize:10, color:'#9ca3af' }}>Label</label>
                                                                <input type="text" value={sd.label} className={inp} disabled={isLocked} placeholder="i)" onChange={e=>setSubdivision(gi,sub,si,'label',e.target.value)} />
                                                            </div>
                                                            <div>
                                                                <label style={{ fontSize:10, color:'#9ca3af' }}>Content <span style={{ color:'#93c5fd' }}>(Ctrl+V for image)</span></label>
                                                                <textarea value={sd.text} rows={2} className={inp} disabled={isLocked}
                                                                    onChange={e=>setSubdivision(gi,sub,si,'text',e.target.value)}
                                                                    onPaste={e=>readImageFromClipboard(e,src=>addSubdivisionImg(gi,sub,si,src))} />
                                                                <ImageStrip images={sd.images||[]} onRemove={idx=>removeSubdivisionImg(gi,sub,si,idx)} />
                                                            </div>
                                                            <div>
                                                                <label style={{ fontSize:10, color:'#9ca3af' }}>Marks</label>
                                                                <select value={sd.marks} className={sel} disabled={isLocked} onChange={e=>setSubdivision(gi,sub,si,'marks',e.target.value)}>
                                                                    {[16,12,10,8,6,4].map(m=><option key={m} value={m}>{m}</option>)}
                                                                </select>
                                                            </div>
                                                            {!isLocked && <div style={{ paddingTop:20 }}>
                                                                <button type="button" onClick={()=>removeSubdivision(gi,sub,si)} style={{ background:'none', border:'none', cursor:'pointer', color:'#ef4444' }}>
                                                                    <Trash2 size={16}/>
                                                                </button>
                                                            </div>}
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        {sub==='a' && <div style={{ textAlign:'center', padding:'8px 0' }}>
                                            <span style={{ background:'#e5e7eb', color:'#6b7280', fontSize:11, fontWeight:700, padding:'2px 14px', borderRadius:999, letterSpacing:2 }}>OR</span>
                                        </div>}
                                    </div>
                                ))}
                            </div>
                        ))}
                    </div>
                </Section>

                {/* ── Action buttons ── */}
                {!isLocked && (
                    <div style={{ display:'flex', gap:12, justifyContent:'flex-end', marginTop:24 }}>
                        {isAdmin ? (
                            <button type="button" onClick={handleAdminSave} disabled={saving}
                                style={{ display:'flex', alignItems:'center', gap:6, background:'#1d4ed8', color:'#fff', border:'none', borderRadius:10, padding:'12px 28px', cursor:'pointer', fontSize:15, fontWeight:700, opacity:saving?0.7:1 }}>
                                {saving ? <Loader2 size={16} style={{animation:'spin 1s linear infinite'}}/> : <CheckCircle size={16}/>}
                                {saving ? 'Saving…' : (savedPaper ? 'Update & Approve' : 'Save & Approve')}
                            </button>
                        ) : (<>
                            <button type="button" onClick={handleSaveDraft} disabled={saving||submitting}
                                style={{ display:'flex', alignItems:'center', gap:6, background:'#f3f4f6', color:'#374151', border:'1px solid #d1d5db', borderRadius:10, padding:'10px 22px', cursor:'pointer', fontSize:14, fontWeight:600, opacity:(saving||submitting)?0.7:1 }}>
                                {saving ? <Loader2 size={14} style={{animation:'spin 1s linear infinite'}}/> : <FileText size={14}/>}
                                {saving ? 'Saving…' : 'Save Draft'}
                            </button>
                            <button type="button" onClick={handleSubmitApproval} disabled={saving||submitting}
                                style={{ display:'flex', alignItems:'center', gap:6, background:'#059669', color:'#fff', border:'none', borderRadius:10, padding:'10px 22px', cursor:'pointer', fontSize:14, fontWeight:700, opacity:(saving||submitting)?0.7:1 }}>
                                {submitting ? <Loader2 size={14} style={{animation:'spin 1s linear infinite'}}/> : <CheckCircle size={14}/>}
                                {submitting ? 'Submitting…' : 'Submit for Approval'}
                            </button>
                        </>)}
                    </div>
                )}

                {isLocked && (
                    <div style={{ marginTop:24, padding:'12px 18px', background:'#fffbeb', border:'1px solid #fde68a', borderRadius:8, fontSize:13, color:'#92400e' }}>
                        ⏳ This paper is pending admin approval. You cannot edit it until it's reviewed.
                    </div>
                )}
            </form>
        </div>
    );
}

// ── Small helpers ─────────────────────────────────────────────────────────────
function Section({ title, children }) {
    return (
        <div style={{ marginBottom:28 }}>
            <h2 style={{ fontSize:16, fontWeight:700, color:'#1e3a5f', borderBottom:'2px solid #e2e8f0', paddingBottom:8, marginBottom:16 }}>{title}</h2>
            {children}
        </div>
    );
}

function Inp({ lbl, name, value, onChange, required, placeholder, disabled }) {
    const cls = "block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500";
    return (
        <div>
            <label style={{ display:'block', fontSize:12, fontWeight:500, color:'#6b7280', marginBottom:4 }}>{lbl}</label>
            <input name={name} value={value} onChange={onChange} required={required} placeholder={placeholder} disabled={disabled} className={cls} />
        </div>
    );
}

export function StatusBadge({ status }) {
    const colors = {
        DRAFT:    { bg:'#f3f4f6', text:'#374151', label:'Draft' },
        PENDING:  { bg:'#fffbeb', text:'#92400e', label:'Pending Approval' },
        APPROVED: { bg:'#f0fdf4', text:'#166534', label:'Approved' },
        REJECTED: { bg:'#fef2f2', text:'#b91c1c', label:'Rejected' },
        EXPORTED: { bg:'#eff6ff', text:'#1e40af', label:'Exported' },
    };
    const c = colors[status] || colors.DRAFT;
    return <span style={{ background:c.bg, color:c.text, padding:'3px 12px', borderRadius:999, fontSize:12, fontWeight:700, display:'inline-block' }}>{c.label}</span>;
}
