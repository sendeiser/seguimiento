import { useState } from "react";
import { Link } from "react-router-dom";
import { UserPlus, Search, ExternalLink, Trash2, Clock } from "lucide-react";
import { Button } from "../../ui/button";

export default function ClassStudentsTab({
  students,
  houses,
  getStudentName,
  onAddStudent,
  onDeleteStudent,
  updateStudentHouse,
  updateStudentDni,
  onOpenTempEnrollModal,
  tempEnrollInfo,
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const [newStudentName, setNewStudentName] = useState("");

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!newStudentName.trim()) return;
    await onAddStudent(newStudentName.trim());
    setNewStudentName("");
  };

  const filteredStudents = students.filter((st) =>
    getStudentName(st).toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Active Temporary Enrollment Banner */}
      {tempEnrollInfo?.isActive && (
        <div className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-3 text-[#065F46]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-2.5 w-2.5 relative shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#059669] opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#059669]"></span>
            </span>
            <div className="min-w-0 text-xs sm:text-sm">
              <span className="font-bold">Inscripción activa por enlace temporal:</span>{" "}
              <span className="text-[#047857]">Los alumnos pueden sumarse desde su celular por única vez.</span>
            </div>
          </div>
          {onOpenTempEnrollModal && (
            <Button
              type="button"
              onClick={onOpenTempEnrollModal}
              className="h-8 px-3 rounded-lg bg-[#059669] hover:bg-[#047857] text-white font-bold text-xs shrink-0"
            >
              Ver Enlace / QR
            </Button>
          )}
        </div>
      )}

      {/* Top Control Bar */}
      <div className="bg-[#EFECE4] p-3 rounded-xl border border-[#E2DEC9] flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <form onSubmit={handleFormSubmit} className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto">
          <input
            placeholder="Nombre y apellido del alumno..."
            className="bg-white border border-[#D5D0BC] rounded-xl h-10 px-4 font-medium text-sm w-full sm:w-72 outline-none focus:border-[#3730A3] focus:ring-3 focus:ring-[#3730A3]/15 transition-colors placeholder:text-[#6E7687]"
            value={newStudentName}
            onChange={(e) => setNewStudentName(e.target.value)}
          />
          <Button
            type="submit"
            className="rounded-xl h-10 px-5 font-bold text-xs uppercase tracking-wider w-full sm:w-auto bg-[#3730A3] hover:bg-[#312E81] text-white"
          >
            <UserPlus className="w-4 h-4 mr-1.5" /> Agregar
          </Button>
        </form>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
          {onOpenTempEnrollModal && (
            <Button
              type="button"
              onClick={onOpenTempEnrollModal}
              variant="secondary"
              className={`rounded-xl h-10 px-4 font-bold text-xs flex items-center gap-2 border justify-center ${
                tempEnrollInfo?.isActive
                  ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0] hover:bg-[#D1FAE5]"
                  : "bg-white hover:bg-[#FBF9F5] border-[#D5D0BC] text-[#14171F]"
              }`}
            >
              <Clock className={`w-4 h-4 ${tempEnrollInfo?.isActive ? "text-[#059669]" : "text-[#3730A3]"}`} />
              <span>Link Auto-Inscripción</span>
              {tempEnrollInfo?.isActive && (
                <span className="w-2 h-2 rounded-full bg-[#059669] animate-pulse" />
              )}
            </Button>
          )}

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6E7687]" />
            <input
              placeholder="Buscar en lista..."
              className="bg-white border border-[#D5D0BC] rounded-xl h-10 pl-10 pr-4 font-medium text-xs w-full outline-none focus:border-[#3730A3] focus:ring-3 focus:ring-[#3730A3]/15 transition-colors placeholder:text-[#6E7687]"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Students Ledger Container */}
      <div className="bg-white border border-[#E2DEC9] rounded-2xl overflow-hidden shadow-[0_2px_6px_rgba(20,23,31,0.04)] min-w-0">
        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#EFECE4]/70 border-b border-[#E2DEC9]">
                <th className="px-6 py-3.5 font-mono font-bold text-[11px] uppercase tracking-wider text-[#475063]">Estudiante</th>
                <th className="px-6 py-3.5 font-mono font-bold text-[11px] uppercase tracking-wider text-[#475063]">DNI / Validación</th>
                <th className="px-6 py-3.5 font-mono font-bold text-[11px] uppercase tracking-wider text-[#475063]">Casa / Escudo</th>
                <th className="px-6 py-3.5 font-mono font-bold text-[11px] uppercase tracking-wider text-[#475063] text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE4]">
              {filteredStudents.map((st) => (
                <tr key={st.id} className="hover:bg-[#FBF9F5] transition-colors">
                  <td className="px-6 py-3.5">
                    <div className="flex items-center gap-3.5">
                      <div className="w-9 h-9 rounded-lg bg-[#EEF2FF] border border-[#C7D2FE] text-[#3730A3] flex items-center justify-center font-['Bricolage_Grotesque'] font-extrabold text-sm">
                        {getStudentName(st)[0]}
                      </div>
                      <div>
                        <span className="font-bold text-[#14171F] text-sm block leading-tight">{getStudentName(st)}</span>
                        <span className="text-[11px] font-mono tabular-nums font-medium text-[#6E7687] bg-[#F6F5F0] border border-[#E2DEC9] px-1.5 py-0.5 rounded inline-block mt-1">
                          ID: {st.public_token?.slice(0, 8)}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-3.5">
                    <input
                      placeholder="DNI del alumno"
                      className="bg-[#F6F5F0] border border-[#D5D0BC] rounded-lg px-3 py-1.5 font-mono tabular-nums font-semibold text-xs text-[#14171F] outline-none focus:border-[#3730A3] focus:bg-white w-36 transition-colors"
                      value={st.dni || ""}
                      onChange={(e) => updateStudentDni(st.id, e.target.value)}
                    />
                  </td>
                  <td className="px-6 py-3.5">
                    <select
                      className="bg-[#F6F5F0] border border-[#D5D0BC] rounded-lg px-3 py-1.5 font-semibold text-xs text-[#14171F] outline-none focus:border-[#3730A3] focus:bg-white transition-colors cursor-pointer"
                      value={st.house_id || ""}
                      onChange={(e) => updateStudentHouse(st.id, e.target.value)}
                    >
                      <option value="">Sin Casa</option>
                      {houses.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.icon} {h.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-6 py-3.5 text-right space-x-1.5">
                    <Link to={`/class-live/${st.public_token}`} target="_blank">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="rounded-lg h-8 w-8 hover:bg-[#EFECE4]"
                        title="Ver Perfil Público"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-[#475063]" />
                      </Button>
                    </Link>
                    <Button
                      onClick={() => onDeleteStudent(st.id)}
                      variant="ghost"
                      size="icon"
                      className="rounded-lg h-8 w-8 text-[#DC2626] hover:bg-[#FEF2F2]"
                      title="Eliminar Estudiante"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden grid grid-cols-1 gap-3 p-3.5 bg-[#F6F5F0]">
          {filteredStudents.map((st) => (
            <div key={st.id} className="bg-white p-4 rounded-xl space-y-3 border border-[#E2DEC9]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#EEF2FF] border border-[#C7D2FE] text-[#3730A3] flex items-center justify-center font-['Bricolage_Grotesque'] font-extrabold text-sm">
                  {getStudentName(st)[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-bold text-[#14171F] text-sm truncate leading-tight">{getStudentName(st)}</h4>
                  <span className="text-[11px] font-mono tabular-nums font-medium text-[#6E7687] bg-[#F6F5F0] px-1.5 py-0.5 rounded inline-block mt-0.5">
                    ID: {st.public_token?.slice(0, 8)}
                  </span>
                </div>
                <div className="flex gap-1.5">
                  <Link to={`/class-live/${st.public_token}`} target="_blank">
                    <Button variant="secondary" size="icon" className="h-8 w-8 rounded-lg border-[#E2DEC9]">
                      <ExternalLink className="w-3.5 h-3.5 text-[#475063]" />
                    </Button>
                  </Link>
                  <Button
                    onClick={() => onDeleteStudent(st.id)}
                    variant="secondary"
                    size="icon"
                    className="h-8 w-8 rounded-lg bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2.5 border-t border-[#EFECE4]">
                <div className="space-y-1">
                  <label className="text-[10px] font-mono font-bold uppercase text-[#6E7687]">DNI</label>
                  <input
                    placeholder="DNI"
                    className="bg-[#F6F5F0] border border-[#D5D0BC] rounded-lg px-3 h-9 w-full font-mono tabular-nums font-semibold text-xs outline-none focus:border-[#3730A3] focus:bg-white"
                    value={st.dni || ""}
                    onChange={(e) => updateStudentDni(st.id, e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono font-bold uppercase text-[#6E7687]">Casa / Escudo</label>
                  <select
                    className="bg-[#F6F5F0] border border-[#D5D0BC] rounded-lg px-3 h-9 w-full font-semibold text-xs outline-none focus:border-[#3730A3] focus:bg-white"
                    value={st.house_id || ""}
                    onChange={(e) => updateStudentHouse(st.id, e.target.value)}
                  >
                    <option value="">Sin Casa</option>
                    {houses.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.icon} {h.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          ))}
        </div>

        {filteredStudents.length === 0 && (
          <div className="p-14 text-center text-[#6E7687] font-medium text-sm">
            No hay alumnos registrados aún o que coincidan con la búsqueda.
          </div>
        )}
      </div>
    </div>
  );
}
