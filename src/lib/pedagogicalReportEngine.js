/**
 * Motor pedagógico de síntesis y evaluación académica para Notyx Edu
 */

export function calculateAcademicStatus(averageScore, attendancePercentage = 100) {
  const avg = Number(averageScore) || 0;
  const att = Number(attendancePercentage) || 0;

  if (avg >= 7 && att >= 75) {
    return {
      status: "promocionado",
      label: "Promocionado",
      description: "Aprobación directa con promedio destacado y asistencia regular",
      colorClass: "text-emerald-700 bg-emerald-50 border-emerald-200",
      badgeColor: "bg-emerald-600 text-white",
      dotColor: "bg-emerald-500",
    };
  }

  if (avg >= 4 && att >= 60) {
    return {
      status: "aprobado",
      label: "Regular / Aprobado",
      description: "Objetivos mínimos alcanzados; habilitado para instancias finales",
      colorClass: "text-amber-700 bg-amber-50 border-amber-200",
      badgeColor: "bg-amber-600 text-white",
      dotColor: "bg-amber-500",
    };
  }

  return {
    status: "recuperatorio",
    label: "Recuperatorio / Examen",
    description: "Requiere intensificación en período de diciembre/febrero",
    colorClass: "text-rose-700 bg-rose-50 border-rose-200",
    badgeColor: "bg-rose-600 text-white",
    dotColor: "bg-rose-500",
  };
}

export function generatePedagogicalFeedback({
  studentName = "El estudiante",
  criteriaScores = [],
  attendanceRate = 100,
  attStatus = "present",
  className = "",
}) {
  const validScores = criteriaScores.filter(
    (c) => c.score !== null && c.score !== undefined && String(c.score).trim() !== "" && !Number.isNaN(Number(c.score))
  );
  // Promedio equitativo por categoría activa en escala 0-100%
  const buckets = { class: [], assignment: [], exam: [] };
  validScores.forEach((c) => {
    const type = c.type || getCriteriaType(c.name);
    const max = Number(c.max_score) > 0 ? Number(c.max_score) : 10;
    const normPct = (Number(c.score) / max) * 100;
    if (buckets[type]) buckets[type].push(normPct);
    else buckets.class.push(normPct);
  });
  const activeBucketMeans = Object.values(buckets)
    .filter((arr) => arr.length > 0)
    .map((arr) => arr.reduce((a, b) => a + b, 0) / arr.length);
  const pct =
    activeBucketMeans.length > 0
      ? activeBucketMeans.reduce((a, b) => a + b, 0) / activeBucketMeans.length
      : 70;

  // 1. Diagnóstico general
  let apertura = "";
  if (pct >= 85) {
    apertura = `${studentName} ha demostrado un desempeño sobresaliente en ${className || "la materia"}, evidenciando compromiso constante y autonomía en las actividades escolares.`;
  } else if (pct >= 70) {
    apertura = `${studentName} presenta un buen desempeño general en ${className || "la materia"}, respondiendo favorablemente a los objetivos planteados con dedicación.`;
  } else if (pct >= 55) {
    apertura = `${studentName} se encuentra en proceso de afianzar los contenidos trabajados en ${className || "la materia"}, mostrando progresos paulatinos en el aula.`;
  } else {
    apertura = `Se observa que ${studentName} presenta dificultades en la asimilación de contenidos fundamentales, por lo que resulta prioritario fortalecer el trabajo diario.`;
  }

  // 2. Criterios destacados y aspectos a reforzar
  const fortalezas = validScores
    .filter((c) => Number(c.score) / Number(c.max_score || 10) >= 0.75)
    .map((c) => c.name.toLowerCase());

  const aMejorar = validScores
    .filter((c) => Number(c.score) / Number(c.max_score || 10) < 0.6)
    .map((c) => c.name.toLowerCase());

  let detalleCriterios = "";
  if (fortalezas.length > 0) {
    detalleCriterios += ` Destacó especialmente por su labor en ${fortalezas.join(", ")}.`;
  }
  if (aMejorar.length > 0) {
    detalleCriterios += ` Se recomienda poner especial énfasis y refuerzo en ${aMejorar.join(", ")}.`;
  }

  // 3. Regularidad de asistencia
  let detalleAsistencia = "";
  if (attendanceRate >= 90) {
    detalleAsistencia = ` Mantiene una asistencia ejemplar (${attendanceRate}%), lo cual favorece notablemente su continuidad académica.`;
  } else if (attendanceRate >= 75) {
    detalleAsistencia = ` Su nivel de asistencia es regular (${attendanceRate}%), sosteniendo el ritmo de trabajo del grupo.`;
  } else {
    detalleAsistencia = ` Se registra un porcentaje de asistencia crítico (${attendanceRate}%), motivo por el cual es indispensable regularizar la concurrencia a clase para no discontinuar el aprendizaje.`;
  }

  // 4. Recomendación pedagógica
  let cierre = "";
  if (pct >= 75 && attendanceRate >= 75) {
    cierre = " Felicitamos su dedicación e invitamos a continuar por este camino.";
  } else if (pct >= 55) {
    cierre = " Con mayor constancia en las entregas y repaso en casa logrará consolidar plenamente sus metas.";
  } else {
    cierre = " Sugerimos coordinar un espacio de apoyo pedagógico y mantener estrecha comunicación familia-escuela.";
  }

  return `${apertura}${detalleCriterios}${detalleAsistencia}${cierre}`.trim();
}

/**
 * Detecta y clasifica el tipo de criterio/evaluación:
 * 'exam' | 'assignment' | 'class'
 */
export function getCriteriaType(criteriaName = "") {
  if (!criteriaName) return "class";
  const lower = String(criteriaName).toLowerCase().trim();

  // 1. Etiquetas explícitas [Examen], [TP], [Clase] tienen máxima prioridad
  if (
    lower.startsWith("[examen]") ||
    lower.startsWith("[parcial]") ||
    lower.startsWith("[evaluacion]") ||
    lower.startsWith("[evaluación]")
  ) {
    return "exam";
  }
  if (
    lower.startsWith("[tp]") ||
    lower.startsWith("[practico]") ||
    lower.startsWith("[práctico]") ||
    lower.startsWith("[trabajo practico]") ||
    lower.startsWith("[trabajo práctico]")
  ) {
    return "assignment";
  }
  if (lower.startsWith("[clase]") || lower.startsWith("[diario]")) {
    return "class";
  }

  // 2. Trabajos prácticos (incluye TP1, TP 2, TP°3, TPN1, TP Evaluativo, Guía, Entrega, Proyecto, Informe, Laboratorio)
  if (
    /(\btp(?:\s*(?:n[°º]?|[°º])?\s*\d+|\d+)?\b|\btpn\d+\b|\btrabajo\s*pr[aá]ctico\b|\bpr[aá]ctico\b|\bproyecto\b|\bentrega\b|\blaboratorio\b|\binforme\b|\bgu[ií]a\b)/i.test(
      lower
    )
  ) {
    return "assignment";
  }

  // 3. Exámenes / Evaluaciones formales
  if (
    /(\bexamen\b|\bex[aá]menes\b|\bparcial\b|\bevaluaci[oó]n\b|\bprueba\b|\boral\b|\btest\b|\brecuperatorio\b|\bcoloquio\b|\bintegrador\b)/i.test(
      lower
    )
  ) {
    return "exam";
  }

  return "class";
}

/**
 * Remueve prefijos de etiquetado tipo [Examen], [TP], [Clase] para mostrar un nombre limpio.
 */
export function getCriteriaCleanName(criteriaName = "") {
  if (!criteriaName) return "";
  return criteriaName
    .replace(/^\[(examen|parcial|evaluaci[oó]n|tp|practico|práctico|trabajo\s*pr[aá]ctico|clase|diario)\]\s*/i, "")
    .trim();
}

/**
 * Retorna metadatos visuales del tipo de evaluación para badges e iconos
 */
export function getCriteriaTypeMeta(type = "class") {
  switch (type) {
    case "exam":
      return {
        type: "exam",
        label: "Examen / Parcial",
        shortLabel: "Examen",
        icon: "🎯",
        badgeClass: "bg-purple-50 text-purple-800 border-purple-200",
        headerClass: "bg-purple-50/60 border-purple-200 text-purple-900",
        dotColor: "bg-purple-500",
      };
    case "assignment":
      return {
        type: "assignment",
        label: "Trabajo Práctico",
        shortLabel: "TP",
        icon: "📄",
        badgeClass: "bg-blue-50 text-blue-800 border-blue-200",
        headerClass: "bg-blue-50/60 border-blue-200 text-blue-900",
        dotColor: "bg-blue-500",
      };
    case "class":
    default:
      return {
        type: "class",
        label: "Clase Normal",
        shortLabel: "Clase",
        icon: "📝",
        badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
        headerClass: "bg-slate-50/80 border-slate-200 text-slate-800",
        dotColor: "bg-slate-400",
      };
  }
}
