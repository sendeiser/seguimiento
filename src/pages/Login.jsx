import { useState } from "react";
import { supabase } from "../lib/supabase";
import { useNavigate, Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { GraduationCap, Mail, Lock, ArrowRight, Loader2, UserPlus, ArrowLeft } from "lucide-react";
import { useToast } from "../providers/ToastProvider";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) toast("Error: " + error.message, "error");
    else navigate("/home");
    setLoading(false);
  };

  return (
    <div className="min-h-screen technical-grid-bg flex flex-col justify-between p-4 sm:p-6">
      <header className="max-w-md w-full mx-auto flex items-center justify-between pt-2">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E2DEC9] text-xs font-semibold text-[#475063] hover:text-[#14171F] hover:bg-[#FBF9F5] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Volver al Terminal</span>
        </Link>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#3730A3] flex items-center justify-center text-white">
            <GraduationCap className="w-4 h-4" />
          </div>
          <span className="font-['Bricolage_Grotesque'] font-extrabold text-sm text-[#14171F]">Notyx Edu</span>
        </div>
      </header>

      <main className="w-full max-w-md mx-auto my-auto py-8 animate-in fade-in duration-300">
        <Card className="rounded-2xl border border-[#E2DEC9] shadow-[0_6px_20px_-4px_rgba(20,23,31,0.06)] bg-white overflow-hidden">
          <CardHeader className="pt-7 pb-5 px-6 sm:px-8 border-b border-[#EFECE4]">
            <CardTitle className="text-2xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F]">
              Acceso Docente
            </CardTitle>
            <CardDescription className="font-medium text-[#475063] text-sm mt-1">
              Ingresá tus credenciales para abrir tu consola de clases y actas.
            </CardDescription>
          </CardHeader>

          <CardContent className="px-6 sm:px-8 py-6 space-y-5">
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="label">Correo Electrónico</label>
                <div className="input-wrapper group">
                  <Mail className="input-icon" />
                  <input
                    type="email"
                    placeholder="docente@escuela.edu"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input input-with-icon"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="label">Contraseña</label>
                <div className="input-wrapper group">
                  <Lock className="input-icon" />
                  <input
                    type="password"
                    placeholder="••••••••"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input input-with-icon"
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl bg-[#3730A3] hover:bg-[#312E81] text-white font-bold text-sm gap-2 mt-2"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <><span>Ingresar a la Consola</span> <ArrowRight className="w-4 h-4" /></>}
              </Button>
            </form>

            <div className="pt-5 border-t border-[#EFECE4] space-y-3">
              <p className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#6E7687] text-center">
                Otras opciones de ingreso
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <Link to="/register" className="w-full">
                  <Button variant="secondary" className="w-full h-10 rounded-xl font-bold text-xs gap-1.5 bg-[#EEF2FF] text-[#312E81] border-[#C7D2FE] hover:bg-[#E0E7FF]">
                    <UserPlus className="w-3.5 h-3.5 text-[#3730A3]" /> Crear Cuenta
                  </Button>
                </Link>
                <Link to="/tutor" className="w-full">
                  <Button variant="secondary" className="w-full h-10 rounded-xl font-bold text-xs gap-1.5 bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0] hover:bg-[#D1FAE5]">
                    <GraduationCap className="w-3.5 h-3.5 text-[#059669]" /> Portal Familias
                  </Button>
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>

      <footer className="max-w-md w-full mx-auto text-center pb-2">
        <p className="text-[11px] font-mono text-[#6E7687]">
          NOTYX EDU · PLATAFORMA ACADÉMICA
        </p>
      </footer>
    </div>
  );
}
