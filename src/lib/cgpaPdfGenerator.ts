import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface PdfSubjectRow {
  name: string;
  credits: number;
  points: number;
  gradeLabel: string;
  obtainedMarks?: number;
  totalMarks?: number;
}

export interface PdfPrevSemRow {
  semester: number;
  sgpa: number;
  totalCredits: number;
  percentage?: number;
}

export interface CgpaPdfPayload {
  studentName?: string;
  courseName: string;
  branch?: string;
  duration: string;
  currentSemester: number;
  scoreSystem: string;
  isPercentageSystem: boolean;
  previousSemesters: PdfPrevSemRow[];
  currentSubjects: PdfSubjectRow[];
  currentSGPA: number;
  overallCGPA: number;
  currentYGPA?: number | null;
  division: string;
  percentageEquivalent: number;
  totalCredits: number;
  logoUrl?: string;
}

async function loadImageAsWatermarkedDataUrl(url: string, opacity = 0.08): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const size = 480;
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.clearRect(0, 0, size, size);
          ctx.globalAlpha = opacity;
          const ratio = Math.min(size / img.width, size / img.height);
          const w = img.width * ratio;
          const h = img.height * ratio;
          ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
          resolve(canvas.toDataURL('image/png'));
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = url;
    } catch {
      resolve(null);
    }
  });
}

function getGradeLabel(points: number): string {
  switch (points) {
    case 10: return 'A+ (10)';
    case 9: return 'A (9)';
    case 8: return 'B+ (8)';
    case 7: return 'B (7)';
    case 6: return 'C (6)';
    case 5: return 'P (5)';
    case 0: return 'F (0)';
    default: return String(points);
  }
}

export async function generateCgpaReportPdf(payload: CgpaPdfPayload): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();   // 210mm
  const pageH = doc.internal.pageSize.getHeight();  // 297mm
  const marginX = 12;
  const contentW = pageW - marginX * 2;

  const navy: [number, number, number] = [15, 39, 68];       // #0F2744
  const royal: [number, number, number] = [37, 99, 235];     // #2563EB
  const slateDark: [number, number, number] = [30, 41, 59];  // #1E293B
  const slateMuted: [number, number, number] = [100, 116, 139];
  const borderGray: [number, number, number] = [203, 213, 225];
  const tintBg: [number, number, number] = [248, 250, 252];

  // 1. Subtle centered watermark logo behind content
  const logoSrc = payload.logoUrl || '/college-study-hub-logo.png';
  const watermarkDataUrl = await loadImageAsWatermarkedDataUrl(logoSrc, 0.075);
  if (watermarkDataUrl) {
    const wmSize = 108;
    doc.addImage(watermarkDataUrl, 'PNG', (pageW - wmSize) / 2, (pageH - wmSize) / 2 - 4, wmSize, wmSize);
  }

  // 2. Crisp Institutional Header Banner (flat sharp edges)
  doc.setFillColor(...navy);
  doc.rect(0, 0, pageW, 27, 'F');
  doc.setFillColor(...royal);
  doc.rect(0, 27, pageW, 1.5, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('COLLEGE STUDY HUB', marginX, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text('ACADEMIC PERFORMANCE & CGPA EVALUATION REPORT', marginX, 17);

  doc.setFontSize(8);
  doc.setTextColor(226, 232, 240);
  const nowStr = new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  doc.text(`Generated: ${nowStr}`, pageW - marginX, 11, { align: 'right' });
  doc.text('college-study.netlify.app', pageW - marginX, 17, { align: 'right' });

  if (payload.studentName) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(255, 255, 255);
    doc.text(`Student: ${payload.studentName}`, marginX, 23);
  }

  let cursorY = 33;

  // 3. Metadata Grid (Sharp Rectangular Institutional Strip)
  doc.setDrawColor(...borderGray);
  doc.setFillColor(...tintBg);
  doc.rect(marginX, cursorY, contentW, 14, 'FD');

  const metaItems = [
    { label: 'COURSE', value: payload.courseName || '—' },
    { label: 'BRANCH', value: payload.branch || 'General' },
    { label: 'DURATION', value: payload.duration || '—' },
    { label: 'CURRENT SEM', value: `Semester ${payload.currentSemester}` },
    { label: 'SCALE', value: payload.isPercentageSystem ? 'Percentage (0-100)' : 'GPA (0-10)' },
  ];
  const metaColW = contentW / metaItems.length;
  metaItems.forEach((item, i) => {
    const x = marginX + i * metaColW + 3;
    if (i > 0) {
      doc.setDrawColor(...borderGray);
      doc.line(marginX + i * metaColW, cursorY, marginX + i * metaColW, cursorY + 14);
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(...slateMuted);
    doc.text(item.label, x, cursorY + 5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...slateDark);
    doc.text(String(item.value).slice(0, 22), x, cursorY + 10.5);
  });

  cursorY += 19;

  // 4. Previous Semesters Grouped in Pairs (Year 1 = Sem 1 & 2, Year 2 = Sem 3 & 4, ...)
  const activePrev = payload.previousSemesters.filter((s) =>
    payload.isPercentageSystem ? (s.percentage || 0) > 0 : s.sgpa > 0 && s.totalCredits > 0
  );
  if (payload.previousSemesters.length > 0 && activePrev.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...navy);
    doc.text(`PREVIOUS SEMESTERS SUMMARY (SEM 1 TO ${payload.currentSemester - 1})`, marginX, cursorY);
    cursorY += 3;

    // Pair semesters into academic years: [1,2], [3,4], [5,6], [7,8]
    const pairs: PdfPrevSemRow[][] = [];
    for (let i = 0; i < payload.previousSemesters.length; i += 2) {
      pairs.push(payload.previousSemesters.slice(i, i + 2));
    }

    const gap = 4;
    const twoCol = pairs.length >= 2;
    const halfW = twoCol ? (contentW - gap) / 2 : contentW;

    let rowStartY = cursorY;
    let maxEndY = cursorY;

    pairs.forEach((pair, pIdx) => {
      const col = twoCol ? pIdx % 2 : 0;
      if (twoCol && col === 0 && pIdx > 0) {
        rowStartY = maxEndY + 3.5;
      }
      const startX = marginX + col * (halfW + gap);
      const yearNum = Math.floor((pair[0].semester - 1) / 2) + 1;

      const bodyRows = pair.map((s) => {
        if (payload.isPercentageSystem) {
          return [`Sem ${s.semester}`, `${(s.percentage || 0).toFixed(2)}%`];
        }
        return [
          `Sem ${s.semester}`,
          s.sgpa > 0 ? s.sgpa.toFixed(3) : '—',
          s.totalCredits > 0 ? String(s.totalCredits) : '—',
        ];
      });

      // Compute YGPA for complete year pairs in GPA mode
      if (!payload.isPercentageSystem && pair.length === 2 && pair[0].sgpa > 0 && pair[1].sgpa > 0 && pair[0].totalCredits > 0 && pair[1].totalCredits > 0) {
        const yrCredits = pair[0].totalCredits + pair[1].totalCredits;
        const ygpa = (pair[0].sgpa * pair[0].totalCredits + pair[1].sgpa * pair[1].totalCredits) / yrCredits;
        bodyRows.push([`Year ${yearNum} YGPA`, ygpa.toFixed(3), String(yrCredits)]);
      }

      const rightMargin = pageW - (startX + halfW);

      autoTable(doc, {
        startY: rowStartY,
        margin: { left: startX, right: rightMargin },
        head: payload.isPercentageSystem
          ? [[`Year ${yearNum} (Sem ${pair.map((p) => p.semester).join(' & ')})`, 'Percentage']]
          : [[`Year ${yearNum}`, 'SGPA', 'Credits']],
        body: bodyRows,
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 7.5,
          cellPadding: 1.8,
          textColor: slateDark,
          lineColor: borderGray,
          lineWidth: 0.2,
          overflow: 'linebreak',
        },
        headStyles: {
          fillColor: navy,
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 7.3,
          halign: 'center',
        },
        columnStyles: payload.isPercentageSystem
          ? { 0: { halign: 'left' }, 1: { halign: 'center', fontStyle: 'bold' } }
          : { 0: { halign: 'left', fontStyle: 'bold' }, 1: { halign: 'center' }, 2: { halign: 'center' } },
        didParseCell: (data) => {
          if (data.section === 'body' && String(data.cell.raw).startsWith('Year ')) {
            data.cell.styles.fillColor = [239, 246, 255];
            data.cell.styles.textColor = navy;
            data.cell.styles.fontStyle = 'bold';
          }
        },
      });

      const lastY = (doc as any).lastAutoTable?.finalY || rowStartY + 18;
      if (lastY > maxEndY) maxEndY = lastY;
    });

    cursorY = maxEndY + 6;
  }

  // 5. Current Semester Subject-Wise Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...navy);
  doc.text(`CURRENT SEMESTER ${payload.currentSemester} — SUBJECT-WISE BREAKDOWN`, marginX, cursorY);
  cursorY += 3;

  const validSubjects = payload.currentSubjects.filter((s) =>
    payload.isPercentageSystem ? (s.totalMarks || 0) > 0 : s.credits > 0
  );

  const subBody = validSubjects.length > 0
    ? validSubjects.map((s, idx) => {
        const displayName = s.name.trim() || `Subject ${idx + 1}`;
        if (payload.isPercentageSystem) {
          const pct = (s.totalMarks || 0) > 0 ? (((s.obtainedMarks || 0) / (s.totalMarks || 1)) * 100).toFixed(2) : '0.00';
          return [String(idx + 1), displayName, String(s.obtainedMarks || 0), String(s.totalMarks || 0), `${pct}%`];
        }
        return [
          String(idx + 1),
          displayName,
          String(s.credits),
          s.gradeLabel || getGradeLabel(s.points),
          (s.credits * s.points).toFixed(0),
        ];
      })
    : [['1', 'No current semester subjects added', '—', '—', '—']];

  const compactPadding = validSubjects.length >= 9 ? 1.5 : 2.1;

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    head: payload.isPercentageSystem
      ? [['#', 'Subject Name', 'Obtained', 'Max Marks', 'Percentage']]
      : [['#', 'Subject Name', 'Credit', 'Grade / Pointer', 'Credit Points']],
    body: subBody,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: validSubjects.length >= 9 ? 7.3 : 8,
      cellPadding: compactPadding,
      textColor: slateDark,
      lineColor: borderGray,
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: royal,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.8,
      halign: 'center',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { halign: 'left' },
      2: { halign: 'center', cellWidth: 22 },
      3: { halign: 'center', cellWidth: 32 },
      4: { halign: 'center', cellWidth: 26, fontStyle: 'bold' },
    },
  });

  cursorY = ((doc as any).lastAutoTable?.finalY || cursorY + 30) + 6;

  // 6. Final Evaluation Summary Box (SGPA, YGPA, CGPA, Percentage, Division/Remark)
  const boxH = 34;
  if (cursorY + boxH > pageH - 22) {
    cursorY = pageH - 22 - boxH;
  }

  doc.setDrawColor(...navy);
  doc.setLineWidth(0.5);
  doc.setFillColor(241, 245, 249);
  doc.rect(marginX, cursorY, contentW, boxH, 'FD');

  // Top label bar inside box
  doc.setFillColor(...navy);
  doc.rect(marginX, cursorY, contentW, 7, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('FINAL RESULT SUMMARY & CLASSIFICATION', marginX + 4, cursorY + 4.8);

  const metrics = payload.isPercentageSystem
    ? [
        { label: `SEM ${payload.currentSemester} PERCENTAGE`, value: `${payload.currentSGPA.toFixed(2)}%`, accent: false },
        { label: 'OVERALL PERCENTAGE', value: `${payload.overallCGPA.toFixed(2)}%`, accent: true },
        { label: 'REMARK / DIVISION', value: payload.division, accent: false },
      ]
    : [
        { label: `SEM ${payload.currentSemester} SGPA`, value: payload.currentSGPA.toFixed(3), accent: false },
        ...(payload.currentYGPA != null ? [{ label: 'YEARLY YGPA', value: payload.currentYGPA.toFixed(3), accent: false }] : []),
        { label: 'OVERALL CGPA', value: payload.overallCGPA.toFixed(3), accent: true },
        { label: 'PERCENTAGE (×10)', value: `${payload.percentageEquivalent.toFixed(2)}%`, accent: false },
      ];

  const mW = contentW / metrics.length;
  metrics.forEach((m, i) => {
    const mx = marginX + i * mW;
    if (i > 0) {
      doc.setDrawColor(...borderGray);
      doc.setLineWidth(0.2);
      doc.line(mx, cursorY + 7, mx, cursorY + 24);
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(...slateMuted);
    doc.text(m.label, mx + mW / 2, cursorY + 12.5, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(m.accent ? 15 : 12.5);
    doc.setTextColor(...(m.accent ? royal : navy));
    doc.text(m.value, mx + mW / 2, cursorY + 20.5, { align: 'center' });
  });

  // Division / Remark ribbon at bottom of summary box
  doc.setDrawColor(...borderGray);
  doc.line(marginX, cursorY + 24, marginX + contentW, cursorY + 24);
  doc.setFillColor(255, 255, 255);
  doc.rect(marginX + 0.3, cursorY + 24.2, contentW - 0.6, 9.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...navy);
  const promoText =
    !payload.isPercentageSystem && payload.currentYGPA != null
      ? `  •  ${payload.currentYGPA >= 4.0 ? 'Promoted (YGPA ≥ 4.000)' : 'Below Promotion Threshold (YGPA < 4.000)'}`
      : '';
  doc.text(`Remark / Division: ${payload.division}${promoText}`, marginX + 4, cursorY + 30.2);

  if (!payload.isPercentageSystem && payload.totalCredits > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...slateMuted);
    doc.text(`Total Credits Counted: ${payload.totalCredits}`, pageW - marginX - 4, cursorY + 30.2, { align: 'right' });
  }

  cursorY += boxH + 4.5;

  // 7. Compact Grading Scale Reference (Official HBTU Scale)
  if (!payload.isPercentageSystem && cursorY < pageH - 22) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(...slateMuted);
    doc.text(
      'Grading Scale:  A+ (10): 90+  |  A (9): 80–89  |  B+ (8): 70–79  |  B (7): 60–69  |  C (6): 50–59  |  P (5): 40–49  |  F (0): <40  •  Division: ≥7.500 First w/ Honors  |  ≥6.500 First  |  <6.500 Second  •  % = CGPA × 10',
      pageW / 2,
      cursorY + 2,
      { align: 'center' }
    );
  }

  // 8. Persistent Bottom Footer with Clickable Link & Timestamp
  doc.setDrawColor(...borderGray);
  doc.setLineWidth(0.3);
  doc.line(marginX, pageH - 14, pageW - marginX, pageH - 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...slateDark);
  const prefix = 'Generated from ';
  doc.text(prefix, marginX, pageH - 8.5);
  const prefixW = doc.getTextWidth(prefix);

  doc.setTextColor(...royal);
  doc.setFont('helvetica', 'bold');
  const linkLabel = 'college-study.netlify.app';
  doc.textWithLink(linkLabel, marginX + prefixW, pageH - 8.5, {
    url: 'https://college-study.netlify.app',
  });
  // Underline link subtly
  const linkW = doc.getTextWidth(linkLabel);
  doc.setDrawColor(...royal);
  doc.setLineWidth(0.2);
  doc.line(marginX + prefixW, pageH - 7.8, marginX + prefixW + linkW, pageH - 7.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.3);
  doc.setTextColor(...slateMuted);
  doc.text(nowStr, pageW - marginX, pageH - 8.5, { align: 'right' });

  doc.setFontSize(6.5);
  doc.text(
    'Self-calculated academic estimate for reference purposes only. Not an official university marksheet.',
    pageW / 2,
    pageH - 4,
    { align: 'center' }
  );

  const safeCourse = (payload.courseName || 'Academic').replace(/[^a-zA-Z0-9]+/g, '_');
  const fileName = `${safeCourse}_Sem${payload.currentSemester}_${payload.isPercentageSystem ? 'Percentage' : 'CGPA'}_Report.pdf`;
  doc.save(fileName);
}
