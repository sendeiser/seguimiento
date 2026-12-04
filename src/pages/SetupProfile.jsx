import { useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../providers/AuthProvider";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { useToast } from "../providers/ToastProvider";
import { User, ShieldCheck, ArrowRight, Loader2, GraduationCap } from "lucide-react";

export default function SetupProfile() {
  const { user, setProfile } = useAuth();
  const [fullName, setFullName] = useState("");
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    setLoading(true);

    const { data: profile, error } = await supabase
      .from("profiles")
      .upsert({
        id: user.id,
        full_name: fullName.trim(),
        role: user.user_metadata?.role || "teacher"
      })
      .select()
      .single();

    if (error) toast("Error: " + error.message, "error");
    else setProfile(profile);
    setLoading(false);
  };

  return (
    <div className="min-h-[82vh] flex items-center justify-center p-4">
      <div className="w-full max-w-md animate-in fade-in duration-300 space-y-5">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#3730A3] text-white border border-[#2E278F] shadow-2xs">
            <GraduationCap className="w-6 h-6" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight">
            Configurar Credencial Docente
          </h1>
          <p className="text-[#475063] font-medium text-sm">
            Confirmá tu nombre para firmar actas, sesiones y boletines escolares.
          </p>
        </div>

        <Card className="rounded-2xl border border-[#E2DEC9] shadow-[0_6px_20px_-4px_rgba(20,23,31,0.06)] bg-white overflow-hidden">
          <CardHeader className="pt-6 pb-4 px-6 border-b border-[#EFECE4]">
            <CardTitle className="text-lg font-['Bricolage_Grotesque'] font-bold text-[#14171F]">
              Firma Pública del Profesor
            </CardTitle>
            <CardDescription className="text-xs text-[#475063]">
              Este nombre será visible para tus estudiantes y familias.
            </CardDescription>
          </CardHeader>

          <CardContent className="px-6 py-6">
            <form onSubmit={handleUpdate} className="space-y-5">
              <div>
                <label className="label">Nombre y Apellido</label>
                <div className="input-wrapper">
                  <User className="input-icon" />
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="Ej: Prof. Ricardo Pérez"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="input input-with-icon"
                  />
                </div>
              </div>

              <div className="bg-[#EEF2FF] p-3.5 rounded-xl border border-[#C7D2FE] flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#3730A3] shrink-0 mt-0.5" />
                <p className="text-xs text-[#312E81] font-medium leading-relaxed">
                  Tu perfil se vinculará con rol <strong className="font-bold">Docente</strong> en las planillas compartidas.
                </p>
              </div>

              <Button
                type="submit"
                disabled={loading || !fullName.trim()}
                className="w-full h-11 rounded-xl bg-[#3730A3] hover:bg-[#312E81] text-white font-bold text-sm gap-2"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Guardar y Continuar"}
                {!loading && <ArrowRight className="w-4 h-4" />}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
