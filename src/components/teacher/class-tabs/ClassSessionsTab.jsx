import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Link } from "react-router-dom";
import { CalendarPlus, Plus, Pencil, Trash2, Copy, Check } from "lucide-react";
import { Button } from "../../ui/button";

export default function ClassSessionsTab({
  classData,
  sessions,
  students,
  allAttendance,
  activeCuatrimestre,
  cuatrimestreFilter,
  setCuatrimestreFilter,
  onCreateSession,
  onEditSession,
  onDeleteSession,
  onOpenCuatrimestreModal,
  copyClassLink,
  copied,
}) {
  const filteredSessions = sessions.filter((s) => {
    if (cuatrimestreFilter === "all") return true;
    const sCuatrimestre = s.cuatrimestre || (new Date(s.date).getMonth() >= 6 ? 2 : 1);
    return sCuatrimestre === Number(cuatrimestreFilter);
  });

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Ledger Control Bar */}
      <div className="bg-[#EFECE4] p-2 sm:px-3 sm:py-2 rounded-xl border border-[#E2DEC9] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        {/* Left: Cuatrimestre Filter Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {[
            { id: "all", label: "Año Completo" },
            { id: "1", label: "1º Cuatrimestre" },
            { id: "2", label: "2º Cuatrimestre" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCuatrimestreFilter(tab.id)}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center px-3 py-1.5 rounded-lg font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap border ${
                cuatrimestreFilter === tab.id
                  ? "bg-white text-[#14171F] border-[#D5D0BC] shadow-2xs"
                  : "bg-transparent text-[#475063] border-transparent hover:text-[#14171F] hover:bg-white/50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Right: Actions */}
        <div className="flex items-center justify-end gap-2 flex-wrap">
          {classData?.short_code && (
            <button
              type="button"
              onClick={copyClassLink}
              title="Copiar enlace para que los alumnos ingresen"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer border ${
                copied
                  ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                  : "bg-white text-[#3730A3] hover:bg-[#EEF2FF] border-[#D5D0BC]"
              }`}
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#059669]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? "¡Copiado!" : `Código: ${classData.short_code}`}</span>
            </button>
          )}

          <Button
            onClick={onOpenCuatrimestreModal}
            variant="secondary"
            className="rounded-lg h-8 px-3 font-semibold border-[#D5D0BC] text-[#14171F] text-xs shrink-0 gap-1.5"
          >
            <CalendarPlus className="w-3.5 h-3.5 text-[#3730A3]" />
            <span className="hidden sm:inline">Gestión 2ºC</span>
          </Button>

          <Button
            onClick={onCreateSession}
            className="rounded-lg h-8 px-3.5 font-bold text-xs bg-[#3730A3] hover:bg-[#312E81] text-white shrink-0 gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nueva Sesión</span>
          </Button>
        </div>
      </div>

      {/* Grid of Sessions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {/* Create Session Card */}
        <button
          type="button"
          onClick={onCreateSession}
          className="bg-[#FBF9F5] border border-dashed border-[#C7C0A9] hover:border-[#3730A3] hover:bg-white rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-colors group min-h-[175px] active:scale-[0.98]"
        >
          <div className="w-11 h-11 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] text-[#3730A3] flex items-center justify-center mb-3 group-hover:bg-[#3730A3] group-hover:text-white transition-colors">
            <Plus className="w-5 h-5" />
          </div>
          <h4 className="font-['Bricolage_Grotesque'] font-bold text-[#14171F] text-base">Nueva Sesión</h4>
          <span className="text-xs font-mono font-semibold text-[#3730A3] mt-1">
            {activeCuatrimestre === 2 ? "2º Cuatrimestre" : "1º Cuatrimestre"}
          </span>
        </button>

        {filteredSessions.map((s) => {
          const sCuatrimestre = s.cuatrimestre || (new Date(s.date).getMonth() >= 6 ? 2 : 1);
          const sessionAtt = allAttendance.filter((a) => a.session_id === s.id);
          const presentCount = sessionAtt.filter((a) => {
            if (a.is_present === false) return false;
            return (a.status || "present") === "present" || a.status === "late";
          }).length;
          const totalForSession = students.length;
          const attPct = totalForSession > 0 ? Math.round((presentCount / totalForSession) * 100) : null;

          return (
            <div
              key={s.id}
              className="bg-white border border-[#E2DEC9] rounded-2xl p-5 flex flex-col justify-between group/card relative shadow-[0_2px_6px_rgba(20,23,31,0.04)] hover:border-[#C7C0A9] hover:shadow-[0_8px_20px_-4px_rgba(20,23,31,0.07)] transition-[box-shadow,border-color] duration-150"
            >
              <div className="absolute top-3.5 right-3.5 flex gap-1 sm:opacity-0 sm:group-hover/card:opacity-100 transition-opacity">
                <Button
                  onClick={() => onEditSession(s)}
                  variant="secondary"
                  size="icon"
                  className="h-8 w-8 rounded-lg border-[#E2DEC9]"
                  title="Editar sesión"
                >
                  <Pencil className="w-3.5 h-3.5 text-[#475063]" />
                </Button>
                <Button
                  onClick={() => onDeleteSession(s.id)}
                  variant="secondary"
                  size="icon"
                  className="h-8 w-8 rounded-lg border-[#FECACA] hover:bg-[#FEF2F2]"
                  title="Eliminar sesión"
                >
                  <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
                </Button>
              </div>

              <div>
                <div className="flex items-center gap-2 mb-3">
                  <span
                    className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border ${
                      sCuatrimestre === 2
                        ? "bg-[#EEF2FF] text-[#312E81] border-[#C7D2FE]"
                        : "bg-[#F6F5F0] text-[#475063] border-[#E2DEC9]"
                    }`}
                  >
                    {sCuatrimestre}º Cuat.
                  </span>
                  {attPct !== null && (
                    <span
                      className={`text-[10px] font-mono tabular-nums font-bold px-2 py-0.5 rounded-md ml-auto border ${
                        attPct >= 75
                          ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                          : "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]"
                      }`}
                    >
                      {attPct}% pres.
                    </span>
                  )}
                </div>

                <h4 className="font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] text-lg capitalize leading-snug tracking-tight">
                  {format(new Date(s.date + "T12:00:00"), "EEEE d", { locale: es })}
                </h4>
                <p className="text-[#475063] text-xs font-medium capitalize mt-0.5">
                  {format(new Date(s.date + "T12:00:00"), "MMMM yyyy", { locale: es })}
                </p>

                {sessionAtt.length > 0 && (
                  <div className="mt-3.5 flex items-center gap-2">
                    <div className="flex-1 h-1.5 bg-[#EFECE4] rounded-full overflow-hidden border border-[#E2DEC9]">
                      <div
                        className="h-full bg-[#059669] rounded-full transition-[width] duration-300"
                        style={{ width: `${attPct}%` }}
                      />
                    </div>
                    <span className="text-xs font-mono tabular-nums font-bold text-[#475063] shrink-0">
                      {presentCount}/{totalForSession}
                    </span>
                  </div>
                )}
              </div>

              <Link to={`/session/${s.id}`} className="mt-4 block">
                <Button className="w-full rounded-xl h-9 font-bold text-xs bg-[#14171F] hover:bg-[#232836] text-white">
                  Ingresar Notas
                </Button>
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
