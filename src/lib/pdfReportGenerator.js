import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  getCriteriaType,
  getCriteriaCleanName,
} from "./pedagogicalReportEngine.js";
import {
  formatAverageScore,
  normalizeCriterionScore,
} from "./gradeCalculations.js";

const COLORS = {
  ink: [20, 23, 31],
  navy: [30, 58, 138],
  slate: [71, 80, 99],
  muted: [110, 118, 135],
  border: [203, 213, 225],
  tint: [244, 246, 249],
  indigoTint: [238, 242, 255],
  white: [255, 255, 255],
  green: [6, 95, 70],
  greenBg: [236, 253, 245],
  amber: [146, 64, 14],
  amberBg: [255, 251, 235],
  red: [153, 27, 27],
  redBg: [254, 242, 242],
};

function sanitizeFileName(raw = "Documento") {
  return String(raw)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60) || "Documento";
}

function formatDateFormal(dateInput = new Date()) {
  const d = dateInput instanceof Date ? dateInput : new Date(String(dateInput).includes("T") ? dateInput : `${dateInput}T12:00:00`);
  if (Number.isNaN(d.getTime())) return String(dateInput || "—");
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function formatShortDate(dateStr = "") {
  if (!dateStr || dateStr === "—") return "—";
  const parts = String(dateStr).split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}`;
  }
  return String(dateStr);
}

function getFormalTypeTag(type) {
  if (type === "exam") return "Examen";
  if (type === "assignment") return "TP";
  return "Clase";
}

function drawInstitutionalHeader(doc, { documentType, title, subtitle, schoolYear }) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const year = schoolYear || new Date().getFullYear();

  // Top formal navy accent bar
  doc.setFillColor(...COLORS.ink);
  doc.rect(0, 0, pageWidth, 4, "F");

  // Left: Institutional identity
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.navy);
  doc.text("NOTYX EDU  |  REGISTRO ACADÉMICO OFICIAL", margin, 12);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(...COLORS.ink);
  doc.text(title.toUpperCase(), margin, 19);

  if (subtitle) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...COLORS.slate);
    doc.text(subtitle, margin, 24.5);
  }

  // Right: Document reference block
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.ink);
  doc.text(documentType.toUpperCase(), pageWidth - margin, 12, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.slate);
  doc.text(`Ciclo Lectivo ${year}`, pageWidth - margin, 17.5, { align: "right" });
  doc.text(`Fecha de emisión: ${formatDateFormal(new Date())}`, pageWidth - margin, 22.5, { align: "right" });

  // Formal double horizontal rule
  const ruleY = 28;
  doc.setDrawColor(...COLORS.ink);
  doc.setLineWidth(0.6);
  doc.line(margin, ruleY, pageWidth - margin, ruleY);
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.25);
  doc.line(margin, ruleY + 1.2, pageWidth - margin, ruleY + 1.2);

  return ruleY + 5;
}

function drawMetadataGrid(doc, startY, items = []) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const cols = Math.min(items.length, 4);
  const colWidth = contentWidth / cols;
  const boxHeight = 14;

  doc.setFillColor(...COLORS.tint);
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.3);
  doc.rect(margin, startY, contentWidth, boxHeight, "FD");

  items.slice(0, cols).forEach((item, idx) => {
    const x = margin + idx * colWidth;
    if (idx > 0) {
      doc.setDrawColor(...COLORS.border);
      doc.line(x, startY, x, startY + boxHeight);
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.8);
    doc.setTextColor(...COLORS.muted);
    doc.text(String(item.label || "").toUpperCase(), x + 3, startY + 4.8);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...(item.color || COLORS.ink));
    const maxW = colWidth - 6;
    const valStr = doc.splitTextToSize(String(item.value ?? "—"), maxW)[0] || "—";
    doc.text(valStr, x + 3, startY + 10.6);
  });

  return startY + boxHeight + 5;
}

function drawSignaturesBlock(doc, startY, labels = []) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const neededHeight = 32;

  let y = startY;
  if (y + neededHeight > pageHeight - 16) {
    doc.addPage();
    y = 26;
  }

  // Academic scale formal note
  doc.setFont("helvetica", "italic");
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.muted);
  doc.text(
    "Escala numérica de 0 a 10. El promedio general surge del promedio equitativo entre categorías evaluadas (Clases, Trabajos Prácticos y Exámenes).",
    margin,
    y
  );

  const lineY = y + 18;
  const count = labels.length;
  const contentWidth = pageWidth - margin * 2;
  const gap = 14;
  const slotWidth = (contentWidth - gap * (count - 1)) / count;

  labels.forEach((label, idx) => {
    const x1 = margin + idx * (slotWidth + gap);
    const x2 = x1 + slotWidth;
    doc.setDrawColor(...COLORS.slate);
    doc.setLineWidth(0.35);
    doc.line(x1, lineY, x2, lineY);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.ink);
    doc.text(label, (x1 + x2) / 2, lineY + 4.5, { align: "center" });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.8);
    doc.setTextColor(...COLORS.muted);
    doc.text("Firma y aclaración", (x1 + x2) / 2, lineY + 8, { align: "center" });
  });
}

function applyFormalFooters(doc, footerLeft = "Documento oficial emitido mediante Notyx Edu") {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.25);
    doc.line(margin, pageHeight - 11, pageWidth - margin, pageHeight - 11);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.2);
    doc.setTextColor(...COLORS.muted);
    doc.text(footerLeft, margin, pageHeight - 6.5);
    doc.text(`Página ${i} de ${totalPages}`, pageWidth - margin, pageHeight - 6.5, { align: "right" });
  }
}

function getStatusColor(statusStr = "") {
  const lower = String(statusStr).toLowerCase();
  if (
    lower.includes("promocion") ||
    lower.includes("sobresal") ||
    lower.includes("excelente") ||
    lower.includes("destacado")
  ) {
    return COLORS.green;
  }
  if (lower.includes("regular") || lower.includes("aprobad") || lower.includes("bueno")) {
    return COLORS.amber;
  }
  return COLORS.red;
}

/**
 * 1. ACTA OFICIAL DE CIERRE ACADEMICO (A4 Vertical)
 */
export function buildAcademicClosingPDF({
  className = "Curso",
  teacherName = "",
  schoolYear = new Date().getFullYear(),
  students = [],
  summaryMetrics = {},
}) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const margin = 14;

  let cursorY = drawInstitutionalHeader(doc, {
    documentType: "Acta de Cierre",
    title: "Acta Oficial de Calificaciones",
    subtitle: teacherName
      ? `Espacio Curricular: ${className}  |  Docente: ${teacherName}`
      : `Espacio Curricular: ${className}`,
    schoolYear,
  });

  cursorY = drawMetadataGrid(doc, cursorY, [
    { label: "Total Estudiantes", value: `${students.length} inscriptos` },
    { label: "Promedio General Curso", value: `${summaryMetrics.avgGrade ?? "—"} / 10`, color: COLORS.navy },
    { label: "Asistencia Media", value: `${summaryMetrics.avgAtt ?? 0}%`, color: COLORS.green },
    {
      label: "Dictámenes",
      value: `${summaryMetrics.promoCount ?? 0} Prom. / ${summaryMetrics.regulCount ?? 0} Reg. / ${summaryMetrics.recupCount ?? 0} Rec.`,
    },
  ]);

  const head = [
    [
      "N°",
      "DNI",
      "Apellido y Nombre",
      "Clases",
      "TPs",
      "Exám.",
      "1°C",
      "2°C",
      "Final",
      "Asist.",
      "Condición",
    ],
  ];

  const body = students.map((item, idx) => [
    String(idx + 1),
    item.dni || "—",
    item.name || "Sin nombre",
    formatAverageScore(item.annualBreakdown?.classAvg),
    formatAverageScore(item.annualBreakdown?.tpAvg),
    formatAverageScore(item.annualBreakdown?.examAvg),
    formatAverageScore(item.avg1),
    formatAverageScore(item.avg2),
    formatAverageScore(item.finalAvg),
    `${item.finalAttPct ?? 0}%`,
    item.statusObj?.label || item.status || "Regular",
  ]);

  autoTable(doc, {
    startY: cursorY,
    margin: { left: margin, right: margin, bottom: 18 },
    head,
    body,
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 7.8,
      cellPadding: 2.2,
      textColor: COLORS.ink,
      lineColor: COLORS.border,
      lineWidth: 0.2,
      valign: "middle",
    },
    headStyles: {
      fillColor: COLORS.ink,
      textColor: COLORS.white,
      fontStyle: "bold",
      halign: "center",
      fontSize: 7.4,
    },
    alternateRowStyles: {
      fillColor: [250, 250, 252],
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 8 },
      1: { halign: "center", cellWidth: 19 },
      2: { halign: "left", cellWidth: 38, fontStyle: "bold" },
      3: { halign: "center", cellWidth: 14 },
      4: { halign: "center", cellWidth: 12 },
      5: { halign: "center", cellWidth: 14 },
      6: { halign: "center", cellWidth: 12 },
      7: { halign: "center", cellWidth: 12 },
      8: { halign: "center", cellWidth: 13, fontStyle: "bold", fillColor: COLORS.indigoTint, textColor: COLORS.navy },
      9: { halign: "center", cellWidth: 13 },
      10: { halign: "center", fontStyle: "bold" },
    },
    didParseCell(data) {
      if (data.section === "body" && data.column.index === 10) {
        data.cell.styles.textColor = getStatusColor(data.cell.raw);
      }
    },
  });

  const finalY = (doc.lastAutoTable?.finalY || cursorY + 30) + 8;
  drawSignaturesBlock(doc, finalY, [
    "Docente a Cargo",
    "Dirección / Secretaría Académica",
  ]);
  applyFormalFooters(doc, `Acta Oficial de Calificaciones  |  ${className}`);

  return doc;
}

export function exportAcademicClosingPDF(params) {
  const doc = buildAcademicClosingPDF(params);
  doc.save(`Acta_Cierre_${sanitizeFileName(params?.className || "Curso")}.pdf`);
}

/**
 * 2. PLANILLA / SABANA DETALLADA DE CALIFICACIONES (A4 Horizontal / Landscape)
 * Pagina automaticamente de a 9 evaluaciones por hoja para mantener legibilidad formal.
 */
export function buildDetailedGradesMatrixPDF({
  className = "Curso",
  teacherName = "",
  schoolYear = new Date().getFullYear(),
  students = [],
  criteria = [],
  gradeLookup = {},
  periodLabel = "Año Completo",
  categoryLabel = "Todas las Categorias",
}) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const margin = 14;
  const CHUNK_SIZE = 9;

  const chunks = [];
  if (criteria.length === 0) {
    chunks.push([]);
  } else {
    for (let i = 0; i < criteria.length; i += CHUNK_SIZE) {
      chunks.push(criteria.slice(i, i + CHUNK_SIZE));
    }
  }

  chunks.forEach((chunkCriteria, chunkIdx) => {
    if (chunkIdx > 0) doc.addPage();

    const sectionTag =
      chunks.length > 1
        ? `Planilla ${chunkIdx + 1} de ${chunks.length}`
        : "Planilla Integral";

    let cursorY = drawInstitutionalHeader(doc, {
      documentType: sectionTag,
      title: "Sábana Detallada de Calificaciones",
      subtitle: `${className}${teacherName ? `  |  Docente: ${teacherName}` : ""}  |  Período: ${periodLabel}  |  Filtro: ${categoryLabel}`,
      schoolYear,
    });

    const showAverages = chunkIdx === chunks.length - 1;
    const headRow = [
      "N°",
      "Estudiante",
      ...chunkCriteria.map((c) => {
        const datePart = formatShortDate(c.date);
        const tag = getFormalTypeTag(c.type || getCriteriaType(c.name));
        const clean = (c.cleanName || getCriteriaCleanName(c.name) || c.name || "Eval").slice(0, 18);
        return `${datePart}\n[${tag}] ${clean}\n(Máx ${c.max_score || 10})`;
      }),
      ...(showAverages ? ["Prom.\nClases", "Prom.\nTPs", "Prom.\nExám.", "Prom.\nGeneral"] : []),
    ];

    const body = students.map((st, idx) => {
      const csId = st.csId || st.id;
      const cells = chunkCriteria.map((c) => {
        const g = gradeLookup[`${csId}_${c.id}`];
        if (g && g.score !== undefined && g.score !== null && g.score !== "") {
          return String(g.score);
        }
        return "—";
      });
      return [
        String(idx + 1),
        st.name || "Sin nombre",
        ...cells,
        ...(showAverages
          ? [
              formatAverageScore(st.classAvg),
              formatAverageScore(st.tpAvg),
              formatAverageScore(st.examAvg),
              formatAverageScore(st.matrixTotalAvg ?? st.finalAvg),
            ]
          : []),
      ];
    });

    const avgStartIdx = 2 + chunkCriteria.length;
    const columnStyles = {
      0: { halign: "center", cellWidth: 8 },
      1: { halign: "left", cellWidth: 44, fontStyle: "bold" },
    };
    chunkCriteria.forEach((_, idx) => {
      columnStyles[2 + idx] = { halign: "center" };
    });
    if (showAverages) {
      columnStyles[avgStartIdx] = { halign: "center", cellWidth: 16, fontStyle: "bold", fillColor: COLORS.tint };
      columnStyles[avgStartIdx + 1] = { halign: "center", cellWidth: 15, fontStyle: "bold", fillColor: COLORS.greenBg, textColor: COLORS.green };
      columnStyles[avgStartIdx + 2] = { halign: "center", cellWidth: 16, fontStyle: "bold", fillColor: COLORS.indigoTint, textColor: COLORS.navy };
      columnStyles[avgStartIdx + 3] = { halign: "center", cellWidth: 17, fontStyle: "bold", fillColor: COLORS.indigoTint, textColor: COLORS.ink };
    }

    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin, bottom: 18 },
      head: [headRow],
      body,
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: 7.4,
        cellPadding: 2,
        textColor: COLORS.ink,
        lineColor: COLORS.border,
        lineWidth: 0.2,
        valign: "middle",
      },
      headStyles: {
        fillColor: COLORS.ink,
        textColor: COLORS.white,
        fontStyle: "bold",
        halign: "center",
        fontSize: 6.6,
      },
      alternateRowStyles: {
        fillColor: [250, 250, 252],
      },
      columnStyles,
    });
  });

  const finalY = (doc.lastAutoTable?.finalY || 140) + 8;
  drawSignaturesBlock(doc, finalY, [
    "Docente a Cargo",
    "Dirección / Coordinación Pedagógica",
  ]);
  applyFormalFooters(doc, `Sábana Oficial de Calificaciones  |  ${className}  |  ${periodLabel}`);

  return doc;
}

export function exportDetailedGradesMatrixPDF(params) {
  const doc = buildDetailedGradesMatrixPDF(params);
  doc.save(`Sabana_Calificaciones_${sanitizeFileName(params?.className || "Curso")}.pdf`);
}

/**
 * 3. BOLETIN FORMAL E INFORME INDIVIDUAL DEL ESTUDIANTE (A4 Vertical)
 */
export function buildStudentReportPDF({
  studentName = "Estudiante",
  dni = "No registrado",
  className = "Materia",
  teacherName = "",
  schoolYear = new Date().getFullYear(),
  criteriaScores = [],
  categoryAverages = {},
  attendanceLabel = "Presente",
  observation = "",
}) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const margin = 14;
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - margin * 2;

  let cursorY = drawInstitutionalHeader(doc, {
    documentType: "Boletín Individual",
    title: "Informe Académico y Boletín de Notas",
    subtitle: teacherName
      ? `Espacio Curricular: ${className}  |  Docente: ${teacherName}`
      : `Espacio Curricular: ${className}`,
    schoolYear,
  });

  // Student Identification Box
  cursorY = drawMetadataGrid(doc, cursorY, [
    { label: "Estudiante", value: studentName },
    { label: "Documento (DNI)", value: dni || "No registrado" },
    { label: "Asistencia", value: attendanceLabel },
    {
      label: "Promedio General",
      value:
        categoryAverages.overallAvg !== null && categoryAverages.overallAvg !== undefined
          ? `${formatAverageScore(categoryAverages.overallAvg)} / 10 (${categoryAverages.overallPct ?? 0}%)`
          : "Sin calificar",
      color: COLORS.navy,
    },
  ]);

  // 3 Category Summary Table
  autoTable(doc, {
    startY: cursorY,
    margin: { left: margin, right: margin },
    head: [["Prom. Clases", "Prom. Trabajos Prácticos", "Prom. Exámenes", "Promedio General"]],
    body: [
      [
        categoryAverages.classAvg !== null && categoryAverages.classAvg !== undefined
          ? `${formatAverageScore(categoryAverages.classAvg)} / 10 (${categoryAverages.classGradedCount ?? 0} eval.)`
          : "— (sin notas)",
        categoryAverages.tpAvg !== null && categoryAverages.tpAvg !== undefined
          ? `${formatAverageScore(categoryAverages.tpAvg)} / 10 (${categoryAverages.tpGradedCount ?? 0} TPs)`
          : "— (sin notas)",
        categoryAverages.examAvg !== null && categoryAverages.examAvg !== undefined
          ? `${formatAverageScore(categoryAverages.examAvg)} / 10 (${categoryAverages.examGradedCount ?? 0} exám.)`
          : "— (sin notas)",
        categoryAverages.overallAvg !== null && categoryAverages.overallAvg !== undefined
          ? `${formatAverageScore(categoryAverages.overallAvg)} / 10`
          : "—",
      ],
    ],
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 8.5,
      halign: "center",
      cellPadding: 3,
      lineColor: COLORS.border,
      lineWidth: 0.25,
    },
    headStyles: {
      fillColor: COLORS.navy,
      textColor: COLORS.white,
      fontStyle: "bold",
      fontSize: 7.5,
    },
    columnStyles: {
      3: { fontStyle: "bold", fillColor: COLORS.indigoTint, textColor: COLORS.navy },
    },
  });

  cursorY = (doc.lastAutoTable?.finalY || cursorY + 20) + 7;

  // Section heading: Detailed Criteria
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...COLORS.ink);
  doc.text("DETALLE DE CALIFICACIONES POR CRITERIO", margin, cursorY);
  cursorY += 3;

  const evalBody = criteriaScores.map((c) => {
    const type = c.type || getCriteriaType(c.name);
    const cleanName = getCriteriaCleanName(c.name) || c.name || "Evaluacion";
    const maxScore = Number(c.max_score || 10);
    const hasScore = c.score !== null && c.score !== undefined && c.score !== "";
    const norm10 = hasScore ? normalizeCriterionScore(c.score, maxScore) : null;
    const estado = !hasScore
      ? "Pendiente"
      : norm10 >= 7
      ? "Destacado / Aprobado"
      : norm10 >= 4
      ? "Regular"
      : "A Reforzar";

    return [
      getFormalTypeTag(type),
      cleanName,
      hasScore ? String(c.score) : "—",
      String(maxScore),
      norm10 !== null ? formatAverageScore(norm10) : "—",
      estado,
    ];
  });

  autoTable(doc, {
    startY: cursorY,
    margin: { left: margin, right: margin, bottom: 18 },
    head: [["Categoría", "Criterio / Evaluación", "Nota", "Máx.", "Escala 0-10", "Valoración"]],
    body: evalBody.length > 0 ? evalBody : [["—", "Sin criterios evaluativos registrados", "—", "—", "—", "—"]],
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 8.2,
      cellPadding: 2.5,
      textColor: COLORS.ink,
      lineColor: COLORS.border,
      lineWidth: 0.2,
      valign: "middle",
    },
    headStyles: {
      fillColor: COLORS.ink,
      textColor: COLORS.white,
      fontStyle: "bold",
      halign: "center",
      fontSize: 7.6,
    },
    alternateRowStyles: {
      fillColor: [250, 250, 252],
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 20, fontStyle: "bold" },
      1: { halign: "left" },
      2: { halign: "center", cellWidth: 16, fontStyle: "bold" },
      3: { halign: "center", cellWidth: 14 },
      4: { halign: "center", cellWidth: 22, fontStyle: "bold", textColor: COLORS.navy },
      5: { halign: "center", cellWidth: 34, fontStyle: "bold" },
    },
    didParseCell(data) {
      if (data.section === "body" && data.column.index === 5) {
        if (data.cell.raw === "Pendiente") {
          data.cell.styles.textColor = COLORS.muted;
        } else {
          data.cell.styles.textColor = getStatusColor(data.cell.raw);
        }
      }
    },
  });

  cursorY = (doc.lastAutoTable?.finalY || cursorY + 30) + 7;

  // Pedagogical Observation Formal Box
  const obsText = (observation || "").trim() || "Sin observaciones pedagógicas registradas para el período actual.";
  const splitObs = doc.splitTextToSize(obsText, contentWidth - 8);
  const obsBoxHeight = Math.max(18, splitObs.length * 4.6 + 10);

  if (cursorY + obsBoxHeight > doc.internal.pageSize.getHeight() - 42) {
    doc.addPage();
    cursorY = 20;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...COLORS.ink);
  doc.text("OBSERVACIONES E INFORME PEDAGÓGICO", margin, cursorY);
  cursorY += 3;

  doc.setFillColor(...COLORS.tint);
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.3);
  doc.rect(margin, cursorY, contentWidth, obsBoxHeight, "FD");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.8);
  doc.setTextColor(...COLORS.ink);
  doc.text(splitObs, margin + 4, cursorY + 6.5);

  cursorY += obsBoxHeight + 10;

  drawSignaturesBlock(doc, cursorY, [
    "Docente Responsable",
    "Dirección / Coordinación",
    "Notificación Familia / Tutor",
  ]);
  applyFormalFooters(doc, `Boletín Individual  |  ${studentName}  |  ${className}`);

  return doc;
}

export function exportStudentReportPDF(params) {
  const doc = buildStudentReportPDF(params);
  doc.save(
    `Boletin_${sanitizeFileName(params?.studentName || "Alumno")}_${sanitizeFileName(params?.className || "Materia")}.pdf`
  );
}

/**
 * 4. BOLETIN FORMAL PARA PORTAL DE FAMILIAS / TUTORES (A4 Vertical)
 */
export function buildTutorReportPDF({
  reportData = {},
  c1Stats = {},
  c2Stats = {},
  activeStats = {},
  overallAvg10 = null,
  overallStatusLabel = "Regular",
  filteredGrades = [],
  filterCuatrimestre = 0,
}) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const margin = 14;
  const studentName = reportData?.student?.name || "Estudiante";
  const dni = reportData?.student?.dni || "No registrado";
  const courseList = (reportData?.classes || []).map((c) => c.name).filter(Boolean).join(" / ") || "Consulta General";
  const periodText =
    filterCuatrimestre === 1
      ? "1° Cuatrimestre"
      : filterCuatrimestre === 2
      ? "2° Cuatrimestre"
      : "Ciclo Lectivo Completo";

  let cursorY = drawInstitutionalHeader(doc, {
    documentType: "Boletín Familias",
    title: "Boletín Escolar Oficial de Seguimiento",
    subtitle: `Materias: ${courseList}  |  Período: ${periodText}`,
  });

  cursorY = drawMetadataGrid(doc, cursorY, [
    { label: "Estudiante", value: studentName },
    { label: "Documento (DNI)", value: dni },
    {
      label: "Asistencia General",
      value: `${reportData?.attendancePct ?? 0}% (${reportData?.attendanceStats?.present ?? 0}/${reportData?.attendanceStats?.total ?? 0})`,
      color: COLORS.green,
    },
    {
      label: "Promedio General",
      value:
        overallAvg10 !== null
          ? `${formatAverageScore(overallAvg10)} / 10 (${overallStatusLabel})`
          : `${reportData?.overallAvg ?? 0}%`,
      color: COLORS.navy,
    },
  ]);

  // Period + Category synthesis table
  autoTable(doc, {
    startY: cursorY,
    margin: { left: margin, right: margin },
    head: [["1° Cuatrimestre", "2° Cuatrimestre", "Prom. Clases", "Prom. TPs", "Prom. Exámenes"]],
    body: [
      [
        c1Stats?.overallAvg !== null && c1Stats?.overallAvg !== undefined ? `${formatAverageScore(c1Stats.overallAvg)} / 10` : "—",
        c2Stats?.overallAvg !== null && c2Stats?.overallAvg !== undefined ? `${formatAverageScore(c2Stats.overallAvg)} / 10` : "—",
        activeStats?.classAvg !== null && activeStats?.classAvg !== undefined ? `${formatAverageScore(activeStats.classAvg)} / 10` : "—",
        activeStats?.tpAvg !== null && activeStats?.tpAvg !== undefined ? `${formatAverageScore(activeStats.tpAvg)} / 10` : "—",
        activeStats?.examAvg !== null && activeStats?.examAvg !== undefined ? `${formatAverageScore(activeStats.examAvg)} / 10` : "—",
      ],
    ],
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 8.5,
      halign: "center",
      cellPadding: 3,
      lineColor: COLORS.border,
      lineWidth: 0.25,
      fontStyle: "bold",
    },
    headStyles: {
      fillColor: COLORS.navy,
      textColor: COLORS.white,
      fontSize: 7.4,
    },
  });

  cursorY = (doc.lastAutoTable?.finalY || cursorY + 20) + 7;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...COLORS.ink);
  doc.text("REGISTRO ANALÍTICO DE EVALUACIONES", margin, cursorY);
  cursorY += 3;

  const gradeRows = filteredGrades.map((g) => {
    const type = getCriteriaType(g.criteria_name);
    const cleanName = getCriteriaCleanName(g.criteria_name) || g.criteria_name || "Evaluación";
    const norm10 = normalizeCriterionScore(g.score, g.max_score || 10);
    return [
      g.session_date ? formatDateFormal(g.session_date) : "—",
      `${g.cuatrimestre || 1}°C`,
      getFormalTypeTag(type),
      `${cleanName}${g.class_name ? `\n(${g.class_name})` : ""}`,
      `${g.score} / ${g.max_score || 10}`,
      formatAverageScore(norm10),
    ];
  });

  autoTable(doc, {
    startY: cursorY,
    margin: { left: margin, right: margin, bottom: 18 },
    head: [["Fecha", "Per.", "Tipo", "Evaluación / Materia", "Nota", "Base 10"]],
    body: gradeRows.length > 0 ? gradeRows : [["—", "—", "—", "Sin evaluaciones registradas en este período", "—", "—"]],
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 8,
      cellPadding: 2.3,
      textColor: COLORS.ink,
      lineColor: COLORS.border,
      lineWidth: 0.2,
      valign: "middle",
    },
    headStyles: {
      fillColor: COLORS.ink,
      textColor: COLORS.white,
      fontStyle: "bold",
      halign: "center",
      fontSize: 7.4,
    },
    alternateRowStyles: {
      fillColor: [250, 250, 252],
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 22 },
      1: { halign: "center", cellWidth: 12 },
      2: { halign: "center", cellWidth: 18, fontStyle: "bold" },
      3: { halign: "left" },
      4: { halign: "center", cellWidth: 20, fontStyle: "bold" },
      5: { halign: "center", cellWidth: 18, fontStyle: "bold", textColor: COLORS.navy },
    },
  });

  const finalY = (doc.lastAutoTable?.finalY || cursorY + 30) + 10;
  drawSignaturesBlock(doc, finalY, [
    "Docente / Institución",
    "Notificación Padre / Madre / Tutor",
  ]);
  applyFormalFooters(doc, `Boletín Escolar Oficial  |  ${studentName}  |  DNI ${dni}`);

  return doc;
}

export function exportTutorReportPDF(params) {
  const doc = buildTutorReportPDF(params);
  const name = params?.reportData?.student?.name || "Estudiante";
  doc.save(`Boletin_Oficial_${sanitizeFileName(name)}.pdf`);
}
