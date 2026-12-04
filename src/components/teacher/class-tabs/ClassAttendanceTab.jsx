import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import {
  CalendarPlus,
  UserCheck,
  ShieldAlert,
  Sparkles,
  Search,
  Download,
  Filter,
} from "lucide-react";
import { Button } from "../../ui/button";
import { exportAttendanceMatrixToCSV } from "../../../lib/reportExporter";

export default function ClassAttendanceTab({
  classData,
  sessions,
  students,
  allAttendance,
  cuatrimestreFilter,
  getStudentName,
  onOpenQuickAttendance,
}) {
  const [attendanceSearch, setAttendanceSearch] = useState("");
  const [attendanceRiskFilter, setAttendanceRiskFilter] = useState("all"); // "all" | "risk"
  const [attendanceSessionFilter, setAttendanceSessionFilter] = useState("all"); // "all" | session.id

  const cuatrimestreSessions = useMemo(() => {
    return sessions
      .filter((s) => {
        if (cuatrimestreFilter === "all") return true;
        const sCuatri = s.cuatrimestre || (new Date(s.date).getMonth() >= 6 ? 2 : 1);
        return sCuatri === Number(cuatrimestreFilter);
      })
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [sessions, cuatrimestreFilter]);

  const relevantSessions = useMemo(() => {
    return attendanceSessionFilter === "all"
      ? cuatrimestreSessions
      : cuatrimestreSessions.filter((s) => s.id === attendanceSessionFilter);
  }, [cuatrimestreSessions, attendanceSessionFilter]);

  const attMap = useMemo(() => {
    const map = {};
    allAttendance.forEach((a) => {
      map[`${a.session_id}_${a.class_student_id}`] = a;
    });
    return map;
  }, [allAttendance]);

  const studentStats = useMemo(() => {
    return students.map((st) => {
      let pCount = 0;
      let tCount = 0;
      let jCount = 0;
      let aCount = 0;
      let obsCount = 0;

      relevantSessions.forEach((s) => {
        const rec = attMap[`${s.id}_${st.id}`];
        let stStatus = "present";
        if (rec) {
          if (rec.is_present === false) {
            stStatus = rec.status === "justified" ? "justified" : "absent";
          } else {
            stStatus = rec.status || "present";
          }
          if (rec.observation) obsCount++;
        }
        if (stStatus === "present") pCount++;
        else if (stStatus === "late") tCount++;
        else if (stStatus === "justified") jCount++;
        else if (stStatus === "absent") aCount++;
      });

      const totalS = relevantSessions.length;
      const attended = pCount + tCount;
      const percentage = totalS > 0 ? Math.round((attended / totalS) * 100) : 100;
      const isAtRisk = totalS >= 2 && percentage < 75;

      return {
        student: st,
        pCount,
        tCount,
        jCount,
        aCount,
        obsCount,
        percentage,
        isAtRisk,
        attended,
      };
    });
  }, [students, relevantSessions, attMap]);

  const { totalSessionsCount, atRiskCount, perfectAttendanceCount, totalClassPercentage } =
    useMemo(() => {
      const totalS = relevantSessions.length;
      const totalSt = students.length;
      const atRisk = studentStats.filter((s) => s.isAtRisk).length;
      const perfect = studentStats.filter((s) => s.percentage === 100 && totalS > 0).length;
      const totalClassPct =
        totalSt > 0
          ? Math.round(studentStats.reduce((sum, s) => sum + s.percentage, 0) / totalSt)
          : 100;

      return {
        totalSessionsCount: totalS,
        atRiskCount: atRisk,
        perfectAttendanceCount: perfect,
        totalClassPercentage: totalClassPct,
      };
    }, [relevantSessions.length, students.length, studentStats]);

  const displayList = useMemo(() => {
    return studentStats.filter((item) => {
      const nameMatch =
        getStudentName(item.student).toLowerCase().includes(attendanceSearch.toLowerCase()) ||
        (item.student.dni && item.student.dni.includes(attendanceSearch));
      if (!nameMatch) return false;
      if (attendanceRiskFilter === "risk") return item.isAtRisk;
      return true;
    });
  }, [studentStats, attendanceSearch, attendanceRiskFilter, getStudentName]);

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Top Metrics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-[#E2DEC9] rounded-2xl p-4 shadow-[0_2px_6px_rgba(20,23,31,0.04)]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono font-bold uppercase text-[#6E7687]">Asistencia Global</span>
            <div className="w-8 h-8 rounded-lg bg-[#EEF2FF] border border-[#C7D2FE] text-[#3730A3] flex items-center justify-center">
              <UserCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <span className="font-mono tabular-nums font-bold text-2xl sm:text-3xl text-[#14171F]">{totalClassPercentage}%</span>
            <p className="text-xs text-[#475063] font-medium mt-0.5">Promedio de la materia</p>
          </div>
        </div>

        <div className="bg-white border border-[#E2DEC9] rounded-2xl p-4 shadow-[0_2px_6px_rgba(20,23,31,0.04)]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono font-bold uppercase text-[#6E7687]">Clases Dictadas</span>
            <div className="w-8 h-8 rounded-lg bg-[#F6F5F0] border border-[#E2DEC9] text-[#475063] flex items-center justify-center">
              <CalendarPlus className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <span className="font-mono tabular-nums font-bold text-2xl sm:text-3xl text-[#14171F]">{totalSessionsCount}</span>
            <p className="text-xs text-[#475063] font-medium mt-0.5">
              {cuatrimestreFilter === "all" ? "Año completo" : `${cuatrimestreFilter}º Cuatrimestre`}
            </p>
          </div>
        </div>

        <div
          className={`rounded-2xl p-4 border shadow-[0_2px_6px_rgba(20,23,31,0.04)] transition-colors ${
            atRiskCount > 0 ? "bg-[#FEF2F2] border-[#FECACA]" : "bg-white border-[#E2DEC9]"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-mono font-bold uppercase ${atRiskCount > 0 ? "text-[#991B1B]" : "text-[#6E7687]"}`}>
              En Riesgo
            </span>
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center border ${
                atRiskCount > 0 ? "bg-white text-[#DC2626] border-[#FECACA]" : "bg-[#F6F5F0] border-[#E2DEC9] text-[#6E7687]"
              }`}
            >
              <ShieldAlert className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <span className={`font-mono tabular-nums font-bold text-2xl sm:text-3xl ${atRiskCount > 0 ? "text-[#991B1B]" : "text-[#14171F]"}`}>
              {atRiskCount}
            </span>
            <p className={`text-xs font-medium mt-0.5 ${atRiskCount > 0 ? "text-[#B91C1C]" : "text-[#475063]"}`}>
              {atRiskCount > 0 ? "Menor al 75% de asistencia" : "Sin casos críticos"}
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#E2DEC9] rounded-2xl p-4 shadow-[0_2px_6px_rgba(20,23,31,0.04)]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono font-bold uppercase text-[#6E7687]">Asistencia 100%</span>
            <div className="w-8 h-8 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <span className="font-mono tabular-nums font-bold text-2xl sm:text-3xl text-[#059669]">{perfectAttendanceCount}</span>
            <p className="text-xs text-[#475063] font-medium mt-0.5">Presencia perfecta</p>
          </div>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="bg-[#EFECE4] flex flex-col gap-3 p-3 sm:p-4 rounded-xl border border-[#E2DEC9]">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-[#6E7687] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar alumno o DNI..."
                value={attendanceSearch}
                onChange={(e) => setAttendanceSearch(e.target.value)}
                className="w-full bg-white border border-[#D5D0BC] rounded-lg pl-9 pr-3 py-2 text-xs font-semibold text-[#14171F] placeholder-[#6E7687] outline-none focus:border-[#3730A3] transition-colors"
              />
            </div>

            <div className="apple-segmented-control bg-white/60">
              <button
                type="button"
                onClick={() => setAttendanceRiskFilter("all")}
                className={`apple-segmented-item ${attendanceRiskFilter === "all" ? "active" : ""}`}
              >
                Todos ({students.length})
              </button>
              <button
                type="button"
                onClick={() => setAttendanceRiskFilter("risk")}
                className={`apple-segmented-item ${
                  attendanceRiskFilter === "risk" ? "active text-[#DC2626] font-bold" : ""
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5" /> En Riesgo ({atRiskCount})
              </button>
            </div>
          </div>

          <Button
            onClick={() =>
              exportAttendanceMatrixToCSV(
                classData?.name || "Clase",
                relevantSessions,
                students,
                allAttendance,
                cuatrimestreFilter
              )
            }
            variant="secondary"
            className="rounded-lg h-9 px-3.5 font-bold text-xs border-[#D5D0BC] text-[#14171F] flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-[#059669]" /> Exportar (CSV)
          </Button>
        </div>

        {/* Session date filter */}
        <div className="border-t border-[#E2DEC9] pt-2.5 flex items-center gap-2 flex-wrap">
          <span className="text-[11px] font-mono font-bold uppercase text-[#475063] shrink-0 flex items-center gap-1">
            <Filter className="w-3 h-3" /> Sesión:
          </span>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setAttendanceSessionFilter("all")}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors shrink-0 border cursor-pointer ${
                attendanceSessionFilter === "all"
                  ? "bg-[#3730A3] text-white border-[#3730A3]"
                  : "bg-white text-[#475063] border-[#D5D0BC] hover:text-[#14171F]"
              }`}
            >
              Todas ({cuatrimestreSessions.length})
            </button>
            {cuatrimestreSessions.map((s) => {
              const dObj = new Date(s.date + "T12:00:00");
              const isActive = attendanceSessionFilter === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setAttendanceSessionFilter(isActive ? "all" : s.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold transition-colors shrink-0 border cursor-pointer ${
                    isActive
                      ? "bg-[#14171F] text-white border-[#14171F]"
                      : "bg-white text-[#475063] border-[#D5D0BC] hover:text-[#14171F]"
                  }`}
                  title={format(dObj, "EEEE d 'de' MMMM", { locale: es })}
                >
                  {format(dObj, "EEE d/M", { locale: es })}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Attendance Matrix Table */}
      <div className="bg-white border border-[#E2DEC9] rounded-2xl overflow-hidden shadow-[0_2px_6px_rgba(20,23,31,0.04)] min-w-0">
        {relevantSessions.length === 0 ? (
          <div className="p-14 text-center">
            <CalendarPlus className="w-10 h-10 text-[#6E7687]/40 mx-auto mb-3" />
            <p className="font-['Bricolage_Grotesque'] font-bold text-[#14171F] text-lg">No hay sesiones creadas en este periodo</p>
            <p className="text-[#475063] text-xs font-medium mt-1">
              Creá una nueva sesión para comenzar el seguimiento de asistencia
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#EFECE4]/70 border-b border-[#E2DEC9]">
                  <th className="px-5 py-3 font-mono font-bold text-[11px] uppercase tracking-wider text-[#475063] sticky left-0 bg-[#EFECE4] z-20 w-60 shadow-[2px_0_5px_-2px_rgba(20,23,31,0.08)]">
                    Estudiante
                  </th>
                  {relevantSessions.map((s) => {
                    const dateObj = new Date(s.date + "T12:00:00");
                    const sAtt = allAttendance.filter((a) => a.session_id === s.id);
                    const sPresent = sAtt.filter((a) => {
                      if (a.is_present === false) return false;
                      return (a.status || "present") !== "absent" && (a.status || "present") !== "justified";
                    }).length;
                    return (
                      <th key={s.id} className="px-2 py-2.5 text-center border-l border-[#E2DEC9] min-w-[74px]">
                        <Link
                          to={`/session/${s.id}`}
                          className="group block hover:text-[#3730A3] transition-colors"
                          title={format(dateObj, "EEEE d 'de' MMMM yyyy", { locale: es })}
                        >
                          <span className="block font-['Bricolage_Grotesque'] font-bold text-xs text-[#14171F] group-hover:text-[#3730A3] capitalize">
                            {format(dateObj, "EEE", { locale: es })}
                          </span>
                          <span className="text-[10px] font-mono font-semibold text-[#6E7687] block">
                            {format(dateObj, "d/M", { locale: es })}
                          </span>
                          {sAtt.length > 0 && (
                            <span
                              className={`text-[9px] font-mono tabular-nums font-bold block mt-0.5 ${
                                students.length > 0 && sPresent / students.length >= 0.75
                                  ? "text-[#059669]"
                                  : "text-[#DC2626]"
                              }`}
                            >
                              {sPresent}/{students.length}
                            </span>
                          )}
                        </Link>
                      </th>
                    );
                  })}
                  <th className="px-2 py-3 text-center font-mono font-bold text-[10px] text-[#065F46] bg-[#ECFDF5] border-l border-[#E2DEC9] w-10" title="Presentes">P</th>
                  <th className="px-2 py-3 text-center font-mono font-bold text-[10px] text-[#92400E] bg-[#FFFBEB] border-l border-[#E2DEC9] w-10" title="Tardes">T</th>
                  <th className="px-2 py-3 text-center font-mono font-bold text-[10px] text-[#312E81] bg-[#EEF2FF] border-l border-[#E2DEC9] w-10" title="Justificadas">J</th>
                  <th className="px-2 py-3 text-center font-mono font-bold text-[10px] text-[#991B1B] bg-[#FEF2F2] border-l border-[#E2DEC9] w-10" title="Ausentes">A</th>
                  <th className="px-4 py-3 text-center font-mono font-bold text-[10px] uppercase text-[#14171F] border-l border-[#E2DEC9] w-20">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4]">
                {displayList.map((item) => {
                  const st = item.student;
                  return (
                    <tr key={st.id} className="hover:bg-[#FBF9F5] transition-colors group">
                      <td className="px-5 py-3 sticky left-0 bg-white group-hover:bg-[#FBF9F5] z-10 shadow-[2px_0_5px_-2px_rgba(20,23,31,0.06)]">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-lg bg-[#2B3A67] text-white font-bold text-xs flex items-center justify-center shrink-0">
                            {getStudentName(st)[0]}
                          </div>
                          <div className="min-w-0">
                            <span className="font-bold text-xs sm:text-sm text-[#14171F] truncate block">
                              {getStudentName(st)}
                            </span>
                            {st.dni && (
                              <span className="text-[10px] font-mono tabular-nums text-[#6E7687]">DNI {st.dni}</span>
                            )}
                          </div>
                        </div>
                      </td>

                      {relevantSessions.map((s) => {
                        const rec = attMap[`${s.id}_${st.id}`];
                        let status = "present";
                        if (rec) {
                          if (rec.is_present === false) {
                            status = rec.status === "justified" ? "justified" : "absent";
                          } else {
                            status = rec.status || "present";
                          }
                        }
                        const hasObs = Boolean(rec?.observation);

                        const statusMap = {
                          present: { code: "P", full: "Presente", bg: "bg-[#059669] text-white border-[#047857]" },
                          late: { code: "T", full: "Tarde", bg: "bg-[#D97706] text-white border-[#B45309]" },
                          justified: { code: "J", full: "Justificado", bg: "bg-[#3730A3] text-white border-[#2E278F]" },
                          absent: { code: "A", full: "Ausente", bg: "bg-[#DC2626] text-white border-[#B91C1C]" },
                        };
                        const statusBadge = statusMap[status] || statusMap.present;
                        const isDefaultPresent = !rec;

                        return (
                          <td key={s.id} className="px-1.5 py-2.5 text-center border-l border-[#EFECE4]">
                            <button
                              type="button"
                              onClick={() => {
                                onOpenQuickAttendance({
                                  student: st,
                                  session: s,
                                  currentStatus: status,
                                  observation: rec?.observation || "",
                                });
                              }}
                              title={`${statusBadge.full} · ${format(new Date(s.date + "T12:00:00"), "d MMM yyyy", { locale: es })}${
                                hasObs ? ` · "${rec.observation}"` : ""
                              }`}
                              className={`relative inline-flex items-center justify-center w-8 h-8 rounded-lg font-mono font-bold text-xs border transition-colors cursor-pointer ${
                                isDefaultPresent
                                  ? "bg-[#ECFDF5] text-[#059669] border-[#A7F3D0] opacity-60 hover:opacity-100"
                                  : statusBadge.bg
                              }`}
                            >
                              {statusBadge.code}
                              {hasObs && (
                                <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#3730A3] ring-2 ring-white" />
                              )}
                            </button>
                          </td>
                        );
                      })}

                      <td className="px-2.5 py-3 text-center font-mono tabular-nums font-bold text-xs text-[#065F46] bg-[#ECFDF5]/40 border-l border-[#EFECE4]">{item.pCount}</td>
                      <td className="px-2.5 py-3 text-center font-mono tabular-nums font-bold text-xs text-[#92400E] bg-[#FFFBEB]/40 border-l border-[#EFECE4]">{item.tCount}</td>
                      <td className="px-2.5 py-3 text-center font-mono tabular-nums font-bold text-xs text-[#312E81] bg-[#EEF2FF]/40 border-l border-[#EFECE4]">{item.jCount}</td>
                      <td className="px-2.5 py-3 text-center font-mono tabular-nums font-bold text-xs text-[#991B1B] bg-[#FEF2F2]/40 border-l border-[#EFECE4]">{item.aCount}</td>
                      <td className="px-4 py-3 text-center border-l border-[#EFECE4]">
                        <span
                          className={`px-2 py-0.5 rounded-md text-xs font-mono tabular-nums font-bold inline-block border ${
                            item.percentage >= 75
                              ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                              : "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]"
                          }`}
                        >
                          {item.percentage}%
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
  );
}
