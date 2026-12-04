import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { GraduationCap, ArrowRight, UserCircle, BookOpen, Clock, ShieldCheck } from "lucide-react";
import { Button } from "../components/ui/button";

export default function Gateway() {
  const [code, setCode] = useState("");
  const [error, setError] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanCode = code.trim();

    if (cleanCode.toLowerCase() === "docentes_2026") {
      navigate("/login");
    } else if (cleanCode.length > 0) {
      navigate(`/j/${encodeURIComponent(cleanCode)}`);
    } else {
      setError(true);
      setTimeout(() => setError(false), 2000);
    }
  };

  return (
    <div className="min-h-screen technical-grid-bg text-[#14171F] flex flex-col justify-between p-4 sm:p-6">
      {/* Top Institutional Strip */}
      <header className="max-w-md w-full mx-auto flex items-center justify-between pt-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#3730A3] border border-[#2E278F] flex items-center justify-center text-white shadow-2xs">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <span className="font-['Bricolage_Grotesque'] font-extrabold text-base tracking-tight text-[#14171F] block leading-none">
              Notyx Edu
            </span>
            <span className="text-[10px] font-mono font-semibold text-[#6E7687] uppercase tracking-wider">
              Seguimiento Académico
            </span>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] px-2.5 py-1 rounded-full">
          <ShieldCheck className="w-3.5 h-3.5 text-[#059669]" />
          En línea
        </span>
      </header>

      {/* Main Access Plaque */}
      <main className="max-w-md w-full mx-auto my-auto py-8 animate-in fade-in duration-300">
        <div className="bg-white border border-[#E2DEC9] rounded-2xl p-6 sm:p-8 shadow-[0_6px_20px_-4px_rgba(20,23,31,0.06)] space-y-6">
          <div className="space-y-1.5 border-b border-[#EFECE4] pb-5">
            <h1 className="font-['Bricolage_Grotesque'] font-extrabold text-2xl sm:text-[28px] text-[#14171F] tracking-tight">
              Terminal de Acceso
            </h1>
            <p className="text-[#475063] text-sm font-medium">
              Ingresá el código de tu clase, ficha individual o enlace temporal de inscripción.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label htmlFor="gateway-code" className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#475063] block mb-1.5">
                Código de Clase o Alumno
              </label>
              <input
                id="gateway-code"
                type="text"
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="EJ: 6B9F5F"
                className={`w-full h-13 text-center font-mono font-bold uppercase tracking-[0.2em] text-lg rounded-xl border outline-none transition-[background-color,border-color,box-shadow] duration-150 ${
                  error
                    ? "border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]"
                    : "border-[#D5D0BC] bg-[#F6F5F0] text-[#14171F] focus:bg-white focus:border-[#3730A3] focus:ring-3 focus:ring-[#3730A3]/15"
                } placeholder:text-[#6E7687] placeholder:font-medium placeholder:tracking-widest`}
              />
              {error && (
                <p className="text-xs font-semibold text-[#DC2626] mt-1.5">
                  Ingresá un código válido para continuar.
                </p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full h-12 rounded-xl font-bold text-sm bg-[#14171F] hover:bg-[#232836] text-white border border-[#14171F] flex items-center justify-center gap-2"
            >
              <span>Ingresar al Curso</span>
              <ArrowRight className="w-4 h-4 text-[#A5B4FC]" />
            </Button>
          </form>

          {/* Direct Role Shortcuts */}
          <div className="pt-5 border-t border-[#EFECE4] space-y-3">
            <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#6E7687]">
              Accesos Directos por Rol
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => navigate("/login")}
                className="flex items-center justify-center gap-2 p-3 rounded-xl bg-[#EEF2FF] hover:bg-[#E0E7FF] border border-[#C7D2FE] text-[#312E81] text-xs font-bold transition-colors cursor-pointer active:scale-[0.98]"
              >
                <UserCircle className="w-4 h-4 text-[#3730A3] shrink-0" />
                <span>Portal Docentes</span>
              </button>

              <button
                type="button"
                onClick={() => navigate("/tutor")}
                className="flex items-center justify-center gap-2 p-3 rounded-xl bg-[#ECFDF5] hover:bg-[#D1FAE5] border border-[#A7F3D0] text-[#065F46] text-xs font-bold transition-colors cursor-pointer active:scale-[0.98]"
              >
                <BookOpen className="w-4 h-4 text-[#059669] shrink-0" />
                <span>Boletín Familias</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => navigate("/inscribirse")}
              className="w-full flex items-center justify-center gap-2 p-2.5 rounded-xl bg-[#F6F5F0] hover:bg-[#EFECE4] border border-[#E2DEC9] text-[#475063] hover:text-[#14171F] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
              <span>Tengo un código de auto-inscripción temporal</span>
            </button>
          </div>
        </div>
      </main>

      <footer className="max-w-md w-full mx-auto text-center pb-2">
        <p className="text-[11px] font-mono text-[#6E7687] tracking-wide">
          NOTYX EDU · CONSOLA DE SEGUIMIENTO ESCOLAR
        </p>
      </footer>
    </div>
  );
}
