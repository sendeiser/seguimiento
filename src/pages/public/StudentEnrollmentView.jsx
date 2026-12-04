import { useState, useEffect } from "react";
import { useParams, useSearchParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import confetti from "canvas-confetti";
import {
  GraduationCap,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  User,
  FileText,
  RefreshCw,
  ShieldCheck
} from "lucide-react";
import { Button } from "../../components/ui/button";
import { parseTempEnrollCode, formatRemainingTime } from "../../lib/tempEnrollment";

export default function StudentEnrollmentView() {
  const { token: paramToken } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const token = (paramToken || searchParams.get("t") || searchParams.get("token") || "").trim().toUpperCase();

  const [loading, setLoading] = useState(true);
  const [classInfo, setClassInfo] = useState(null);
  const [errorStatus, setErrorStatus] = useState(null); // 'NOT_FOUND' | 'EXPIRED' | 'NETWORK'
  const [errorMessage, setErrorMessage] = useState("");
  const [manualToken, setManualToken] = useState("");

  // Form
  const [studentName, setStudentName] = useState("");
  const [studentDni, setStudentDni] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [enrollmentResult, setEnrollmentResult] = useState(null);

  // Countdown timer
  const [remainingMs, setRemainingMs] = useState(0);

  useEffect(() => {
    if (token) {
      fetchTokenInfo(token);
    } else {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!remainingMs || remainingMs <= 0) return;
    const interval = setInterval(() => {
      setRemainingMs((prev) => {
        const next = Math.max(0, prev - 1000);
        if (next === 0) {
          setErrorStatus("EXPIRED");
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [remainingMs]);

  const fetchTokenInfo = async (tokenToVerify) => {
    setLoading(true);
    setErrorStatus(null);
    setErrorMessage("");

    try {
      const { data: rpcData, error: rpcError } = await supabase.rpc("get_temp_enroll_class_info", {
        p_token: tokenToVerify,
      });

      if (!rpcError && rpcData) {
        if (!rpcData.success) {
          setErrorStatus(rpcData.error || "EXPIRED");
          setErrorMessage(rpcData.message || "El enlace ha expirado.");
          setClassInfo(rpcData);
          setLoading(false);
          return;
        }

        setClassInfo(rpcData);
        if (rpcData.expires_at_ms) {
          setRemainingMs(Math.max(0, rpcData.expires_at_ms - Date.now()));
        }
        setLoading(false);
        return;
      }

      const { data: classRows, error: classErr } = await supabase
        .from("classes")
        .select("id, name, short_code, join_code, teacher_id, public_token, profiles!classes_teacher_id_fkey(full_name)")
        .like("join_code", `%${tokenToVerify}%`)
        .limit(1);

      if (classErr || !classRows || classRows.length === 0) {
        setErrorStatus("NOT_FOUND");
        setErrorMessage("No se encontró ningún curso con este código o enlace.");
        setLoading(false);
        return;
      }

      const cls = classRows[0];
      const parsed = parseTempEnrollCode(cls.join_code);

      if (!parsed.isTemp || parsed.isExpired) {
        setErrorStatus("EXPIRED");
        setErrorMessage("El enlace de inscripción temporal ha expirado.");
        setClassInfo({
          class_name: cls.name,
          teacher_name: cls.profiles?.full_name || "Docente",
        });
        setLoading(false);
        return;
      }

      setClassInfo({
        class_id: cls.id,
        class_name: cls.name,
        teacher_name: cls.profiles?.full_name || "Docente",
        short_code: cls.short_code,
        public_token: cls.public_token,
      });
      setRemainingMs(parsed.remainingMs);
    } catch (err) {
      console.error("Error al validar enlace temporal:", err);
      setErrorStatus("NETWORK");
      setErrorMessage("Ocurrió un error al cargar la información. Verifique su conexión.");
    } finally {
      setLoading(false);
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualToken.trim()) return;
    navigate(`/inscribirse/${manualToken.trim().toUpperCase()}`);
  };

  const handleEnrollSubmit = async (e) => {
    e.preventDefault();
    const cleanName = studentName.trim();
    const cleanDni = studentDni.replace(/[^0-9]/g, "");

    if (cleanName.length < 2) {
      setSubmitError("Por favor ingresá tu nombre y apellido completos.");
      return;
    }

    setSubmitting(true);
    setSubmitError("");

    try {
      const { data: rpcRes, error: rpcErr } = await supabase.rpc("enroll_student_by_temp_link", {
        p_token: token,
        p_student_name: cleanName,
        p_dni: cleanDni || null,
      });

      if (!rpcErr && rpcRes) {
        if (!rpcRes.success) {
          setSubmitError(rpcRes.message || "Error al realizar la inscripción.");
          setSubmitting(false);
          return;
        }

        try {
          confetti({ particleCount: 75, spread: 70, origin: { y: 0.6 } });
        } catch (err) {}

        setEnrollmentResult(rpcRes);
        setSubmitting(false);
        return;
      }

      if (classInfo?.class_id) {
        const { data: existing } = await supabase
          .from("class_students")
          .select("id, student_name, public_token, dni")
          .eq("class_id", classInfo.class_id)
          .ilike("student_name", cleanName)
          .maybeSingle();

        if (existing) {
          try {
            confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
          } catch (err) {}

          setEnrollmentResult({
            success: true,
            already_enrolled: true,
            message: "¡Ya te encuentras registrado/a en este curso!",
            student: {
              ...existing,
              class_name: classInfo.class_name,
            },
          });
          setSubmitting(false);
          return;
        }

        const { data: newStudent, error: insertErr } = await supabase
          .from("class_students")
          .insert([
            {
              class_id: classInfo.class_id,
              student_name: cleanName,
              dni: cleanDni || null,
            },
          ])
          .select()
          .single();

        if (insertErr) {
          setSubmitError(
            "El sistema requiere la activación de la función en Supabase (ejecutar inscribir_alumnos_temporal.sql). Contacte a su docente."
          );
          setSubmitting(false);
          return;
        }

        try {
          confetti({ particleCount: 80, spread: 80, origin: { y: 0.6 } });
        } catch (err) {}

        setEnrollmentResult({
          success: true,
          already_enrolled: false,
          message: "¡Inscripción exitosa!",
          student: {
            ...newStudent,
            student_name: newStudent?.student_name || cleanName,
            class_name: classInfo.class_name,
          },
        });
      }
    } catch (err) {
      console.error("Error al procesar inscripción:", err);
      setSubmitError("No se pudo completar la inscripción. Intente nuevamente.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen technical-grid-bg text-[#14171F] flex flex-col justify-between p-4 sm:p-6">
      {/* Top Navbar */}
      <header className="max-w-md w-full mx-auto flex items-center justify-between py-2">
        <Link to="/" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[#3730A3] border border-[#2E278F] flex items-center justify-center text-white">
            <GraduationCap className="w-4 h-4" />
          </div>
          <span className="font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] text-sm tracking-tight">
            Notyx Edu
          </span>
        </Link>
        <span className="text-[10px] font-mono font-bold text-[#475063] uppercase tracking-wider bg-white px-2.5 py-1 rounded-lg border border-[#E2DEC9]">
          Auto-Inscripción
        </span>
      </header>

      {/* Main Container */}
      <main className="max-w-md w-full mx-auto my-auto py-6">
        {loading ? (
          <div className="bg-white rounded-2xl p-8 border border-[#E2DEC9] shadow-[0_6px_20px_-4px_rgba(20,23,31,0.06)] text-center space-y-4">
            <div className="w-9 h-9 rounded-full border-3 border-[#3730A3] border-t-transparent animate-spin mx-auto" />
            <p className="text-xs font-mono font-bold text-[#6E7687] uppercase tracking-widest">
              Validando enlace de curso...
            </p>
          </div>
        ) : !token ? (
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#E2DEC9] shadow-[0_6px_20px_-4px_rgba(20,23,31,0.06)] space-y-5 animate-in fade-in">
            <div className="text-center space-y-1.5">
              <div className="w-11 h-11 rounded-xl bg-[#EEF2FF] text-[#3730A3] flex items-center justify-center mx-auto mb-3 border border-[#C7D2FE]">
                <Clock className="w-5 h-5" />
              </div>
              <h1 className="text-xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight">
                Inscripción a Materia
              </h1>
              <p className="text-xs text-[#475063] font-medium">
                Ingresá el código temporal que te dio tu docente para anotarte por única vez.
              </p>
            </div>

            <form onSubmit={handleManualSubmit} className="space-y-3">
              <input
                autoFocus
                type="text"
                placeholder="EJ: REG7X2"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                className="w-full h-12 text-center uppercase font-mono font-bold text-base tracking-[0.2em] bg-[#F6F5F0] border border-[#D5D0BC] rounded-xl outline-none focus:bg-white focus:border-[#3730A3] focus:ring-3 focus:ring-[#3730A3]/15 transition-colors placeholder:font-normal placeholder:text-[#6E7687]"
              />
              <Button
                type="submit"
                disabled={!manualToken.trim()}
                className="w-full h-11 rounded-xl bg-[#14171F] hover:bg-[#232836] text-white font-bold text-xs uppercase tracking-wider"
              >
                Continuar
              </Button>
            </form>
          </div>
        ) : errorStatus === "EXPIRED" ? (
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#E2DEC9] shadow-[0_6px_20px_-4px_rgba(20,23,31,0.06)] text-center space-y-4 animate-in fade-in">
            <div className="w-12 h-12 rounded-xl bg-[#FFFBEB] text-[#D97706] flex items-center justify-center mx-auto border border-[#FDE68A]">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[11px] font-mono font-bold text-[#92400E] uppercase tracking-wider bg-[#FFFBEB] px-2.5 py-0.5 rounded-md border border-[#FDE68A]">
                Enlace Expirado
              </span>
              <h1 className="text-xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight mt-2.5">
                Las inscripciones finalizaron
              </h1>
              <p className="text-xs text-[#475063] font-medium mt-1 leading-relaxed">
                El tiempo de activación para este enlace temporal ha terminado o fue cerrado por el docente.
              </p>
              {classInfo?.class_name && (
                <div className="mt-3 p-3 bg-[#F6F5F0] rounded-xl border border-[#E2DEC9] text-left">
                  <p className="text-xs font-bold text-[#14171F]">{classInfo.class_name}</p>
                  <p className="text-[11px] text-[#475063]">Docente: {classInfo.teacher_name}</p>
                </div>
              )}
            </div>
            <p className="text-[11px] text-[#6E7687] leading-relaxed">
              Si aún necesitás anotarte, pedile a tu docente que vuelva a abrir el enlace temporal de inscripción.
            </p>
            <Button
              onClick={() => navigate("/")}
              variant="outline"
              className="w-full h-11 rounded-xl border border-[#E2DEC9] text-[#14171F] hover:bg-[#EFECE4] text-xs font-bold"
            >
              Volver al Terminal
            </Button>
          </div>
        ) : errorStatus ? (
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#E2DEC9] shadow-[0_6px_20px_-4px_rgba(20,23,31,0.06)] text-center space-y-4 animate-in fade-in">
            <div className="w-12 h-12 rounded-xl bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center mx-auto border border-[#FECACA]">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight">
                Enlace no válido
              </h1>
              <p className="text-xs text-[#475063] font-medium mt-1 leading-relaxed">
                {errorMessage || "No pudimos encontrar este código de inscripción."}
              </p>
            </div>
            <Button
              onClick={() => navigate("/")}
              className="w-full h-11 rounded-xl bg-[#14171F] hover:bg-[#232836] text-white text-xs font-bold"
            >
              Volver al Terminal
            </Button>
          </div>
        ) : enrollmentResult ? (
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#E2DEC9] shadow-[0_6px_20px_-4px_rgba(20,23,31,0.06)] space-y-5 animate-in zoom-in-95 duration-200">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center mx-auto border border-[#A7F3D0]">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <span className="text-[10px] font-mono font-bold text-[#065F46] uppercase tracking-widest bg-[#ECFDF5] px-2.5 py-0.5 rounded-full border border-[#A7F3D0]">
                {enrollmentResult.already_enrolled ? "Ya registrado" : "Inscripción Confirmada"}
              </span>
              <h1 className="text-xl sm:text-2xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight">
                ¡Bienvenido/a, {enrollmentResult.student?.student_name || studentName}!
              </h1>
              <p className="text-xs text-[#475063] font-medium">
                {enrollmentResult.message || "Tu registro ha sido confirmado en el curso."}
              </p>
            </div>

            <div className="bg-[#F6F5F0] border border-[#E2DEC9] rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between border-b border-[#E2DEC9] pb-2">
                <span className="text-[10px] font-mono font-bold text-[#6E7687] uppercase">Materia</span>
                <span className="text-xs font-bold text-[#14171F]">{classInfo?.class_name}</span>
              </div>
              <div className="flex items-center justify-between border-b border-[#E2DEC9] pb-2">
                <span className="text-[10px] font-mono font-bold text-[#6E7687] uppercase">Docente</span>
                <span className="text-xs font-semibold text-[#475063]">{classInfo?.teacher_name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono font-bold text-[#6E7687] uppercase">Estado</span>
                <span className="text-[11px] font-bold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-[#059669]" /> Alumno Activo
                </span>
              </div>
            </div>

            {enrollmentResult.student?.public_token && (
              <div className="space-y-2 pt-1">
                <Link
                  to={`/live/${enrollmentResult.student.public_token}`}
                  className="w-full h-11 rounded-xl bg-[#3730A3] hover:bg-[#312E81] text-white font-bold text-xs uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
                >
                  <span>Ver mi Ficha de Estudiante</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <p className="text-[11px] text-center text-[#6E7687] font-medium">
                  Guardá este enlace en tus favoritos para ver tus notas y asistencia en vivo.
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#E2DEC9] shadow-[0_6px_20px_-4px_rgba(20,23,31,0.06)] space-y-5 animate-in fade-in">
            <div className="space-y-3 border-b border-[#EFECE4] pb-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-[#065F46] bg-[#ECFDF5] px-2.5 py-0.5 rounded-md border border-[#A7F3D0]">
                  <span className="w-2 h-2 rounded-full bg-[#059669] animate-pulse" />
                  Inscripciones Abiertas
                </span>
                {remainingMs > 0 && (
                  <span className="text-xs font-mono tabular-nums font-bold text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-0.5 rounded-md">
                    {formatRemainingTime(remainingMs)}
                  </span>
                )}
              </div>

              <div>
                <h1 className="text-xl sm:text-2xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight leading-snug">
                  {classInfo?.class_name}
                </h1>
                <p className="text-xs font-medium text-[#475063] mt-0.5">
                  Docente: {classInfo?.teacher_name}
                </p>
              </div>
            </div>

            <form onSubmit={handleEnrollSubmit} className="space-y-4">
              <div>
                <label className="label">
                  Tu Nombre y Apellido <span className="text-[#DC2626]">*</span>
                </label>
                <div className="input-wrapper">
                  <User className="input-icon" />
                  <input
                    autoFocus
                    type="text"
                    required
                    placeholder="Ej: Mateo Lucas Martínez"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    className="input input-with-icon"
                  />
                </div>
                <p className="text-[11px] text-[#6E7687] mt-1">
                  Ingresá tu nombre tal como figura en la lista del colegio.
                </p>
              </div>

              <div>
                <label className="label">
                  DNI del Estudiante <span className="text-[#6E7687] font-normal lowercase">(opcional)</span>
                </label>
                <div className="input-wrapper">
                  <FileText className="input-icon" />
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Ej: 52283711"
                    value={studentDni}
                    onChange={(e) => setStudentDni(e.target.value)}
                    className="input input-with-icon font-mono tabular-nums"
                  />
                </div>
                <p className="text-[11px] text-[#6E7687] mt-1">
                  Permite a tus familiares consultar tu boletín escolar.
                </p>
              </div>

              {submitError && (
                <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-xl flex items-start gap-2 text-xs font-medium text-[#991B1B]">
                  <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              <Button
                type="submit"
                disabled={submitting || !studentName.trim()}
                className="w-full h-11 rounded-xl bg-[#3730A3] hover:bg-[#312E81] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 mt-2"
              >
                {submitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Inscribiendo...</span>
                  </>
                ) : (
                  <>
                    <span>Inscribirme a la Clase</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </Button>
            </form>
          </div>
        )}
      </main>

      <footer className="text-center py-2 text-[10px] font-mono font-bold text-[#6E7687] uppercase tracking-widest">
        Notyx Edu · Plataforma de Seguimiento Académico
      </footer>
    </div>
  );
}
