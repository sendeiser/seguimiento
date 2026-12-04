import { useState } from "react";
import { supabase } from "../lib/supabase";
import { useNavigate, Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { UserPlus, Mail, Lock, ArrowRight, Loader2, ArrowLeft, CheckCircle2, AlertCircle } from "lucide-react";
import { useToast } from "../providers/ToastProvider";

export default function Register() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleRegister = async (e) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      toast("Las contraseñas no coinciden.", "error");
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { role: "teacher" }
      }
    });
    if (error) toast("Error: " + error.message, "error");
    else {
      toast("¡Cuenta creada exitosamente! Bienvenido.", "success");
      navigate("/home");
    }
    setLoading(false);
  };

  const passwordsMismatch = confirmPassword.length > 0 && password !== confirmPassword;
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;

  return (
    <div className="min-h-screen technical-grid-bg flex flex-col justify-between p-4 sm:p-6">
      <header className="max-w-md w-full mx-auto flex items-center justify-between pt-2">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E2DEC9] text-xs font-semibold text-[#475063] hover:text-[#14171F] hover:bg-[#FBF9F5] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Volver al Acceso</span>
        </Link>
        <span className="text-[11px] font-mono font-semibold text-[#6E7687] uppercase tracking-wider">
          Registro Docente
        </span>
      </header>

      <main className="w-full max-w-md mx-auto my-auto py-8 animate-in fade-in duration-300">
        <Card className="rounded-2xl border border-[#E2DEC9] shadow-[0_6px_20px_-4px_rgba(20,23,31,0.06)] bg-white overflow-hidden">
          <CardHeader className="pt-7 pb-5 px-6 sm:px-8 border-b border-[#EFECE4]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] flex items-center justify-center text-[#3730A3] shrink-0">
                <UserPlus className="w-5 h-5" />
              </div>
              <div>
                <CardTitle className="text-2xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F]">
                  Crear Cuenta Docente
                </CardTitle>
                <CardDescription className="font-medium text-[#475063] text-xs mt-0.5">
                  Registrate para administrar tus cursos, actas y sesiones en vivo.
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent className="px-6 sm:px-8 py-6">
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className="label">Correo Electrónico</label>
                <div className="input-wrapper">
                  <Mail className="input-icon" />
                  <input
                    type="email"
                    placeholder="ej: prof.gonzalez@colegio.edu"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input input-with-icon"
                  />
                </div>
              </div>

              <div>
                <label className="label">Contraseña</label>
                <div className="input-wrapper">
                  <Lock className="input-icon" />
                  <input
                    type="password"
                    placeholder="Mínimo 6 caracteres"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input input-with-icon"
                  />
                </div>
              </div>

              <div>
                <label className="label">Repetir Contraseña</label>
                <div className="input-wrapper">
                  <Lock className={`input-icon ${passwordsMismatch ? "text-[#DC2626]" : ""}`} />
                  <input
                    type="password"
                    placeholder="Repetí la contraseña"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className={`input input-with-icon ${passwordsMismatch ? "border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/15" : ""}`}
                  />
                </div>
                {passwordsMismatch && (
                  <p className="text-xs font-semibold text-[#DC2626] mt-1.5 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> Las contraseñas no coinciden
                  </p>
                )}
                {passwordsMatch && (
                  <p className="text-xs font-semibold text-[#059669] mt-1.5 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Las contraseñas coinciden
                  </p>
                )}
              </div>

              <Button
                type="submit"
                disabled={loading || passwordsMismatch}
                className="w-full h-11 rounded-xl bg-[#3730A3] hover:bg-[#312E81] text-white font-bold text-sm gap-2 mt-2"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Completar Registro"}
                {!loading && <ArrowRight className="w-4 h-4" />}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>

      <footer className="max-w-md w-full mx-auto text-center pb-2">
        <p className="text-[11px] font-mono text-[#6E7687]">
          NOTYX EDU · ALTA INSTITUCIONAL
        </p>
      </footer>
    </div>
  );
}
