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
  courseId?: string;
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

interface ProcessedLogoResult {
  watermarkDataUrl: string;
  headerDataUrl: string;
  aspect: number;
}

/**
 * Loads the brand logo once and prepares:
 *  1) subtle transparent watermark version for the page center
 *  2) borderless light-on-transparent version merged seamlessly into the dark navy header
 */
async function loadBrandLogos(url: string): Promise<ProcessedLogoResult | null> {
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const w = img.naturalWidth || img.width || 500;
          const h = img.naturalHeight || img.height || 340;
          const aspect = w / h;

          // 1. Watermark canvas (transparent bg, subtle opacity)
          const wmCanvas = document.createElement('canvas');
          wmCanvas.width = w;
          wmCanvas.height = h;
          const wmCtx = wmCanvas.getContext('2d');
          if (!wmCtx) return resolve(null);
          wmCtx.drawImage(img, 0, 0, w, h);
          const wmImg = wmCtx.getImageData(0, 0, w, h);
          const wmData = wmImg.data;
          for (let i = 0; i < wmData.length; i += 4) {
            const r = wmData[i];
            const g = wmData[i + 1];
            const b = wmData[i + 2];
            const a = wmData[i + 3];
            // Strip near-white / pale-lavender background
            if (r > 228 && g > 228 && b > 228) {
              wmData[i + 3] = 0;
            } else {
              wmData[i + 3] = Math.round(a * 0.085);
            }
          }
          wmCtx.putImageData(wmImg, 0, 0);

          // 2. Header logo canvas (strip pale bg, brighten dark navy strokes to crisp white for #0F2744 bg)
          const hdCanvas = document.createElement('canvas');
          hdCanvas.width = w;
          hdCanvas.height = h;
          const hdCtx = hdCanvas.getContext('2d');
          if (!hdCtx) return resolve(null);
          hdCtx.drawImage(img, 0, 0, w, h);
          const hdImg = hdCtx.getImageData(0, 0, w, h);
          const hdData = hdImg.data;
          for (let i = 0; i < hdData.length; i += 4) {
            const r = hdData[i];
            const g = hdData[i + 1];
            const b = hdData[i + 2];
            const a = hdData[i + 3];
            if (a < 10) continue;
            // Remove white / pale background so logo merges directly onto navy banner
            if (r > 225 && g > 225 && b > 225) {
              hdData[i + 3] = 0;
            } else if (r < 55 && g < 85 && b < 145) {
              // Convert dark navy text/strokes to crisp white so contrast is sharp on navy banner
              hdData[i] = 255;
              hdData[i + 1] = 255;
              hdData[i + 2] = 255;
            } else {
              // Keep vibrant sky/cyan accents crisp & bright
              hdData[i] = Math.min(255, r + 40);
              hdData[i + 1] = Math.min(255, g + 35);
              hdData[i + 2] = Math.min(255, b + 20);
            }
          }
          hdCtx.putImageData(hdImg, 0, 0);

          resolve({
            watermarkDataUrl: wmCanvas.toDataURL('image/png'),
            headerDataUrl: hdCanvas.toDataURL('image/png'),
            aspect,
          });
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

function formatCleanCourseShort(courseId?: string, courseName?: string): string {
  const id = (courseId || '').trim();
  const map: Record<string, string> = {
    BTech: 'B_Tech',
    BSMS: 'BS_MS',
    BPharma: 'B_Pharma',
    BBA: 'BBA',
    MBA: 'MBA',
    BCA: 'BCA',
    MCA: 'MCA',
    MTech: 'M_Tech',
    MSc: 'M_Sc',
  };
  if (id && map[id]) return map[id];
  const raw = (courseName || 'Academic')
    .replace(/\/.*$/, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return raw || 'Academic';
}

export async function generateCgpaReportPdf(payload: CgpaPdfPayload): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();   // 210mm
  const pageH = doc.internal.pageSize.getHeight();  // 297mm
  const marginX = 12;
  const contentW = pageW - marginX * 2;

  const navy: [number, number, number] = [15, 39, 68];       // #0F2744
  const royal: [number, number, number] = [37, 99, 235];     // #2563EB
  const sky: [number, number, number] = [56, 189, 248];      // #38BDF8
  const slateDark: [number, number, number] = [30, 41, 59];  // #1E293B
  const slateMuted: [number, number, number] = [100, 116, 139];
  const borderGray: [number, number, number] = [203, 213, 225];
  const tintBg: [number, number, number] = [248, 250, 252];

  // Try official transparent homepage logo first, then fallback
  const logos =
    (await loadBrandLogos(payload.logoUrl || '/lovable-uploads/f3b6ce00-a0ff-4b44-bbdb-ab5640339741.png')) ||
    (await loadBrandLogos('/college-study-hub-logo.png'));

  // 1. Subtle centered watermark logo behind content
  if (logos?.watermarkDataUrl) {
    const wmW = 112;
    const wmH = wmW / logos.aspect;
    doc.addImage(logos.watermarkDataUrl, 'PNG', (pageW - wmW) / 2, (pageH - wmH) / 2 - 4, wmW, wmH);
  }

  // 2. Crisp Institutional Header Banner (flat sharp edges, logo seamlessly merged on left & right, NO top timestamp)
  doc.setFillColor(...navy);
  doc.rect(0, 0, pageW, 29, 'F');
  doc.setFillColor(...royal);
  doc.rect(0, 29, pageW, 1.5, 'F');

  let titleStartX = marginX;
  if (logos?.headerDataUrl) {
    // Small merged emblem on top-left
    const leftH = 16;
    const leftW = leftH * logos.aspect;
    doc.addImage(logos.headerDataUrl, 'PNG', marginX - 1, 6.2, leftW, leftH);
    titleStartX = marginX + leftW + 2.5;

    // Prominent crisp merged brand logo on top-right (replaces timestamp)
    const rightH = 20;
    const rightW = rightH * logos.aspect;
    doc.addImage(logos.headerDataUrl, 'PNG', pageW - marginX - rightW + 1, 4.5, rightW, rightH);
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14.5);
  doc.text('COLLEGE STUDY HUB', titleStartX, 12.2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(186, 230, 253);
  doc.text('ACADEMIC PERFORMANCE & CGPA EVALUATION REPORT', titleStartX, 17.8);

  if (payload.studentName) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(255, 255, 255);
    doc.text(`Student: ${payload.studentName}`, titleStartX, 23.6);
  }

  let cursorY = 35;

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
  const boxH = 35;
  if (cursorY + boxH > pageH - 25) {
    cursorY = pageH - 25 - boxH;
  }

  doc.setDrawColor(...navy);
  doc.setLineWidth(0.5);
  doc.setFillColor(241, 245, 249);
  doc.rect(marginX, cursorY, contentW, boxH, 'FD');

  doc.setFillColor(...navy);
  doc.rect(marginX, cursorY, contentW, 7.2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('FINAL RESULT SUMMARY & CLASSIFICATION', marginX + 4, cursorY + 4.9);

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
      doc.line(mx, cursorY + 7.2, mx, cursorY + 24.5);
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(...slateMuted);
    doc.text(m.label, mx + mW / 2, cursorY + 12.8, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(m.accent ? 15.5 : 12.5);
    doc.setTextColor(...(m.accent ? royal : navy));
    doc.text(m.value, mx + mW / 2, cursorY + 20.8, { align: 'center' });
  });

  doc.setDrawColor(...borderGray);
  doc.line(marginX, cursorY + 24.5, marginX + contentW, cursorY + 24.5);
  doc.setFillColor(255, 255, 255);
  doc.rect(marginX + 0.3, cursorY + 24.7, contentW - 0.6, 10, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...navy);
  const promoText =
    !payload.isPercentageSystem && payload.currentYGPA != null
      ? `  •  ${payload.currentYGPA >= 4.0 ? 'Promoted (YGPA ≥ 4.000)' : 'Below Promotion Threshold (YGPA < 4.000)'}`
      : '';
  doc.text(`Remark / Division: ${payload.division}${promoText}`, marginX + 4, cursorY + 31);

  if (!payload.isPercentageSystem && payload.totalCredits > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...slateMuted);
    doc.text(`Total Credits Counted: ${payload.totalCredits}`, pageW - marginX - 4, cursorY + 31, { align: 'right' });
  }

  // 7. Polished Institutional Bottom Footer (ONLY timestamp on page, clickable styled link pill)
  const nowStr = new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const footerTop = pageH - 18;
  doc.setFillColor(...navy);
  doc.rect(0, footerTop, pageW, 18, 'F');
  doc.setFillColor(...sky);
  doc.rect(0, footerTop, pageW, 0.9, 'F');

  // Left: label + clickable styled badge link
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(203, 213, 225);
  const prefix = 'Generated from';
  doc.text(prefix, marginX, footerTop + 8.5);
  const prefixW = doc.getTextWidth(prefix);

  const linkLabel = 'college-study.netlify.app';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  const pillX = marginX + prefixW + 2.5;
  const pillW = doc.getTextWidth(linkLabel) + 6;
  const pillY = footerTop + 4.2;
  const pillH = 6.2;

  doc.setFillColor(...royal);
  doc.rect(pillX, pillY, pillW, pillH, 'F');
  doc.setTextColor(255, 255, 255);
  doc.textWithLink(linkLabel, pillX + 3, footerTop + 8.5, {
    url: 'https://college-study.netlify.app',
  });

  // Right: crisp generation date & time (ONLY place timestamp appears!)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(226, 232, 240);
  doc.text(`Generated on: ${nowStr}`, pageW - marginX, footerTop + 8.5, { align: 'right' });

  // Bottom micro disclaimer
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.4);
  doc.setTextColor(148, 163, 184);
  doc.text(
    'Self-calculated academic estimate for reference purposes only • Not an official university marksheet',
    pageW / 2,
    footerTop + 14.3,
    { align: 'center' }
  );

  // Clean filename: e.g. B_Tech_CSE_Sem7_CGPA.pdf
  const courseShort = formatCleanCourseShort(payload.courseId, payload.courseName);
  const cleanBranch = (payload.branch || '')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const modeTag = payload.isPercentageSystem ? 'Percentage' : 'CGPA';
  const parts = [courseShort, cleanBranch, `Sem${payload.currentSemester}`, modeTag].filter(Boolean);
  const fileName = `${parts.join('_')}.pdf`;

  doc.save(fileName);
}
