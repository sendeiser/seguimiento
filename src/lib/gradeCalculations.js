import { getCriteriaType } from "./pedagogicalReportEngine.js";

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * Parsea una calificación numérica válida.
 * Ignora null, undefined y strings vacíos ("—"), pero conserva 0 o "0" explícito.
 */
export function parseValidScore(rawScore) {
  if (rawScore === null || rawScore === undefined) return null;
  if (typeof rawScore === "string" && rawScore.trim() === "") return null;
  const num = Number(rawScore);
  return Number.isFinite(num) ? num : null;
}

/**
 * Normaliza cualquier nota a escala 0-10 según su puntaje máximo.
 */
export function normalizeCriterionScore(score, maxScore = 10) {
  const validScore = parseValidScore(score);
  if (validScore === null) return null;
  const max = Number(maxScore) > 0 ? Number(maxScore) : 10;
  return (validScore / max) * 10;
}

/**
 * Formatea un promedio numérico en escala 0-10 (ej. "8.5") o "—" si no hay notas.
 */
export function formatAverageScore(avg, decimals = 1) {
  if (avg === null || avg === undefined || !Number.isFinite(Number(avg))) {
    return "—";
  }
  return Number(avg).toFixed(decimals);
}

/**
 * Calcula los 3 sub-promedios separados (Clases, Trabajos Prácticos, Exámenes)
 * en escala 0-10 y el Promedio General como promedio equitativo de las categorías activas.
 *
 * @param {Array} criteria - Lista de criterios ({ id, name, max_score, type? })
 * @param {Function} getScoreFn - Función (criterion) => rawScore
 */
export function calculateCategoryAverages(criteria = [], getScoreFn = (c) => c?.score) {
  const buckets = {
    class: { normScores: [], totalCount: 0, gradedCount: 0, rawSum: 0, rawMax: 0 },
    assignment: { normScores: [], totalCount: 0, gradedCount: 0, rawSum: 0, rawMax: 0 },
    exam: { normScores: [], totalCount: 0, gradedCount: 0, rawSum: 0, rawMax: 0 },
  };

  let rawScoreSum = 0;
  let rawMaxSum = 0;

  (criteria || []).forEach((crit) => {
    if (!crit) return;
    const rawType = crit.type || getCriteriaType(crit.name);
    const type = buckets[rawType] ? rawType : "class";
    const bucket = buckets[type];
    bucket.totalCount += 1;

    const rawVal = getScoreFn(crit);
    const validScore = parseValidScore(rawVal);
    if (validScore !== null) {
      const max = Number(crit.max_score) > 0 ? Number(crit.max_score) : 10;
      const norm10 = (validScore / max) * 10;
      bucket.normScores.push(norm10);
      bucket.gradedCount += 1;
      bucket.rawSum += validScore;
      bucket.rawMax += max;
      rawScoreSum += validScore;
      rawMaxSum += max;
    }
  });

  const meanOrNull = (arr) =>
    arr.length > 0 ? round2(arr.reduce((acc, v) => acc + v, 0) / arr.length) : null;

  const classAvg = meanOrNull(buckets.class.normScores);
  const tpAvg = meanOrNull(buckets.assignment.normScores);
  const examAvg = meanOrNull(buckets.exam.normScores);

  const activeCategoryAverages = [classAvg, tpAvg, examAvg].filter((v) => v !== null);
  const overallAvg =
    activeCategoryAverages.length > 0
      ? round2(
          activeCategoryAverages.reduce((acc, v) => acc + v, 0) /
            activeCategoryAverages.length
        )
      : null;

  const overallPct = overallAvg !== null ? Math.round(overallAvg * 10) : null;
  const totalGradedCount =
    buckets.class.gradedCount + buckets.assignment.gradedCount + buckets.exam.gradedCount;

  return {
    classAvg,
    tpAvg,
    examAvg,
    overallAvg,
    overallPct,
    activeCategoriesCount: activeCategoryAverages.length,
    totalGradedCount,
    totalCriteriaCount: (criteria || []).length,
    classGradedCount: buckets.class.gradedCount,
    classTotalCount: buckets.class.totalCount,
    tpGradedCount: buckets.assignment.gradedCount,
    tpTotalCount: buckets.assignment.totalCount,
    examGradedCount: buckets.exam.gradedCount,
    examTotalCount: buckets.exam.totalCount,
    rawScoreSum: round2(rawScoreSum),
    rawMaxSum: round2(rawMaxSum),
  };
}

/**
 * Resume la asistencia de una lista de sesiones.
 */
export function calculateAttendanceSummary(sessions = [], getAttendanceFn = (s) => s?.attendance) {
  const totalSessions = (sessions || []).length;
  if (totalSessions === 0) {
    return {
      totalSessions: 0,
      presentCount: 0,
      absentCount: 0,
      justifiedCount: 0,
      lateCount: 0,
      attendancePct: 100,
    };
  }

  let presentCount = 0;
  let absentCount = 0;
  let justifiedCount = 0;
  let lateCount = 0;

  sessions.forEach((s) => {
    const rec = getAttendanceFn(s);
    if (rec === undefined || rec === null) {
      presentCount += 1;
      return;
    }
    if (typeof rec === "boolean") {
      if (rec) presentCount += 1;
      else absentCount += 1;
      return;
    }
    if (typeof rec === "string") {
      if (rec === "absent") absentCount += 1;
      else if (rec === "justified") {
        justifiedCount += 1;
        presentCount += 1;
      } else if (rec === "late") {
        lateCount += 1;
        presentCount += 1;
      } else {
        presentCount += 1;
      }
      return;
    }
    if (typeof rec === "object") {
      if (rec.status === "justified") {
        justifiedCount += 1;
        presentCount += 1;
      } else if (rec.is_present === false || rec.status === "absent") {
        absentCount += 1;
      } else if (rec.status === "late") {
        lateCount += 1;
        presentCount += 1;
      } else {
        presentCount += 1;
      }
    }
  });

  const attendancePct = Math.round((presentCount / totalSessions) * 100);
  return {
    totalSessions,
    presentCount,
    absentCount,
    justifiedCount,
    lateCount,
    attendancePct,
  };
}

/**
 * Calcula el resumen completo por período (1º Cuatrimestre, 2º Cuatrimestre y Anual)
 * de un estudiante sobre un arreglo de sesiones con sus criterios.
 */
export function calculateStudentPeriodSummary(
  sessions = [],
  getScoreFn = (c) => c?.score,
  getAttendanceFn = (s) => s?.attendance
) {
  const c1Sessions = (sessions || []).filter((s) => (Number(s.cuatrimestre) || 1) === 1);
  const c2Sessions = (sessions || []).filter((s) => Number(s.cuatrimestre) === 2);

  const flattenCriteria = (sessList) =>
    sessList.flatMap((s) =>
      (s.criteria || []).map((c) => ({
        ...c,
        sessionId: s.id,
        sessionDate: s.date,
        cuatrimestre: Number(s.cuatrimestre) || 1,
        type: c.type || getCriteriaType(c.name),
      }))
    );

  const c1Grades = calculateCategoryAverages(flattenCriteria(c1Sessions), getScoreFn);
  const c2Grades = calculateCategoryAverages(flattenCriteria(c2Sessions), getScoreFn);
  const allYearGrades = calculateCategoryAverages(flattenCriteria(sessions || []), getScoreFn);

  const c1Att = calculateAttendanceSummary(c1Sessions, getAttendanceFn);
  const c2Att = calculateAttendanceSummary(c2Sessions, getAttendanceFn);
  const annualAtt = calculateAttendanceSummary(sessions || [], getAttendanceFn);

  let annualOverallAvg = null;
  if (c1Grades.overallAvg !== null && c2Grades.overallAvg !== null) {
    annualOverallAvg = round2((c1Grades.overallAvg + c2Grades.overallAvg) / 2);
  } else if (c1Grades.overallAvg !== null) {
    annualOverallAvg = c1Grades.overallAvg;
  } else if (c2Grades.overallAvg !== null) {
    annualOverallAvg = c2Grades.overallAvg;
  }

  return {
    c1: { ...c1Grades, ...c1Att },
    c2: { ...c2Grades, ...c2Att },
    annual: {
      ...allYearGrades,
      ...annualAtt,
      overallAvg: annualOverallAvg,
      overallPct: annualOverallAvg !== null ? Math.round(annualOverallAvg * 10) : null,
    },
  };
}
