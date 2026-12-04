import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { useParams, useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { GraduationCap, Users, Clock, Trophy, LayoutGrid, List, Search, Pin, PinOff, History, CheckCircle2, TrendingUp, Sparkles, Medal, Flame, Heart, ChevronRight, ChevronDown } from "lucide-react";
import { calculateGamification } from "../../lib/gamificationEngine";
import {
  getCriteriaType,
  getCriteriaCleanName,
  getCriteriaTypeMeta,
} from "../../lib/pedagogicalReportEngine";
import {
  calculateCategoryAverages,
  formatAverageScore,
} from "../../lib/gradeCalculations";
import AchievementToast from "../../components/AchievementToast";
import StudentCard from "../../components/gamification/StudentCard";

export default function PublicClassView() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [viewMode, setViewMode] = useState("cards"); // Always cards by default for public
  const [searchTerm, setSearchTerm] = useState("");
  const [pinnedStudent, setPinnedStudent] = useState(null);
  const [sessionFilter, setSessionFilter] = useState("latest"); // "latest", "all", or session.id
  const [cuatrimestreFilter, setCuatrimestreFilter] = useState("all"); // "all", "1", "2"
  const [categoryFilter, setCategoryFilter] = useState("all"); // "all", "exam", "assignment", "class"
  const [tableSubView, setTableSubView] = useState("detailed"); // "detailed" | "summary"
  const [animKey, setAnimKey] = useState(0);
  const [newBadges, setNewBadges] = useState([]);

  useEffect(() => {
    // Load pinned student from local storage
    const saved = localStorage.getItem(`pinned_${token}`);
    if (saved) setPinnedStudent(saved);
  }, [token]);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 4000);
    return () => clearInterval(interval);
  }, [token]);

  const fetchData = async () => {
    const { data: result, error: rpcError } = await supabase.rpc("get_class_live_data", { p_token: token });
    if (rpcError || result?.error) {
      setError(rpcError?.message || result?.error);
      setLoading(false);
      return;
    }

    // Enrich sessions with exact cuatrimestre from sessions table when available
    if (result?.sessions?.length > 0) {
      const sessionIds = result.sessions.map((s) => s.id).filter(Boolean);
      if (sessionIds.length > 0) {
        const { data: sessionMeta } = await supabase
          .from("sessions")
          .select("id, cuatrimestre")
          .in("id", sessionIds);
        if (sessionMeta?.length > 0) {
          const cuatriMap = Object.fromEntries(sessionMeta.map((s) => [s.id, s.cuatrimestre]));
          result.sessions = result.sessions.map((s) => ({
            ...s,
            cuatrimestre: cuatriMap[s.id] ?? s.cuatrimestre,
          }));
        }
      }
    }

    setData(result);
    setLastUpdated(new Date());
    setLoading(false);

    // --- Achievement detection ---
    // Only check for the pinned student (or first student) to avoid spamming
    const students = result?.students || [];
    const sessions = result?.sessions || [];
    if (students.length > 0 && sessions.length > 0) {
      const targetStudent = students.find(s => s.cs_id === localStorage.getItem(`pinned_${token}`)) || students[0];
      if (targetStudent) {
        const gami = calculateGamification(
          sessions,
          targetStudent.grades,
          targetStudent.attendance,
          targetStudent.spent_coins || 0
        );
        const seenKey = `seen_badges_${token}_${targetStudent.cs_id}`;
        const seen = JSON.parse(localStorage.getItem(seenKey) || "[]");
        const fresh = gami.unlockedBadges.filter(b => b.unlocked && !seen.includes(b.id));
        if (fresh.length > 0) {
          setNewBadges(fresh);
          localStorage.setItem(seenKey, JSON.stringify([
            ...seen,
            ...fresh.map(b => b.id)
          ]));
        }
      }
    }
  };

  if (loading) return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 relative overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-blue-300/30 rounded-full blur-[100px] animate-pulse pointer-events-none" />
      <div className="text-center relative z-10 flex flex-col items-center">
        <div className="relative w-20 h-20 mb-8">
          <div className="absolute inset-0 border-4 border-slate-200 rounded-full" />
          <div className="absolute inset-0 border-4 border-blue-600 rounded-full border-t-transparent animate-spin" />
          <GraduationCap className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 text-blue-600" />
        </div>
        <p className="text-slate-800 font-black text-2xl tracking-tight">Sincronizando Aula...</p>
        <p className="text-slate-500 font-medium mt-2">Conectando con el docente en vivo</p>
      </div>
    </div>
  );

  if (error) return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 relative overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-red-300/20 rounded-full blur-[100px] pointer-events-none" />
      <div className="text-center bg-white/80 backdrop-blur-2xl p-12 rounded-[40px] border border-slate-200 shadow-2xl shadow-slate-200/50 max-w-md relative z-10">
        <div className="w-24 h-24 bg-red-50 text-red-500 rounded-3xl mx-auto flex items-center justify-center mb-8 rotate-12 shadow-inner border border-red-100">
          <span className="text-5xl">🔗</span>
        </div>
        <h2 className="text-3xl font-black mb-3 text-slate-800 tracking-tight">Acceso Denegado</h2>
        <p className="text-slate-500 mb-10 font-medium text-base leading-relaxed">{error}</p>
        <button onClick={() => window.location.reload()} className="bg-slate-900 hover:bg-[#0c0f14] text-white w-full py-4 rounded-2xl font-black text-lg transition-all shadow-xl shadow-slate-900/20 active:scale-[0.98]">
          Reintentar conexión
        </button>
      </div>
    </div>
  );

  // Flatten all criteria across all sessions (overall history) with categorization
  const allCriteria = [];
  const sortedSessions = [...(data.sessions || [])].sort((a, b) => new Date(b.date) - new Date(a.date));
  
  sortedSessions.forEach(session => {
    (session.criteria || []).forEach(crit => {
      const type = getCriteriaType(crit.name);
      const cleanName = getCriteriaCleanName(crit.name) || crit.name;
      const meta = getCriteriaTypeMeta(type);
      allCriteria.push({
        ...crit,
        session_id: session.id,
        sessionDate: session.date,
        cuatrimestre: session.cuatrimestre || (new Date(session.date).getMonth() >= 6 ? 2 : 1),
        type,
        cleanName,
        meta,
      });
    });
  });

  // Category counts across all criteria
  const criteriaCounts = {
    all: allCriteria.length,
    exam: allCriteria.filter(c => c.type === "exam").length,
    assignment: allCriteria.filter(c => c.type === "assignment").length,
    class: allCriteria.filter(c => c.type === "class").length,
  };

  // Calculate visible items based on cuatrimestre filter & session filter
  const filteredByCuatrimestreSessions = sortedSessions.filter(s => {
    if (cuatrimestreFilter === "all") return true;
    const sCuatrimestre = s.cuatrimestre || (new Date(s.date).getMonth() >= 6 ? 2 : 1);
    return sCuatrimestre === Number(cuatrimestreFilter);
  });

  const visibleSessions = sessionFilter === "all" 
    ? filteredByCuatrimestreSessions 
    : (sessionFilter === "latest" 
        ? (filteredByCuatrimestreSessions.length > 0 ? [filteredByCuatrimestreSessions[0]] : []) 
        : filteredByCuatrimestreSessions.filter(s => s.id === sessionFilter));

  const visibleCriteria = [];
  visibleSessions.forEach(session => {
    (session.criteria || []).forEach(crit => {
      const type = getCriteriaType(crit.name);
      const cleanName = getCriteriaCleanName(crit.name) || crit.name;
      const meta = getCriteriaTypeMeta(type);
      if (categoryFilter === "all" || type === categoryFilter) {
        visibleCriteria.push({
          ...crit,
          session_id: session.id,
          sessionDate: session.date,
          cuatrimestre: session.cuatrimestre || (new Date(session.date).getMonth() >= 6 ? 2 : 1),
          type,
          cleanName,
          meta,
        });
      }
    });
  });

  const students = data.students || [];

  // Calculate totals and raw XP per student (Pass 1)
  const studentsWithRawXP = students.map(st => {
    const gamiRaw = calculateGamification(sortedSessions, st.grades, st.attendance, st.spent_coins || 0);
    return { ...st, gamiRaw };
  });

  const maxXP = Math.max(...studentsWithRawXP.map(s => s.gamiRaw.currentXP), 0);

  // Criteria scoped to selected cuatrimestre (Año, 1ºC or 2ºC) for accurate period averages
  const periodCriteria = [];
  filteredByCuatrimestreSessions.forEach((session) => {
    (session.criteria || []).forEach((crit) => {
      const type = getCriteriaType(crit.name);
      const cleanName = getCriteriaCleanName(crit.name) || crit.name;
      const meta = getCriteriaTypeMeta(type);
      periodCriteria.push({
        ...crit,
        session_id: session.id,
        sessionDate: session.date,
        cuatrimestre: session.cuatrimestre || (new Date(session.date).getMonth() >= 6 ? 2 : 1),
        type,
        cleanName,
        meta,
      });
    });
  });

  // Calculate final gamification data (Pass 2 - Relative) & 3 divided category averages
  const studentTotals = studentsWithRawXP.map(st => {
    const periodAvgs = calculateCategoryAverages(periodCriteria, (crit) => st.grades?.[crit.id]);
    const annualAvgs = calculateCategoryAverages(allCriteria, (crit) => st.grades?.[crit.id]);

    const total = visibleCriteria.reduce((sum, crit) => {
      const score = st.grades?.[crit.id];
      return sum + (score != null ? Number(score) : 0);
    }, 0);
    const max = visibleCriteria.reduce((sum, crit) => sum + (crit.max_score || 0), 0);

    const gami = calculateGamification(sortedSessions, st.grades, st.attendance, st.spent_coins || 0, maxXP);

    return {
      ...st,
      total,
      max,
      overallTotal: annualAvgs.overallAvg ?? 0,
      classAvg: periodAvgs.classAvg,
      tpAvg: periodAvgs.tpAvg,
      examAvg: periodAvgs.examAvg,
      overallAvg: periodAvgs.overallAvg,
      overallPct: periodAvgs.overallPct,
      gami,
    };
  });

  // Sort students: pinned first, then highest overall total (to keep ranking stable)
  const sortedStudents = [...studentTotals].sort((a, b) => {
    if (a.cs_id === pinnedStudent) return -1;
    if (b.cs_id === pinnedStudent) return 1;
    return b.overallTotal - a.overallTotal;
  });

  const filteredStudents = sortedStudents.filter(st => 
    st.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const togglePin = (csId) => {
    const newVal = pinnedStudent === csId ? null : csId;
    setPinnedStudent(newVal);
    if (newVal) localStorage.setItem(`pinned_${token}`, newVal);
    else localStorage.removeItem(`pinned_${token}`);
  };

  const getScoreBadge = (score, max) => {
    if (score == null) return "text-[#6E7687] bg-[#F6F5F0] border-[#E2DEC9]";
    const pct = max > 0 ? score / max : 0;
    if (pct >= 0.8) return "text-[#065F46] bg-[#ECFDF5] border-[#A7F3D0]";
    if (pct >= 0.6) return "text-[#92400E] bg-[#FFFBEB] border-[#FDE68A]";
    return "text-[#991B1B] bg-[#FEF2F2] border-[#FECACA]";
  };

  const calculateOverallPercentage = (total, max) => {
    if (max === 0) return 0;
    return total / max;
  };

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#14171F] relative">

      {/* Editorial Compact Header */}
      <header className="bg-[#FBF9F5]/95 backdrop-blur-md border-b border-[#E2DEC9] sticky top-0 z-40">
        <div className="w-full max-w-7xl mx-auto px-3 sm:px-4 py-2 sm:py-2.5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 sm:gap-2.5">
            
            {/* Class Info & Live Status + View Toggle on Mobile */}
            <div className="flex items-center justify-between gap-3 min-w-0">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="bg-[#14171F] p-1.5 sm:p-2 rounded-xl shrink-0">
                  <GraduationCap className="w-4 h-4 sm:w-5 sm:h-5 text-[#C7D2FE]" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="font-['Bricolage_Grotesque'] font-extrabold text-base sm:text-lg md:text-xl tracking-tight text-[#14171F] leading-tight truncate">
                      {data.class_name}
                    </h1>
                    <div className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-mono font-bold text-[#065F46] bg-[#ECFDF5] px-2 py-0.5 rounded-full border border-[#A7F3D0] shrink-0">
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#059669] opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#059669]"></span>
                      </span>
                      VIVO
                    </div>
                    {lastUpdated && (
                      <span className="text-[10px] text-[#6E7687] font-mono font-semibold tracking-wide flex items-center gap-1 shrink-0 hidden sm:inline-flex tabular-nums">
                        <Clock className="w-3 h-3 text-[#6E7687]" />
                        {format(lastUpdated, "HH:mm")}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* View Mode Toggle (Mobile / Tablet compact placement) */}
              <div className="flex lg:hidden bg-[#EFECE4] p-0.5 rounded-xl border border-[#E2DEC9] shrink-0">
                <button 
                  onClick={() => setViewMode("table")}
                  className={`p-1.5 rounded-lg transition-colors flex items-center justify-center cursor-pointer ${
                    viewMode === "table" ? "bg-white text-[#14171F] font-bold border border-[#D5D0BC]" : "text-[#6E7687] hover:text-[#14171F]"
                  }`}
                  title="Vista Planilla"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
                <button 
                  onClick={() => setViewMode("cards")}
                  className={`p-1.5 rounded-lg transition-colors flex items-center justify-center cursor-pointer ${
                    viewMode === "cards" ? "bg-white text-[#14171F] font-bold border border-[#D5D0BC]" : "text-[#6E7687] hover:text-[#14171F]"
                  }`}
                  title="Vista Tarjetas"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Controls Bar: Search + Cuatrimestre + Session + View Toggle (Desktop) */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1 lg:pt-0 border-t border-[#E2DEC9] lg:border-t-0">
              {/* Search bar */}
              <div className="relative flex-1 sm:w-44 lg:w-48 shrink-0">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#6E7687]" />
                <input 
                  type="text"
                  placeholder="Buscar alumno..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-white border border-[#D5D0BC] rounded-lg py-1 pl-7 pr-2.5 text-xs font-medium text-[#14171F] outline-none focus:border-[#3730A3] focus:ring-2 focus:ring-[#3730A3]/15 transition-[border-color,box-shadow] duration-150 placeholder:text-[#6E7687]"
                />
              </div>

              {/* Cuatrimestre Selector */}
              <div className="flex bg-[#EFECE4] p-0.5 rounded-lg border border-[#E2DEC9] shrink-0 gap-0.5">
                <button
                  onClick={() => { setCuatrimestreFilter("all"); setAnimKey(k => k + 1); }}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                    cuatrimestreFilter === "all" ? "bg-[#14171F] text-white" : "text-[#475063] hover:text-[#14171F]"
                  }`}
                >
                  Año
                </button>
                <button
                  onClick={() => { setCuatrimestreFilter("1"); setAnimKey(k => k + 1); }}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                    cuatrimestreFilter === "1" ? "bg-[#14171F] text-white" : "text-[#475063] hover:text-[#14171F]"
                  }`}
                >
                  1ºC
                </button>
                <button
                  onClick={() => { setCuatrimestreFilter("2"); setAnimKey(k => k + 1); }}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                    cuatrimestreFilter === "2" ? "bg-[#3730A3] text-white" : "text-[#475063] hover:text-[#14171F]"
                  }`}
                >
                  2ºC
                </button>
              </div>

              {/* Session Filter */}
              <div className="relative shrink-0">
                <History className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-[#6E7687] pointer-events-none" />
                <select 
                  value={sessionFilter}
                  onChange={(e) => { setSessionFilter(e.target.value); setAnimKey(k => k + 1); }}
                  className="appearance-none bg-white border border-[#D5D0BC] rounded-lg py-1 pl-6 pr-6 text-[11px] font-semibold text-[#14171F] outline-none focus:border-[#3730A3] cursor-pointer"
                >
                  <option value="latest">Hoy (Última)</option>
                  <option value="all">Todas las Clases</option>
                  {filteredByCuatrimestreSessions.map(s => (
                    <option key={s.id} value={s.id}>
                      {format(new Date(s.date + "T12:00:00"), "d 'de' MMM", { locale: es })}
                    </option>
                  ))}
                </select>
                <div className="absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none">
                  <ChevronDown className="w-3 h-3 text-[#6E7687]" />
                </div>
              </div>

              {/* View Mode Toggle (Desktop placement) */}
              <div className="hidden lg:flex bg-[#EFECE4] p-0.5 rounded-lg border border-[#E2DEC9] shrink-0 gap-0.5">
                <button 
                  onClick={() => setViewMode("table")}
                  className={`px-2.5 py-1 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer ${
                    viewMode === "table" ? "bg-white text-[#14171F] font-bold border border-[#D5D0BC]" : "text-[#475063] hover:text-[#14171F]"
                  }`}
                  title="Vista Planilla"
                >
                  <List className="w-3.5 h-3.5" />
                  <span className="text-[11px] font-semibold">Planilla</span>
                </button>
                <button 
                  onClick={() => setViewMode("cards")}
                  className={`px-2.5 py-1 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer ${
                    viewMode === "cards" ? "bg-white text-[#14171F] font-bold border border-[#D5D0BC]" : "text-[#475063] hover:text-[#14171F]"
                  }`}
                  title="Vista Tarjetas"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span className="text-[11px] font-semibold">Tarjetas</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      </header>

      <div className="container mx-auto px-3 sm:px-4 py-3 sm:py-4 md:py-6 max-w-[1400px]">
        {allCriteria.length === 0 || students.length === 0 ? (
          <div className="text-center py-16 lg:py-24 flex flex-col items-center bg-white rounded-2xl border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] max-w-xl mx-auto px-6">
            <div className="bg-[#EFECE4] w-20 h-20 rounded-2xl flex items-center justify-center mb-6 relative border border-[#E2DEC9]">
              <Clock className="w-9 h-9 text-[#6E7687]" />
              <div className="absolute -top-2 -right-2 w-7 h-7 bg-[#EEF2FF] rounded-lg border border-[#C7D2FE] flex items-center justify-center">
                <Sparkles className="w-3.5 h-3.5 text-[#3730A3]" />
              </div>
            </div>
            <p className="text-2xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight mb-2">Aula sin evaluar</p>
            <p className="text-[#475063] max-w-sm text-sm sm:text-base font-medium leading-relaxed">El docente aún no ha registrado calificaciones en esta clase. ¡Pronto aparecerán aquí!</p>
          </div>
        ) : viewMode === "table" ? (
          /* Table View - Executive Editorial Redesign with Category Breakdown & Alternating View */
          <div className="space-y-2.5">
            {/* Compact Table Control Toolbar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 bg-[#EFECE4] px-3 py-1.5 rounded-xl border border-[#E2DEC9]">
              <div className="shrink-0 flex justify-center">
                <div className="grid grid-cols-2 p-0.5 bg-white rounded-lg border border-[#D5D0BC] w-full sm:w-auto gap-0.5">
                  <button
                    type="button"
                    onClick={() => setTableSubView("detailed")}
                    className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                      tableSubView === "detailed" ? "bg-[#14171F] text-white" : "text-[#475063] hover:text-[#14171F]"
                    }`}
                  >
                    <List className="w-3 h-3 shrink-0" />
                    <span className="whitespace-nowrap">
                      <span className="sm:hidden">Sábana</span>
                      <span className="hidden sm:inline">Sábana Detallada</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTableSubView("summary")}
                    className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                      tableSubView === "summary" ? "bg-[#14171F] text-white" : "text-[#475063] hover:text-[#14171F]"
                    }`}
                  >
                    <GraduationCap className="w-3 h-3 shrink-0" />
                    <span className="whitespace-nowrap">
                      <span className="sm:hidden">Promedios</span>
                      <span className="hidden sm:inline">Resumen de Promedios</span>
                    </span>
                  </button>
                </div>
              </div>

              {/* Category Quick Filter Pills */}
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#6E7687] mr-0.5 hidden md:inline shrink-0">Dividir:</span>
                {[
                  { key: "all", label: "Todas", count: criteriaCounts.all },
                  { key: "exam", label: "Exámenes", count: criteriaCounts.exam },
                  { key: "assignment", label: "TPs", count: criteriaCounts.assignment },
                  { key: "class", label: "Clases", count: criteriaCounts.class },
                ].map((cat) => (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => { setCategoryFilter(cat.key); setAnimKey(k => k + 1); }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 border ${
                      categoryFilter === cat.key
                        ? "bg-[#14171F] text-white border-[#14171F]"
                        : "bg-white text-[#475063] hover:text-[#14171F] border-[#D5D0BC]"
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span className={`text-[10px] font-mono tabular-nums px-1 rounded ${categoryFilter === cat.key ? "bg-white/20 text-white" : "bg-[#EFECE4] text-[#475063]"}`}>
                      {cat.count}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {tableSubView === "summary" ? (
              /* Executive Summary Table: Divided Averages & Academic Status */
              <div className="bg-white rounded-2xl border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] overflow-hidden">
                <div className="overflow-x-auto scroll-smooth">
                  <table className="w-full text-base border-collapse min-w-[680px]">
                    <thead>
                      <tr className="bg-[#FBF9F5] text-[#475063] border-b border-[#E2DEC9]">
                        <th className="text-left px-4 sm:px-5 py-3 font-bold text-[10px] uppercase tracking-widest sticky left-0 bg-[#FBF9F5] z-20 border-r border-[#E2DEC9] min-w-[160px] sm:min-w-[200px]">
                          Alumno ({filteredStudents.length})
                        </th>
                        <th className="text-center px-3 py-3 font-bold text-[10px] uppercase tracking-wider bg-[#F6F5F0] border-l border-[#E2DEC9] min-w-[110px]">
                          Prom. Clases
                        </th>
                        <th className="text-center px-3 py-3 font-bold text-[10px] uppercase tracking-wider text-[#065F46] bg-[#ECFDF5]/60 border-l border-[#E2DEC9] min-w-[110px]">
                          Prom. TPs
                        </th>
                        <th className="text-center px-3 py-3 font-bold text-[10px] uppercase tracking-wider text-[#3730A3] bg-[#EEF2FF]/60 border-l border-[#E2DEC9] min-w-[115px]">
                          Prom. Exámenes
                        </th>
                        <th className="text-center px-3 py-3 font-bold text-[10px] uppercase tracking-wider text-[#14171F] bg-[#EEF2FF] border-l border-[#E2DEC9] min-w-[130px]">
                          Prom. General
                        </th>
                        <th className="text-center px-3 py-3 font-bold text-[10px] uppercase tracking-wider border-l border-[#E2DEC9] min-w-[115px]">
                          Condición
                        </th>
                        <th className="text-center px-3 py-3 font-bold text-[10px] uppercase tracking-wider border-l border-[#E2DEC9] min-w-[85px]">
                          Detalle
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2DEC9]/70">
                      {filteredStudents.map((student, idx) => {
                        const pct = student.overallPct !== null ? student.overallPct / 100 : calculateOverallPercentage(student.total, student.max);
                        const isPinned = student.cs_id === pinnedStudent;
                        const isPassing = student.overallAvg !== null ? student.overallAvg >= 6 : pct >= 0.6;
                        const isHonor = student.overallAvg !== null ? student.overallAvg >= 8 : pct >= 0.8;

                        return (
                          <tr
                            key={student.cs_id}
                            onClick={() => student.token && navigate(`/live/${student.token}`)}
                            className={`cursor-pointer hover:bg-[#FBF9F5] transition-colors group ${isPinned ? "bg-[#EEF2FF]/60" : "bg-white"}`}
                          >
                            <td className={`px-4 sm:px-5 py-3.5 sticky left-0 z-10 border-r border-[#E2DEC9] ${isPinned ? "bg-[#EEF2FF]" : "bg-white group-hover:bg-[#FBF9F5]"}`}>
                              <div className="flex items-center gap-2.5 sm:gap-3">
                                <button 
                                  onClick={(e) => { e.stopPropagation(); togglePin(student.cs_id); }}
                                  className={`p-1.5 rounded-lg transition-colors outline-none shrink-0 cursor-pointer ${isPinned ? "text-[#D97706] bg-[#FFFBEB] border border-[#FDE68A]" : "text-[#9CA3AF] hover:text-[#D97706] hover:bg-[#EFECE4]"}`}
                                  title={isPinned ? "Desfijar" : "Fijar Alumno"}
                                >
                                  <Pin className={`w-3.5 h-3.5 ${isPinned ? "fill-[#D97706]" : ""}`} />
                                </button>
                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-mono font-bold shrink-0 ${
                                  idx === 0 ? "bg-[#D97706] text-white" :
                                  idx === 1 ? "bg-[#6E7687] text-white" :
                                  idx === 2 ? "bg-[#92400E] text-white" :
                                  "bg-[#EFECE4] text-[#475063] border border-[#D5D0BC]"
                                }`}>
                                  {idx < 3 ? <Medal className="w-3.5 h-3.5" /> : idx + 1}
                                </div>
                                <div className="min-w-0">
                                  <span className="font-['Bricolage_Grotesque'] font-bold text-xs sm:text-sm text-[#14171F] block leading-tight truncate">
                                    {student.name}
                                  </span>
                                  <span className="text-[10px] font-mono uppercase text-[#6E7687] tracking-wider">
                                    Nv. {student.gami?.currentLevel || 1} · {student.gami?.rank?.name || "Estudiante"}
                                  </span>
                                </div>
                              </div>
                            </td>

                            {/* Promedio Clases Normales */}
                            <td className="px-4 py-3.5 text-center border-l border-[#E2DEC9] bg-[#FBF9F5]/50">
                              {typeof student.classAvg === 'number' ? (
                                <div className="flex flex-col items-center gap-1">
                                  <div className="flex items-baseline gap-1 font-mono tabular-nums">
                                    <span className="font-bold text-base text-[#14171F]">
                                      {student.classAvg.toFixed(1)}
                                    </span>
                                    <span className="text-[10px] text-[#6E7687]">/ 10</span>
                                  </div>
                                  <div className="w-16 bg-[#EFECE4] rounded-full h-1 overflow-hidden">
                                    <div
                                      className="bg-[#3730A3] h-full rounded-full"
                                      style={{ width: `${Math.min(student.classAvg * 10, 100)}%` }}
                                    />
                                  </div>
                                </div>
                              ) : (
                                <span className="text-[#D5D0BC] font-mono text-xs">—</span>
                              )}
                            </td>

                            {/* Promedio Trabajos Prácticos */}
                            <td className="px-3 py-3.5 text-center border-l border-[#E2DEC9] bg-[#ECFDF5]/35">
                              {typeof student.tpAvg === 'number' ? (
                                <div className="flex flex-col items-center gap-1">
                                  <div className="flex items-baseline gap-1 font-mono tabular-nums">
                                    <span className="font-bold text-base text-[#065F46]">
                                      {student.tpAvg.toFixed(1)}
                                    </span>
                                    <span className="text-[10px] text-[#6E7687]">/ 10</span>
                                  </div>
                                  <div className="w-14 bg-[#A7F3D0] rounded-full h-1 overflow-hidden">
                                    <div
                                      className="bg-[#059669] h-full rounded-full"
                                      style={{ width: `${Math.min(student.tpAvg * 10, 100)}%` }}
                                    />
                                  </div>
                                </div>
                              ) : (
                                <span className="text-[#9CA3AF] font-mono text-xs">—</span>
                              )}
                            </td>

                            {/* Promedio Exámenes */}
                            <td className="px-3 py-3.5 text-center border-l border-[#E2DEC9] bg-[#EEF2FF]/35">
                              {typeof student.examAvg === 'number' ? (
                                <div className="flex flex-col items-center gap-1">
                                  <div className="flex items-baseline gap-1 font-mono tabular-nums">
                                    <span className="font-bold text-base text-[#3730A3]">
                                      {student.examAvg.toFixed(1)}
                                    </span>
                                    <span className="text-[10px] text-[#6E7687]">/ 10</span>
                                  </div>
                                  <div className="w-14 bg-[#C7D2FE] rounded-full h-1 overflow-hidden">
                                    <div
                                      className="bg-[#3730A3] h-full rounded-full"
                                      style={{ width: `${Math.min(student.examAvg * 10, 100)}%` }}
                                    />
                                  </div>
                                </div>
                              ) : (
                                <span className="text-[#9CA3AF] font-mono text-xs">—</span>
                              )}
                            </td>

                            {/* Promedio General */}
                            <td className="px-3 py-3.5 text-center border-l border-[#E2DEC9] bg-[#EEF2FF]/60">
                              <div className="flex flex-col items-center gap-1">
                                <div className="flex items-baseline gap-1 font-mono tabular-nums">
                                  <span className="font-bold text-base text-[#1E1B4B]">
                                    {formatAverageScore(student.overallAvg)}
                                  </span>
                                  {student.overallPct !== null && (
                                    <span className="text-[10px] text-[#475063]">
                                      ({student.overallPct}%)
                                    </span>
                                  )}
                                </div>
                                <div className="w-14 bg-[#C7D2FE] rounded-full h-1 overflow-hidden">
                                  <div
                                    className="bg-[#3730A3] h-full rounded-full"
                                    style={{ width: `${Math.round(pct * 100)}%` }}
                                  />
                                </div>
                              </div>
                            </td>

                            {/* Condición */}
                            <td className="px-4 py-3.5 text-center border-l border-[#E2DEC9]">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold uppercase tracking-wider border ${
                                isHonor
                                  ? "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]"
                                  : isPassing
                                  ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                                  : "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]"
                              }`}>
                                {isHonor ? "Promoción" : isPassing ? "Aprobado" : "En Proceso"}
                              </span>
                            </td>

                            {/* Acción / Ver Detalle */}
                            <td className="px-4 py-3.5 text-center border-l border-[#E2DEC9]">
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); student.token && navigate(`/live/${student.token}`); }}
                                className="px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer bg-[#EFECE4] text-[#14171F] hover:bg-[#E2DEC9] border border-[#D5D0BC]"
                              >
                                Ver
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              /* Detailed Matrix Sheet: All Columns by Session with Badges & Divided Averages */
              <div className="bg-white rounded-2xl border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] overflow-hidden">
                <div className="overflow-x-auto scroll-smooth">
                  <table className="w-full text-base border-collapse min-w-[700px]">
                    <thead>
                      <tr className="bg-[#FBF9F5] text-[#475063] border-b border-[#E2DEC9]">
                        <th
                          rowSpan={2}
                          className="text-left px-4 sm:px-5 py-3 font-bold text-[10px] uppercase tracking-widest sticky left-0 bg-[#FBF9F5] z-30 border-r border-[#E2DEC9] w-[160px] sm:w-[200px]"
                        >
                          Alumno ({filteredStudents.length})
                        </th>
                        {visibleSessions.map(session => {
                          const sessionVisibleCrits = visibleCriteria.filter(c => c.session_id === session.id);
                          if (sessionVisibleCrits.length === 0) return null;
                          const sCuatrimestre = session.cuatrimestre || (new Date(session.date).getMonth() >= 6 ? 2 : 1);
                          return (
                            <th
                              key={session.id}
                              colSpan={sessionVisibleCrits.length}
                              className="px-2.5 py-2 text-center border-l border-[#E2DEC9]"
                            >
                              <div className="flex items-center justify-center gap-1.5">
                                <span className={`text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded border ${
                                  sCuatrimestre === 2 
                                    ? "bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]" 
                                    : "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                                }`}>
                                  {sCuatrimestre}ºC
                                </span>
                                <span className="font-['Bricolage_Grotesque'] font-bold text-xs sm:text-sm text-[#14171F]">
                                  {format(new Date(session.date + "T12:00:00"), "d 'de' MMM", { locale: es })}
                                </span>
                              </div>
                            </th>
                          );
                        })}
                        <th
                          rowSpan={2}
                          className="px-2.5 py-3 text-center font-bold text-[10px] uppercase tracking-wider text-[#475063] bg-[#F6F5F0] border-l border-[#E2DEC9] min-w-[82px]"
                        >
                          <div>Prom. Clases</div>
                          <div className="text-[10px] font-mono text-[#6E7687] mt-0.5">/ 10</div>
                        </th>
                        <th
                          rowSpan={2}
                          className="px-2.5 py-3 text-center font-bold text-[10px] uppercase tracking-wider text-[#065F46] bg-[#ECFDF5]/60 border-l border-[#E2DEC9] min-w-[82px]"
                        >
                          <div>Prom. TPs</div>
                          <div className="text-[10px] font-mono text-[#065F46] mt-0.5">/ 10</div>
                        </th>
                        <th
                          rowSpan={2}
                          className="px-2.5 py-3 text-center font-bold text-[10px] uppercase tracking-wider text-[#3730A3] bg-[#EEF2FF]/60 border-l border-[#E2DEC9] min-w-[92px]"
                        >
                          <div>Prom. Exám.</div>
                          <div className="text-[10px] font-mono text-[#6E7687] mt-0.5">/ 10</div>
                        </th>
                        <th
                          rowSpan={2}
                          className="px-3 sm:px-4 py-3 text-center font-bold text-[10px] uppercase tracking-widest text-[#3730A3] bg-[#EEF2FF] border-l-2 border-[#C7D2FE] sticky right-0 z-30 min-w-[95px] sm:min-w-[115px]"
                        >
                          PROM. GRAL
                        </th>
                      </tr>
                      <tr className="border-b border-[#E2DEC9] bg-[#F6F5F0]">
                        {visibleCriteria.map(crit => (
                          <th key={crit.id} className={`px-2 py-2 text-center border-l border-[#E2DEC9] min-w-[90px] ${crit.meta.headerClass}`}>
                            <div className="flex flex-col items-center gap-1">
                              <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded border ${crit.meta.badgeClass}`}>
                                {crit.meta.icon} {crit.meta.shortLabel}
                              </span>
                              <div className="text-[11px] font-['Bricolage_Grotesque'] font-bold text-[#14171F] truncate max-w-[110px] mx-auto leading-tight" title={crit.cleanName}>
                                {crit.cleanName}
                              </div>
                              <div className="text-[9px] font-mono font-semibold text-[#6E7687]">
                                MÁX: {crit.max_score}
                              </div>
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-[#E2DEC9]/70">
                      {filteredStudents.map((student, idx) => {
                        const pct = student.overallPct !== null ? student.overallPct / 100 : calculateOverallPercentage(student.total, student.max);
                        const isPinned = student.cs_id === pinnedStudent;
                        
                        return (
                        <tr
                          key={student.cs_id}
                          onClick={() => student.token && navigate(`/live/${student.token}`)}
                          className={`cursor-pointer transition-colors group hover:bg-[#FBF9F5] ${isPinned ? "bg-[#EEF2FF]/60" : "bg-white"}`}
                        >
                          <td className={`px-3 sm:px-5 py-3.5 sticky left-0 z-10 border-r border-[#E2DEC9] transition-colors group-hover:bg-[#FBF9F5] w-[170px] sm:w-[220px] ${isPinned ? "bg-[#EEF2FF]" : "bg-white"}`}>
                            <div className="flex items-center gap-2 sm:gap-3">
                              <button 
                                onClick={(e) => { e.stopPropagation(); togglePin(student.cs_id); }}
                                className={`p-1.5 rounded-lg transition-colors outline-none shrink-0 cursor-pointer ${isPinned ? "text-[#D97706] bg-[#FFFBEB] border border-[#FDE68A]" : "text-[#9CA3AF] hover:text-[#D97706] hover:bg-[#EFECE4]"}`}
                                title={isPinned ? "Desfijar" : "Fijar Alumno"}
                              >
                                <Pin className={`w-3.5 h-3.5 ${isPinned ? "fill-[#D97706]" : ""}`} />
                              </button>
                              
                              <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-xs font-mono font-bold shrink-0 ${
                                isPinned ? "bg-[#3730A3] text-white" :
                                idx === 0 ? "bg-[#D97706] text-white" :
                                idx === 1 ? "bg-[#6E7687] text-white" :
                                idx === 2 ? "bg-[#92400E] text-white" :
                                "bg-[#EFECE4] text-[#475063] border border-[#D5D0BC]"
                              }`}>
                                {idx < 3 && !isPinned ? <Medal className="w-3.5 h-3.5" /> : idx + 1}
                              </div>
                              
                              <div className="flex flex-col justify-center min-w-0 flex-1">
                                <span 
                                  className="font-['Bricolage_Grotesque'] font-bold text-xs sm:text-sm text-[#14171F] tracking-tight truncate leading-tight block w-full"
                                  title={student.name}
                                >
                                  {student.name}
                                </span>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <span className="text-[9px] font-mono font-bold uppercase px-1.5 rounded bg-[#EFECE4] text-[#475063] border border-[#D5D0BC]">
                                    Nv. {student.gami?.currentLevel || 1}
                                  </span>
                                  {student.gami?.streak > 1 && (
                                    <span className="text-[9px] font-mono font-bold text-[#D97706] flex items-center gap-0.5 tabular-nums">
                                      <Flame className="w-2.5 h-2.5 fill-[#D97706]" /> {student.gami.streak}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>

                          {visibleCriteria.map(crit => {
                            const score = student.grades?.[crit.id];
                            return (
                              <td key={crit.id} className="px-2 py-3 text-center border-l border-[#E2DEC9]/70 transition-colors">
                                {score != null ? (
                                  <div className="inline-flex flex-col items-center justify-center">
                                    <span className={`w-8 h-8 rounded-lg font-mono font-bold tabular-nums text-sm flex items-center justify-center border ${getScoreBadge(Number(score), crit.max_score || 10)}`}>
                                      {score}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-[#D5D0BC] font-mono text-xs">—</span>
                                )}
                              </td>
                            );
                          })}
                          
                          {/* Promedio Clases */}
                          <td className="px-2.5 py-3 text-center border-l border-[#E2DEC9] bg-[#FBF9F5]/60">
                            {typeof student.classAvg === 'number' ? (
                              <span className="font-mono font-bold tabular-nums text-sm text-[#14171F]">
                                {student.classAvg.toFixed(1)}
                              </span>
                            ) : (
                              <span className="text-[#D5D0BC] font-mono text-xs">—</span>
                            )}
                          </td>

                          {/* Promedio TPs */}
                          <td className="px-2.5 py-3 text-center border-l border-[#E2DEC9] bg-[#ECFDF5]/35">
                            {typeof student.tpAvg === 'number' ? (
                              <span className="font-mono font-bold tabular-nums text-sm text-[#065F46]">
                                {student.tpAvg.toFixed(1)}
                              </span>
                            ) : (
                              <span className="text-[#D5D0BC] font-mono text-xs">—</span>
                            )}
                          </td>

                          {/* Promedio Exámenes */}
                          <td className="px-2.5 py-3 text-center border-l border-[#E2DEC9] bg-[#EEF2FF]/35">
                            {typeof student.examAvg === 'number' ? (
                              <span className="font-mono font-bold tabular-nums text-sm text-[#3730A3]">
                                {student.examAvg.toFixed(1)}
                              </span>
                            ) : (
                              <span className="text-[#D5D0BC] font-mono text-xs">—</span>
                            )}
                          </td>

                          {/* PROM. GRAL Sticky Right */}
                          <td className={`px-3 sm:px-4 py-3 text-center sticky right-0 z-10 border-l-2 border-[#C7D2FE] ${isPinned ? "bg-[#EEF2FF]" : "bg-white group-hover:bg-[#FBF9F5]"}`}>
                            <div className="flex flex-col items-center gap-0.5">
                              <div className="flex items-baseline gap-1 font-mono tabular-nums">
                                <span className="font-bold text-sm sm:text-base text-[#3730A3]">
                                  {formatAverageScore(student.overallAvg)}
                                </span>
                                <span className="text-[10px] text-[#6E7687]">
                                  / 10
                                </span>
                                {student.overallPct !== null && (
                                  <span className="text-[9px] font-bold text-[#3730A3] bg-[#EEF2FF] px-1 rounded border border-[#C7D2FE] ml-0.5">
                                    {student.overallPct}%
                                  </span>
                                )}
                              </div>
                              <div className="w-14 sm:w-16 bg-[#EFECE4] rounded-full h-1 overflow-hidden mt-0.5">
                                <div 
                                  className="bg-[#3730A3] h-full rounded-full transition-[width] duration-500" 
                                  style={{ width: `${Math.round(pct * 100)}%` }}
                                />
                              </div>
                            </div>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Mobile Scroll Hint */}
            <div className="md:hidden flex items-center justify-center gap-1.5 text-[11px] font-medium text-[#6E7687] py-1">
              <span>← Deslizá para ver todas las columnas →</span>
            </div>
          </div>
        ) : (
          /* Cards View for Mobile/Alternative */
          <div key={animKey} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 max-w-7xl mx-auto">
            {filteredStudents.map((st, idx) => {
              const pct = st.overallPct !== null ? st.overallPct / 100 : calculateOverallPercentage(st.total, st.max);
              const isPinned = st.cs_id === pinnedStudent;
              const isTop3 = idx < 3 && !isPinned;

              return (
                <StudentCard 
                  key={st.cs_id}
                  student={{...st, pct}}
                  isPinned={isPinned}
                  isTop3={isTop3}
                  rankIndex={idx}
                  onClick={() => st.token && navigate(`/live/${st.token}`)}
                />
              );
            })}
          </div>
        )}

      </div>

      {/* Achievement Toast */}
      {newBadges.length > 0 && <AchievementToast badges={newBadges} />}
    </div>
  );
}
