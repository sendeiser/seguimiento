import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { GraduationCap, AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "../components/ui/button";

export default function JoinClass() {
  const { code } = useParams();
  const navigate = useNavigate();
  const [error, setError] = useState(null);

  useEffect(() => {
    const redirect = async () => {
      if (!code) return;
      const cleanCode = code.trim();

      try {
        // 0. Check if cleanCode matches an active temporary enrollment token
        const { data: tempClass } = await supabase
          .from("classes")
          .select("id, join_code")
          .like("join_code", `%${cleanCode}%`)
          .maybeSingle();

        if (tempClass?.join_code?.includes(cleanCode)) {
          navigate(`/inscribirse/${cleanCode}`, { replace: true });
          return;
        }

        // 1. Check if cleanCode is a class short_code (case-insensitive)
        const { data: classData } = await supabase
          .from("classes")
          .select("public_token")
          .ilike("short_code", cleanCode)
          .maybeSingle();

        if (classData?.public_token) {
          navigate(`/class-live/${classData.public_token}`, { replace: true });
          return;
        }

        // 2. Check if cleanCode is a class public_token directly
        const { data: classByToken } = await supabase
          .from("classes")
          .select("public_token")
          .eq("public_token", cleanCode)
          .maybeSingle();

        if (classByToken?.public_token) {
          navigate(`/class-live/${classByToken.public_token}`, { replace: true });
          return;
        }

        // 3. Check if cleanCode is an individual student public_token
        const { data: studentData } = await supabase
          .from("class_students")
          .select("public_token")
          .eq("public_token", cleanCode)
          .maybeSingle();

        if (studentData?.public_token) {
          navigate(`/live/${studentData.public_token}`, { replace: true });
          return;
        }

        setError("No se encontró ninguna clase o estudiante registrado con ese código.");
      } catch (err) {
        console.error("Error validando código de ingreso:", err);
        setError("Ocurrió un error al validar el código de acceso.");
      }
    };

    redirect();
  }, [code, navigate]);

  return (
    <div className="min-h-screen technical-grid-bg flex items-center justify-center p-4 sm:p-6 text-center">
      <div className="max-w-md w-full bg-white rounded-2xl p-6 sm:p-8 shadow-[0_6px_20px_-4px_rgba(20,23,31,0.06)] border border-[#E2DEC9] animate-in fade-in duration-200">
        {!error ? (
          <div className="space-y-5">
            <div className="w-14 h-14 bg-[#3730A3] border border-[#2E278F] rounded-xl flex items-center justify-center mx-auto text-white">
              <GraduationCap className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight">
                Verificando Código de Acceso
              </h1>
              <p className="text-[#475063] font-medium text-xs mt-1">
                Conectando con el curso <span className="font-mono font-bold text-[#14171F] bg-[#EFECE4] px-1.5 py-0.5 rounded">{code}</span>
              </p>
            </div>
            <div className="flex justify-center pt-1">
              <Loader2 className="w-6 h-6 text-[#3730A3] animate-spin" />
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="w-14 h-14 bg-[#FEF2F2] rounded-xl flex items-center justify-center mx-auto border border-[#FECACA]">
              <AlertCircle className="w-7 h-7 text-[#DC2626]" />
            </div>
            <div>
              <h1 className="text-xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight">
                Código no encontrado
              </h1>
              <p className="text-[#991B1B] font-semibold bg-[#FEF2F2] py-3 px-4 rounded-xl border border-[#FECACA] text-xs mt-3 leading-relaxed">
                {error}
              </p>
            </div>
            <Button
              type="button"
              onClick={() => navigate("/")}
              className="w-full bg-[#14171F] hover:bg-[#232836] text-white font-bold h-11 rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" /> Volver al Terminal
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
