/**
 * questionPaperController.js
 * CIA Question Paper Generator - ported from standalone template.
 * Handles CRUD, approval workflow, and PDF + Word export.
 */
const path = require('path');
const fs = require('fs');
const prisma = require('../lib/prisma');
const { handleError } = require('../utils/errorUtils');

// ── Lazy-load heavy export dependencies ───────────────────────────────────────
let puppeteer, docx, sizeOf;
const getDeps = () => {
    if (!puppeteer) puppeteer = require('puppeteer');
    if (!docx) docx = require('docx');
    if (!sizeOf) sizeOf = require('image-size').imageSize || require('image-size');
};

// ── Generated files directory ─────────────────────────────────────────────────
const generatedDir = path.join(__dirname, '../../generated_qp');
if (!fs.existsSync(generatedDir)) fs.mkdirSync(generatedDir, { recursive: true });

// ══════════════════════════════════════════════════════════════════════════════
//  Helper: normalise question text
// ══════════════════════════════════════════════════════════════════════════════
const normalizeText = (text) => {
    if (!text) return '';
    return text.trim().replace(/\s+/g, ' ').replace(/\s+CO\d+\s+L\d+\s*$/i, '').trim();
};

// ── Math / Symbol formatting (HTML) ──────────────────────────────────────────
const applyMathFormatting = (str) => {
    if (!str) return '';
    const greekMap = {
        alpha:'α',beta:'β',gamma:'γ',delta:'δ',epsilon:'ε',zeta:'ζ',eta:'η',
        theta:'θ',iota:'ι',kappa:'κ',lambda:'λ',mu:'μ',nu:'ν',xi:'ξ',
        omicron:'ο',pi:'π',rho:'ρ',sigma:'σ',tau:'τ',upsilon:'υ',
        phi:'φ',chi:'χ',psi:'ψ',omega:'ω'
    };
    let r = str;
    Object.keys(greekMap).forEach(k => { r = r.replace(new RegExp(`\\b${k}\\b`, 'g'), greekMap[k]); });
    r = r.replace(/sqrt\(([^)]+)\)/g, '√$1').replace(/\bsum\b/g, '∑').replace(/\bint\b/g, '∫');
    const fractions = {'1/2':'½','1/4':'¼','3/4':'¾'};
    Object.keys(fractions).forEach(k => { r = r.replace(new RegExp(k.replace('/','\/'), 'g'), fractions[k]); });
    r = r.replace(/\^([a-zA-Z0-9]+)/g, '<sup>$1</sup>').replace(/_([a-zA-Z0-9]+)/g, '<sub>$1</sub>');
    return r;
};

// ── Image helpers (HTML) ──────────────────────────────────────────────────────
const renderImagesHTML = (images) => {
    if (!images || images.length === 0) return '';
    return images.map(src =>
        `<div style="text-align:center;margin:4px 0;"><img src="${src}" style="max-width:50%;max-height:180px;width:auto;height:auto;display:block;margin:0 auto;"></div>`
    ).join('');
};

// ── Question text formatting (HTML) ──────────────────────────────────────────
const formatQuestionText = (text) => {
    if (!text) return '';
    const normalized = normalizeText(text);
    const markerRegex = /\s+([a-z0-9]+\)|(?:\([a-z0-9]+\))|[ivx]+\)|(?:\([ivx]+\))|[0-9]+\.)\s+/gi;
    const processedText = normalized.replace(markerRegex, '\n$1 ');
    const lines = processedText.split('\n');
    return lines.map(line => {
        const trimmedLine = line.trim();
        if (!trimmedLine) return '';
        const indexRegex = /^([a-z0-9]+\)|(?:\([a-z0-9]+\))|[ivx]+\)|(?:\([ivx]+\))|[0-9]+\.)\s+/i;
        const marksRegex = /\s+\((\d+)\)$/;
        const indexMatch = trimmedLine.match(indexRegex);
        const marksMatch = trimmedLine.match(marksRegex);
        let index = '', content = trimmedLine, marks = '';
        if (indexMatch) { index = indexMatch[1]; content = content.replace(indexRegex, ''); }
        if (marksMatch) { marks = marksMatch[1]; content = content.replace(marksRegex, ''); }
        const lineStyles = 'text-align:justify;text-justify:inter-word;word-break:normal;overflow-wrap:break-word;white-space:normal;line-height:1.2;';
        if (index || marks) {
            return `<table style="width:100%;border:none!important;border-collapse:collapse;margin-bottom:2px;table-layout:fixed;${lineStyles}">
                <tr>
                <td style="width:25px;border:none!important;padding:0 2px 0 0!important;vertical-align:top;text-align:left;font-weight:normal;">${index}</td>
                <td style="border:none!important;padding:0!important;text-align:justify;vertical-align:top;">${applyMathFormatting(content)}</td>
                <td style="width:35px;border:none!important;padding:0 0 0 5px!important;vertical-align:top;text-align:right;font-weight:normal;">${marks ? `(${marks})` : ''}</td>
                </tr></table>`;
        }
        return `<div style="${lineStyles}margin-bottom:2px;">${applyMathFormatting(trimmedLine)}</div>`;
    }).join('');
};

// ══════════════════════════════════════════════════════════════════════════════
//  HTML generator (for PDF via Puppeteer) – ported verbatim from template
// ══════════════════════════════════════════════════════════════════════════════
const generateHTML = (paper, partA, partB, summary, correctGrandTotal, btlKeys, cos, btls) => {
    const toRoman = n => ({ '1':'I','2':'II','3':'III' }[n] || n);
    const formatDate = d => { if (!d) return ''; const p = d.split('-'); return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : d; };
    const getSemType = s => { const even=['Second','Fourth','Sixth','Eighth','2','4','6','8']; return even.some(x=>s.toLowerCase().includes(x.toLowerCase())) ? 'Even Semester' : 'Odd Semester'; };
    const ciaRoman = toRoman(paper.ciaType);
    const semesterType = getSemType(paper.semester);

    const partARows = partA.map((q, i) => `
        <tr>
            <td class="center">${i+1}</td>
            <td class="question-text">${formatQuestionText(q.text)}${renderImagesHTML(q.images)}</td>
            <td class="center">${q.co}</td>
            <td class="center">${q.btl}</td>
        </tr>`).join('');

    const partBRows = partB.map(group => {
        const renderCell = (sub) => {
            if (sub.subdivisions.length === 0) {
                return `<div style="display:inline-block;width:100%;text-align:justify;word-break:normal;overflow-wrap:break-word;line-height:1.3;hyphens:none;vertical-align:top;">${formatQuestionText(sub.text)}${renderImagesHTML(sub.images)}</div>`;
            }
            return `<div style="display:inline-block;width:100%;vertical-align:top;">${sub.subdivisions.map(sd => `
                <table style="width:100%;border:none!important;border-collapse:collapse;margin-bottom:0;table-layout:fixed;line-height:1.3;">
                    <tr>
                        <td style="width:25px;border:none!important;padding:0!important;vertical-align:top;text-align:left;font-weight:normal;">${sd.label}</td>
                        <td style="border:none!important;padding:0!important;text-align:justify;vertical-align:top;word-break:normal;overflow-wrap:break-word;hyphens:none;">${formatQuestionText(sd.text)}${renderImagesHTML(sd.images)}</td>
                        <td style="width:35px;border:none!important;padding:0!important;vertical-align:top;text-align:right;font-weight:normal;">${sd.marks ? `(${sd.marks})` : ''}</td>
                    </tr>
                </table>`).join('')}</div>`;
        };
        return `
        <tr style="page-break-inside:auto;break-inside:auto;">
            <td rowspan="3" class="part-b-qbox">${group.qNo}</td>
            <td style="text-align:center;vertical-align:middle;">(a)</td>
            <td class="question-text">${renderCell(group.a)}</td>
            <td rowspan="3" class="center">${group.a.co}</td>
            <td rowspan="3" class="center">${group.a.btl}</td>
        </tr>
        <tr class="or-row"><td colspan="2" style="text-align:center;font-weight:bold;">Or</td></tr>
        <tr style="page-break-inside:auto;break-inside:auto;">
            <td style="text-align:center;vertical-align:middle;">(b)</td>
            <td class="question-text">${renderCell(group.b)}</td>
        </tr>`;
    }).join('');

    const summaryRows = btlKeys.map((btlKey, bIdx) => {
        let btlRowTotal = 0;
        cos.forEach(co => btlRowTotal += (summary[`${btlKey}_${co}_M`] || 0));
        const pct = (btlRowTotal > 0 && correctGrandTotal > 0) ? ((btlRowTotal/correctGrandTotal)*100).toFixed(2) : '';
        return `<tr>
            <td rowspan="2" style="text-align:center;font-weight:bold;vertical-align:middle;">${btls[bIdx]}</td>
            <td style="font-weight:bold;font-size:8pt;background-color:#fcfcfc;text-align:center;">Q. No.</td>
            ${cos.map(co => `<td>${summary[`${btlKey}_${co}_Q`].length > 0 ? summary[`${btlKey}_${co}_Q`].join(',') : ''}</td>`).join('')}
            <td></td>
            <td rowspan="2" style="font-weight:bold;vertical-align:middle;">${pct}</td>
        </tr>
        <tr>
            <td style="font-weight:bold;font-size:8pt;background-color:#fcfcfc;text-align:center;">Marks</td>
            ${cos.map(co => `<td>${summary[`${btlKey}_${co}_M`] > 0 ? summary[`${btlKey}_${co}_M`] : ''}</td>`).join('')}
            <td style="font-weight:bold;background-color:#fcfcfc;">${btlRowTotal > 0 ? btlRowTotal : ''}</td>
        </tr>`;
    }).join('');

    return `<!DOCTYPE html><html><head><style>
        @page{size:A4;margin:1.5cm;}
        body{font-family:"Times New Roman",Times,serif;font-size:11pt;line-height:1.2;margin:0;padding:0;color:black;}
        .reg-no-container{float:right;margin-bottom:5px;}
        .reg-no-label{display:inline-block;font-weight:bold;margin-right:8px;font-size:11pt;}
        .reg-no-box{display:inline-block;width:15px;height:18px;border:1pt solid black;margin-left:-1pt;vertical-align:middle;}
        .header-section{text-align:center;margin-bottom:10px;clear:both;}
        .college-name{font-size:16pt;font-weight:bold;text-transform:uppercase;margin:0;}
        .autonomous{font-size:13pt;font-weight:bold;margin:2px 0;}
        .address{font-size:11pt;margin-bottom:5px;font-weight:bold;}
        .cia-title{font-size:12pt;font-weight:bold;margin:10px 0;}
        .metadata-table{width:100%;border-collapse:collapse;margin-bottom:15px;font-weight:bold;font-size:11pt;border:none!important;}
        .metadata-table td{padding:4px 0;border:none!important;vertical-align:top;}
        .part-header{text-align:center;font-weight:bold;margin:25px 0 5px 0;font-size:12pt;text-transform:uppercase;}
        .part-a-instruction{text-align:center;font-weight:normal;margin-bottom:15px;font-size:11pt;}
        .part-b-instruction{text-align:center;font-weight:bold;margin-bottom:15px;font-size:11pt;}
        table{width:100%;border-collapse:collapse;table-layout:fixed;margin-bottom:15px;border:1pt solid black;}
        thead{display:table-header-group;}
        tr{page-break-inside:avoid;break-inside:avoid;}
        th,td{border:1pt solid black;padding:4px 6px;text-align:left;vertical-align:middle;}
        th{text-align:center;font-weight:bold;background-color:#f8f8f8;font-size:10pt;}
        .center{text-align:center;}
        .question-text{word-wrap:break-word;line-height:1.3;padding:4px 10px;font-size:11pt;text-align:justify;vertical-align:middle;}
        .question-text p{margin:0;}
        sup,sub{font-size:70%;line-height:0;position:relative;vertical-align:baseline;}
        sup{top:-0.5em;}sub{bottom:-0.2em;}
        .or-row td{text-align:center;border-top:none;border-bottom:none;padding:4px;font-size:11pt;font-weight:normal;font-style:normal;vertical-align:middle;}
        .part-b-qbox{vertical-align:middle;text-align:center;font-weight:bold;font-size:12pt;}
        .summary-table{font-size:9pt;margin-top:20px;page-break-inside:avoid;break-inside:avoid;}
        .summary-table th,.summary-table td{padding:4px 2px;text-align:center;border:1pt solid black;}
        .summary-header{font-weight:bold;margin-top:35px;text-align:center;font-size:11pt;text-decoration:underline;page-break-after:avoid;}
        .clearfix::after{content:"";clear:both;display:table;}
    </style></head><body>
    <div class="clearfix" style="margin-bottom:10px;">
        <div class="reg-no-container">
            <span class="reg-no-label">Reg. No.</span>
            ${'<div class="reg-no-box"></div>'.repeat(12)}
        </div>
    </div>
    <div class="header-section">
        <p class="college-name">M.I.E.T. ENGINEERING COLLEGE</p>
        <p class="autonomous">(AUTONOMOUS)</p>
        <p class="address">Tiruchirappalli-620007</p>
        <p class="cia-title">Continuous Internal Assessment – ${ciaRoman}</p>
        <p style="font-weight:bold;margin:0;">${paper.academicYear} – ${semesterType}</p>
        <p style="font-weight:bold;margin:4px 0 0 0;">${paper.programme}</p>
        <p style="font-weight:bold;margin:2px 0 0 0;">${paper.semester}${paper.semester.toLowerCase().includes('semester') ? '' : ' Semester'}</p>
        <p style="font-size:12pt;font-weight:bold;margin:12px 0;text-transform:uppercase;">${paper.subjectCode} – ${paper.subjectName}</p>
        ${paper.commonTo ? `<p style="font-weight:bold;margin:2px 0 0 0;">Common To: ${paper.commonTo}</p>` : ''}
        ${paper.permittingNotes ? `<p style="font-weight:bold;margin:2px 0 0 0;">(${paper.permittingNotes})</p>` : ''}
    </div>
    <table class="metadata-table">
        <tr>
            <td style="width:50%;">Date : ${formatDate(paper.date)}</td>
            <td style="width:50%;text-align:right;">Session : ${paper.session}</td>
        </tr>
        <tr>
            <td>Time : 2 Hrs.</td>
            <td style="text-align:right;">Maximum Marks : 60</td>
        </tr>
    </table>
    <div class="part-header">PART-A (6 x 2 = 12 Marks)</div>
    <div class="part-a-instruction">Answer All the questions</div>
    <table>
        <thead><tr><th style="width:8%;">Q. No.</th><th style="width:72%;">Questions</th><th style="width:10%;">CO</th><th style="width:10%;">BTL</th></tr></thead>
        <tbody>${partARows}</tbody>
    </table>
    <div class="part-header">PART-B (3 x 16 = 48 Marks)</div>
    <div class="part-b-instruction">Answer either (a) or (b) in each Question</div>
    <table>
        <colgroup><col style="width:8%;"><col style="width:5%;"><col style="width:67%;"><col style="width:10%;"><col style="width:10%;"></colgroup>
        <thead><tr><th>Q. No.</th><th colspan="2">Questions</th><th>CO</th><th>BTL</th></tr></thead>
        <tfoot style="display:table-footer-group;"><tr><td colspan="5" style="padding:0;margin:0;height:0;border:none;border-top:1pt solid black;"></td></tr></tfoot>
        <tbody>${partBRows}</tbody>
    </table>
    <div class="summary-header">Weightage of CO</div>
    <table class="summary-table">
        <thead><tr>
            <th style="width:14%;">BTL</th><th style="width:8%;"></th>
            ${cos.map(co => `<th style="width:11%;">${co}</th>`).join('')}
            <th style="width:11%;">Total Marks</th><th style="width:12%;">Total Marks (%)</th>
        </tr></thead>
        <tbody>
            ${summaryRows}
            <tr style="font-weight:bold;background-color:#f2f2f2;text-align:center;">
                <td colspan="2">Total Marks</td>
                ${cos.map(co => `<td>${summary[`${co}_TOTAL`] > 0 ? summary[`${co}_TOTAL`] : ''}</td>`).join('')}
                <td>${correctGrandTotal > 0 ? correctGrandTotal : ''}</td>
                <td>100</td>
            </tr>
        </tbody>
    </table>
    </body></html>`;
};

// ══════════════════════════════════════════════════════════════════════════════
//  Word (docx) generator – ported verbatim from template
// ══════════════════════════════════════════════════════════════════════════════
const renderImagesWord = (images, maxWidthEmu = 4572000) => {
    const { Paragraph, ImageRun, AlignmentType } = docx;
    if (!images || images.length === 0) return [];
    const paragraphs = [];
    if (!images) return [];
    for (const src of images) {
        if (!src) continue;
        try {
            const base64 = src.replace(/^data:image\/[a-z]+;base64,/, '');
            const buf = Buffer.from(base64, 'base64');
            let widthEmu = maxWidthEmu, heightEmu = Math.round(maxWidthEmu * 0.75);
            try {
                const dims = sizeOf(buf);
                if (dims && dims.width && dims.height) {
                    const scale = maxWidthEmu / (dims.width * 9525);
                    widthEmu = Math.round(dims.width * 9525 * Math.min(scale, 1));
                    heightEmu = Math.round(dims.height * 9525 * Math.min(scale, 1));
                }
            } catch (_) {}
            const mimeMatch = src.match(/^data:image\/([a-z]+);/);
            const imgType = (mimeMatch && mimeMatch[1]) || 'png';
            paragraphs.push(new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 80, after: 80 },
                children: [new ImageRun({ 
                    data: buf, 
                    transformation: { 
                        width: Math.round(widthEmu / 9525), 
                        height: Math.round(heightEmu / 9525) 
                    }, 
                    type: imgType === 'jpeg' ? 'jpg' : imgType 
                })]
            }));
        } catch (e) { console.error('Image render error:', e.message); }
    }
    return paragraphs;
};

const formatMathWord = (text) => {
    const { TextRun } = docx;
    if (!text) return [new TextRun('')];
    const normalized = normalizeText(text);
    const greekMap = { alpha:'α',beta:'β',gamma:'γ',delta:'δ',epsilon:'ε',zeta:'ζ',eta:'η',theta:'θ',iota:'ι',kappa:'κ',lambda:'λ',mu:'μ',nu:'ν',xi:'ξ',omicron:'ο',pi:'π',rho:'ρ',sigma:'σ',tau:'τ',upsilon:'υ',phi:'φ',chi:'χ',psi:'ψ',omega:'ω' };
    let r = normalized;
    Object.keys(greekMap).forEach(k => { r = r.replace(new RegExp(`\\b${k}\\b`, 'g'), greekMap[k]); });
    r = r.replace(/sqrt\(([^)]+)\)/g,'√$1').replace(/\bsum\b/g,'∑').replace(/\bint\b/g,'∫');
    const fractions = {'1/2':'½','1/4':'¼','3/4':'¾'};
    Object.keys(fractions).forEach(k => { r = r.replace(new RegExp(k.replace('/','\/'), 'g'), fractions[k]); });
    const runs = [];
    let pos = 0;
    const regex = /(\^|_)(\{([^}]+)\}|([a-zA-Z0-9]+))/g;
    let match;
    while ((match = regex.exec(r)) !== null) {
        if (match.index > pos) runs.push(new TextRun({ text: r.substring(pos, match.index) }));
        const type = match[1], content = match[3] || match[4];
        runs.push(new TextRun({ text: content, superScript: type === '^', subScript: type === '_' }));
        pos = regex.lastIndex;
    }
    if (pos < r.length) runs.push(new TextRun({ text: r.substring(pos) }));
    return runs;
};

const generateWord = async (paper, partA, partB, summary, correctGrandTotal, btlKeys, cos, btls) => {
    const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
        AlignmentType, WidthType, BorderStyle, VerticalAlign, HeightRule,
        TableBorders, TabStopType, ImageRun } = docx;

    const toRoman = n => ({ '1':'I','2':'II','3':'III' }[n] || n);
    const formatDate = d => { if (!d) return ''; const p = d.split('-'); return p.length===3 ? `${p[2]}-${p[1]}-${p[0]}` : d; };
    const getSemType = s => { const even=['Second','Fourth','Sixth','Eighth','2','4','6','8']; return even.some(x=>s.toLowerCase().includes(x.toLowerCase())) ? 'Even Semester' : 'Odd Semester'; };

    const noBorder = {
        top:{ style:BorderStyle.NONE,size:0,color:'FFFFFF' },
        bottom:{ style:BorderStyle.NONE,size:0,color:'FFFFFF' },
        left:{ style:BorderStyle.NONE,size:0,color:'FFFFFF' },
        right:{ style:BorderStyle.NONE,size:0,color:'FFFFFF' },
        insideHorizontal:{ style:BorderStyle.NONE,size:0,color:'FFFFFF' },
        insideVertical:{ style:BorderStyle.NONE,size:0,color:'FFFFFF' }
    };
    const borderSettings = {
        top:{ style:BorderStyle.SINGLE,size:4,color:'000000' },
        bottom:{ style:BorderStyle.SINGLE,size:4,color:'000000' },
        left:{ style:BorderStyle.SINGLE,size:4,color:'000000' },
        right:{ style:BorderStyle.SINGLE,size:4,color:'000000' },
        insideHorizontal:{ style:BorderStyle.SINGLE,size:4,color:'000000' },
        insideVertical:{ style:BorderStyle.SINGLE,size:4,color:'000000' }
    };
    const cellPad = { top:80,bottom:80,left:120,right:120 };
    const tableHeaderColor = 'F8F8F8';

    const mkHdrRow = (text, size, bold=true) => new TableRow({ children:[new TableCell({
        borders:noBorder,
        children:[new Paragraph({ alignment:AlignmentType.CENTER, spacing:{before:0,after:0,line:240,lineRule:'auto'}, children:[new TextRun({text,bold,size})] })]
    })] });

    const headerRows = [
        mkHdrRow('M.I.E.T. ENGINEERING COLLEGE', 28),
        mkHdrRow('(AUTONOMOUS)', 22),
        mkHdrRow('Tiruchirappalli-620007', 20),
        mkHdrRow(`Continuous Internal Assessment – ${toRoman(paper.ciaType)}`, 24),
        mkHdrRow(`${paper.academicYear} – ${getSemType(paper.semester)}`, 20),
        mkHdrRow(paper.programme, 20),
        mkHdrRow(`${paper.semester}${paper.semester.toLowerCase().includes('semester') ? '' : ' Semester'}`, 20),
        mkHdrRow(`${paper.subjectCode.toUpperCase()} – ${paper.subjectName.toUpperCase()}`, 24),
    ];
    if (paper.commonTo) headerRows.push(mkHdrRow(`Common to: ${paper.commonTo}`, 20));
    if (paper.permittingNotes) headerRows.push(mkHdrRow(`(${paper.permittingNotes})`, 20));

    const headerTable = new Table({ width:{size:100,type:WidthType.PERCENTAGE}, layout:'fixed', borders:noBorder, rows:headerRows });

    const metadataTable = new Table({
        width:{size:100,type:WidthType.PERCENTAGE}, layout:'fixed', borders:noBorder, columnWidths:[4500,4500],
        rows:[new TableRow({ children:[
            new TableCell({ borders:noBorder, children:[
                new Paragraph({ children:[new TextRun({text:`Date : ${formatDate(paper.date)}`,bold:true,size:22})] }),
                new Paragraph({ children:[new TextRun({text:'Time : 2 Hrs.',bold:true,size:22})] })
            ]}),
            new TableCell({ borders:noBorder, children:[
                new Paragraph({ alignment:AlignmentType.RIGHT, children:[new TextRun({text:`Session : ${paper.session}`,bold:true,size:22})] }),
                new Paragraph({ alignment:AlignmentType.RIGHT, children:[new TextRun({text:'Maximum Marks : 60',bold:true,size:22})] })
            ]})
        ]})]
    });

    const partAHeader = new Paragraph({ alignment:AlignmentType.CENTER, shading:{fill:'F3F4F6'}, children:[new TextRun({text:'PART-A (6 x 2 = 12 Marks)',bold:true,size:24})], spacing:{before:200,after:100} });
    const partAInstruction = new Paragraph({ alignment:AlignmentType.CENTER, children:[new TextRun({text:'Answer All the questions',size:22})], spacing:{after:200} });

    const partATable = new Table({
        width:{size:100,type:WidthType.PERCENTAGE}, layout:'fixed', columnWidths:[720,6480,900,900], borders:borderSettings,
        rows:[
            new TableRow({ tableHeader:true, children:[
                new TableCell({ margins:cellPad, shading:{fill:tableHeaderColor}, children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:'Q. No.',bold:true,size:20})]})], verticalAlign:VerticalAlign.CENTER }),
                new TableCell({ margins:cellPad, shading:{fill:tableHeaderColor}, children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:'Questions',bold:true,size:20})]})], verticalAlign:VerticalAlign.CENTER }),
                new TableCell({ margins:cellPad, shading:{fill:tableHeaderColor}, children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:'CO',bold:true,size:20})]})], verticalAlign:VerticalAlign.CENTER }),
                new TableCell({ margins:cellPad, shading:{fill:tableHeaderColor}, children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:'BTL',bold:true,size:20})]})], verticalAlign:VerticalAlign.CENTER }),
            ]}),
            ...partA.map(q => new TableRow({ cantSplit:true, children:[
                new TableCell({ margins:cellPad, children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:q.qNo,size:22})]})], verticalAlign:VerticalAlign.CENTER }),
                new TableCell({ margins:cellPad, children:[new Paragraph({alignment:AlignmentType.BOTH,children:formatMathWord(q.text)}), ...renderImagesWord(q.images)], verticalAlign:VerticalAlign.CENTER }),
                new TableCell({ margins:cellPad, children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:q.co,size:22})]})], verticalAlign:VerticalAlign.CENTER }),
                new TableCell({ margins:cellPad, children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:q.btl,size:22})]})], verticalAlign:VerticalAlign.CENTER }),
            ]}))
        ]
    });

    const partBHeader = new Paragraph({ alignment:AlignmentType.CENTER, shading:{fill:'F3F4F6'}, children:[new TextRun({text:'PART-B (3 x 16 = 48 Marks)',bold:true,size:24})], spacing:{before:200,after:100} });
    const partBInstruction = new Paragraph({ alignment:AlignmentType.CENTER, children:[new TextRun({text:'Answer either (a) or (b) in each Question',italic:true,bold:true,size:22})], spacing:{after:200} });

    const renderContent = (sub) => {
        const subs = sub.subdivisions || [], imgs = sub.images || [];
        if (subs.length === 0) return [new Paragraph({ alignment:AlignmentType.BOTH, spacing:{before:0,after:0}, children:formatMathWord(sub.text) }), ...renderImagesWord(imgs)];
        return [new Table({
            width:{size:100,type:WidthType.PERCENTAGE}, layout:'fixed', borders:noBorder, columnWidths:[350,5280,450],
            rows:subs.map(sd => new TableRow({ cantSplit:true, children:[
                new TableCell({ borders:noBorder, verticalAlign:VerticalAlign.TOP, children:[new Paragraph({spacing:{before:0,after:0},children:[new TextRun({text:sd.label})]})] }),
                new TableCell({ borders:noBorder, verticalAlign:VerticalAlign.TOP, children:[new Paragraph({alignment:AlignmentType.BOTH,spacing:{before:0,after:0},children:formatMathWord(sd.text)}), ...renderImagesWord(sd.images)] }),
                new TableCell({ borders:noBorder, verticalAlign:VerticalAlign.TOP, children:[new Paragraph({alignment:AlignmentType.RIGHT,spacing:{before:0,after:0},children:[new TextRun({text:sd.marks?`(${sd.marks})`:''})]})] })
            ]}))
        })];
    };

    const partBTable = new Table({
        width:{size:100,type:WidthType.PERCENTAGE}, layout:'fixed', columnWidths:[720,620,5860,900,900], borders:borderSettings,
        rows:[
            new TableRow({ tableHeader:true, children:[
                new TableCell({ shading:{fill:tableHeaderColor}, children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:'Q. No.',bold:true,size:20})]})], verticalAlign:VerticalAlign.CENTER }),
                new TableCell({ columnSpan:2, shading:{fill:tableHeaderColor}, children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:'Questions',bold:true,size:20})]})], verticalAlign:VerticalAlign.CENTER }),
                new TableCell({ shading:{fill:tableHeaderColor}, children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:'CO',bold:true,size:20})]})], verticalAlign:VerticalAlign.CENTER }),
                new TableCell({ shading:{fill:tableHeaderColor}, children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:'BTL',bold:true,size:20})]})], verticalAlign:VerticalAlign.CENTER }),
            ]}),
            ...partB.flatMap(group => [
                new TableRow({ cantSplit:false, children:[
                    new TableCell({ margins:cellPad, rowSpan:3, children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:group.qNo.toString(),size:22,bold:true})]})], verticalAlign:VerticalAlign.CENTER }),
                    new TableCell({ margins:cellPad, children:[new Paragraph({alignment:AlignmentType.CENTER,keepLines:true,children:[new TextRun({text:'(a)'})]})] , verticalAlign:VerticalAlign.CENTER }),
                    new TableCell({ margins:cellPad, children:renderContent(group.a), verticalAlign:VerticalAlign.CENTER }),
                    new TableCell({ margins:cellPad, rowSpan:3, children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:group.a.co,size:22})]})], verticalAlign:VerticalAlign.CENTER }),
                    new TableCell({ margins:cellPad, rowSpan:3, children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:group.a.btl,size:22})]})], verticalAlign:VerticalAlign.CENTER }),
                ]}),
                new TableRow({ cantSplit:true, children:[new TableCell({ margins:cellPad, columnSpan:2, children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:'Or',bold:true,size:22})]})], verticalAlign:VerticalAlign.CENTER })] }),
                new TableRow({ cantSplit:false, children:[
                    new TableCell({ margins:cellPad, children:[new Paragraph({alignment:AlignmentType.CENTER,keepLines:true,children:[new TextRun({text:'(b)'})]})] , verticalAlign:VerticalAlign.CENTER }),
                    new TableCell({ margins:cellPad, children:renderContent(group.b), verticalAlign:VerticalAlign.CENTER })
                ]})
            ])
        ]
    });

    const summaryHeader = new Paragraph({ alignment:AlignmentType.CENTER, keepNext:true, children:[new TextRun({text:'Weightage of CO',bold:true,size:22,underline:{}})], spacing:{before:400,after:200} });
    const summaryTable = new Table({
        width:{size:100,type:WidthType.PERCENTAGE}, layout:'fixed',
        columnWidths:[1800,1000,1000,1000,1000,1000,1000,1200,1000], borders:borderSettings,
        rows:[
            new TableRow({ cantSplit:true, children:[
                new TableCell({ children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:'BTL',bold:true,size:20})]})], verticalAlign:VerticalAlign.CENTER }),
                new TableCell({ children:[new Paragraph({text:''})], verticalAlign:VerticalAlign.CENTER }),
                ...cos.map(co => new TableCell({ children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:co,bold:true,size:20})]})], verticalAlign:VerticalAlign.CENTER })),
                new TableCell({ children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:'Total Marks',bold:true,size:20})]})], verticalAlign:VerticalAlign.CENTER }),
                new TableCell({ children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:'Total Marks (%)',bold:true,size:20})]})], verticalAlign:VerticalAlign.CENTER }),
            ]}),
            ...btlKeys.flatMap((btlKey, i) => {
                let btlRowTotal = 0;
                cos.forEach(co => btlRowTotal += (summary[`${btlKey}_${co}_M`] || 0));
                const pct = (btlRowTotal>0 && correctGrandTotal>0) ? ((btlRowTotal/correctGrandTotal)*100).toFixed(2) : '';
                return [
                    new TableRow({ cantSplit:true, children:[
                        new TableCell({ rowSpan:2, children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:btls[i],bold:true,size:20})]})], verticalAlign:VerticalAlign.CENTER }),
                        new TableCell({ children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:'Q. No.',bold:true,size:16})]})], verticalAlign:VerticalAlign.CENTER }),
                        ...cos.map(co => new TableCell({ children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:summary[`${btlKey}_${co}_Q`].join(','),size:20})]})], verticalAlign:VerticalAlign.CENTER })),
                        new TableCell({ children:[new Paragraph({text:''})], verticalAlign:VerticalAlign.CENTER }),
                        new TableCell({ rowSpan:2, children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:pct,bold:true,size:20})]})], verticalAlign:VerticalAlign.CENTER })
                    ]}),
                    new TableRow({ cantSplit:true, children:[
                        new TableCell({ children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:'Marks',bold:true,size:16})]})], verticalAlign:VerticalAlign.CENTER }),
                        ...cos.map(co => new TableCell({ children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:summary[`${btlKey}_${co}_M`]>0?summary[`${btlKey}_${co}_M`].toString():'',size:20})]})], verticalAlign:VerticalAlign.CENTER })),
                        new TableCell({ children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:btlRowTotal>0?btlRowTotal.toString():'',bold:true,size:20})]})], verticalAlign:VerticalAlign.CENTER })
                    ]})
                ];
            }),
            new TableRow({ cantSplit:true, children:[
                new TableCell({ columnSpan:2, children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:'Total Marks',bold:true,size:20})]})], verticalAlign:VerticalAlign.CENTER }),
                ...cos.map(co => new TableCell({ children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:summary[`${co}_TOTAL`]>0?summary[`${co}_TOTAL`].toString():'',bold:true,size:20})]})], verticalAlign:VerticalAlign.CENTER })),
                new TableCell({ children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:correctGrandTotal>0?correctGrandTotal.toString():'',bold:true,size:20})]})], verticalAlign:VerticalAlign.CENTER }),
                new TableCell({ children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:'100.00',bold:true,size:20})]})], verticalAlign:VerticalAlign.CENTER }),
            ]})
        ]
    });

    const doc = new Document({
        creator: 'MIET ERP - CIA Generator',
        styles:{ default:{ document:{ run:{ font:'Times New Roman', size:24 }, paragraph:{ spacing:{before:0,after:0,line:240,lineRule:'auto'} } } } },
        sections:[{
            properties:{ page:{ margin:{top:1440,bottom:1440,left:1440,right:1440}, size:{width:11906,height:16838} } },
            children:[
                headerTable, new Paragraph({spacing:{before:100}}), metadataTable, new Paragraph({spacing:{before:100}}),
                partAHeader, partAInstruction, partATable,
                partBHeader, partBInstruction, partBTable,
                summaryHeader, summaryTable
            ]
        }]
    });
    return Packer.toBuffer(doc);
};

// ══════════════════════════════════════════════════════════════════════════════
//  Summary computation (CO/BTL weightage)
// ══════════════════════════════════════════════════════════════════════════════
const computeSummary = (partA, partB) => {
    const cos = ['CO1','CO2','CO3','CO4','CO5'];
    const btlKeys = ['L1','L2','L3','L4'];
    const btls = ['Remember (L1)','Understand (L2)','Apply (L3)','Analyze (L4)'];
    const summary = {};
    cos.forEach(co => { btlKeys.forEach(btl => { summary[`${btl}_${co}_Q`]=[]; summary[`${btl}_${co}_M`]=0; }); summary[`${co}_TOTAL`]=0; });

    const processQ = (q, marks) => {
        if (cos.includes(q.co) && btlKeys.includes(q.btl)) {
            if (!summary[`${q.btl}_${q.co}_Q`].includes(q.qNo)) summary[`${q.btl}_${q.co}_Q`].push(q.qNo);
            summary[`${q.btl}_${q.co}_M`] += marks;
            summary[`${q.co}_TOTAL`] += marks;
        }
    };

    let correctGrandTotal = 0;
    partA.forEach((q, i) => { processQ({...q, qNo:(i+1).toString()}, 2); correctGrandTotal += 2; });
    partB.forEach(group => {
        const aMarks = group.a.subdivisions.length===0 ? 16 : group.a.subdivisions.reduce((s,sd)=>s+parseInt(sd.marks||0),0);
        processQ({...group.a, qNo:group.qNo}, aMarks);
        correctGrandTotal += aMarks;
        if (group.b.co !== group.a.co || group.b.btl !== group.a.btl) processQ({...group.b,qNo:group.qNo}, 0);
    });
    return { summary, correctGrandTotal, btlKeys, cos, btls };
};

// ══════════════════════════════════════════════════════════════════════════════
//  CRUD Controllers
// ══════════════════════════════════════════════════════════════════════════════

// GET /api/qp – list papers
const listPapers = async (req, res) => {
    try {
        const { role, id: userId } = req.user;
        const where = role === 'ADMIN' ? {} : { facultyId: userId };
        // optional filters
        if (req.query.status) where.status = req.query.status;
        if (req.query.subjectId) where.subjectId = parseInt(req.query.subjectId);
        const papers = await prisma.questionPaper.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            include: { faculty: { select: { fullName: true, staffId: true } }, subject: { select: { name: true, code: true } } }
        });
        res.json(papers);
    } catch (e) { handleError(res, e, 'Failed to list papers'); }
};

// GET /api/qp/:id – get one paper
const getPaper = async (req, res) => {
    try {
        const { role, id: userId } = req.user;
        const paper = await prisma.questionPaper.findUnique({ where: { id: parseInt(req.params.id) } });
        if (!paper) return res.status(404).json({ message: 'Paper not found.' });
        if (role !== 'ADMIN' && paper.facultyId !== userId) return res.status(403).json({ message: 'Forbidden.' });
        res.json(paper);
    } catch (e) { handleError(res, e, 'Failed to get paper'); }
};

// POST /api/qp – create paper
const createPaper = async (req, res) => {
    try {
        const { role, id: userId } = req.user;
        const { header, partA, partB, status } = req.body;
        if (!header || !partA || !partB) return res.status(400).json({ message: 'header, partA and partB are required.' });
        const savedStatus = role === 'ADMIN' ? (status || 'APPROVED') : (status === 'PENDING' ? 'PENDING' : 'DRAFT');
        const paper = await prisma.questionPaper.create({
            data: {
                facultyId: role === 'ADMIN' ? null : userId,
                subjectId: header.subjectId || null,
                subjectCode: header.courseCode || '',
                subjectName: header.courseTitle || '',
                department: header.department || '',
                semester: header.semester || '',
                programme: header.programme || '',
                ciaType: header.ciaType || '1',
                date: header.date || '',
                session: header.session || 'FN',
                academicYear: header.academicYear || '',
                commonTo: header.commonTo || null,
                permittingNotes: header.permittingNotes || null,
                questionsJson: JSON.stringify({ partA, partB }),
                status: savedStatus,
            }
        });
        res.status(201).json(paper);
    } catch (e) { handleError(res, e, 'Failed to create paper'); }
};

// PUT /api/qp/:id – update paper
const updatePaper = async (req, res) => {
    try {
        const { role, id: userId } = req.user;
        const paper = await prisma.questionPaper.findUnique({ where: { id: parseInt(req.params.id) } });
        if (!paper) return res.status(404).json({ message: 'Paper not found.' });
        if (role !== 'ADMIN') {
            if (paper.facultyId !== userId) return res.status(403).json({ message: 'Forbidden.' });
            if (!['DRAFT','REJECTED'].includes(paper.status)) return res.status(400).json({ message: 'Only DRAFT or REJECTED papers can be edited.' });
        }
        const { header, partA, partB, status } = req.body;
        const updated = await prisma.questionPaper.update({
            where: { id: paper.id },
            data: {
                subjectId: header?.subjectId || paper.subjectId,
                subjectCode: header?.courseCode || paper.subjectCode,
                subjectName: header?.courseTitle || paper.subjectName,
                department: header?.department || paper.department,
                semester: header?.semester || paper.semester,
                programme: header?.programme || paper.programme,
                ciaType: header?.ciaType || paper.ciaType,
                date: header?.date || paper.date,
                session: header?.session || paper.session,
                academicYear: header?.academicYear || paper.academicYear,
                commonTo: header?.commonTo ?? paper.commonTo,
                permittingNotes: header?.permittingNotes ?? paper.permittingNotes,
                questionsJson: partA && partB ? JSON.stringify({ partA, partB }) : paper.questionsJson,
                status: role === 'ADMIN' ? (status || paper.status) : paper.status,
                rejectionNote: null,
            }
        });
        res.json(updated);
    } catch (e) { handleError(res, e, 'Failed to update paper'); }
};

// DELETE /api/qp/:id
const deletePaper = async (req, res) => {
    try {
        await prisma.questionPaper.delete({ where: { id: parseInt(req.params.id) } });
        res.json({ message: 'Deleted.' });
    } catch (e) { handleError(res, e, 'Failed to delete paper'); }
};

// POST /api/qp/:id/submit – faculty submits for approval
const submitPaper = async (req, res) => {
    try {
        const { id: userId } = req.user;
        const paper = await prisma.questionPaper.findUnique({ where: { id: parseInt(req.params.id) } });
        if (!paper) return res.status(404).json({ message: 'Paper not found.' });
        if (paper.facultyId !== userId) return res.status(403).json({ message: 'Forbidden.' });
        if (!['DRAFT','REJECTED'].includes(paper.status)) return res.status(400).json({ message: 'Only DRAFT or REJECTED papers can be submitted.' });
        const updated = await prisma.questionPaper.update({ where: { id: paper.id }, data: { status: 'PENDING', rejectionNote: null } });
        res.json(updated);
    } catch (e) { handleError(res, e, 'Failed to submit paper'); }
};

// POST /api/qp/:id/approve – admin approves
const approvePaper = async (req, res) => {
    try {
        const paper = await prisma.questionPaper.findUnique({ where: { id: parseInt(req.params.id) } });
        if (!paper) return res.status(404).json({ message: 'Paper not found.' });
        const updated = await prisma.questionPaper.update({ where: { id: paper.id }, data: { status: 'APPROVED', rejectionNote: null } });
        res.json(updated);
    } catch (e) { handleError(res, e, 'Failed to approve paper'); }
};

// POST /api/qp/:id/reject – admin rejects
const rejectPaper = async (req, res) => {
    try {
        const { note } = req.body;
        const paper = await prisma.questionPaper.findUnique({ where: { id: parseInt(req.params.id) } });
        if (!paper) return res.status(404).json({ message: 'Paper not found.' });
        const updated = await prisma.questionPaper.update({ where: { id: paper.id }, data: { status: 'REJECTED', rejectionNote: note || '' } });
        res.json(updated);
    } catch (e) { handleError(res, e, 'Failed to reject paper'); }
};

// GET /api/qp/:id/export/pdf
const exportPDF = async (req, res) => {
    try {
        getDeps();
        const { role, id: userId } = req.user;
        const paper = await prisma.questionPaper.findUnique({ where: { id: parseInt(req.params.id) } });
        if (!paper) return res.status(404).json({ message: 'Paper not found.' });
        if (role !== 'ADMIN' && paper.facultyId !== userId) return res.status(403).json({ message: 'Forbidden.' });
        if (role !== 'ADMIN' && paper.status !== 'APPROVED') return res.status(400).json({ message: 'Paper must be approved before export.' });

        const { partA, partB } = JSON.parse(paper.questionsJson);
        const { summary, correctGrandTotal, btlKeys, cos, btls } = computeSummary(partA, partB);
        const html = generateHTML(paper, partA, partB, summary, correctGrandTotal, btlKeys, cos, btls);

        const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox','--disable-setuid-sandbox'] });
        const page = await browser.newPage();
        await page.setContent(html, { waitUntil: 'networkidle0' });
        const pdfBuffer = await page.pdf({ format: 'A4', printBackground: true, margin: { top:'0.4in', right:'0.4in', bottom:'0.4in', left:'0.4in' } });
        await browser.close();

        const safeName = `${paper.subjectCode}-CIA${paper.ciaType}.pdf`.replace(/[^a-zA-Z0-9._-]/g, '_');
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
        res.send(pdfBuffer);
    } catch (e) { handleError(res, e, 'Failed to export PDF'); }
};

// GET /api/qp/:id/export/word
const exportWord = async (req, res) => {
    try {
        getDeps();
        const { role, id: userId } = req.user;
        const paper = await prisma.questionPaper.findUnique({ where: { id: parseInt(req.params.id) } });
        if (!paper) return res.status(404).json({ message: 'Paper not found.' });
        if (role !== 'ADMIN' && paper.facultyId !== userId) return res.status(403).json({ message: 'Forbidden.' });
        if (role !== 'ADMIN' && paper.status !== 'APPROVED') return res.status(400).json({ message: 'Paper must be approved before export.' });

        const { partA, partB } = JSON.parse(paper.questionsJson);
        const { summary, correctGrandTotal, btlKeys, cos, btls } = computeSummary(partA, partB);
        const wordBuffer = await generateWord(paper, partA, partB, summary, correctGrandTotal, btlKeys, cos, btls);

        const safeName = `${paper.subjectCode}-CIA${paper.ciaType}.docx`.replace(/[^a-zA-Z0-9._-]/g, '_');
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
        res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
        res.send(wordBuffer);
    } catch (e) { handleError(res, e, 'Failed to export Word'); }
};

module.exports = { listPapers, getPaper, createPaper, updatePaper, deletePaper, submitPaper, approvePaper, rejectPaper, exportPDF, exportWord };
