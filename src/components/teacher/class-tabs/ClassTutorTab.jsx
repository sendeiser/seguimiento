import { useState } from "react";
import {
  UserPlus,
  GraduationCap,
  ShieldCheck,
  ShieldAlert,
  Copy,
  Check,
  MessageCircle,
  QrCode,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Pencil,
} from "lucide-react";
import { Button } from "../../ui/button";

export default function ClassTutorTab({
  classData,
  students,
  BASE_URL,
  tutorUpdating,
  handleToggleDniRegistration,
  handleToggleTutorPortal,
  updateStudentDni,
  getStudentName,
  toast,
}) {
  const [tutorCopied, setTutorCopied] = useState(false);
  const [tutorShowQR, setTutorShowQR] = useState(false);
  const [tutorRegCopied, setTutorRegCopied] = useState(false);
  const [tutorRegShowQR, setTutorRegShowQR] = useState(false);
  const [editingDniStudentId, setEditingDniStudentId] = useState(null);
  const [tempDniInput, setTempDniInput] = useState("");

  const dniLoadedCount = students.filter((s) => s.dni && String(s.dni).trim()).length;
  const dniPercentage = students.length > 0 ? Math.round((dniLoadedCount / students.length) * 100) : 0;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Editorial Header Plaque */}
      <div className="bg-[#14171F] rounded-2xl p-6 sm:p-7 text-white border border-[#2A2E3D] shadow-md flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#A5B4FC] bg-white/10 px-2.5 py-1 rounded-md border border-white/15 inline-block">
            Gestión de Enlaces Escolares
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white font-['Bricolage_Grotesque'] tracking-tight">
            Carga de DNI y Boletín Familiar
          </h2>
          <p className="text-xs sm:text-sm font-medium text-[#CBD5E1] max-w-2xl leading-relaxed">
            Compartí los enlaces oficiales con estudiantes y familias. Podés habilitar o pausar cada portal en un clic.
          </p>
        </div>

        <div className="bg-white/10 border border-white/15 px-5 py-3.5 rounded-xl text-center min-w-[165px] shrink-0">
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#94A3B8] block">
            Cobertura de DNI
          </span>
          <span className="font-mono tabular-nums font-bold text-2xl sm:text-3xl mt-1 block text-white">
            {dniLoadedCount}/{students.length}
          </span>
          <span className="text-xs font-mono font-bold text-[#34D399]">
            {dniPercentage}% cargados
          </span>
        </div>
      </div>

      {/* TWO MAIN INTERACTIVE CARDS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* CARD 1: DNI REGISTRATION LINK */}
        <div className="bg-white rounded-2xl p-6 border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] text-[#3730A3] flex items-center justify-center border border-[#C7D2FE]">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#3730A3]">
                    Paso 1 · Auto-Carga
                  </span>
                  <h3 className="font-['Bricolage_Grotesque'] font-extrabold text-lg text-[#14171F]">
                    Enlace para Cargar DNI
                  </h3>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                disabled={tutorUpdating}
                onClick={handleToggleDniRegistration}
                className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 disabled:opacity-50 ${
                  classData?.dni_registration_enabled !== false ? "bg-[#059669]" : "bg-[#D5D0BC]"
                }`}
              >
                <span className="sr-only">Habilitar o deshabilitar carga de DNI</span>
                <span
                  className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                    classData?.dni_registration_enabled !== false ? "translate-x-6" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            <p className="text-xs text-[#475063] font-medium leading-relaxed">
              Enviá este enlace por WhatsApp o proyectá el código QR para que los estudiantes elijan su nombre y carguen su DNI.
            </p>

            <div className="p-3 rounded-xl bg-[#F6F5F0] border border-[#E2DEC9] flex items-center justify-between">
              <span className="text-xs font-bold text-[#475063]">Estado actual:</span>
              {classData?.dni_registration_enabled !== false ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase text-[#065F46] bg-[#ECFDF5] px-2.5 py-0.5 rounded-md border border-[#A7F3D0]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#059669]" /> Carga Habilitada
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase text-[#991B1B] bg-[#FEF2F2] px-2.5 py-0.5 rounded-md border border-[#FECACA]">
                  <ShieldAlert className="w-3.5 h-3.5 text-[#DC2626]" /> Deshabilitada
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={`${BASE_URL}/cargar-dni/${classData?.short_code || classData?.id}`}
                onClick={(e) => e.target.select()}
                className="w-full bg-[#F6F5F0] border border-[#D5D0BC] rounded-xl py-2.5 px-3.5 text-xs font-mono font-bold text-[#14171F] outline-none select-all"
              />
              <Button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(`${BASE_URL}/cargar-dni/${classData?.short_code || classData?.id}`);
                  setTutorRegCopied(true);
                  toast("¡Enlace de carga copiado!", "success");
                  setTimeout(() => setTutorRegCopied(false), 2000);
                }}
                className="bg-[#3730A3] hover:bg-[#312E81] text-white rounded-xl h-10 px-3.5 font-bold text-xs shrink-0"
              >
                {tutorRegCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{tutorRegCopied ? "Copiado" : "Copiar"}</span>
              </Button>
            </div>
          </div>

          <div className="pt-4 border-t border-[#EFECE4] space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              <Button
                type="button"
                onClick={() => {
                  const shareLink = `${BASE_URL}/cargar-dni/${classData?.short_code || classData?.id}`;
                  const msg = `Estimados estudiantes y familias de ${classData?.name}:\n\nLes compartimos el enlace para registrar su DNI y habilitar la consulta de boletines:\n\n🔗 ${shareLink}`;
                  window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, "_blank");
                }}
                className="bg-[#059669] hover:bg-[#047857] text-white rounded-xl h-9 font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </Button>

              <Button
                type="button"
                variant="secondary"
                onClick={() => setTutorRegShowQR(!tutorRegShowQR)}
                className="rounded-xl h-9 border-[#D5D0BC] text-[#14171F] font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <QrCode className="w-3.5 h-3.5 text-[#475063]" />
                <span>{tutorRegShowQR ? "Ocultar" : "QR Aula"}</span>
              </Button>

              <Button
                type="button"
                variant="secondary"
                onClick={() => window.open(`${BASE_URL}/cargar-dni/${classData?.short_code || classData?.id}`, "_blank")}
                className="rounded-xl h-9 border-[#D5D0BC] text-[#14171F] font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#475063]" />
                <span>Probar</span>
              </Button>
            </div>

            {tutorRegShowQR && (
              <div className="p-4 bg-[#F6F5F0] rounded-xl border border-[#E2DEC9] text-center space-y-2 animate-in fade-in duration-150">
                <p className="text-[11px] font-mono font-bold text-[#475063] uppercase">QR para proyectar en el aula:</p>
                <div className="inline-block bg-white p-2.5 rounded-xl border border-[#E2DEC9]">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(
                      `${BASE_URL}/cargar-dni/${classData?.short_code || classData?.id}`
                    )}&margin=10`}
                    alt="QR Carga DNI"
                    className="w-40 h-40 mx-auto rounded-lg"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* CARD 2: BULLETIN PORTAL */}
        <div className="bg-white rounded-2xl p-6 border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center border border-[#A7F3D0]">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#059669]">
                    Paso 2 · Consulta Familiar
                  </span>
                  <h3 className="font-['Bricolage_Grotesque'] font-extrabold text-lg text-[#14171F]">
                    Enlace Consulta de Boletín
                  </h3>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                disabled={tutorUpdating}
                onClick={handleToggleTutorPortal}
                className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 disabled:opacity-50 ${
                  classData?.tutor_portal_enabled !== false ? "bg-[#059669]" : "bg-[#D5D0BC]"
                }`}
              >
                <span className="sr-only">Habilitar o deshabilitar consulta de boletín</span>
                <span
                  className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                    classData?.tutor_portal_enabled !== false ? "translate-x-6" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            <p className="text-xs text-[#475063] font-medium leading-relaxed">
              Enviá este enlace a los tutores para que consulten calificaciones del 1º y 2º cuatrimestre y asistencias con su DNI.
            </p>

            <div className="p-3 rounded-xl bg-[#F6F5F0] border border-[#E2DEC9] flex items-center justify-between">
              <span className="text-xs font-bold text-[#475063]">Estado actual:</span>
              {classData?.tutor_portal_enabled !== false ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase text-[#065F46] bg-[#ECFDF5] px-2.5 py-0.5 rounded-md border border-[#A7F3D0]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#059669]" /> Habilitado
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase text-[#991B1B] bg-[#FEF2F2] px-2.5 py-0.5 rounded-md border border-[#FECACA]">
                  <ShieldAlert className="w-3.5 h-3.5 text-[#DC2626]" /> Pausado
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={`${BASE_URL}/tutor?c=${classData?.short_code || classData?.id}`}
                onClick={(e) => e.target.select()}
                className="w-full bg-[#F6F5F0] border border-[#D5D0BC] rounded-xl py-2.5 px-3.5 text-xs font-mono font-bold text-[#14171F] outline-none select-all"
              />
              <Button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(`${BASE_URL}/tutor?c=${classData?.short_code || classData?.id}`);
                  setTutorCopied(true);
                  toast("¡Enlace de boletín copiado!", "success");
                  setTimeout(() => setTutorCopied(false), 2000);
                }}
                className="bg-[#3730A3] hover:bg-[#312E81] text-white rounded-xl h-10 px-3.5 font-bold text-xs shrink-0"
              >
                {tutorCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{tutorCopied ? "Copiado" : "Copiar"}</span>
              </Button>
            </div>
          </div>

          <div className="pt-4 border-t border-[#EFECE4] space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              <Button
                type="button"
                onClick={() => {
                  const shareLink = `${BASE_URL}/tutor?c=${classData?.short_code || classData?.id}`;
                  const msg = `Estimadas familias y estudiantes de ${classData?.name}:\n\nLes compartimos el enlace oficial para consultar el boletín de calificaciones y asistencias con su DNI:\n\n🔗 ${shareLink}`;
                  window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, "_blank");
                }}
                className="bg-[#059669] hover:bg-[#047857] text-white rounded-xl h-9 font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </Button>

              <Button
                type="button"
                variant="secondary"
                onClick={() => setTutorShowQR(!tutorShowQR)}
                className="rounded-xl h-9 border-[#D5D0BC] text-[#14171F] font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <QrCode className="w-3.5 h-3.5 text-[#475063]" />
                <span>{tutorShowQR ? "Ocultar" : "Código QR"}</span>
              </Button>

              <Button
                type="button"
                variant="secondary"
                onClick={() => window.open(`${BASE_URL}/tutor?c=${classData?.short_code || classData?.id}`, "_blank")}
                className="rounded-xl h-9 border-[#D5D0BC] text-[#14171F] font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#475063]" />
                <span>Probar</span>
              </Button>
            </div>

            {tutorShowQR && (
              <div className="p-4 bg-[#F6F5F0] rounded-xl border border-[#E2DEC9] text-center space-y-2 animate-in fade-in duration-150">
                <p className="text-[11px] font-mono font-bold text-[#475063] uppercase">QR de Consulta de Boletín:</p>
                <div className="inline-block bg-white p-2.5 rounded-xl border border-[#E2DEC9]">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(
                      `${BASE_URL}/tutor?c=${classData?.short_code || classData?.id}`
                    )}&margin=10`}
                    alt="QR Boletín"
                    className="w-40 h-40 mx-auto rounded-lg"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* DNI Audit Table */}
      <div className="bg-white rounded-2xl p-5 sm:p-7 border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#EFECE4] pb-4">
          <div>
            <h3 className="font-['Bricolage_Grotesque'] font-extrabold text-xl text-[#14171F]">
              Nómina y Verificación de DNI
            </h3>
            <p className="text-xs font-medium text-[#475063] mt-0.5">
              Verificá y editá los números de DNI para habilitar el boletín a todas las familias.
            </p>
          </div>
          <span className="text-xs font-mono font-bold px-3 py-1 rounded-lg bg-[#EFECE4] border border-[#E2DEC9] text-[#14171F] self-start">
            {students.length} Alumnos
          </span>
        </div>

        <div className="divide-y divide-[#EFECE4] overflow-x-auto">
          {students.map((st) => {
            const isEditing = editingDniStudentId === st.id;
            const hasDni = Boolean(st.dni && String(st.dni).trim());
            return (
              <div key={st.id} className="py-3.5 flex items-center justify-between gap-4 min-w-[480px]">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#EEF2FF] border border-[#C7D2FE] text-[#3730A3] font-['Bricolage_Grotesque'] font-extrabold flex items-center justify-center text-sm">
                    {getStudentName(st)[0]}
                  </div>
                  <div>
                    <span className="font-bold text-sm text-[#14171F] block">
                      {getStudentName(st)}
                    </span>
                    <span className="text-[11px] font-mono text-[#6E7687]">
                      ID: {st.public_token?.slice(0, 8) || "—"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  {isEditing ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        autoFocus
                        placeholder="Número de DNI..."
                        value={tempDniInput}
                        onChange={(e) => setTempDniInput(e.target.value)}
                        className="w-36 h-9 px-3 bg-[#F6F5F0] border border-[#3730A3] rounded-lg font-mono tabular-nums text-xs font-bold outline-none"
                      />
                      <Button
                        size="sm"
                        onClick={async () => {
                          await updateStudentDni(st.id, tempDniInput.trim());
                          setEditingDniStudentId(null);
                          toast("DNI actualizado correctamente", "success");
                        }}
                        className="h-9 px-3 rounded-lg bg-[#3730A3] text-white font-bold text-xs"
                      >
                        Guardar
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingDniStudentId(null)}
                        className="h-9 px-2 rounded-lg text-[#6E7687] text-xs"
                      >
                        Cancelar
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      {hasDni ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums font-bold text-[#065F46] bg-[#ECFDF5] px-2.5 py-1 rounded-lg border border-[#A7F3D0]">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" />
                          DNI {st.dni}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#991B1B] bg-[#FEF2F2] px-2.5 py-1 rounded-lg border border-[#FECACA]">
                          <AlertCircle className="w-3.5 h-3.5 text-[#DC2626]" />
                          Sin DNI
                        </span>
                      )}

                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditingDniStudentId(st.id);
                          setTempDniInput(st.dni || "");
                        }}
                        className="h-8 px-2.5 rounded-lg text-[#475063] hover:text-[#3730A3] hover:bg-[#EEF2FF] font-semibold text-xs flex items-center gap-1"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>{hasDni ? "Editar" : "Cargar"}</span>
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
