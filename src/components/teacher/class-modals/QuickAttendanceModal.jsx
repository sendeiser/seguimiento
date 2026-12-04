import { useState, useEffect, useRef } from "react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import {
  Clock,
  X,
  CheckCircle2,
  ShieldAlert,
  MessageSquareQuote,
  Check,
  Mic,
  MicOff,
} from "lucide-react";
import { Button } from "../../ui/button";
import { useSpeechToText } from "../../../hooks/useSpeechToText";

export default function QuickAttendanceModal({
  modalData,
  onClose,
  onSave,
  savingQuickAtt,
  getStudentName,
}) {
  const [currentStatus, setCurrentStatus] = useState("present");
  const [obsText, setObsText] = useState("");
  const baseObsRef = useRef("");

  const { isListening, isSupported, toggleListening } = useSpeechToText({
    lang: "es-AR",
    onTranscript: (spokenText) => {
      setObsText(() => {
        const base = baseObsRef.current ? baseObsRef.current.trim() : "";
        return base ? `${base} ${spokenText}` : spokenText;
      });
    },
  });

  const handleToggleVoice = () => {
    baseObsRef.current = obsText || "";
    toggleListening();
  };

  useEffect(() => {
    if (modalData) {
      setCurrentStatus(modalData.currentStatus || "present");
      setObsText(modalData.observation || "");
    }
  }, [modalData]);

  if (!modalData) return null;

  const { student, session } = modalData;

  const handleStatusSave = () => {
    onSave(session.id, student.id, currentStatus, obsText);
  };

  return (
    <div className="modal-backdrop">
      <div className="modal max-w-lg space-y-5 overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#14171F] text-white font-['Bricolage_Grotesque'] font-bold text-lg flex items-center justify-center shrink-0">
              {getStudentName(student)[0]}
            </div>
            <div>
              <h3 className="text-lg font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] leading-tight">
                {getStudentName(student)}
              </h3>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs font-medium text-[#475063] flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#6E7687]" />
                  Clase:{" "}
                  {(() => {
                    const [y, m, d] = session.date.split("-");
                    const dObj = new Date(y, m - 1, d);
                    return format(dObj, "d 'de' MMMM, yyyy", { locale: es });
                  })()}
                </span>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-lg bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE]">
                  {session.cuatrimestre || 1}º Cuat.
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E7687] hover:text-[#14171F] hover:bg-[#EFECE4] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Status Selection Cards */}
        <div className="space-y-2">
          <label className="text-[10px] font-bold uppercase tracking-widest text-[#6E7687] block">
            Estado de Asistencia
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              {
                key: "present",
                label: "Presente (P)",
                desc: "Asistió a clase",
                borderActive: "border-[#059669] bg-[#ECFDF5] text-[#065F46]",
                icon: CheckCircle2,
              },
              {
                key: "late",
                label: "Tarde (T)",
                desc: "Llegó con demora",
                borderActive: "border-[#D97706] bg-[#FFFBEB] text-[#92400E]",
                icon: Clock,
              },
              {
                key: "justified",
                label: "Justificado (J)",
                desc: "Falta justificada",
                borderActive: "border-[#3730A3] bg-[#EEF2FF] text-[#1E1B4B]",
                icon: ShieldAlert,
              },
              {
                key: "absent",
                label: "Ausente (A)",
                desc: "No asistió",
                borderActive: "border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]",
                icon: X,
              },
            ].map((s) => {
              const isSelected = currentStatus === s.key;
              const Icon = s.icon;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setCurrentStatus(s.key)}
                  className={`p-3.5 rounded-xl border text-left transition-[background-color,border-color,color] duration-150 cursor-pointer ${
                    isSelected
                      ? s.borderActive
                      : "border-[#D5D0BC] bg-[#F6F5F0] hover:bg-[#EFECE4] text-[#14171F]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-['Bricolage_Grotesque'] font-bold text-xs">{s.label}</span>
                    <Icon className={`w-4 h-4 ${isSelected ? "opacity-100" : "opacity-40"}`} />
                  </div>
                  <p className="text-[11px] font-medium opacity-75 mt-0.5">{s.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Pedagogical Observations */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-[10px] font-bold uppercase tracking-widest text-[#6E7687] flex items-center gap-1.5">
              <MessageSquareQuote className="w-3.5 h-3.5 text-[#3730A3]" />
              Observación Pedagógica (Opcional)
            </label>
            <div className="flex items-center gap-2">
              {isSupported && (
                <button
                  type="button"
                  onClick={handleToggleVoice}
                  className={`text-[11px] font-semibold px-2 py-1 rounded-lg flex items-center gap-1 transition-colors border cursor-pointer ${
                    isListening
                      ? "bg-[#DC2626] text-white border-[#DC2626]"
                      : "bg-[#F6F5F0] hover:bg-[#FEF2F2] hover:text-[#DC2626] text-[#475063] border-[#D5D0BC]"
                  }`}
                  title="Dictar nota por voz con tu micrófono"
                >
                  {isListening ? (
                    <>
                      <MicOff className="w-3 h-3" />
                      <span>Detener mic</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3 h-3 text-[#DC2626]" />
                      <span>Dictar</span>
                    </>
                  )}
                </button>
              )}
              {obsText && (
                <button
                  type="button"
                  onClick={() => setObsText("")}
                  className="text-[10px] font-bold text-[#6E7687] hover:text-[#DC2626] cursor-pointer"
                >
                  Borrar nota
                </button>
              )}
            </div>
          </div>
          <p className="text-xs text-[#475063] font-medium">
            Esta observación aparecerá en el informe descargable/imprimible del alumno para esta fecha:
          </p>

          {isListening && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs font-medium">
              <span className="w-2 h-2 rounded-full bg-[#DC2626] animate-ping shrink-0" />
              <span>Escuchando... dictá tu observación en voz alta.</span>
            </div>
          )}

          {/* Quick Preset Tags */}
          <div className="flex flex-wrap gap-1.5">
            {[
              "Gran participación",
              "Trabajo destacado",
              "Tarea incompleta",
              "Llegó tarde",
              "Conversa en clase",
              "Retiro temprano",
              "Buen desempeño",
              "Requiere refuerzo",
            ].map((tag, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setObsText((prev) => (prev ? `${prev}. ${tag}` : tag))}
                className="text-[11px] font-semibold bg-[#F6F5F0] text-[#475063] hover:text-[#3730A3] hover:bg-[#EEF2FF] border border-[#D5D0BC] hover:border-[#C7D2FE] px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
              >
                {tag}
              </button>
            ))}
          </div>

          <textarea
            rows={3}
            value={obsText}
            onChange={(e) => setObsText(e.target.value)}
            placeholder="Escribe o dicta notas sobre participación, conducta, tareas o motivos de inasistencia..."
            className="w-full bg-[#F6F5F0] border border-[#D5D0BC] rounded-xl p-3 text-xs font-medium text-[#14171F] outline-none focus:bg-white focus:border-[#3730A3] focus:ring-2 focus:ring-[#3730A3]/20 transition-[border-color,background-color,box-shadow] duration-150 resize-none"
          />
        </div>

        {/* Modal Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E2DEC9]">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={savingQuickAtt}
            className="rounded-xl h-10 px-4 font-semibold text-[#475063] hover:bg-[#EFECE4] text-xs cursor-pointer"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={handleStatusSave}
            disabled={savingQuickAtt}
            className="bg-[#3730A3] hover:bg-[#2A2380] text-white rounded-xl h-10 px-5 font-semibold text-xs tracking-wide flex items-center gap-2 cursor-pointer"
          >
            {savingQuickAtt ? (
              "Guardando..."
            ) : (
              <>
                <Check className="w-4 h-4" /> Guardar Asistencia
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
