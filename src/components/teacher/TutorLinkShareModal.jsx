import { useState, useEffect } from "react";
import { supabase } from "../../lib/supabase";
import { useToast } from "../../providers/ToastProvider";
import {
  Share2,
  Copy,
  Check,
  QrCode,
  ExternalLink,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Users,
  MessageCircle,
  X,
  Sparkles,
  AlertTriangle,
  GraduationCap,
  RefreshCw,
  UserPlus,
  FileText
} from "lucide-react";
import { Button } from "../ui/button";

export default function TutorLinkShareModal({
  isOpen,
  onClose,
  classData,
  students = [],
  onUpdateClass
}) {
  const { toast } = useToast();
  const [modalTab, setModalTab] = useState("register_dni"); // "register_dni" | "view_bulletin"

  // Link 1: Self DNI registration
  const [dniRegEnabled, setDniRegEnabled] = useState(classData?.dni_registration_enabled !== false);
  const [updatingDniReg, setUpdatingDniReg] = useState(false);
  const [copiedDniReg, setCopiedDniReg] = useState(false);
  const [showQrDniReg, setShowQrDniReg] = useState(false);

  // Link 2: Bulletin view
  const [bulletinEnabled, setBulletinEnabled] = useState(classData?.tutor_portal_enabled !== false);
  const [updatingBulletin, setUpdatingBulletin] = useState(false);
  const [copiedBulletin, setCopiedBulletin] = useState(false);
  const [showQrBulletin, setShowQrBulletin] = useState(false);

  useEffect(() => {
    if (classData) {
      setDniRegEnabled(classData.dni_registration_enabled !== false);
      setBulletinEnabled(classData.tutor_portal_enabled !== false);
    }
  }, [classData]);

  if (!isOpen || !classData) return null;

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
  const classCode = classData.short_code || classData.id;

  const registerDniUrl = `${baseUrl}/cargar-dni/${classCode}`;
  const qrRegisterUrl = `https://api.qrserver.com/v1/create-qr-code/?size=320x320&data=${encodeURIComponent(registerDniUrl)}&margin=10`;

  const bulletinUrl = `${baseUrl}/tutor?c=${classCode}`;
  const qrBulletinUrl = `https://api.qrserver.com/v1/create-qr-code/?size=320x320&data=${encodeURIComponent(bulletinUrl)}&margin=10`;

  // Student DNI coverage calculations
  const totalStudents = students.length;
  const studentsWithDni = students.filter(
    (s) => s.dni && String(s.dni).trim() !== ""
  ).length;
  const dniCoveragePct = totalStudents > 0 ? Math.round((studentsWithDni / totalStudents) * 100) : 0;
  const studentsMissingDni = totalStudents - studentsWithDni;

  // Toggle Link 1: DNI Registration
  const handleToggleDniReg = async () => {
    const newStatus = !dniRegEnabled;
    setUpdatingDniReg(true);

    try {
      const { error } = await supabase
        .from("classes")
        .update({ dni_registration_enabled: newStatus })
        .eq("id", classData.id);

      if (error) throw error;

      setDniRegEnabled(newStatus);
      if (onUpdateClass) {
        onUpdateClass({ ...classData, dni_registration_enabled: newStatus });
      }

      toast(
        newStatus
          ? "✅ Enlace para CARGAR DNI HABILITADO para estudiantes y familias"
          : "⏸️ Enlace para CARGAR DNI DESHABILITADO temporalmente",
        newStatus ? "success" : "info"
      );
    } catch (err) {
      console.error("Error al alternar estado de carga de DNI:", err);
      toast("No se pudo actualizar el estado del enlace.", "error");
    } finally {
      setUpdatingDniReg(false);
    }
  };

  // Toggle Link 2: Bulletin View
  const handleToggleBulletin = async () => {
    const newStatus = !bulletinEnabled;
    setUpdatingBulletin(true);

    try {
      const { error } = await supabase
        .from("classes")
        .update({ tutor_portal_enabled: newStatus })
        .eq("id", classData.id);

      if (error) throw error;

      setBulletinEnabled(newStatus);
      if (onUpdateClass) {
        onUpdateClass({ ...classData, tutor_portal_enabled: newStatus });
      }

      toast(
        newStatus
          ? "✅ Enlace de CONSULTA DE BOLETÍN HABILITADO"
          : "⏸️ Enlace de CONSULTA DE BOLETÍN DESHABILITADO",
        newStatus ? "success" : "info"
      );
    } catch (err) {
      console.error("Error al alternar estado de consulta de boletín:", err);
      toast("No se pudo actualizar el estado del enlace.", "error");
    } finally {
      setUpdatingBulletin(false);
    }
  };

  const handleCopyLink = (url, isReg) => {
    navigator.clipboard.writeText(url);
    if (isReg) {
      setCopiedDniReg(true);
      setTimeout(() => setCopiedDniReg(false), 2500);
    } else {
      setCopiedBulletin(true);
      setTimeout(() => setCopiedBulletin(false), 2500);
    }
    toast("¡Enlace copiado al portapapeles!", "success");
  };

  const handleShareWhatsappReg = () => {
    const message = `Estimados estudiantes y familias de ${classData.name}:\n\nLes compartimos el siguiente enlace para que puedan registrar su número de DNI y así habilitar la consulta online de notas y boletines escolares:\n\n🔗 ${registerDniUrl}`;
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const handleShareWhatsappBulletin = () => {
    const message = `Estimadas familias y estudiantes de ${classData.name}:\n\nLes compartimos el enlace oficial para consultar el boletín de calificaciones, notas del cuatrimestre y asistencias escolares con su DNI:\n\n🔗 ${bulletinUrl}`;
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="modal-backdrop overflow-y-auto">
      <div className="bg-white rounded-2xl border border-[#E2DEC9] shadow-[0_12px_32px_rgba(20,23,31,0.16)] max-w-xl w-full overflow-hidden my-8">
        
        {/* Modal Header */}
        <div className="bg-[#14171F] p-5 sm:p-6 text-white relative border-b border-[#2A2E3D]">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-[#A8B0C2] hover:text-white hover:bg-white/10 p-2 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#3730A3] border border-[#4F46E5] flex items-center justify-center text-white shrink-0">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#C7D2FE] bg-white/10 px-2.5 py-0.5 rounded-full border border-white/15">
                Gestión de Enlaces y DNI
              </span>
              <h2 className="font-['Bricolage_Grotesque'] font-extrabold text-xl sm:text-2xl tracking-tight text-white mt-1">
                Enlaces para Familias y Alumnos
              </h2>
              <p className="text-[#A8B0C2] text-xs font-medium">
                Curso: {classData.name}
              </p>
            </div>
          </div>

          {/* Modal Tab Selector */}
          <div className="flex items-center gap-1.5 mt-4 bg-white/10 p-1 rounded-xl border border-white/10">
            <button
              type="button"
              onClick={() => setModalTab("register_dni")}
              className={`flex-1 py-2 px-3 rounded-lg font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                modalTab === "register_dni"
                  ? "bg-white text-[#14171F]"
                  : "text-white/80 hover:text-white hover:bg-white/10"
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>1. Enlace para Cargar DNI</span>
            </button>

            <button
              type="button"
              onClick={() => setModalTab("view_bulletin")}
              className={`flex-1 py-2 px-3 rounded-lg font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                modalTab === "view_bulletin"
                  ? "bg-white text-[#14171F]"
                  : "text-white/80 hover:text-white hover:bg-white/10"
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              <span>2. Enlace Consulta Boletín</span>
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-5">

          {/* TAB 1: DNI REGISTRATION LINK */}
          {modalTab === "register_dni" && (
            <div className="space-y-5 animate-in fade-in duration-150">
              
              {/* Enable / Disable Switch */}
              <div
                className={`p-4 sm:p-5 rounded-xl border transition-colors ${
                  dniRegEnabled
                    ? "bg-[#ECFDF5] border-[#A7F3D0]"
                    : "bg-[#FEF2F2] border-[#FECACA]"
                }`}
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {dniRegEnabled ? (
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#065F46] bg-white px-2.5 py-0.5 rounded-full border border-[#A7F3D0]">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#059669]" />
                          Carga de DNI Abierta
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#991B1B] bg-white px-2.5 py-0.5 rounded-full border border-[#FECACA]">
                          <ShieldAlert className="w-3.5 h-3.5 text-[#DC2626]" />
                          Carga de DNI Deshabilitada
                        </span>
                      )}
                    </div>
                    <h3 className="font-['Bricolage_Grotesque'] font-bold text-base text-[#14171F]">
                      {dniRegEnabled
                        ? "Los estudiantes pueden registrar su DNI"
                        : "Enlace de carga cerrado temporalmente"}
                    </h3>
                    <p className="text-xs text-[#475063] font-medium leading-relaxed">
                      {dniRegEnabled
                        ? "Compartí este link para que cada alumno o tutor elija su nombre de la nómina y guarde su DNI en la base de datos."
                        : "El enlace está deshabilitado. Nadie puede registrar ni modificar DNIs hasta que lo vuelvas a habilitar."}
                    </p>
                  </div>

                  {/* Switch */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={dniRegEnabled}
                    disabled={updatingDniReg}
                    onClick={handleToggleDniReg}
                    className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[#3730A3]/20 disabled:opacity-50 ${
                      dniRegEnabled ? "bg-[#059669]" : "bg-[#D5D0BC]"
                    }`}
                  >
                    <span className="sr-only">Habilitar o deshabilitar carga de DNI</span>
                    <span
                      className={`pointer-events-none inline-block h-7 w-7 transform rounded-full bg-white shadow-sm ring-0 transition-transform duration-200 ease-in-out ${
                        dniRegEnabled ? "translate-x-6" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Link Input & Actions */}
              <div className="space-y-2.5">
                <label className="font-['Bricolage_Grotesque'] font-bold text-sm text-[#14171F] block">
                  Enlace para que los Alumnos/Tutores carguen su DNI
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={registerDniUrl}
                    onClick={(e) => e.target.select()}
                    className="w-full bg-[#F6F5F0] border border-[#D5D0BC] rounded-xl py-2.5 px-3.5 text-xs sm:text-sm font-mono font-medium text-[#14171F] outline-none focus:border-[#3730A3] select-all"
                  />
                  <Button
                    type="button"
                    onClick={() => handleCopyLink(registerDniUrl, true)}
                    className="bg-[#3730A3] hover:bg-[#2A2380] text-white rounded-xl h-10 px-4 font-semibold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    {copiedDniReg ? <Check className="w-4 h-4 text-[#A7F3D0]" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedDniReg ? "¡Copiado!" : "Copiar"}</span>
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  <Button
                    type="button"
                    onClick={handleShareWhatsappReg}
                    className="bg-[#059669] hover:bg-[#047857] text-white rounded-xl h-10 font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp</span>
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowQrDniReg(!showQrDniReg)}
                    className="rounded-xl h-10 bg-white border-[#D5D0BC] hover:bg-[#FBF9F5] font-semibold text-xs flex items-center justify-center gap-2 text-[#14171F] cursor-pointer"
                  >
                    <QrCode className="w-4 h-4 text-[#3730A3]" />
                    <span>{showQrDniReg ? "Ocultar QR" : "Proyectar QR"}</span>
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => window.open(registerDniUrl, "_blank")}
                    className="rounded-xl h-10 bg-white border-[#D5D0BC] hover:bg-[#FBF9F5] font-semibold text-xs flex items-center justify-center gap-2 text-[#14171F] cursor-pointer"
                  >
                    <ExternalLink className="w-4 h-4 text-[#475063]" />
                    <span>Probar Carga</span>
                  </Button>
                </div>
              </div>

              {/* Optional QR Code View */}
              {showQrDniReg && (
                <div className="bg-[#F6F5F0] p-5 rounded-xl border border-[#E2DEC9] text-center space-y-3 animate-in fade-in duration-200">
                  <span className="text-[11px] font-bold uppercase tracking-widest text-[#6E7687] block">
                    Código QR para Proyectar en el Aula
                  </span>
                  <div className="inline-block bg-white p-3 rounded-xl border border-[#E2DEC9]">
                    <img
                      src={qrRegisterUrl}
                      alt={`Código QR para carga de DNI en ${classData.name}`}
                      className="w-44 h-44 mx-auto rounded-lg"
                      loading="lazy"
                    />
                  </div>
                  <p className="text-xs text-[#475063] font-medium max-w-sm mx-auto">
                    Proyectá este código en el pizarrón para que los chicos lo escaneen con el celular y carguen su DNI en 1 minuto.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: BULLETIN CONSULTATION LINK */}
          {modalTab === "view_bulletin" && (
            <div className="space-y-5 animate-in fade-in duration-150">
              
              {/* Enable / Disable Switch */}
              <div
                className={`p-4 sm:p-5 rounded-xl border transition-colors ${
                  bulletinEnabled
                    ? "bg-[#ECFDF5] border-[#A7F3D0]"
                    : "bg-[#FEF2F2] border-[#FECACA]"
                }`}
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {bulletinEnabled ? (
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#065F46] bg-white px-2.5 py-0.5 rounded-full border border-[#A7F3D0]">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#059669]" />
                          Consultas Habilitadas
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#991B1B] bg-white px-2.5 py-0.5 rounded-full border border-[#FECACA]">
                          <ShieldAlert className="w-3.5 h-3.5 text-[#DC2626]" />
                          Consultas Deshabilitadas
                        </span>
                      )}
                    </div>
                    <h3 className="font-['Bricolage_Grotesque'] font-bold text-base text-[#14171F]">
                      {bulletinEnabled
                        ? "Los tutores pueden consultar el boletín con DNI"
                        : "Acceso al boletín pausado temporalmente"}
                    </h3>
                    <p className="text-xs text-[#475063] font-medium leading-relaxed">
                      {bulletinEnabled
                        ? "Familias y alumnos pueden ingresar con su número de DNI y consultar notas, promedios y asistencias en tiempo real."
                        : "Ideal para períodos de corrección de exámenes o receso escolar. Quien ingrese verá un aviso de consultas pausadas."}
                    </p>
                  </div>

                  {/* Switch */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={bulletinEnabled}
                    disabled={updatingBulletin}
                    onClick={handleToggleBulletin}
                    className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[#3730A3]/20 disabled:opacity-50 ${
                      bulletinEnabled ? "bg-[#059669]" : "bg-[#D5D0BC]"
                    }`}
                  >
                    <span className="sr-only">Habilitar o deshabilitar consulta de boletín</span>
                    <span
                      className={`pointer-events-none inline-block h-7 w-7 transform rounded-full bg-white shadow-sm ring-0 transition-transform duration-200 ease-in-out ${
                        bulletinEnabled ? "translate-x-6" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Link Input & Actions */}
              <div className="space-y-2.5">
                <label className="font-['Bricolage_Grotesque'] font-bold text-sm text-[#14171F] block">
                  Enlace de Consulta de Boletín Oficial
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={bulletinUrl}
                    onClick={(e) => e.target.select()}
                    className="w-full bg-[#F6F5F0] border border-[#D5D0BC] rounded-xl py-2.5 px-3.5 text-xs sm:text-sm font-mono font-medium text-[#14171F] outline-none focus:border-[#3730A3] select-all"
                  />
                  <Button
                    type="button"
                    onClick={() => handleCopyLink(bulletinUrl, false)}
                    className="bg-[#3730A3] hover:bg-[#2A2380] text-white rounded-xl h-10 px-4 font-semibold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    {copiedBulletin ? <Check className="w-4 h-4 text-[#A7F3D0]" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedBulletin ? "¡Copiado!" : "Copiar"}</span>
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  <Button
                    type="button"
                    onClick={handleShareWhatsappBulletin}
                    className="bg-[#059669] hover:bg-[#047857] text-white rounded-xl h-10 font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp</span>
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowQrBulletin(!showQrBulletin)}
                    className="rounded-xl h-10 bg-white border-[#D5D0BC] hover:bg-[#FBF9F5] font-semibold text-xs flex items-center justify-center gap-2 text-[#14171F] cursor-pointer"
                  >
                    <QrCode className="w-4 h-4 text-[#3730A3]" />
                    <span>{showQrBulletin ? "Ocultar QR" : "Código QR"}</span>
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => window.open(bulletinUrl, "_blank")}
                    className="rounded-xl h-10 bg-white border-[#D5D0BC] hover:bg-[#FBF9F5] font-semibold text-xs flex items-center justify-center gap-2 text-[#14171F] cursor-pointer"
                  >
                    <ExternalLink className="w-4 h-4 text-[#475063]" />
                    <span>Probar Vista</span>
                  </Button>
                </div>
              </div>

              {/* Optional QR Code View */}
              {showQrBulletin && (
                <div className="bg-[#F6F5F0] p-5 rounded-xl border border-[#E2DEC9] text-center space-y-3 animate-in fade-in duration-200">
                  <span className="text-[11px] font-bold uppercase tracking-widest text-[#6E7687] block">
                    Código QR para Consulta de Boletín
                  </span>
                  <div className="inline-block bg-white p-3 rounded-xl border border-[#E2DEC9]">
                    <img
                      src={qrBulletinUrl}
                      alt={`Código QR de boletín de ${classData.name}`}
                      className="w-44 h-44 mx-auto rounded-lg"
                      loading="lazy"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* DNI COVERAGE AUDIT FOOTER */}
          <div className="bg-[#F6F5F0] p-4 sm:p-5 rounded-xl border border-[#E2DEC9] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs text-[#14171F] uppercase tracking-wider flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#3730A3]" />
                Estado de Carga de DNIs en la Clase
              </span>
              <span className="font-mono font-bold tabular-nums text-sm text-[#14171F]">
                {studentsWithDni} de {totalStudents} ({dniCoveragePct}%)
              </span>
            </div>

            <div className="w-full h-2 bg-[#EFECE4] rounded-full overflow-hidden border border-[#E2DEC9]">
              <div
                className={`h-full rounded-full transition-[width] duration-500 ${
                  dniCoveragePct === 100
                    ? "bg-[#059669]"
                    : dniCoveragePct >= 70
                    ? "bg-[#3730A3]"
                    : "bg-[#D97706]"
                }`}
                style={{ width: `${dniCoveragePct}%` }}
              />
            </div>

            {studentsMissingDni > 0 ? (
              <p className="text-xs font-medium text-[#92400E] flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" />
                <span>
                  Faltan <strong>{studentsMissingDni} alumnos</strong> por registrar su DNI. Compartí el enlace de <em>"Cargar DNI"</em> para que se complete la nómina.
                </span>
              </p>
            ) : (
              <p className="text-xs font-medium text-[#065F46] flex items-center gap-1.5">
                <Check className="w-4 h-4 text-[#059669] shrink-0" />
                <span>¡Excelente! Todos los alumnos de la clase tienen su DNI registrado.</span>
              </p>
            )}
          </div>

        </div>

        {/* Modal Footer */}
        <div className="px-5 py-4 bg-[#FBF9F5] border-t border-[#E2DEC9] flex items-center justify-end">
          <Button
            type="button"
            onClick={onClose}
            className="rounded-xl h-10 px-5 font-semibold text-xs bg-[#14171F] text-white hover:bg-[#2A2E3D] cursor-pointer"
          >
            Cerrar
          </Button>
        </div>

      </div>
    </div>
  );
}
