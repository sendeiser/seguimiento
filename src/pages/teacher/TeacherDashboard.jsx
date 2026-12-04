import { useEffect, useState, useMemo } from "react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../providers/AuthProvider";
import { Link } from "react-router-dom";
import { Button } from "../../components/ui/button";
import {
  Plus, BookOpen, GraduationCap, ArrowRight, X, Search,
  Users, Calendar, Copy, Check
} from "lucide-react";
import { generateShortCode } from "../../lib/utils";
import { initializeNewClassStores } from "../../lib/classStoreSettings";
import { useToast } from "../../providers/ToastProvider";

const BASE_URL = window.location.origin;

export default function TeacherDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [newClassName, setNewClassName] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState("all"); // 'all' | 'with_students' | 'active'
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    fetchClasses();
  }, [user]);

  const fetchClasses = async () => {
    const teacherId = user?.id || "31269a89-33af-49b7-b7b8-45141b85a11c";
    const { data } = await supabase
      .from("classes")
      .select("*, class_students(count), sessions(count)")
      .eq("teacher_id", teacherId);
    setClasses(data || []);
    setLoading(false);
  };

  const createClass = async () => {
    if (!newClassName.trim()) return;
    const { data: createdClass, error } = await supabase
      .from("classes")
      .insert([{
        name: newClassName.trim(),
        teacher_id: user.id,
        short_code: generateShortCode()
      }])
      .select("id")
      .single();

    if (error) toast(error.message, "error");
    else {
      if (createdClass?.id) {
        await initializeNewClassStores(supabase, createdClass.id);
      }
      setNewClassName("");
      setShowModal(false);
      fetchClasses();
      toast("¡Clase creada con su tienda y bazar propios!", "success");
    }
  };

  const handleCopyLink = (e, cls) => {
    e.preventDefault();
    e.stopPropagation();
    if (!cls?.short_code) return;
    navigator.clipboard.writeText(`${BASE_URL}/j/${cls.short_code}`);
    setCopiedId(cls.id);
    toast(`Enlace para ${cls.name} copiado al portapapeles`, "success");
    setTimeout(() => setCopiedId(null), 2500);
  };

  const totalStudents = useMemo(() => {
    return classes.reduce((acc, c) => acc + (c.class_students?.[0]?.count || 0), 0);
  }, [classes]);

  const totalSessions = useMemo(() => {
    return classes.reduce((acc, c) => acc + (c.sessions?.[0]?.count || 0), 0);
  }, [classes]);

  const filteredClasses = useMemo(() => {
    let result = [...classes];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(c =>
        c.name.toLowerCase().includes(q) ||
        (c.short_code && c.short_code.toLowerCase().includes(q))
      );
    }
    if (filterType === "with_students") {
      result = result.filter(c => (c.class_students?.[0]?.count || 0) > 0);
    } else if (filterType === "active") {
      result = result.filter(c => (c.sessions?.[0]?.count || 0) > 0);
      result.sort((a, b) => (b.sessions?.[0]?.count || 0) - (a.sessions?.[0]?.count || 0));
    }
    return result;
  }, [classes, searchQuery, filterType]);

  if (loading) return (
    <div className="flex items-center justify-center min-h-[400px]">
      <div className="animate-spin rounded-full h-8 w-8 border-2 border-[#3730A3] border-t-transparent" />
    </div>
  );

  return (
    <div className="space-y-5 sm:space-y-6 animate-in fade-in duration-300">
      {/* Editorial Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-4 border-b border-[#E2DEC9]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight leading-tight">
            Mis Clases
          </h1>
          <p className="text-xs sm:text-sm font-medium text-[#475063] mt-0.5">
            Gestión pedagógica, control de asistencia en tiempo real y seguimiento de cátedras.
          </p>
        </div>
        <Button
          onClick={() => setShowModal(true)}
          className="gap-2 rounded-xl h-10 px-5 bg-[#3730A3] hover:bg-[#312E81] text-white font-bold text-xs uppercase tracking-wider w-full sm:w-auto shrink-0"
        >
          <Plus className="w-4 h-4" /> Nueva Clase
        </Button>
      </div>

      {/* Quick Tabular Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-[#E2DEC9] rounded-2xl p-4 shadow-[0_2px_6px_rgba(20,23,31,0.04)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-mono font-bold text-[#6E7687] uppercase tracking-wider truncate">
              Cursos Activos
            </p>
            <p className="text-2xl font-mono tabular-nums font-bold text-[#14171F] leading-tight mt-1">
              {String(classes.length).padStart(2, "0")}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] flex items-center justify-center text-[#3730A3] shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[#E2DEC9] rounded-2xl p-4 shadow-[0_2px_6px_rgba(20,23,31,0.04)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-mono font-bold text-[#6E7687] uppercase tracking-wider truncate">
              Matrícula Total
            </p>
            <p className="text-2xl font-mono tabular-nums font-bold text-[#14171F] leading-tight mt-1">
              {totalStudents}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-center text-[#059669] shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1 bg-white border border-[#E2DEC9] rounded-2xl p-4 shadow-[0_2px_6px_rgba(20,23,31,0.04)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-mono font-bold text-[#6E7687] uppercase tracking-wider truncate">
              Sesiones Dictadas
            </p>
            <p className="text-2xl font-mono tabular-nums font-bold text-[#14171F] leading-tight mt-1">
              {totalSessions}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-center text-[#D97706] shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Ledger Control Bar */}
      <div className="bg-[#EFECE4] p-2 sm:px-3 sm:py-2 rounded-xl border border-[#E2DEC9] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#6E7687]" />
          <input
            type="text"
            placeholder="Buscar materia o código..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white border border-[#D5D0BC] rounded-lg pl-8 pr-7 py-1.5 text-xs font-semibold text-[#14171F] placeholder:text-[#6E7687] outline-none focus:border-[#3730A3] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6E7687] hover:text-[#14171F] cursor-pointer p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-center sm:justify-end gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: "all", label: `Todas (${classes.length})` },
            { id: "with_students", label: "Con alumnos" },
            { id: "active", label: "Más activas" }
          ].map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setFilterType(pill.id)}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-semibold text-xs transition-colors cursor-pointer shrink-0 border ${
                filterType === pill.id
                  ? "bg-white text-[#14171F] border-[#D5D0BC] shadow-2xs"
                  : "bg-transparent text-[#475063] border-transparent hover:text-[#14171F] hover:bg-white/50"
              }`}
            >
              <span>{pill.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Classes Grid */}
      {classes.length === 0 ? (
        <div className="bg-white border border-[#E2DEC9] rounded-2xl p-8 sm:p-12 text-center max-w-lg mx-auto shadow-[0_2px_6px_rgba(20,23,31,0.04)] space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#EEF2FF] text-[#3730A3] flex items-center justify-center mx-auto border border-[#C7D2FE]">
            <BookOpen className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight">
            Empezá creando tu primera clase
          </h2>
          <p className="text-xs font-medium text-[#475063] leading-relaxed">
            Una vez creada la clase, podrás añadir alumnos, tomar asistencia en vivo y calificar por criterios pedagógicos.
          </p>
          <Button
            onClick={() => setShowModal(true)}
            className="rounded-xl h-10 px-5 font-bold text-xs bg-[#3730A3] hover:bg-[#312E81] text-white"
          >
            Crear clase ahora
          </Button>
        </div>
      ) : filteredClasses.length === 0 ? (
        <div className="bg-white border border-[#E2DEC9] rounded-2xl p-8 text-center max-w-md mx-auto space-y-2">
          <p className="text-sm font-bold text-[#14171F]">No se encontraron clases</p>
          <p className="text-xs text-[#475063]">Ningún curso coincide con el filtro o búsqueda seleccionada.</p>
          <Button
            variant="ghost"
            onClick={() => { setSearchQuery(""); setFilterType("all"); }}
            className="text-xs font-bold text-[#3730A3] hover:bg-[#EEF2FF] mt-2"
          >
            Limpiar filtros
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {filteredClasses.map((cls) => {
            const studentCount = cls.class_students?.[0]?.count || 0;
            const sessionCount = cls.sessions?.[0]?.count || 0;
            const isCopied = copiedId === cls.id;

            return (
              <div
                key={cls.id}
                className="bg-white border border-[#E2DEC9] rounded-2xl p-5 h-full flex flex-col justify-between shadow-[0_2px_6px_rgba(20,23,31,0.04)] hover:shadow-[0_10px_24px_-4px_rgba(20,23,31,0.08)] hover:border-[#C7C0A9] transition-[transform,box-shadow,border-color] duration-150 group"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3.5">
                    {cls.short_code ? (
                      <button
                        type="button"
                        onClick={(e) => handleCopyLink(e, cls)}
                        title="Copiar enlace de acceso de alumnos"
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer border ${
                          isCopied
                            ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                            : "bg-[#EEF2FF] text-[#3730A3] hover:bg-[#E0E7FF] border-[#C7D2FE]"
                        }`}
                      >
                        {isCopied ? <Check className="w-3 h-3 text-[#059669]" /> : <Copy className="w-3 h-3" />}
                        <span>{isCopied ? "¡Copiado!" : `[${cls.short_code}]`}</span>
                      </button>
                    ) : (
                      <div className="w-9 h-9 rounded-xl bg-[#EEF2FF] text-[#3730A3] flex items-center justify-center border border-[#C7D2FE]">
                        <GraduationCap className="w-4 h-4" />
                      </div>
                    )}

                    <span className="text-[11px] font-mono font-semibold text-[#6E7687] bg-[#F6F5F0] border border-[#E2DEC9] px-2 py-0.5 rounded-md">
                      {sessionCount > 0 ? "En dictado" : "Sin sesiones"}
                    </span>
                  </div>

                  <h3 className="text-lg font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] group-hover:text-[#3730A3] transition-colors tracking-tight leading-snug line-clamp-2 mb-3">
                    {cls.name}
                  </h3>

                  <div className="grid grid-cols-2 gap-2 mb-4 p-2.5 rounded-xl bg-[#F6F5F0] border border-[#E2DEC9]">
                    <div>
                      <span className="text-[10px] font-mono font-bold uppercase text-[#6E7687] block">
                        Alumnos
                      </span>
                      <span className="font-mono tabular-nums font-bold text-sm text-[#14171F]">
                        {studentCount}
                      </span>
                    </div>
                    <div className="border-l border-[#E2DEC9] pl-2.5">
                      <span className="text-[10px] font-mono font-bold uppercase text-[#6E7687] block">
                        Sesiones
                      </span>
                      <span className="font-mono tabular-nums font-bold text-sm text-[#14171F]">
                        {sessionCount}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#EFECE4] flex items-center justify-between gap-2">
                  <Link
                    to={`/class/${cls.id}`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#3730A3] hover:bg-[#312E81] text-white h-9 px-3 rounded-xl font-bold text-xs transition-colors active:scale-[0.98]"
                  >
                    <span>Ingresar al aula</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>

                  {cls.short_code && (
                    <button
                      type="button"
                      onClick={(e) => handleCopyLink(e, cls)}
                      title="Copiar enlace para alumnos"
                      className="h-9 px-2.5 rounded-xl border border-[#E2DEC9] bg-white hover:bg-[#EFECE4] text-[#475063] hover:text-[#14171F] flex items-center justify-center text-xs font-semibold transition-colors active:scale-95 cursor-pointer shrink-0"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Class Modal */}
      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal max-w-md space-y-5" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] text-[#3730A3] flex items-center justify-center border border-[#C7D2FE]">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight">
                    Nueva Clase
                  </h3>
                  <p className="text-xs font-medium text-[#475063]">
                    Ingresá el nombre de la materia o división.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E7687] hover:text-[#14171F] hover:bg-[#EFECE4] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="label">Nombre de la Clase</label>
                <input
                  autoFocus
                  type="text"
                  placeholder="Ej: Matemáticas 5to B"
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && createClass()}
                  className="input"
                />
              </div>

              <div className="flex gap-2.5 pt-1">
                <Button
                  variant="ghost"
                  onClick={() => setShowModal(false)}
                  className="flex-1 h-10 rounded-xl font-bold text-xs text-[#475063]"
                >
                  Cancelar
                </Button>
                <Button
                  onClick={createClass}
                  disabled={!newClassName.trim()}
                  className="flex-1 h-10 rounded-xl bg-[#3730A3] hover:bg-[#312E81] text-white font-bold text-xs uppercase tracking-wider"
                >
                  Crear Clase
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
