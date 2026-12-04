import test from "node:test";
import assert from "node:assert/strict";
import {
  buildAcademicClosingPDF,
  buildDetailedGradesMatrixPDF,
  buildStudentReportPDF,
  buildTutorReportPDF,
} from "../src/lib/pdfReportGenerator.js";

test("buildAcademicClosingPDF generates a valid formal PDF document with 3 category averages and closing status", () => {
  const doc = buildAcademicClosingPDF({
    className: "Matemática 1ro ETA",
    teacherName: "Prof. Martín Gómez",
    students: [
      {
        dni: "45123456",
        name: "García, Victoria",
        annualBreakdown: { classAvg: 8.4, tpAvg: 9.0, examAvg: 7.5 },
        avg1: 8.2,
        att1Pct: 95,
        avg2: 8.4,
        att2Pct: 92,
        finalAvg: 8.3,
        finalAttPct: 94,
        statusObj: { label: "Promocionado", status: "promocionado" },
      },
      {
        dni: "45999888",
        name: "Pérez, Lucas",
        annualBreakdown: { classAvg: 6.0, tpAvg: null, examAvg: 3.5 },
        avg1: 4.8,
        att1Pct: 70,
        avg2: null,
        att2Pct: 100,
        finalAvg: 4.8,
        finalAttPct: 70,
        statusObj: { label: "Regular / Aprobado", status: "aprobado" },
      },
    ],
    summaryMetrics: {
      avgGrade: "6.6",
      avgAtt: 82,
      promoCount: 1,
      regulCount: 1,
      recupCount: 0,
    },
  });

  const output = doc.output("datauristring");
  assert.ok(output.startsWith("data:application/pdf;"));
  const rawPdf = doc.output();
  assert.ok(rawPdf.startsWith("%PDF-1."));
  assert.ok(rawPdf.length > 1500);
});

test("buildDetailedGradesMatrixPDF chunks wide criteria sets cleanly across landscape pages", () => {
  // 16 criteria should split into 2 readable landscape table sections instead of squishing
  const criteria = Array.from({ length: 16 }, (_, i) => ({
    id: `c-${i}`,
    date: `2026-04-${String((i % 28) + 1).padStart(2, "0")}`,
    name: i % 5 === 0 ? `[Examen] Parcial ${i}` : i % 3 === 0 ? `[TP] Práctico ${i}` : `Clase ${i}`,
    cleanName: `Eval ${i}`,
    type: i % 5 === 0 ? "exam" : i % 3 === 0 ? "assignment" : "class",
    max_score: 10,
  }));

  const students = [
    {
      csId: "st-1",
      dni: "45123456",
      name: "García, Victoria",
      classAvg: 8.5,
      tpAvg: 8.0,
      examAvg: 9.0,
      matrixTotalAvg: 8.5,
    },
  ];
  const gradeLookup = Object.fromEntries(criteria.map((c) => [`st-1_${c.id}`, { score: 8 }]));

  const doc = buildDetailedGradesMatrixPDF({
    className: "Matemática 1ro ETA",
    students,
    criteria,
    gradeLookup,
    periodLabel: "Año Completo",
    categoryLabel: "Todas las Categorías",
  });

  const rawPdf = doc.output();
  assert.ok(rawPdf.startsWith("%PDF-1."));
  assert.ok(doc.getNumberOfPages() >= 2, "Wide matrices with 16 criteria should paginate into readable sheets");
});

test("buildStudentReportPDF generates formal individual student report with observations and signatures", () => {
  const doc = buildStudentReportPDF({
    studentName: "García, Victoria",
    dni: "45123456",
    className: "Matemática 1ro ETA",
    criteriaScores: [
      { id: "1", name: "Participación", max_score: 10, score: 9 },
      { id: "2", name: "[TP] Fracciones", max_score: 10, score: 8 },
      { id: "3", name: "[Examen] Parcial 1", max_score: 10, score: 7.5 },
    ],
    categoryAverages: {
      classAvg: 9.0,
      tpAvg: 8.0,
      examAvg: 7.5,
      overallAvg: 8.17,
      overallPct: 82,
      classGradedCount: 1,
      tpGradedCount: 1,
      examGradedCount: 1,
    },
    attendanceLabel: "Presente",
    observation: "Excelente desempeño general y constancia en la entrega de trabajos prácticos.",
  });

  const rawPdf = doc.output();
  assert.ok(rawPdf.startsWith("%PDF-1."));
  assert.ok(rawPdf.length > 1500);
});

test("buildTutorReportPDF generates formal family bulletin PDF", () => {
  const doc = buildTutorReportPDF({
    reportData: {
      student: { name: "García, Victoria", dni: "45123456" },
      classes: [{ name: "Matemática 1ro ETA", teacher_name: "Prof. Martín Gómez" }],
      attendancePct: 92,
      attendanceStats: { present: 23, total: 25 },
    },
    c1Stats: { overallAvg: 8.2 },
    c2Stats: { overallAvg: 8.5 },
    activeStats: { classAvg: 8.4, tpAvg: 8.0, examAvg: 8.6, overallAvg: 8.33 },
    overallAvg10: 8.35,
    overallStatusLabel: "Sobresaliente",
    filteredGrades: [
      {
        criteria_name: "[Examen] Integrador",
        class_name: "Matemática 1ro ETA",
        session_date: "2026-06-15",
        cuatrimestre: 1,
        score: 9,
        max_score: 10,
      },
    ],
    filterCuatrimestre: 0,
  });

  const rawPdf = doc.output();
  assert.ok(rawPdf.startsWith("%PDF-1."));
  assert.ok(rawPdf.length > 1500);
});
