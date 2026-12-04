import { useState, useEffect, useMemo } from "react";
import { supabase } from "../../../lib/supabase";
import { Button } from "../../ui/button";
import {
  GraduationCap,
  Search,
  Download,
  Printer,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Award,
  Sparkles,
  Filter,
  FileSpreadsheet,
  ChevronRight,
  TrendingUp,
  Percent,
  UserCheck,
  Eye,
  X,
  FileText,
  Calendar,
  Layers,
  SlidersHorizontal,
  MessageSquare,
} from "lucide-react";
import {
  calculateAcademicStatus,
  generatePedagogicalFeedback,
  getCriteriaType,
  getCriteriaCleanName,
  getCriteriaTypeMeta,
} from "../../../lib/pedagogicalReportEngine";
import {
  calculateCategoryAverages,
  calculateStudentPeriodSummary,
} from "../../../lib/gradeCalculations";
import {
  exportAcademicClosingToCSV,
  exportDetailedGradesMatrixToCSV,
} from "../../../lib/reportExporter";
import {
  exportAcademicClosingPDF,
  exportDetailedGradesMatrixPDF,
} from "../../../lib/pdfReportGenerator";
import StudentReportModal from "../../reports/StudentReportModal";
import { fetchAllByIds } from "../../../lib/supabaseFetchAll";

export default function ClassGradesClosingTab({
  classData,
  sessions = [],
  students = [],
  allAttendance = [],
  getStudentName,
}) {
  const [loading, setLoading] = useState(true);
  const [criteria, setCriteria] = useState([]);
  const [grades, setGrades] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // all | promocionado | aprobado | recuperatorio
  const [viewScope, setViewScope] = useState("annual"); // annual | c1 | c2
  const [selectedStudentDetail, setSelectedStudentDetail] = useState(null);
  const [activeReportStudent, setActiveReportStudent] = useState(null);

  // Alternating view: "closing" (Resumen de Cierre) | "matrix" (Sábana Detallada de Notas)
  const [viewMode, setViewMode] = useState("closing");
  // Filters for the detailed matrix
  const [matrixTypeFilter, setMatrixTypeFilter] = useState("all"); // all | exam | assignment | class
  const [matrixCuatriFilter, setMatrixCuatriFilter] = useState("all"); // all | 1 | 2

  // Fetch all criteria and grades for all sessions in this class
  useEffect(() => {
    let isMounted = true;
    const fetchClassGradesData = async () => {
      if (!sessions || sessions.length === 0) {
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const sessionIds = sessions.map((s) => s.id);

        // 1. Fetch criteria for all sessions (chunked + paginated, no 1000-row cap)
        const allCrit = await fetchAllByIds(supabase, {
          table: "session_criteria",
          select: "id, session_id, name, max_score",
          column: "session_id",
          ids: sessionIds,
        });

        // 2. Fetch ALL grades for these criteria (chunked + paginated)
        const gradesData = allCrit.length > 0
          ? await fetchAllByIds(supabase, {
              table: "grades",
              select: "class_student_id, criteria_id, score, comment",
              column: "criteria_id",
              ids: allCrit.map((c) => c.id),
            })
          : [];

        if (isMounted) {
          setCriteria(allCrit);
          setGrades(gradesData);
        }
      } catch (err) {
        console.error("Error loading class grades for closing:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchClassGradesData();
    return () => {
      isMounted = false;
    };
  }, [sessions]);

  // Lookup maps for fast access
  const sessionById = useMemo(() => {
    const map = {};
    sessions.forEach((s) => {
      map[s.id] = s;
    });
    return map;
  }, [sessions]);

  const criteriaById = useMemo(() => {
    const map = {};
    criteria.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [criteria]);

  // Map: `${class_student_id}_${criteria_id}` -> grade
  const gradeLookup = useMemo(() => {
    const map = {};
    grades.forEach((g) => {
      map[`${g.class_student_id}_${g.criteria_id}`] = g;
    });
    return map;
  }, [grades]);

  // Map: `${session_id}_${class_student_id}` -> attendance
  const attLookup = useMemo(() => {
    const map = {};
    allAttendance.forEach((a) => {
      map[`${a.session_id}_${a.class_student_id}`] = a;
    });
    return map;
  }, [allAttendance]);

  // Group sessions by cuatrimestre
  const { sessionsC1, sessionsC2 } = useMemo(() => {
    const c1 = [];
    const c2 = [];
    sessions.forEach((s) => {
      const cuatri = s.cuatrimestre || (new Date(s.date).getMonth() >= 6 ? 2 : 1);
      if (cuatri === 1) c1.push(s);
      else c2.push(s);
    });
    return { sessionsC1: c1, sessionsC2: c2 };
  }, [sessions]);

  // Enriched criteria with session date, cuatrimestre, evaluation category, clean name and meta
  const enrichedCriteria = useMemo(() => {
    return criteria.map((c) => {
      const session = sessionById[c.session_id];
      const sessionDate = session?.date || "—";
      const cuatri = session?.cuatrimestre || (session?.date && new Date(session.date).getMonth() >= 6 ? 2 : 1);
      const type = getCriteriaType(c.name);
      const cleanName = getCriteriaCleanName(c.name) || c.name;
      const meta = getCriteriaTypeMeta(type);
      return {
        ...c,
        session,
        date: sessionDate,
        cuatrimestre: cuatri,
        type,
        cleanName,
        meta,
      };
    }).sort((a, b) => {
      const dateA = a.date !== "—" ? new Date(a.date).getTime() : 0;
      const dateB = b.date !== "—" ? new Date(b.date).getTime() : 0;
      if (dateA !== dateB) return dateA - dateB;
      return (a.id || "").localeCompare(b.id || "");
    });
  }, [criteria, sessionById]);

  // Criteria counts by type for pill badges
  const criteriaCounts = useMemo(() => {
    let exam = 0;
    let assignment = 0;
    let classCount = 0;
    enrichedCriteria.forEach((c) => {
      if (c.type === "exam") exam++;
      else if (c.type === "assignment") assignment++;
      else classCount++;
    });
    return {
      all: enrichedCriteria.length,
      exam,
      assignment,
      class: classCount,
    };
  }, [enrichedCriteria]);

  // Filtered criteria based on matrix filters
  const filteredMatrixCriteria = useMemo(() => {
    return enrichedCriteria.filter((c) => {
      if (matrixCuatriFilter !== "all" && String(c.cuatrimestre) !== String(matrixCuatriFilter)) {
        return false;
      }
      if (matrixTypeFilter !== "all" && c.type !== matrixTypeFilter) {
        return false;
      }
      return true;
    });
  }, [enrichedCriteria, matrixCuatriFilter, matrixTypeFilter]);

  // Calculate academic stats per student (3 categories: Clases, TPs, Exámenes)
  const sessionsWithCriteria = useMemo(() => {
    return sessions.map((s) => ({
      ...s,
      criteria: enrichedCriteria.filter((c) => c.session_id === s.id),
    }));
  }, [sessions, enrichedCriteria]);

  const studentClosingList = useMemo(() => {
    return students.map((st) => {
      const csId = st.id || st.cs_id;
      const name = getStudentName ? getStudentName(st) : (st.profiles?.full_name || st.student_name || "Sin nombre");
      const dni = st.dni || "—";

      const periodSummary = calculateStudentPeriodSummary(
        sessionsWithCriteria,
        (c) => gradeLookup[`${csId}_${c.id}`]?.score,
        (s) => attLookup[`${s.id}_${csId}`]
      );

      const avg1 = periodSummary.c1.overallAvg;
      const att1Pct = periodSummary.c1.attendancePct;
      const avg2 = periodSummary.c2.overallAvg;
      const att2Pct = periodSummary.c2.attendancePct;
      const finalAvg = periodSummary.annual.overallAvg;
      const finalAttPct = periodSummary.annual.attendancePct;

      const statusObj = calculateAcademicStatus(finalAvg ?? 0, finalAttPct);

      return {
        student: st,
        csId,
        name,
        dni,
        c1Breakdown: periodSummary.c1,
        c2Breakdown: periodSummary.c2,
        annualBreakdown: periodSummary.annual,
        avg1,
        att1Pct,
        sessionsC1Count: sessionsC1.length,
        avg2,
        att2Pct,
        sessionsC2Count: sessionsC2.length,
        finalAvg,
        finalAttPct,
        statusObj,
        status: statusObj.status,
      };
    });
  }, [students, sessionsWithCriteria, sessionsC1.length, sessionsC2.length, attLookup, gradeLookup, getStudentName]);

  // Compute student stats for the detailed matrix (Prom. Clases, Prom. TPs, Prom. Exámenes, Prom. General)
  const matrixStudents = useMemo(() => {
    const cuatriScopedCriteria = enrichedCriteria.filter(
      (c) => matrixCuatriFilter === "all" || String(c.cuatrimestre) === String(matrixCuatriFilter)
    );

    return studentClosingList.map((st) => {
      const csId = st.csId;
      const catAvgs = calculateCategoryAverages(
        cuatriScopedCriteria,
        (c) => gradeLookup[`${csId}_${c.id}`]?.score
      );

      let matrixTotalAvg = catAvgs.overallAvg;
      if (matrixTypeFilter === "class") matrixTotalAvg = catAvgs.classAvg;
      else if (matrixTypeFilter === "assignment") matrixTotalAvg = catAvgs.tpAvg;
      else if (matrixTypeFilter === "exam") matrixTotalAvg = catAvgs.examAvg;

      return {
        ...st,
        classAvg: catAvgs.classAvg,
        tpAvg: catAvgs.tpAvg,
        examAvg: catAvgs.examAvg,
        matrixTotalAvg,
      };
    });
  }, [studentClosingList, enrichedCriteria, gradeLookup, matrixCuatriFilter, matrixTypeFilter]);

  // Filtered students for closing view
  const filteredStudents = useMemo(() => {
    return studentClosingList.filter((item) => {
      const matchesSearch =
        item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.dni.includes(searchTerm);

      let matchesStatus = true;
      if (statusFilter !== "all") {
        matchesStatus = item.status === statusFilter;
      }

      return matchesSearch && matchesStatus;
    });
  }, [studentClosingList, searchTerm, statusFilter]);

  // Filtered students for matrix view
  const filteredMatrixStudents = useMemo(() => {
    return matrixStudents.filter((item) => {
      const matchesSearch =
        item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.dni.includes(searchTerm);

      let matchesStatus = true;
      if (statusFilter !== "all") {
        matchesStatus = item.status === statusFilter;
      }

      return matchesSearch && matchesStatus;
    });
  }, [matrixStudents, searchTerm, statusFilter]);

  // Overall Cohort Metrics
  const summaryMetrics = useMemo(() => {
    const total = studentClosingList.length;
    if (total === 0) return { avgGrade: 0, avgAtt: 0, promoCount: 0, regulCount: 0, recupCount: 0 };

    let gradeSum = 0;
    let gradeCount = 0;
    let attSum = 0;
    let promoCount = 0;
    let regulCount = 0;
    let recupCount = 0;

    studentClosingList.forEach((st) => {
      if (st.finalAvg !== null) {
        gradeSum += st.finalAvg;
        gradeCount++;
      }
      attSum += st.finalAttPct;

      if (st.status === "promocionado") promoCount++;
      else if (st.status === "aprobado") regulCount++;
      else recupCount++;
    });

    return {
      avgGrade: gradeCount > 0 ? (gradeSum / gradeCount).toFixed(1) : "—",
      avgAtt: Math.round(attSum / total),
      promoCount,
      promoPct: Math.round((promoCount / total) * 100),
      regulCount,
      regulPct: Math.round((regulCount / total) * 100),
      recupCount,
      recupPct: Math.round((recupCount / total) * 100),
    };
  }, [studentClosingList]);

  const handleExportCSV = () => {
    if (viewMode === "matrix") {
      exportDetailedGradesMatrixToCSV(classData?.name, filteredMatrixStudents, filteredMatrixCriteria, gradeLookup);
    } else {
      exportAcademicClosingToCSV(classData?.name, filteredStudents);
    }
  };

  const handleExportPDF = () => {
    if (loading) return;
    if (viewMode === "matrix") {
      const periodLabel =
        matrixCuatriFilter === "1"
          ? "1° Cuatrimestre"
          : matrixCuatriFilter === "2"
          ? "2° Cuatrimestre"
          : "Año Completo";
      const categoryLabel =
        matrixTypeFilter === "exam"
          ? "Examenes"
          : matrixTypeFilter === "assignment"
          ? "Trabajos Practicos"
          : matrixTypeFilter === "class"
          ? "Clases"
          : "Todas las Categorias";

      exportDetailedGradesMatrixPDF({
        className: classData?.name || "Curso",
        students: filteredMatrixStudents,
        criteria: filteredMatrixCriteria,
        gradeLookup,
        periodLabel,
        categoryLabel,
      });
    } else {
      exportAcademicClosingPDF({
        className: classData?.name || "Curso",
        students: filteredStudents,
        summaryMetrics,
      });
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // Helper date formatter: "2024-03-24" -> "24 Mar"
  const formatDateLabel = (dateStr) => {
    if (!dateStr || dateStr === "—") return "—";
    try {
      const parts = String(dateStr).split("-");
      if (parts.length === 3) {
        const day = parts[2];
        const monthIdx = parseInt(parts[1], 10) - 1;
        const months = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
        return `${day} ${months[monthIdx] || ""}`;
      }
      return dateStr;
    } catch (e) {
      return dateStr;
    }
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      {/* Top Banner & Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 sm:p-6 rounded-2xl border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)]">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] text-[#3730A3] flex items-center justify-center shrink-0">
            {viewMode === "closing" ? (
              <GraduationCap className="w-5 h-5" />
            ) : (
              <FileSpreadsheet className="w-5 h-5" />
            )}
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight flex items-center gap-2 flex-wrap">
              <span>{viewMode === "closing" ? "Sábana Académica y Cierre de Notas" : "Sábana Detallada de Notas"}</span>
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE]">
                Oficial Notyx
              </span>
            </h2>
            <p className="text-xs text-[#475063] font-medium mt-0.5">
              {viewMode === "closing"
                ? "Cálculo automático de promedios cuatrimestrales, porcentaje de asistencia y dictamen final de aprobación."
                : "Planilla integral con desglose de cada evaluación individual dividida entre clases, prácticos y exámenes."}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <Button
            type="button"
            onClick={handleExportPDF}
            disabled={loading}
            className="bg-[#14171F] hover:bg-[#1E293B] text-white rounded-xl h-10 px-4 text-xs font-semibold tracking-wide shadow-[0_1px_3px_rgba(20,23,31,0.22)] flex items-center gap-2 cursor-pointer transition-[background-color,transform] duration-150 active:scale-95"
          >
            <FileText className="w-4 h-4 text-[#C7D2FE]" />
            <span>Descargar {viewMode === "closing" ? "Acta" : "Planilla"} PDF</span>
          </Button>

          <Button
            type="button"
            onClick={handleExportCSV}
            className="bg-[#059669] hover:bg-[#047857] text-white rounded-xl h-10 px-4 text-xs font-semibold tracking-wide shadow-[0_1px_3px_rgba(5,150,105,0.22)] flex items-center gap-2 cursor-pointer transition-[background-color,transform] duration-150 active:scale-95"
          >
            <Download className="w-4 h-4" />
            <span>Exportar CSV</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={handlePrint}
            className="rounded-xl h-10 px-3.5 text-xs font-semibold bg-[#F6F5F0] border-[#D5D0BC] text-[#14171F] hover:bg-[#EFECE4] flex items-center gap-1.5 cursor-pointer transition-[background-color,border-color,transform] duration-150"
            title="Imprimir vista actual"
          >
            <Printer className="w-4 h-4 text-[#475063]" />
            <span className="hidden sm:inline">Imprimir</span>
          </Button>
        </div>
      </div>

      {/* Editorial Segmented View Switcher */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)]">
        <div className="apple-segmented-control self-start sm:self-auto w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setViewMode("closing")}
            className={`apple-segmented-item flex-1 sm:flex-none justify-center ${
              viewMode === "closing" ? "active" : ""
            }`}
          >
            <GraduationCap className="w-4 h-4 text-[#3730A3]" />
            <span>Resumen de Cierre</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode("matrix")}
            className={`apple-segmented-item flex-1 sm:flex-none justify-center ${
              viewMode === "matrix" ? "active" : ""
            }`}
          >
            <FileSpreadsheet className="w-4 h-4 text-[#3730A3]" />
            <span>Sábana Detallada</span>
            <span className="text-[10px] font-mono font-bold tabular-nums px-2 py-0.5 rounded-full bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE]">
              {enrichedCriteria.length}
            </span>
          </button>
        </div>

        <div className="text-xs text-[#475063] font-medium px-2 flex items-center gap-2">
          {viewMode === "closing" ? (
            <span>Vista ejecutiva para cierre de actas y dictamen</span>
          ) : (
            <span className="flex items-center gap-1.5 flex-wrap">
              <span className="w-2 h-2 rounded-full bg-[#3730A3]" />
              <span className="font-semibold text-[#14171F]">Exámenes</span>
              <span className="text-[#D5D0BC]">•</span>
              <span className="w-2 h-2 rounded-full bg-[#059669]" />
              <span className="font-semibold text-[#14171F]">TPs</span>
              <span className="text-[#D5D0BC]">•</span>
              <span className="w-2 h-2 rounded-full bg-[#6E7687]" />
              <span className="font-semibold text-[#14171F]">Clases</span>
            </span>
          )}
        </div>
      </div>

      {/* VIEW MODE 1: RESUMEN DE CIERRE */}
      {viewMode === "closing" && (
        <div className="space-y-5">
          {/* Cohort Performance Overview Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {/* Card 1: Promedio General */}
            <div className="bg-white p-5 rounded-2xl border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#6E7687]">
                  Promedio General
                </span>
                <div className="w-8 h-8 rounded-lg bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE] flex items-center justify-center">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5 flex items-baseline gap-1.5">
                <span className="text-3xl font-mono font-bold tabular-nums text-[#14171F] tracking-tight">
                  {summaryMetrics.avgGrade}
                </span>
                <span className="text-xs font-mono font-semibold text-[#6E7687]">/ 10</span>
              </div>
              <p className="text-[11px] font-medium text-[#475063] mt-1">
                Asistencia promedio: <strong className="font-mono tabular-nums text-[#14171F]">{summaryMetrics.avgAtt}%</strong>
              </p>
            </div>

            {/* Card 2: Promocionados */}
            <div className="bg-[#ECFDF5] p-5 rounded-2xl border border-[#A7F3D0] shadow-[0_2px_6px_rgba(20,23,31,0.03)]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#065F46]">
                  Promocionados
                </span>
                <div className="w-8 h-8 rounded-lg bg-white text-[#059669] border border-[#A7F3D0] flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5 flex items-baseline gap-2">
                <span className="text-3xl font-mono font-bold tabular-nums text-[#065F46] tracking-tight">
                  {summaryMetrics.promoCount}
                </span>
                <span className="text-xs font-mono font-bold tabular-nums text-[#059669]">({summaryMetrics.promoPct}%)</span>
              </div>
              <p className="text-[11px] font-medium text-[#047857] mt-1">
                Promedio ≥ 7.0 y Asist. ≥ 75%
              </p>
            </div>

            {/* Card 3: Regulares */}
            <div className="bg-[#FFFBEB] p-5 rounded-2xl border border-[#FDE68A] shadow-[0_2px_6px_rgba(20,23,31,0.03)]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#92400E]">
                  Regulares / Aprobados
                </span>
                <div className="w-8 h-8 rounded-lg bg-white text-[#D97706] border border-[#FDE68A] flex items-center justify-center">
                  <AlertCircle className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5 flex items-baseline gap-2">
                <span className="text-3xl font-mono font-bold tabular-nums text-[#92400E] tracking-tight">
                  {summaryMetrics.regulCount}
                </span>
                <span className="text-xs font-mono font-bold tabular-nums text-[#B45309]">({summaryMetrics.regulPct}%)</span>
              </div>
              <p className="text-[11px] font-medium text-[#B45309] mt-1">
                Promedio 4.0 - 6.9 y Asist. ≥ 60%
              </p>
            </div>

            {/* Card 4: Recuperatorio */}
            <div className="bg-[#FEF2F2] p-5 rounded-2xl border border-[#FECACA] shadow-[0_2px_6px_rgba(20,23,31,0.03)]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#991B1B]">
                  Recuperatorio
                </span>
                <div className="w-8 h-8 rounded-lg bg-white text-[#DC2626] border border-[#FECACA] flex items-center justify-center">
                  <XCircle className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5 flex items-baseline gap-2">
                <span className="text-3xl font-mono font-bold tabular-nums text-[#991B1B] tracking-tight">
                  {summaryMetrics.recupCount}
                </span>
                <span className="text-xs font-mono font-bold tabular-nums text-[#DC2626]">({summaryMetrics.recupPct}%)</span>
              </div>
              <p className="text-[11px] font-medium text-[#B91C1C] mt-1">
                Promedio &lt; 4.0 o baja asistencia
              </p>
            </div>
          </div>

          {/* Toolbar: Filters & Scope */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#EFECE4] p-3.5 rounded-2xl border border-[#E2DEC9] print:hidden">
            {/* Search Input */}
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#6E7687] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar por alumno o DNI..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-white border border-[#D5D0BC] rounded-xl pl-10 pr-4 py-2 text-xs font-medium text-[#14171F] placeholder-[#6E7687] outline-none focus:border-[#3730A3] focus:ring-2 focus:ring-[#3730A3]/15 transition-[border-color,box-shadow] duration-150"
              />
            </div>

            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E7687] mr-1 hidden sm:inline">
                Estado:
              </span>
              {[
                { key: "all", label: "Todos" },
                { key: "promocionado", label: "Promocionados" },
                { key: "aprobado", label: "Regulares" },
                { key: "recuperatorio", label: "Recuperatorio" },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setStatusFilter(f.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-[background-color,color,border-color] duration-150 cursor-pointer border ${
                    statusFilter === f.key
                      ? "bg-[#14171F] text-white border-[#14171F]"
                      : "bg-white text-[#475063] border-[#D5D0BC] hover:bg-[#FBF9F5] hover:text-[#14171F]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Main Closing Spreadsheet Table */}
          <div className="bg-white rounded-2xl border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] overflow-hidden">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-3">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-[#3730A3] border-t-transparent" />
                <p className="text-xs font-semibold text-[#6E7687]">Calculando promedios y cierres de la clase...</p>
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="py-16 text-center space-y-2">
                <FileSpreadsheet className="w-10 h-10 text-[#D5D0BC] mx-auto" />
                <p className="text-sm font-semibold text-[#14171F]">No se encontraron alumnos con los filtros seleccionados.</p>
                <p className="text-xs text-[#6E7687]">Intenta cambiar el término de búsqueda o el filtro de estado.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#FBF9F5] border-b border-[#E2DEC9] text-[#475063]">
                      <th className="py-3.5 px-5 font-bold uppercase tracking-wider text-[10px]">Estudiante</th>
                      <th className="py-3.5 px-4 font-bold uppercase tracking-wider text-[10px] text-center border-l border-[#E2DEC9]/70">
                        1º Cuatrimestre
                      </th>
                      <th className="py-3.5 px-4 font-bold uppercase tracking-wider text-[10px] text-center border-l border-[#E2DEC9]/70">
                        2º Cuatrimestre
                      </th>
                      <th className="py-3.5 px-4 font-bold uppercase tracking-wider text-[10px] text-center border-l border-[#E2DEC9]/70 bg-[#EEF2FF] text-[#3730A3]">
                        Promedio Anual
                      </th>
                      <th className="py-3.5 px-4 font-bold uppercase tracking-wider text-[10px] text-center border-l border-[#E2DEC9]/70">
                        Asist. Anual
                      </th>
                      <th className="py-3.5 px-4 font-bold uppercase tracking-wider text-[10px] text-center border-l border-[#E2DEC9]/70">
                        Condición Final
                      </th>
                      <th className="py-3.5 px-5 font-bold uppercase tracking-wider text-[10px] text-right border-l border-[#E2DEC9]/70 print:hidden">
                        Acción
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2DEC9]/70">
                    {filteredStudents.map((item) => {
                      const status = item.statusObj;
                      return (
                        <tr
                          key={item.csId}
                          className="hover:bg-[#FBF9F5] transition-colors group cursor-pointer"
                          onClick={() => setSelectedStudentDetail(item)}
                        >
                          {/* Student info */}
                          <td className="py-3.5 px-5">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-[#14171F] text-white font-['Bricolage_Grotesque'] font-bold text-sm flex items-center justify-center shrink-0">
                                {item.name[0]}
                              </div>
                              <div>
                                <p className="font-['Bricolage_Grotesque'] font-bold text-sm text-[#14171F] leading-tight">
                                  {item.name}
                                </p>
                                <span className="text-[11px] font-mono text-[#6E7687]">
                                  DNI: {item.dni}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* 1º Cuatrimestre */}
                          <td className="py-3.5 px-4 text-center border-l border-[#E2DEC9]/70">
                            <div className="flex flex-col items-center gap-1">
                              <span className={`font-mono font-bold tabular-nums text-sm px-2.5 py-0.5 rounded-lg border ${
                                item.avg1 !== null
                                  ? item.avg1 >= 7
                                    ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                                    : item.avg1 >= 4
                                    ? "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]"
                                    : "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]"
                                  : "text-[#6E7687] border-transparent"
                              }`}>
                                {item.avg1 !== null ? item.avg1.toFixed(1) : "—"}
                              </span>
                              {item.avg1 !== null && (
                                <span className="text-[9px] font-mono tabular-nums text-[#475063]">
                                  C:{item.c1Breakdown?.classAvg !== null ? item.c1Breakdown.classAvg.toFixed(1) : "—"} · TP:{item.c1Breakdown?.tpAvg !== null ? item.c1Breakdown.tpAvg.toFixed(1) : "—"} · EX:{item.c1Breakdown?.examAvg !== null ? item.c1Breakdown.examAvg.toFixed(1) : "—"}
                                </span>
                              )}
                              <span className="text-[10px] font-mono tabular-nums text-[#6E7687]">
                                {item.att1Pct}% ({item.sessionsC1Count} cl.)
                              </span>
                            </div>
                          </td>

                          {/* 2º Cuatrimestre */}
                          <td className="py-3.5 px-4 text-center border-l border-[#E2DEC9]/70">
                            <div className="flex flex-col items-center gap-1">
                              <span className={`font-mono font-bold tabular-nums text-sm px-2.5 py-0.5 rounded-lg border ${
                                item.avg2 !== null
                                  ? item.avg2 >= 7
                                    ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                                    : item.avg2 >= 4
                                    ? "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]"
                                    : "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]"
                                  : "text-[#6E7687] border-transparent"
                              }`}>
                                {item.avg2 !== null ? item.avg2.toFixed(1) : "—"}
                              </span>
                              {item.avg2 !== null && (
                                <span className="text-[9px] font-mono tabular-nums text-[#475063]">
                                  C:{item.c2Breakdown?.classAvg !== null ? item.c2Breakdown.classAvg.toFixed(1) : "—"} · TP:{item.c2Breakdown?.tpAvg !== null ? item.c2Breakdown.tpAvg.toFixed(1) : "—"} · EX:{item.c2Breakdown?.examAvg !== null ? item.c2Breakdown.examAvg.toFixed(1) : "—"}
                                </span>
                              )}
                              <span className="text-[10px] font-mono tabular-nums text-[#6E7687]">
                                {item.att2Pct}% ({item.sessionsC2Count} cl.)
                              </span>
                            </div>
                          </td>

                          {/* Promedio Anual */}
                          <td className="py-3.5 px-4 text-center border-l border-[#E2DEC9]/70 bg-[#EEF2FF]/35">
                            <div className="inline-flex items-center justify-center">
                              <span className="text-base font-mono font-bold tabular-nums text-[#3730A3] bg-white px-3 py-1 rounded-xl border border-[#C7D2FE]">
                                {item.finalAvg !== null ? item.finalAvg.toFixed(1) : "—"}
                              </span>
                            </div>
                          </td>

                          {/* Asistencia Anual */}
                          <td className="py-3.5 px-4 text-center border-l border-[#E2DEC9]/70">
                            <div className="flex flex-col items-center gap-1">
                              <span className={`text-xs font-mono font-bold tabular-nums ${
                                item.finalAttPct >= 75
                                  ? "text-[#059669]"
                                  : item.finalAttPct >= 60
                                  ? "text-[#D97706]"
                                  : "text-[#DC2626]"
                              }`}>
                                {item.finalAttPct}%
                              </span>
                              <div className="w-16 h-1.5 rounded-full bg-[#EFECE4] overflow-hidden border border-[#E2DEC9]">
                                <div
                                  className={`h-full rounded-full ${
                                    item.finalAttPct >= 75
                                      ? "bg-[#059669]"
                                      : item.finalAttPct >= 60
                                      ? "bg-[#D97706]"
                                      : "bg-[#DC2626]"
                                  }`}
                                  style={{ width: `${item.finalAttPct}%` }}
                                />
                              </div>
                            </div>
                          </td>

                          {/* Condición Final Badge */}
                          <td className="py-3.5 px-4 text-center border-l border-[#E2DEC9]/70">
                            <span
                              className={`inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg border ${status.colorClass}`}
                            >
                              <span className={`w-2 h-2 rounded-full ${status.dotColor}`} />
                              {status.label}
                            </span>
                          </td>

                          {/* Action buttons */}
                          <td className="py-3.5 px-5 text-right border-l border-[#E2DEC9]/70 print:hidden" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedStudentDetail(item)}
                                className="p-2 rounded-lg text-[#6E7687] hover:text-[#3730A3] hover:bg-[#EEF2FF] transition-colors cursor-pointer"
                                title="Ver desglose detallado de notas"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveReportStudent(item.student)}
                                className="text-xs font-semibold text-[#3730A3] bg-[#EEF2FF] hover:bg-[#E0E7FF] border border-[#C7D2FE] px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                                title="Abrir informe pedagógico y devolución"
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Boletín</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW MODE 2: SÁBANA DETALLADA DE NOTAS (MATRIZ POR EVALUACIÓN) */}
      {viewMode === "matrix" && (
        <div className="space-y-4">
          {/* Matrix Filter Controls Bar */}
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-[#EFECE4] p-3.5 rounded-2xl border border-[#E2DEC9] print:hidden">
            {/* Search Input */}
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#6E7687] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar alumno en sábana..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-white border border-[#D5D0BC] rounded-xl pl-10 pr-4 py-2 text-xs font-medium text-[#14171F] placeholder-[#6E7687] outline-none focus:border-[#3730A3] focus:ring-2 focus:ring-[#3730A3]/15 transition-[border-color,box-shadow] duration-150"
              />
            </div>

            {/* Evaluation Type Filters */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E7687] mr-1 hidden sm:inline">
                Categoría:
              </span>
              {[
                { key: "all", label: `Todas (${criteriaCounts.all})` },
                { key: "exam", label: `Exámenes (${criteriaCounts.exam})` },
                { key: "assignment", label: `TPs (${criteriaCounts.assignment})` },
                { key: "class", label: `Clases (${criteriaCounts.class})` },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setMatrixTypeFilter(f.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-[background-color,color,border-color] duration-150 cursor-pointer border ${
                    matrixTypeFilter === f.key
                      ? "bg-[#14171F] text-white border-[#14171F]"
                      : "bg-white text-[#475063] border-[#D5D0BC] hover:bg-[#FBF9F5]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Cuatrimestre Scope for Matrix */}
            <div className="apple-segmented-control self-start lg:self-auto bg-white border border-[#D5D0BC]">
              {[
                { key: "all", label: "Año Completo" },
                { key: "1", label: "1º Cuatr." },
                { key: "2", label: "2º Cuatr." },
              ].map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setMatrixCuatriFilter(c.key)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-[background-color,color] duration-150 cursor-pointer ${
                    matrixCuatriFilter === c.key
                      ? "bg-[#14171F] text-white"
                      : "text-[#475063] hover:text-[#14171F]"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          {/* Matrix Table */}
          <div className="bg-white rounded-2xl border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] overflow-hidden">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-3">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-[#3730A3] border-t-transparent" />
                <p className="text-xs font-semibold text-[#6E7687]">Cargando evaluaciones y notas...</p>
              </div>
            ) : filteredMatrixCriteria.length === 0 ? (
              <div className="py-16 text-center space-y-2">
                <FileSpreadsheet className="w-10 h-10 text-[#D5D0BC] mx-auto" />
                <p className="text-sm font-semibold text-[#14171F]">
                  No hay evaluaciones registradas con los filtros seleccionados.
                </p>
                <p className="text-xs text-[#6E7687]">
                  Probá seleccionando "Todas" o dictando una sesión con criterios evaluativos.
                </p>
              </div>
            ) : filteredMatrixStudents.length === 0 ? (
              <div className="py-16 text-center space-y-2">
                <Search className="w-10 h-10 text-[#D5D0BC] mx-auto" />
                <p className="text-sm font-semibold text-[#14171F]">No se encontraron estudiantes para la búsqueda.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#FBF9F5] border-b border-[#E2DEC9] text-[#475063]">
                      {/* Pinned Left Student Header */}
                      <th className="sticky left-0 bg-[#FBF9F5] z-20 py-3.5 px-5 font-bold uppercase tracking-wider text-[10px] border-r border-[#E2DEC9] min-w-[220px]">
                        Estudiante ({filteredMatrixStudents.length})
                      </th>

                      {/* Dynamic Criteria Headers */}
                      {filteredMatrixCriteria.map((c) => {
                        const meta = c.meta;
                        return (
                          <th
                            key={c.id}
                            className={`py-3 px-3 text-center border-l border-[#E2DEC9]/70 min-w-[125px] max-w-[170px] ${meta.headerClass}`}
                            title={`Sesión: ${c.date} | ${c.name} | Máx: ${c.max_score || 10}`}
                          >
                            <div className="flex flex-col items-center gap-1">
                              <span className="text-[10px] font-mono text-[#6E7687]">
                                {formatDateLabel(c.date)}
                              </span>
                              <span className="font-['Bricolage_Grotesque'] font-bold text-xs text-[#14171F] truncate max-w-[150px] block">
                                {c.cleanName}
                              </span>
                              <div className="flex items-center gap-1 mt-0.5">
                                <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-md border ${meta.badgeClass}`}>
                                  {meta.icon} {meta.shortLabel}
                                </span>
                                <span className="text-[10px] font-mono text-[#6E7687]">
                                  / {c.max_score || 10}
                                </span>
                              </div>
                            </div>
                          </th>
                        );
                      })}

                      {/* Summary Averages Right Columns (3 Categories + General) */}
                      <th className="py-3.5 px-3 font-bold uppercase tracking-wider text-[10px] text-center border-l border-[#E2DEC9] bg-[#FBF9F5] text-[#475063] min-w-[92px]">
                        Prom. Clases
                      </th>
                      <th className="py-3.5 px-3 font-bold uppercase tracking-wider text-[10px] text-center border-l border-[#E2DEC9] bg-[#F0FDF4]/60 text-[#065F46] min-w-[92px]">
                        Prom. TPs
                      </th>
                      <th className="py-3.5 px-3 font-bold uppercase tracking-wider text-[10px] text-center border-l border-[#E2DEC9] bg-[#FBF9F5] text-[#3730A3] min-w-[100px]">
                        Prom. Exámenes
                      </th>
                      <th className="py-3.5 px-3 font-bold uppercase tracking-wider text-[10px] text-center border-l border-[#E2DEC9] bg-[#EEF2FF] text-[#3730A3] min-w-[105px]">
                        Prom. General
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2DEC9]/70">
                    {filteredMatrixStudents.map((item) => {
                      return (
                        <tr
                          key={item.csId}
                          className="hover:bg-[#FBF9F5] transition-colors group cursor-pointer"
                          onClick={() => setSelectedStudentDetail(item)}
                        >
                          {/* Pinned Left Student Cell */}
                          <td className="sticky left-0 bg-white group-hover:bg-[#FBF9F5] transition-colors z-10 py-3 px-5 border-r border-[#E2DEC9]">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg bg-[#14171F] text-white font-['Bricolage_Grotesque'] font-bold text-xs flex items-center justify-center shrink-0">
                                {item.name[0]}
                              </div>
                              <div className="min-w-0">
                                <p className="font-['Bricolage_Grotesque'] font-bold text-xs text-[#14171F] truncate max-w-[150px]">
                                  {item.name}
                                </p>
                                <span className="text-[10px] font-mono text-[#6E7687] block truncate">
                                  DNI: {item.dni}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Dynamic Grade Cells */}
                          {filteredMatrixCriteria.map((c) => {
                            const g = gradeLookup[`${item.csId}_${c.id}`];
                            const hasGrade = g && g.score !== undefined && g.score !== null && g.score !== "";
                            const scoreNum = hasGrade ? parseFloat(g.score) : null;

                            return (
                              <td key={c.id} className="py-3 px-3 text-center border-l border-[#E2DEC9]/70">
                                {hasGrade ? (
                                  <div className="inline-flex items-center justify-center relative">
                                    <span
                                      className={`font-mono font-bold tabular-nums text-xs px-2.5 py-0.5 rounded-lg border ${
                                        scoreNum >= 7
                                          ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                                          : scoreNum >= 4
                                          ? "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]"
                                          : "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]"
                                      }`}
                                      title={g.comment ? `Nota: ${g.score} | Comentario: ${g.comment}` : `Nota: ${g.score}`}
                                    >
                                      {g.score}
                                    </span>
                                    {g.comment && (
                                      <span
                                        className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#3730A3]"
                                        title={`Observación: ${g.comment}`}
                                      />
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-[#D5D0BC] font-mono">—</span>
                                )}
                              </td>
                            );
                          })}

                          {/* Summary Averages */}
                          <td className="py-3 px-3 text-center border-l border-[#E2DEC9] bg-[#FBF9F5]/60 font-mono font-bold tabular-nums text-xs text-[#475063]">
                            {item.classAvg !== null ? item.classAvg.toFixed(1) : "—"}
                          </td>
                          <td className="py-3 px-3 text-center border-l border-[#E2DEC9] bg-[#ECFDF5]/40 font-mono font-bold tabular-nums text-xs text-[#065F46]">
                            {item.tpAvg !== null ? item.tpAvg.toFixed(1) : "—"}
                          </td>
                          <td className="py-3 px-3 text-center border-l border-[#E2DEC9] bg-[#FBF9F5]/60 font-mono font-bold tabular-nums text-xs text-[#3730A3]">
                            {item.examAvg !== null ? item.examAvg.toFixed(1) : "—"}
                          </td>
                          <td className="py-3 px-3 text-center border-l border-[#E2DEC9] bg-[#EEF2FF]/45">
                            <span className="font-mono font-bold tabular-nums text-xs text-[#3730A3] bg-white px-2.5 py-1 rounded-lg border border-[#C7D2FE]">
                              {item.matrixTotalAvg !== null ? item.matrixTotalAvg.toFixed(1) : "—"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Detailed Student Breakdown Drawer/Modal */}
      {selectedStudentDetail && (
        <div className="modal-backdrop">
          <div className="modal max-w-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-[#14171F] text-white font-['Bricolage_Grotesque'] font-bold text-lg flex items-center justify-center">
                  {selectedStudentDetail.name[0]}
                </div>
                <div>
                  <h3 className="text-lg font-['Bricolage_Grotesque'] font-extrabold text-[#14171F]">
                    {selectedStudentDetail.name}
                  </h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs font-mono text-[#6E7687]">
                      DNI: {selectedStudentDetail.dni}
                    </span>
                    <span className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-lg border ${selectedStudentDetail.statusObj.colorClass}`}>
                      {selectedStudentDetail.statusObj.label}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudentDetail(null)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E7687] hover:text-[#14171F] hover:bg-[#EFECE4] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Metrics */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-[#F6F5F0] p-3.5 rounded-xl border border-[#E2DEC9] text-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E7687] block">
                  1º Cuatrimestre
                </span>
                <span className="text-lg font-mono font-bold tabular-nums text-[#14171F]">
                  {selectedStudentDetail.avg1 !== null ? selectedStudentDetail.avg1.toFixed(1) : "—"}
                </span>
                <span className="text-[10px] font-mono text-[#475063] block">
                  {selectedStudentDetail.att1Pct}% asist.
                </span>
              </div>
              <div className="bg-[#F6F5F0] p-3.5 rounded-xl border border-[#E2DEC9] text-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E7687] block">
                  2º Cuatrimestre
                </span>
                <span className="text-lg font-mono font-bold tabular-nums text-[#14171F]">
                  {selectedStudentDetail.avg2 !== null ? selectedStudentDetail.avg2.toFixed(1) : "—"}
                </span>
                <span className="text-[10px] font-mono text-[#475063] block">
                  {selectedStudentDetail.att2Pct}% asist.
                </span>
              </div>
              <div className="bg-[#EEF2FF] p-3.5 rounded-xl border border-[#C7D2FE] text-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#3730A3] block">
                  Promedio Anual
                </span>
                <span className="text-lg font-mono font-bold tabular-nums text-[#1E1B4B]">
                  {selectedStudentDetail.finalAvg !== null ? selectedStudentDetail.finalAvg.toFixed(1) : "—"}
                </span>
                <span className="text-[10px] font-mono text-[#3730A3] block">
                  {selectedStudentDetail.finalAttPct}% asist. total
                </span>
              </div>
            </div>

            {/* Category Averages Breakdown (Clases / TPs / Exámenes) */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-white p-3 rounded-xl border border-[#E2DEC9] text-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E7687] block">
                  Prom. Clases
                </span>
                <span className="text-base font-mono font-bold tabular-nums text-[#14171F]">
                  {selectedStudentDetail.annualBreakdown?.classAvg !== null && selectedStudentDetail.annualBreakdown?.classAvg !== undefined
                    ? `${selectedStudentDetail.annualBreakdown.classAvg.toFixed(1)}/10`
                    : "—"}
                </span>
              </div>
              <div className="bg-[#ECFDF5]/60 p-3 rounded-xl border border-[#A7F3D0] text-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#065F46] block">
                  Prom. TPs
                </span>
                <span className="text-base font-mono font-bold tabular-nums text-[#065F46]">
                  {selectedStudentDetail.annualBreakdown?.tpAvg !== null && selectedStudentDetail.annualBreakdown?.tpAvg !== undefined
                    ? `${selectedStudentDetail.annualBreakdown.tpAvg.toFixed(1)}/10`
                    : "—"}
                </span>
              </div>
              <div className="bg-[#EEF2FF]/60 p-3 rounded-xl border border-[#C7D2FE] text-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#3730A3] block">
                  Prom. Exámenes
                </span>
                <span className="text-base font-mono font-bold tabular-nums text-[#3730A3]">
                  {selectedStudentDetail.annualBreakdown?.examAvg !== null && selectedStudentDetail.annualBreakdown?.examAvg !== undefined
                    ? `${selectedStudentDetail.annualBreakdown.examAvg.toFixed(1)}/10`
                    : "—"}
                </span>
              </div>
            </div>

            {/* Qualitative Feedback Generator Preview */}
            <div className="p-4 rounded-xl bg-[#FBF9F5] border border-[#E2DEC9] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#3730A3] flex items-center gap-1.5 uppercase tracking-wider">
                  <Sparkles className="w-4 h-4" />
                  Devolución Pedagógica Sintetizada
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const feedback = generatePedagogicalFeedback({
                      studentName: selectedStudentDetail.name,
                      criteriaScores: criteria.map(c => ({
                        ...c,
                        score: gradeLookup[`${selectedStudentDetail.csId}_${c.id}`]?.score ?? null
                      })),
                      attendanceRate: selectedStudentDetail.finalAttPct,
                      className: classData?.name || "la materia"
                    });
                    alert(feedback);
                  }}
                  className="text-[11px] font-semibold text-[#3730A3] hover:underline cursor-pointer"
                >
                  Ver texto completo
                </button>
              </div>
              <p className="text-xs text-[#475063] italic leading-relaxed">
                "{generatePedagogicalFeedback({
                  studentName: selectedStudentDetail.name,
                  criteriaScores: criteria.map(c => ({
                    ...c,
                    score: gradeLookup[`${selectedStudentDetail.csId}_${c.id}`]?.score ?? null
                  })),
                  attendanceRate: selectedStudentDetail.finalAttPct,
                  className: classData?.name || "la materia"
                })}"
              </p>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E2DEC9]">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setSelectedStudentDetail(null)}
                className="rounded-xl h-10 px-4 text-xs font-semibold text-[#475063]"
              >
                Cerrar
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setActiveReportStudent(selectedStudentDetail.student);
                  setSelectedStudentDetail(null);
                }}
                className="bg-[#3730A3] hover:bg-[#2A2380] text-white rounded-xl h-10 px-5 text-xs font-semibold tracking-wide flex items-center gap-2 cursor-pointer shadow-[0_1px_2px_rgba(55,48,163,0.2)]"
              >
                <FileText className="w-4 h-4" />
                <span>Abrir Boletín e Informe</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Full Student Report Modal Integration */}
      {activeReportStudent && (
        <StudentReportModal
          student={activeReportStudent}
          className={classData?.name || "Clase"}
          criteria={criteria}
          grades={(() => {
            const csId = activeReportStudent.id || activeReportStudent.cs_id;
            const res = {};
            criteria.forEach(c => {
              const g = gradeLookup[`${csId}_${c.id}`];
              if (g) res[`${csId}_${c.id}`] = g.score;
            });
            return res;
          })()}
          attendance={(() => {
            const csId = activeReportStudent.id || activeReportStudent.cs_id;
            const res = {};
            allAttendance.forEach(a => {
              if (a.class_student_id === csId) {
                res[csId] = a;
              }
            });
            return res;
          })()}
          onClose={() => setActiveReportStudent(null)}
        />
      )}
    </div>
  );
}
