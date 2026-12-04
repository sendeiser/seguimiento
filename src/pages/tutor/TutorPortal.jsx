import { useState, useEffect } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import {
  GraduationCap,
  Search,
  CheckCircle2,
  Award,
  ShieldCheck,
  ShieldAlert,
  Calendar,
  AlertCircle,
  Printer,
  Clock,
  XCircle,
  FileText,
  BookOpen,
  RefreshCw,
  X,
  TrendingUp,
  MessageSquareQuote,
  Lock,
  ArrowLeft,
  Download
} from "lucide-react";
import { Button } from "../../components/ui/button";
import {
  getCriteriaType,
  getCriteriaCleanName,
  getCriteriaTypeMeta,
} from "../../lib/pedagogicalReportEngine";
import {
  calculateCategoryAverages,
  formatAverageScore,
} from "../../lib/gradeCalculations";
import { exportTutorReportPDF } from "../../lib/pdfReportGenerator";

export default function TutorPortal() {
  const [searchParams, setSearchParams] = useSearchParams();
  const classCodeParam = searchParams.get("c") || searchParams.get("class") || "";
  const [queryDni, setQueryDni] = useState(searchParams.get("dni") || searchParams.get("token") || "");
  const [loading, setLoading] = useState(false);
  const [classLoading, setClassLoading] = useState(!!classCodeParam);
  const [classInfo, setClassInfo] = useState(null);
  const [error, setError] = useState("");
  const [reportData, setReportData] = useState(null);
  const [activeTab, setActiveTab] = useState("grades"); // "grades" | "attendance"
  const [filterCuatrimestre, setFilterCuatrimestre] = useState(0); // 0 = todos, 1, 2
  const [filterAttStatus, setFilterAttStatus] = useState("all"); // "all", "present", "absent"

  useEffect(() => {
    if (classCodeParam) {
      fetchClassInfo(classCodeParam);
    }
  }, [classCodeParam]);

  const fetchClassInfo = async (code) => {
    setClassLoading(true);
    try {
      const { data, error: rpcErr } = await supabase.rpc("get_class_tutor_portal_info", {
        p_code: code
      });
      if (!rpcErr && data && !data.error) {
        setClassInfo(data);
      }
    } catch (err) {
      console.error("Error al consultar info de clase:", err);
    } finally {
      setClassLoading(false);
    }
  };

  useEffect(() => {
    const initialTerm = searchParams.get("dni") || searchParams.get("token");
    if (initialTerm && !reportData && !loading && !classLoading) {
      executeSearch(initialTerm);
    }
  }, [classLoading]);

  const executeSearch = async (termToSearch) => {
    const cleanTerm = (termToSearch || "").trim();
    if (!cleanTerm) return;

    if (classInfo && classInfo.tutor_portal_enabled === false) {
      setError(
        `El acceso a las consultas de boletín para ${classInfo.name} se encuentra temporalmente deshabilitado por el docente.`
      );
      return;
    }

    setLoading(true);
    setError("");

    try {
      const { data, error: rpcError } = await supabase.rpc("get_student_report_for_tutor", {
        p_search_term: cleanTerm,
        p_class_id: classInfo?.id || classCodeParam || null
      });

      if (rpcError) throw rpcError;

      if (!data || data.error === "NOT_FOUND") {
        setError(
          classInfo
            ? `No se encontró ningún estudiante con ese DNI registrado en el curso "${classInfo.name}". Verifique los datos o consulte con el docente.`
            : "No se encontró ningún estudiante registrado con ese DNI o Código. Verifique los números ingresados."
        );
        setReportData(null);
        return;
      }

      if (data.error === "PORTAL_DISABLED") {
        setError(
          data.message ||
            "El acceso al boletín escolar mediante DNI se encuentra actualmente deshabilitado por el docente para este curso."
        );
        setReportData(null);
        return;
      }

      if (data.error) {
        setError(data.error);
        setReportData(null);
        return;
      }

      setReportData(data);
      const newParams = {};
      if (classCodeParam) newParams.c = classCodeParam;
      newParams.dni = cleanTerm;
      setSearchParams(newParams, { replace: true });
    } catch (err) {
      console.error("Error en TutorPortal:", err);
      setError("Ocurrió un error inesperado al consultar el boletín. Intente nuevamente.");
      setReportData(null);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e?.preventDefault();
    executeSearch(queryDni);
  };

  const handleReset = () => {
    setQueryDni("");
    setReportData(null);
    setError("");
    const newParams = {};
    if (classCodeParam) newParams.c = classCodeParam;
    setSearchParams(newParams, { replace: true });
  };

  const handleClearClass = () => {
    setClassInfo(null);
    setReportData(null);
    setError("");
    setSearchParams({}, { replace: true });
  };

  const handlePrint = () => {
    window.print();
  };

  const filteredGrades = (reportData?.grades || []).filter((g) => {
    if (filterCuatrimestre === 0) return true;
    return Number(g.cuatrimestre) === filterCuatrimestre;
  });

  const toCriteriaList = (gradesArr = []) =>
    gradesArr.map((g) => ({
      name: g.criteria_name || "Evaluación",
      max_score: g.max_score || 10,
      score: g.score,
    }));

  const c1GradeStats = calculateCategoryAverages(
    toCriteriaList((reportData?.grades || []).filter((g) => (Number(g.cuatrimestre) || 1) === 1))
  );
  const c2GradeStats = calculateCategoryAverages(
    toCriteriaList((reportData?.grades || []).filter((g) => Number(g.cuatrimestre) === 2))
  );
  const activePeriodStats = calculateCategoryAverages(toCriteriaList(filteredGrades));
  const computedOverallAvg10 =
    c1GradeStats.overallAvg !== null && c2GradeStats.overallAvg !== null
      ? Number(((c1GradeStats.overallAvg + c2GradeStats.overallAvg) / 2).toFixed(2))
      : c1GradeStats.overallAvg ?? c2GradeStats.overallAvg ?? null;
  const computedOverallPct =
    computedOverallAvg10 !== null ? Math.round(computedOverallAvg10 * 10) : (reportData?.overallAvg ?? 0);

  const filteredAttendance = (reportData?.attendance || []).filter((a) => {
    if (filterAttStatus === "present") return a.is_present || a.status === "present";
    if (filterAttStatus === "absent") return !a.is_present && a.status !== "present";
    return true;
  });

  const getAverageStatus = (avg) => {
    if (avg >= 85) return { label: "Sobresaliente", color: "text-[#065F46] bg-[#ECFDF5] border-[#A7F3D0]" };
    if (avg >= 70) return { label: "Muy Bueno", color: "text-[#312E81] bg-[#EEF2FF] border-[#C7D2FE]" };
    if (avg >= 60) return { label: "Aprobado", color: "text-[#92400E] bg-[#FFFBEB] border-[#FDE68A]" };
    return { label: "En Proceso", color: "text-[#991B1B] bg-[#FEF2F2] border-[#FECACA]" };
  };

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#14171F] flex flex-col items-center p-4 sm:p-8 selection:bg-[#3730A3]/20 selection:text-[#14171F]">
      <style>{`
        @media print {
          body { background: #ffffff !important; color: #000000 !important; }
          .no-print { display: none !important; }
          .print-card { border: 1px solid #cbd5e1 !important; box-shadow: none !important; break-inside: avoid; }
        }
      `}</style>

      {/* Top Institutional Header */}
      <header className="w-full max-w-5xl flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-[#E2DEC9] mb-7 no-print">
        <Link to="/" className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#3730A3] border border-[#2E278F] text-white flex items-center justify-center">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-['Bricolage_Grotesque'] font-extrabold text-lg tracking-tight flex items-center gap-2 text-[#14171F] leading-none">
              NOTYX EDU
              <span className="text-[10px] font-mono uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE]">
                Familias
              </span>
            </h1>
            <p className="font-medium text-xs text-[#475063] mt-1">
              Portal de Consulta Escolar · Boletín y Asistencia
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          {classInfo && (
            <button
              type="button"
              onClick={handleClearClass}
              className="text-xs font-semibold text-[#475063] hover:text-[#14171F] bg-white border border-[#E2DEC9] px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer active:scale-95"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Ver todos los cursos</span>
            </button>
          )}
          <div className="flex items-center gap-1.5 bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] px-3 py-1.5 rounded-xl text-xs font-mono font-bold">
            <ShieldCheck className="w-4 h-4 text-[#059669]" />
            <span>Acceso Seguro</span>
          </div>
        </div>
      </header>

      <main className="w-full max-w-5xl space-y-6">
        {/* IF CLASS DISABLED */}
        {classInfo && classInfo.tutor_portal_enabled === false && (
          <div className="bg-white rounded-2xl p-8 sm:p-10 border border-[#FECACA] text-center max-w-2xl mx-auto space-y-5 animate-in fade-in duration-200">
            <div className="w-14 h-14 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7" />
            </div>

            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#991B1B] bg-[#FEF2F2] px-3 py-1 rounded-full border border-[#FECACA]">
                <ShieldAlert className="w-3.5 h-3.5" />
                Acceso Pausado
              </span>
              <h2 className="font-['Bricolage_Grotesque'] font-extrabold text-2xl sm:text-3xl text-[#14171F] tracking-tight">
                Consultas Temporalmente Deshabilitadas
              </h2>
              <p className="text-[#475063] font-medium text-sm max-w-md mx-auto leading-relaxed">
                El docente de <strong className="text-[#14171F]">{classInfo.name}</strong> ({classInfo.teacher_name}) pausó las consultas del boletín escolar para este curso.
              </p>
            </div>

            <Button
              onClick={handleClearClass}
              variant="outline"
              className="rounded-xl font-bold text-xs px-6 h-11 border-[#E2DEC9] hover:bg-[#EFECE4]"
            >
              Realizar Consulta General sin Curso
            </Button>
          </div>
        )}

        {/* SEARCH MODULE */}
        {(!classInfo || classInfo.tutor_portal_enabled !== false) && (
          <div className="bg-white rounded-2xl p-5 sm:p-7 border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] no-print">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
              <div className="space-y-1.5 max-w-xl">
                {classInfo ? (
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-[#EEF2FF] border border-[#C7D2FE] text-[#312E81] text-xs font-mono font-bold">
                    <BookOpen className="w-3.5 h-3.5 text-[#3730A3]" />
                    <span>{classInfo.name}</span>
                    <span className="text-[#475063] font-sans font-medium">· Prof. {classInfo.teacher_name}</span>
                  </div>
                ) : (
                  <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#3730A3] block">
                    Consulta de Legajo Estudiantil
                  </span>
                )}

                <h2 className="font-['Bricolage_Grotesque'] font-extrabold text-2xl sm:text-3xl text-[#14171F] tracking-tight">
                  Boletín Escolar y Asistencia
                </h2>
                <p className="text-[#475063] font-medium text-xs sm:text-sm leading-relaxed">
                  Ingresá el <strong className="text-[#14171F]">DNI del estudiante</strong> para consultar calificaciones cuatrimestrales, devoluciones y asistencia.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5 w-full md:w-auto md:min-w-[400px]">
                <div className="relative flex-1">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6E7687]" />
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="DNI (ej: 52283711)..."
                    value={queryDni}
                    onChange={(e) => setQueryDni(e.target.value)}
                    className="w-full bg-[#F6F5F0] border border-[#D5D0BC] rounded-xl py-2.5 pl-10 pr-9 text-sm font-mono tabular-nums font-bold text-[#14171F] outline-none focus:border-[#3730A3] focus:bg-white focus:ring-3 focus:ring-[#3730A3]/15 transition-colors placeholder:font-sans placeholder:font-normal placeholder:text-[#6E7687]"
                  />
                  {queryDni && (
                    <button
                      type="button"
                      onClick={() => setQueryDni("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E7687] hover:text-[#14171F] p-1 rounded-full transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <Button
                  type="submit"
                  disabled={loading || !queryDni.trim()}
                  className="bg-[#3730A3] hover:bg-[#312E81] text-white rounded-xl h-11 px-6 font-bold text-xs uppercase tracking-wider shrink-0"
                >
                  {loading ? (
                    <span className="flex items-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin" /> Buscando...
                    </span>
                  ) : (
                    "Consultar Legajo"
                  )}
                </Button>
              </form>
            </div>

            {error && (
              <div className="flex items-start gap-3 p-4 rounded-xl bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] text-xs font-medium mt-4 animate-in fade-in duration-200">
                <AlertCircle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">No pudimos consultar los datos</p>
                  <p className="mt-0.5">{error}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* OFFICIAL REPORT DOSSIER */}
        {reportData && (
          <div className="space-y-6 animate-in fade-in duration-300">
            {/* Dark Carbon Student Official Plaque */}
            <div className="bg-[#14171F] text-white rounded-2xl p-6 sm:p-8 border border-[#2A2E3D] shadow-md flex flex-col md:flex-row md:items-center justify-between gap-6 print-card">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#A5B4FC] bg-white/10 px-2.5 py-1 rounded-md border border-white/15">
                    Acta Oficial de Calificaciones · Notyx Edu
                  </span>
                  {reportData.classes?.[0]?.house && (
                    <span className="text-[11px] font-semibold text-[#FDE68A] bg-[#D97706]/20 px-2.5 py-0.5 rounded-md border border-[#D97706]/40 flex items-center gap-1.5">
                      <span>{reportData.classes[0].house.icon}</span>
                      <span>Casa {reportData.classes[0].house.name}</span>
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="font-['Bricolage_Grotesque'] font-extrabold text-3xl sm:text-4xl tracking-tight text-white leading-tight">
                    {reportData.student.full_name}
                  </h3>
                  <p className="text-[#CBD5E1] font-mono tabular-nums text-xs sm:text-sm mt-1.5 flex items-center gap-2">
                    <span>DNI {reportData.student.dni}</span>
                    <span>·</span>
                    <span>Estudiante Regular</span>
                  </p>
                </div>

                {reportData.classes && reportData.classes.length > 0 && (
                  <div className="pt-1 flex flex-wrap gap-2">
                    {reportData.classes.map((cls, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 bg-white/10 px-3 py-1 rounded-lg text-xs font-medium text-[#E2E8F0] border border-white/15"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-[#A5B4FC]" />
                        <span>{cls.class_name}</span>
                        {cls.teacher_name && (
                          <span className="text-[#94A3B8]">({cls.teacher_name})</span>
                        )}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row md:flex-col items-stretch sm:items-center md:items-end gap-3 shrink-0">
                <div className="bg-white/10 border border-white/15 px-6 py-4 rounded-xl text-center min-w-[170px]">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#94A3B8] block">
                    Promedio General
                  </span>
                  <div className="font-mono tabular-nums font-bold text-4xl text-white mt-1 flex items-baseline justify-center gap-1">
                    <span>{computedOverallAvg10 !== null ? formatAverageScore(computedOverallAvg10) : reportData.overallAvg}</span>
                    <span className="text-lg text-[#94A3B8]">{computedOverallAvg10 !== null ? "/10" : "%"}</span>
                  </div>
                  <span
                    className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full mt-2 border ${
                      getAverageStatus(computedOverallPct).color
                    }`}
                  >
                    {getAverageStatus(computedOverallPct).label}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 no-print">
                  <Button
                    onClick={() =>
                      exportTutorReportPDF({
                        reportData,
                        c1Stats: c1GradeStats,
                        c2Stats: c2GradeStats,
                        activeStats: activePeriodStats,
                        overallAvg10: computedOverallAvg10,
                        overallStatusLabel: getAverageStatus(computedOverallPct).label,
                        filteredGrades,
                        filterCuatrimestre,
                      })
                    }
                    className="bg-white hover:bg-[#F6F5F0] text-[#14171F] border border-white rounded-xl px-4 h-10 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-[#3730A3]" /> Descargar Boletín PDF
                  </Button>
                  <Button
                    onClick={handlePrint}
                    variant="ghost"
                    className="text-[#E2E8F0] hover:text-white hover:bg-white/10 rounded-xl px-3 h-10 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" /> Imprimir
                  </Button>
                  <Button
                    onClick={handleReset}
                    variant="ghost"
                    className="text-[#CBD5E1] hover:text-white hover:bg-white/10 rounded-xl px-3 h-10 text-xs font-semibold cursor-pointer"
                  >
                    Nueva Búsqueda
                  </Button>
                </div>
              </div>
            </div>

            {/* 3 Tabular Academic KPIs + Category Breakdown */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white border border-[#E2DEC9] p-5 rounded-2xl print-card shadow-[0_2px_6px_rgba(20,23,31,0.04)]">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#6E7687]">
                    1º Cuatrimestre
                  </span>
                  <TrendingUp className="w-4 h-4 text-[#3730A3]" />
                </div>
                <div className="font-mono tabular-nums font-bold text-3xl text-[#14171F] mt-1">
                  {c1GradeStats.overallAvg !== null ? `${formatAverageScore(c1GradeStats.overallAvg)}/10` : "—"}
                </div>
                <p className="text-xs font-medium text-[#475063] mt-1">
                  {c1GradeStats.overallAvg !== null
                    ? c1GradeStats.overallAvg >= 6
                      ? "Trayectoria aprobada"
                      : "En proceso de compensación"
                    : "Sin calificaciones registradas"}
                </p>
              </div>

              <div className="bg-white border border-[#E2DEC9] p-5 rounded-2xl print-card shadow-[0_2px_6px_rgba(20,23,31,0.04)]">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#6E7687]">
                    2º Cuatrimestre
                  </span>
                  <TrendingUp className="w-4 h-4 text-[#3730A3]" />
                </div>
                <div className="font-mono tabular-nums font-bold text-3xl text-[#14171F] mt-1">
                  {c2GradeStats.overallAvg !== null ? `${formatAverageScore(c2GradeStats.overallAvg)}/10` : "—"}
                </div>
                <p className="text-xs font-medium text-[#475063] mt-1">
                  {c2GradeStats.overallAvg !== null
                    ? c2GradeStats.overallAvg >= 6
                      ? "Trayectoria aprobada"
                      : "En proceso de compensación"
                    : "En desarrollo actual"}
                </p>
              </div>

              <div className="bg-white border border-[#E2DEC9] p-5 rounded-2xl print-card shadow-[0_2px_6px_rgba(20,23,31,0.04)]">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#6E7687]">
                    Asistencia General
                  </span>
                  <CheckCircle2 className="w-4 h-4 text-[#059669]" />
                </div>
                <div className="font-mono tabular-nums font-bold text-3xl text-[#059669] mt-1">
                  {reportData.attendancePct}%
                </div>
                <p className="text-xs font-medium text-[#475063] mt-1">
                  <span className="font-mono tabular-nums font-bold">{reportData.attendanceStats?.present || 0}</span> de{" "}
                  <span className="font-mono tabular-nums font-bold">{reportData.attendanceStats?.total || 0}</span> clases registradas
                </p>
              </div>
            </div>

            {/* 3 Independent Category Averages (Clases / Trabajos Prácticos / Exámenes) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-white border border-[#E2DEC9] p-4 rounded-xl print-card flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#6E7687] block">
                    Promedio Clases
                  </span>
                  <span className="text-[11px] text-[#475063]">
                    {activePeriodStats.classGradedCount} eval. calificadas
                  </span>
                </div>
                <span className="font-mono tabular-nums font-bold text-xl text-[#14171F]">
                  {activePeriodStats.classAvg !== null ? `${formatAverageScore(activePeriodStats.classAvg)}/10` : "—"}
                </span>
              </div>
              <div className="bg-[#ECFDF5]/60 border border-[#A7F3D0] p-4 rounded-xl print-card flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#065F46] block">
                    Promedio Trabajos Prácticos
                  </span>
                  <span className="text-[11px] text-[#065F46]">
                    {activePeriodStats.tpGradedCount} TPs calificados
                  </span>
                </div>
                <span className="font-mono tabular-nums font-bold text-xl text-[#065F46]">
                  {activePeriodStats.tpAvg !== null ? `${formatAverageScore(activePeriodStats.tpAvg)}/10` : "—"}
                </span>
              </div>
              <div className="bg-[#EEF2FF]/60 border border-[#C7D2FE] p-4 rounded-xl print-card flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#3730A3] block">
                    Promedio Exámenes
                  </span>
                  <span className="text-[11px] text-[#3730A3]">
                    {activePeriodStats.examGradedCount} exámenes calificados
                  </span>
                </div>
                <span className="font-mono tabular-nums font-bold text-xl text-[#3730A3]">
                  {activePeriodStats.examAvg !== null ? `${formatAverageScore(activePeriodStats.examAvg)}/10` : "—"}
                </span>
              </div>
            </div>

            {/* Segmented Navigation Bar */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 no-print">
              <div className="apple-segmented-control">
                <button
                  type="button"
                  onClick={() => setActiveTab("grades")}
                  className={`apple-segmented-item ${activeTab === "grades" ? "active" : ""}`}
                >
                  <Award className="w-4 h-4 text-[#3730A3]" />
                  <span>Calificaciones ({reportData.grades?.length || 0})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("attendance")}
                  className={`apple-segmented-item ${activeTab === "attendance" ? "active" : ""}`}
                >
                  <Calendar className="w-4 h-4 text-[#059669]" />
                  <span>Asistencia ({reportData.attendance?.length || 0})</span>
                </button>
              </div>

              {activeTab === "grades" && (
                <div className="apple-segmented-control">
                  <button
                    type="button"
                    onClick={() => setFilterCuatrimestre(0)}
                    className={`apple-segmented-item ${filterCuatrimestre === 0 ? "active" : ""}`}
                  >
                    Todos
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterCuatrimestre(1)}
                    className={`apple-segmented-item ${filterCuatrimestre === 1 ? "active" : ""}`}
                  >
                    1º Cuatrimestre
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterCuatrimestre(2)}
                    className={`apple-segmented-item ${filterCuatrimestre === 2 ? "active" : ""}`}
                  >
                    2º Cuatrimestre
                  </button>
                </div>
              )}

              {activeTab === "attendance" && (
                <div className="apple-segmented-control">
                  <button
                    type="button"
                    onClick={() => setFilterAttStatus("all")}
                    className={`apple-segmented-item ${filterAttStatus === "all" ? "active" : ""}`}
                  >
                    Todas
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterAttStatus("present")}
                    className={`apple-segmented-item ${filterAttStatus === "present" ? "active" : ""}`}
                  >
                    Presentes
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterAttStatus("absent")}
                    className={`apple-segmented-item ${filterAttStatus === "absent" ? "active" : ""}`}
                  >
                    Inasistencias
                  </button>
                </div>
              )}
            </div>

            {/* TAB CONTENT: GRADES LEDGER */}
            {activeTab === "grades" && (
              <div className="bg-white rounded-2xl p-5 sm:p-7 border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] print-card">
                <div className="flex items-center justify-between mb-5 border-b border-[#EFECE4] pb-3.5">
                  <h4 className="font-['Bricolage_Grotesque'] font-extrabold text-xl text-[#14171F] flex items-center gap-2">
                    <Award className="w-5 h-5 text-[#3730A3]" /> Registro Analítico de Evaluaciones
                  </h4>
                  <span className="text-xs font-mono font-bold text-[#6E7687]">
                    {filteredGrades.length} registro(s)
                  </span>
                </div>

                {filteredGrades.length === 0 ? (
                  <div className="text-center py-12 space-y-2">
                    <FileText className="w-9 h-9 text-[#6E7687]/40 mx-auto" />
                    <p className="text-[#475063] font-semibold text-sm">
                      No hay evaluaciones registradas para este período.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#EFECE4]">
                    {filteredGrades.map((g, idx) => {
                      const pct = g.max_score > 0 ? (Number(g.score) / Number(g.max_score)) * 100 : 0;
                      return (
                        <div
                          key={g.grade_id || idx}
                          className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                        >
                          <div className="space-y-1 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              {(() => {
                                const cMeta = getCriteriaTypeMeta(getCriteriaType(g.criteria_name));
                                return (
                                  <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md border ${cMeta.badgeClass}`}>
                                    {cMeta.icon} {cMeta.shortLabel}
                                  </span>
                                );
                              })()}
                              <span className="font-['Bricolage_Grotesque'] font-bold text-base text-[#14171F]">
                                {getCriteriaCleanName(g.criteria_name) || g.criteria_name || "Evaluación"}
                              </span>
                              <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md bg-[#EFECE4] text-[#475063] border border-[#E2DEC9]">
                                {g.cuatrimestre}º Cuatrimestre
                              </span>
                            </div>

                            <p className="text-xs font-medium text-[#6E7687] flex flex-wrap items-center gap-2">
                              <span className="text-[#475063] font-semibold">{g.class_name}</span>
                              <span>·</span>
                              <span className="font-mono">
                                {g.session_date
                                  ? format(new Date(g.session_date + "T12:00:00"), "d 'de' MMMM, yyyy", { locale: es })
                                  : "Fecha sin asignar"}
                              </span>
                            </p>
                          </div>

                          <div className="flex items-center gap-4 shrink-0">
                            <div
                              className={`min-w-[68px] px-3 py-2 rounded-xl flex items-center justify-center font-mono tabular-nums font-bold text-lg border ${
                                pct >= 70
                                  ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                                  : pct >= 40
                                  ? "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]"
                                  : "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]"
                              }`}
                            >
                              {g.score}
                              <span className="text-xs font-medium opacity-75 ml-1">/{g.max_score}</span>
                            </div>
                          </div>

                          {g.comment && (
                            <div className="lg:max-w-md w-full p-3 rounded-xl bg-[#FBF9F5] border border-[#E2DEC9] text-[#475063] text-xs font-medium">
                              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#6E7687] block mb-0.5 flex items-center gap-1">
                                <MessageSquareQuote className="w-3 h-3 text-[#3730A3]" /> Nota Docente
                              </span>
                              <p className="italic text-[#14171F]">"{g.comment}"</p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB CONTENT: ATTENDANCE */}
            {activeTab === "attendance" && (
              <div className="bg-white rounded-2xl p-5 sm:p-7 border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] print-card">
                <div className="flex items-center justify-between mb-5 border-b border-[#EFECE4] pb-3.5">
                  <h4 className="font-['Bricolage_Grotesque'] font-extrabold text-xl text-[#14171F] flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-[#059669]" /> Registro Diario de Asistencia
                  </h4>
                  <span className="text-xs font-mono font-bold text-[#6E7687]">
                    {filteredAttendance.length} clase(s)
                  </span>
                </div>

                {filteredAttendance.length === 0 ? (
                  <div className="text-center py-12 space-y-2">
                    <Calendar className="w-9 h-9 text-[#6E7687]/40 mx-auto" />
                    <p className="text-[#475063] font-semibold text-sm">
                      No hay registros de asistencia en esta categoría.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#EFECE4]">
                    {filteredAttendance.map((att, idx) => {
                      const isPresent = att.is_present || att.status === "present";
                      const isLate = att.status === "late";
                      const isJustified = att.status === "justified";

                      return (
                        <div
                          key={att.session_id || idx}
                          className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-['Bricolage_Grotesque'] font-bold text-base text-[#14171F] capitalize">
                                {att.session_date
                                  ? format(new Date(att.session_date + "T12:00:00"), "EEEE d 'de' MMMM, yyyy", { locale: es })
                                  : "Fecha no registrada"}
                              </span>
                              <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md bg-[#EFECE4] text-[#475063] border border-[#E2DEC9]">
                                {att.cuatrimestre}º Cuatrimestre
                              </span>
                            </div>

                            <p className="text-xs font-medium text-[#6E7687]">{att.class_name}</p>

                            {att.observation && (
                              <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs font-medium">
                                <MessageSquareQuote className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                                <span>Observación del día: {att.observation}</span>
                              </div>
                            )}
                          </div>

                          <div className="shrink-0 self-end sm:self-center">
                            {isPresent ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] text-xs font-mono font-bold uppercase">
                                <CheckCircle2 className="w-4 h-4 text-[#059669]" /> Presente
                              </span>
                            ) : isLate ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] text-xs font-mono font-bold uppercase">
                                <Clock className="w-4 h-4 text-[#D97706]" /> Llegada Tarde
                              </span>
                            ) : isJustified ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EEF2FF] text-[#312E81] border border-[#C7D2FE] text-xs font-mono font-bold uppercase">
                                <ShieldCheck className="w-4 h-4 text-[#3730A3]" /> Justificado
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] text-xs font-mono font-bold uppercase">
                                <XCircle className="w-4 h-4 text-[#DC2626]" /> Ausente
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
