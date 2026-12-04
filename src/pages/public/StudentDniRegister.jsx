import { useState, useEffect } from "react";
import { useParams, useSearchParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import confetti from "canvas-confetti";
import {
  GraduationCap,
  Search,
  CheckCircle2,
  AlertCircle,
  Lock,
  ArrowRight,
  ShieldCheck,
  BookOpen,
  RefreshCw,
  X,
  ExternalLink,
  ChevronRight
} from "lucide-react";
import { Button } from "../../components/ui/button";

export default function StudentDniRegister() {
  const { code } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const classCode = code || searchParams.get("c") || searchParams.get("code") || searchParams.get("class") || "";

  const [loading, setLoading] = useState(!!classCode);
  const [classData, setClassData] = useState(null);
  const [error, setError] = useState("");
  const [manualCode, setManualCode] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStudent, setSelectedStudent] = useState(null);

  const [dniInput, setDniInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [successData, setSuccessData] = useState(null);

  useEffect(() => {
    if (classCode) {
      fetchClassRoster(classCode);
    }
  }, [classCode]);

  const fetchClassRoster = async (codeToFetch) => {
    setLoading(true);
    setError("");
    setSelectedStudent(null);
    setSuccessData(null);

    try {
      const { data, error: rpcError } = await supabase.rpc(
        "get_class_students_for_dni_registration",
        { p_class_code: codeToFetch.trim() }
      );

      if (rpcError) throw rpcError;

      if (!data || data.error === "NOT_FOUND") {
        setError("No se encontró ningún curso con el código indicado. Verificá el enlace o consultá con el docente.");
        setClassData(null);
        return;
      }

      if (data.error === "REGISTRATION_DISABLED") {
        setError("REGISTRATION_DISABLED");
        setClassData({
          class_name: data.class_name,
          teacher_name: data.teacher_name,
          short_code: codeToFetch
        });
        return;
      }

      setClassData(data);
    } catch (err) {
      console.error("Error al cargar nómina para registro de DNI:", err);
      setError("Ocurrió un error al cargar la información del curso. Intente nuevamente.");
    } finally {
      setLoading(false);
    }
  };

  const handleManualCodeSubmit = (e) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    fetchClassRoster(manualCode);
  };

  const handleSelectStudent = (student) => {
    setSelectedStudent(student);
    setDniInput("");
    setSubmitError("");
    setSuccessData(null);
  };

  const handleSubmitDni = async (e) => {
    e.preventDefault();
    const cleanDni = dniInput.replace(/[^0-9]/g, "");

    if (cleanDni.length < 6 || cleanDni.length > 10) {
      setSubmitError("El DNI debe tener entre 6 y 10 dígitos numéricos.");
      return;
    }

    setSubmitting(true);
    setSubmitError("");

    try {
      const { data, error: submitRpcError } = await supabase.rpc("submit_student_dni", {
        p_class_code: classCode || classData?.short_code,
        p_class_student_id: selectedStudent.id,
        p_dni: cleanDni
      });

      if (submitRpcError) throw submitRpcError;

      if (data?.error) {
        setSubmitError(data.error);
        return;
      }

      setSuccessData({
        student_name: data.student_name,
        dni: data.dni,
        class_name: data.class_name
      });

      setClassData((prev) => {
        if (!prev) return prev;
        const updatedStudents = prev.students.map((s) =>
          s.id === selectedStudent.id
            ? { ...s, has_dni: true, masked_dni: `••• ${cleanDni.slice(-3)}` }
            : s
        );
        return { ...prev, students: updatedStudents };
      });

      confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
    } catch (err) {
      console.error("Error al registrar DNI:", err);
      setSubmitError("No se pudo guardar el DNI. Por favor intente nuevamente.");
    } finally {
      setSubmitting(false);
    }
  };

  const filteredStudents = (classData?.students || []).filter((s) =>
    s.student_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#14171F] flex flex-col items-center p-4 sm:p-8">
      {/* Top Header */}
      <header className="w-full max-w-4xl flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-[#E2DEC9] mb-7">
        <Link to="/" className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#3730A3] border border-[#2E278F] text-white flex items-center justify-center">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-['Bricolage_Grotesque'] font-extrabold text-lg tracking-tight text-[#14171F] flex items-center gap-2 leading-none">
              NOTYX EDU
              <span className="text-[10px] font-mono uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE]">
                Nómina DNI
              </span>
            </h1>
            <p className="font-medium text-xs text-[#475063] mt-1">
              Registro y Carga de DNI de Estudiantes
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-1.5 bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] px-3 py-1.5 rounded-xl text-xs font-mono font-bold">
          <ShieldCheck className="w-4 h-4 text-[#059669]" />
          <span>Acceso Seguro</span>
        </div>
      </header>

      <main className="w-full max-w-4xl space-y-6">
        {/* 1. IF NO CLASS CODE SPECIFIED */}
        {!classCode && !classData && !loading && (
          <div className="bg-white rounded-2xl p-6 sm:p-10 border border-[#E2DEC9] shadow-[0_6px_20px_-4px_rgba(20,23,31,0.06)] max-w-lg mx-auto text-center space-y-5">
            <div className="w-12 h-12 rounded-xl bg-[#EEF2FF] text-[#3730A3] flex items-center justify-center mx-auto border border-[#C7D2FE]">
              <BookOpen className="w-6 h-6" />
            </div>
            <h2 className="font-['Bricolage_Grotesque'] font-extrabold text-2xl text-[#14171F]">
              Ingresá el Código de tu Clase
            </h2>
            <p className="text-xs text-[#475063] font-medium">
              Escribí el código de clase que te proporcionó el docente para acceder a la nómina y registrar tu DNI.
            </p>

            <form onSubmit={handleManualCodeSubmit} className="space-y-3 pt-1">
              <input
                type="text"
                placeholder="EJ: 6B9F5F"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                className="w-full bg-[#F6F5F0] border border-[#D5D0BC] rounded-xl py-3 px-4 text-center font-mono font-bold text-xl tracking-[0.2em] uppercase outline-none focus:bg-white focus:border-[#3730A3] focus:ring-3 focus:ring-[#3730A3]/15"
              />
              <Button
                type="submit"
                disabled={!manualCode.trim()}
                className="w-full bg-[#3730A3] hover:bg-[#312E81] text-white rounded-xl h-11 font-bold text-xs uppercase tracking-wider"
              >
                Continuar
              </Button>
            </form>
          </div>
        )}

        {/* 2. LOADING STATE */}
        {loading && (
          <div className="bg-white rounded-2xl p-12 border border-[#E2DEC9] text-center space-y-3 shadow-2xs">
            <RefreshCw className="w-7 h-7 text-[#3730A3] animate-spin mx-auto" />
            <p className="font-['Bricolage_Grotesque'] font-bold text-[#475063]">Cargando nómina de la clase...</p>
          </div>
        )}

        {/* 3. ERROR: REGISTRATION DISABLED */}
        {error === "REGISTRATION_DISABLED" && (
          <div className="bg-white rounded-2xl p-8 sm:p-10 border border-[#FECACA] shadow-sm text-center max-w-xl mx-auto space-y-5 animate-in fade-in duration-200">
            <div className="w-14 h-14 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7" />
            </div>

            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#991B1B] bg-[#FEF2F2] px-3 py-1 rounded-full border border-[#FECACA]">
                Enlace Pausado o Finalizado
              </span>
              <h2 className="font-['Bricolage_Grotesque'] font-extrabold text-2xl text-[#14171F] tracking-tight">
                Carga de DNI Deshabilitada
              </h2>
              <p className="text-[#475063] font-medium text-sm leading-relaxed max-w-md mx-auto">
                El docente de <strong className="text-[#14171F]">{classData?.class_name}</strong> ({classData?.teacher_name}) ha cerrado temporalmente el enlace de carga de DNI.
              </p>
            </div>

            <Button
              onClick={() => navigate(`/tutor?c=${classCode || classData?.short_code}`)}
              className="rounded-xl font-bold text-xs uppercase tracking-wider px-6 h-11 bg-[#14171F] hover:bg-[#232836] text-white"
            >
              Ir a Consultar Boletín
            </Button>
          </div>
        )}

        {/* 4. ERROR: NOT FOUND */}
        {error && error !== "REGISTRATION_DISABLED" && (
          <div className="bg-white rounded-2xl p-8 border border-[#FECACA] shadow-2xs max-w-xl mx-auto text-center space-y-4">
            <AlertCircle className="w-9 h-9 text-[#DC2626] mx-auto" />
            <h3 className="font-['Bricolage_Grotesque'] font-bold text-xl text-[#14171F]">No se pudo acceder al curso</h3>
            <p className="text-xs text-[#475063] font-medium leading-relaxed">{error}</p>
            <Button
              onClick={() => {
                setError("");
                setClassData(null);
                setManualCode("");
              }}
              variant="outline"
              className="rounded-xl font-bold text-xs uppercase border-[#E2DEC9]"
            >
              Intentar con otro código
            </Button>
          </div>
        )}

        {/* 5. ACTIVE ROSTER */}
        {classData && !error && !loading && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Course Official Plaque */}
            <div className="bg-[#14171F] text-white rounded-2xl p-6 sm:p-7 border border-[#2A2E3D] shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="space-y-1.5">
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#A5B4FC] bg-white/10 px-2.5 py-1 rounded-md border border-white/15 inline-block">
                  Carga Oficial de DNI · Código {classData.short_code}
                </span>
                <h2 className="font-['Bricolage_Grotesque'] font-extrabold text-2xl sm:text-3xl tracking-tight text-white">
                  {classData.class_name}
                </h2>
                <p className="text-[#CBD5E1] font-medium text-xs sm:text-sm">
                  Docente: {classData.teacher_name}
                </p>
              </div>

              <div className="bg-white/10 border border-white/15 px-5 py-3.5 rounded-xl text-center shrink-0">
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#CBD5E1] block">
                  En Nómina
                </span>
                <span className="font-mono tabular-nums font-bold text-3xl text-white mt-0.5 block">
                  {classData.students?.length || 0}
                </span>
              </div>
            </div>

            {/* SUCCESS BANNER */}
            {successData && (
              <div className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-2xl p-6 sm:p-7 text-center space-y-4 animate-in zoom-in-95 duration-200">
                <div className="w-12 h-12 rounded-xl bg-[#059669] text-white flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-['Bricolage_Grotesque'] font-extrabold text-xl sm:text-2xl text-[#065F46]">
                    ¡DNI registrado con éxito!
                  </h3>
                  <p className="text-[#047857] font-medium text-sm mt-1">
                    El DNI <strong className="font-mono tabular-nums">{successData.dni}</strong> quedó guardado para{" "}
                    <strong>{successData.student_name}</strong> en {successData.class_name}.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <Button
                    onClick={() => navigate(`/tutor?c=${classData.short_code}&dni=${successData.dni}`)}
                    className="bg-[#059669] hover:bg-[#047857] text-white rounded-xl h-10 px-5 font-bold text-xs uppercase tracking-wider flex items-center gap-2"
                  >
                    <span>Ver Boletín de Calificaciones</span>
                    <ExternalLink className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSuccessData(null);
                      setSelectedStudent(null);
                    }}
                    className="rounded-xl h-10 px-5 border-[#A7F3D0] bg-white hover:bg-[#ECFDF5] text-[#065F46] font-bold text-xs"
                  >
                    Cargar otro alumno
                  </Button>
                </div>
              </div>
            )}

            {/* STEP 2: DNI FORM */}
            {selectedStudent && !successData && (
              <div className="bg-white rounded-2xl p-6 sm:p-7 border border-[#3730A3] shadow-[0_6px_20px_-4px_rgba(55,48,163,0.12)] space-y-5 animate-in slide-in-from-top-3 duration-200">
                <div className="flex items-center justify-between pb-3 border-b border-[#EFECE4]">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] text-[#3730A3] font-['Bricolage_Grotesque'] font-extrabold flex items-center justify-center text-base">
                      {selectedStudent.student_name[0]}
                    </div>
                    <div>
                      <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#3730A3]">
                        Paso 2 · Registrar DNI
                      </span>
                      <h3 className="font-['Bricolage_Grotesque'] font-extrabold text-xl text-[#14171F]">
                        {selectedStudent.student_name}
                      </h3>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedStudent(null)}
                    className="text-[#6E7687] hover:text-[#14171F] p-2 rounded-lg hover:bg-[#EFECE4] transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSubmitDni} className="space-y-4">
                  <div>
                    <label className="label">Número de DNI del Estudiante</label>
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="numeric"
                        autoFocus
                        autoComplete="off"
                        placeholder="Ej: 52283711"
                        value={dniInput}
                        onChange={(e) => setDniInput(e.target.value)}
                        className="w-full bg-[#F6F5F0] border border-[#D5D0BC] rounded-xl py-3 px-4 font-mono tabular-nums font-bold text-xl tracking-wider text-[#14171F] outline-none focus:border-[#3730A3] focus:bg-white focus:ring-3 focus:ring-[#3730A3]/15 transition-colors placeholder:text-[#6E7687] placeholder:font-normal placeholder:tracking-normal"
                      />
                      {dniInput && (
                        <button
                          type="button"
                          onClick={() => setDniInput("")}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#6E7687] hover:text-[#14171F]"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-[#475063] font-medium mt-1.5">
                      Ingresá solo los números. Tus tutores usarán este número para consultar el boletín.
                    </p>
                  </div>

                  {submitError && (
                    <div className="flex items-center gap-2 p-3 rounded-xl bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] text-xs font-bold">
                      <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
                      <span>{submitError}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Button
                      type="submit"
                      disabled={submitting || dniInput.replace(/[^0-9]/g, "").length < 6}
                      className="bg-[#3730A3] hover:bg-[#312E81] text-white rounded-xl h-11 px-6 font-bold text-xs uppercase tracking-wider flex items-center gap-2"
                    >
                      {submitting ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" /> Guardando...
                        </>
                      ) : (
                        <>
                          <span>Confirmar y Guardar DNI</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setSelectedStudent(null)}
                      className="rounded-xl h-11 px-4 text-xs font-bold text-[#475063]"
                    >
                      Elegir otro alumno
                    </Button>
                  </div>
                </form>
              </div>
            )}

            {/* STEP 1: ROSTER GRID */}
            <div className="bg-white rounded-2xl p-6 sm:p-7 border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EFECE4] pb-4">
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#3730A3] block">
                    Paso 1 · Buscá tu nombre
                  </span>
                  <h3 className="font-['Bricolage_Grotesque'] font-extrabold text-xl text-[#14171F]">
                    Seleccioná tu nombre en la nómina
                  </h3>
                  <p className="text-xs text-[#475063] font-medium mt-0.5">
                    Hacé clic sobre tu nombre para cargar o actualizar tu número de DNI.
                  </p>
                </div>

                <div className="relative min-w-[230px]">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6E7687]" />
                  <input
                    type="text"
                    placeholder="Filtrar por nombre..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full bg-[#F6F5F0] border border-[#D5D0BC] rounded-xl py-2 pl-10 pr-4 text-xs font-semibold outline-none focus:border-[#3730A3] focus:bg-white transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {filteredStudents.length === 0 ? (
                  <div className="col-span-full text-center py-8 text-[#6E7687] font-semibold text-sm">
                    No se encontró ningún estudiante con "{searchTerm}".
                  </div>
                ) : (
                  filteredStudents.map((st) => {
                    const isSelected = selectedStudent?.id === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => handleSelectStudent(st)}
                        className={`p-4 rounded-xl border text-left transition-[background-color,border-color,box-shadow] duration-150 flex flex-col justify-between gap-3 group cursor-pointer ${
                          isSelected
                            ? "bg-[#EEF2FF] border-[#3730A3] ring-2 ring-[#3730A3]/20"
                            : "bg-[#FBF9F5] hover:bg-white border-[#E2DEC9] hover:border-[#C7C0A9]"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-lg font-['Bricolage_Grotesque'] font-extrabold flex items-center justify-center text-sm transition-colors ${
                            isSelected ? "bg-[#3730A3] text-white" : "bg-white border border-[#E2DEC9] text-[#14171F]"
                          }`}>
                            {st.student_name[0]}
                          </div>
                          <div className="overflow-hidden">
                            <span className="font-bold text-sm text-[#14171F] block truncate">
                              {st.student_name}
                            </span>
                            <span className="text-[11px] font-medium text-[#6E7687] block">
                              Alumno regular
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-[#EFECE4]">
                          {st.has_dni ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-[#065F46]">
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" />
                              {st.masked_dni ? `DNI ${st.masked_dni}` : "DNI registrado"}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-[#92400E]">
                              <AlertCircle className="w-3.5 h-3.5 text-[#D97706]" />
                              DNI pendiente
                            </span>
                          )}

                          <ChevronRight className="w-4 h-4 text-[#6E7687] group-hover:text-[#3730A3] group-hover:translate-x-0.5 transition-transform" />
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
