import { useRef, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Button } from "../ui/button";
import { 
  GraduationCap, Printer, X, CheckCircle2, Award, 
  MessageSquareQuote, Pencil, Check, Clock, AlertCircle, FileText,
  ArrowLeft, Mic, MicOff, Sparkles, Download
} from "lucide-react";
import { useSpeechToText } from "../../hooks/useSpeechToText";
import { 
  generatePedagogicalFeedback,
  getCriteriaType,
  getCriteriaCleanName,
  getCriteriaTypeMeta
} from "../../lib/pedagogicalReportEngine";
import {
  calculateCategoryAverages,
  formatAverageScore,
  parseValidScore,
} from "../../lib/gradeCalculations";
import { exportStudentReportPDF } from "../../lib/pdfReportGenerator";

export default function StudentReportModal({ 
  student, 
  className, 
  criteria, 
  grades, 
  attendance = {}, 
  observation: initialObservation = "", 
  onSaveObservation = null,
  onClose 
}) {
  const printRef = useRef(null);
  const [observation, setObservation] = useState(initialObservation || "");
  const [isEditingObs, setIsEditingObs] = useState(false);
  const [obsInput, setObsInput] = useState(initialObservation || "");
  const [savingObs, setSavingObs] = useState(false);
  const baseObsRef = useRef("");

  const { isListening, isSupported, toggleListening } = useSpeechToText({
    lang: "es-AR",
    onTranscript: (spokenText) => {
      setObsInput(() => {
        const base = baseObsRef.current ? baseObsRef.current.trim() : "";
        return base ? `${base} ${spokenText}` : spokenText;
      });
    },
  });

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose?.();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  if (!student) return null;

  const studentName = student.profiles?.full_name || student.student_name || student.name || "Sin nombre";
  const dni = student.dni || "No registrado";
  const csId = student.cs_id || student.id;

  // Calculate category averages (Clases, TPs, Exámenes) and General Average
  const criteriaScores = (criteria || []).map(c => {
    const key = `${csId}_${c.id}`;
    const num = parseValidScore(grades[key]);
    return { ...c, score: num };
  });

  const catAvgs = calculateCategoryAverages(criteriaScores, (c) => c.score);
  const percentage = catAvgs.overallPct ?? 0;
  
  // Attendance calculation
  const attRecord = attendance[csId];
  let attStatus = "present";
  let isPresent = true;
  if (typeof attRecord === "string") {
    attStatus = attRecord;
    isPresent = attRecord === "present" || attRecord === "late";
  } else if (typeof attRecord === "object" && attRecord !== null) {
    if (attRecord.is_present === false) {
      attStatus = attRecord.status === "justified" ? "justified" : "absent";
      isPresent = false;
    } else {
      attStatus = attRecord.status || "present";
      isPresent = attStatus === "present" || attStatus === "late";
    }
  } else if (attRecord === false) {
    attStatus = "absent";
    isPresent = false;
  }

  const attConfig = {
    present: { label: "Presente", bg: "bg-emerald-50", text: "text-emerald-800", border: "border-emerald-200", icon: CheckCircle2 },
    late: { label: "Tarde", bg: "bg-amber-50", text: "text-amber-800", border: "border-amber-200", icon: Clock },
    justified: { label: "Justificado", bg: "bg-purple-50", text: "text-purple-800", border: "border-purple-200", icon: AlertCircle },
    absent: { label: "Ausente", bg: "bg-rose-50", text: "text-rose-800", border: "border-rose-200", icon: X },
  };
  const currentAtt = attConfig[attStatus] || attConfig.present;
  const AttIcon = currentAtt.icon;

  const quickTags = [
    "💡 Gran participación en clase",
    "⭐ Trabajo destacado",
    "🤝 Excelente compañerismo",
    "📋 Tarea incompleta",
    "⚠️ Falta de entrega / materiales",
    "🩺 Retiro por motivos de salud",
    "🎯 Superó los objetivos planteados",
    "🔍 Requiere apoyo y refuerzo en el tema"
  ];

  const handleToggleVoiceDictation = () => {
    if (!isEditingObs) {
      setIsEditingObs(true);
      baseObsRef.current = observation || "";
      setObsInput(observation || "");
    } else {
      baseObsRef.current = obsInput || "";
    }
    toggleListening();
  };

  const handleGeneratePedagogicalFeedback = () => {
    const feedback = generatePedagogicalFeedback({
      studentName,
      criteriaScores,
      attendanceRate: isPresent ? 100 : (attStatus === "late" ? 80 : 50),
      attStatus,
      className,
    });
    setObsInput(feedback);
    if (!isEditingObs) {
      setIsEditingObs(true);
    }
  };

  const handleSaveObs = async () => {
    setSavingObs(true);
    if (onSaveObservation) {
      await onSaveObservation(csId, obsInput.trim());
    }
    setObservation(obsInput.trim());
    setIsEditingObs(false);
    setSavingObs(false);
  };

  const handleAddTag = (tag) => {
    setObsInput(prev => prev ? `${prev}. ${tag}` : tag);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadFormalPDF = () => {
    exportStudentReportPDF({
      studentName,
      dni,
      className: className || "Materia",
      criteriaScores,
      categoryAverages: catAvgs,
      attendanceLabel: currentAtt.label,
      observation: isEditingObs ? obsInput.trim() : observation,
    });
  };

  const modalContent = (
    <div className="fixed inset-0 z-[9999] bg-[#F6F5F0]/95 backdrop-blur-xs flex flex-col w-screen h-screen overflow-hidden">
      
      {/* Editorial Top Navigation Bar */}
      <header className="bg-white border-b border-[#E2DEC9] px-4 sm:px-8 py-3 flex items-center justify-between shrink-0 print:hidden z-10 gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F6F5F0] hover:bg-[#EFECE4] text-[#14171F] font-semibold text-xs border border-[#D5D0BC] transition-colors shrink-0 cursor-pointer"
            title="Volver (Esc)"
          >
            <ArrowLeft className="w-4 h-4 text-[#475063]" />
            <span className="hidden sm:inline">Volver</span>
          </button>

          <div className="h-5 w-px bg-[#E2DEC9] hidden sm:block shrink-0" />

          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#EEF2FF] border border-[#C7D2FE] text-[#3730A3] flex items-center justify-center shrink-0">
              <GraduationCap className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-['Bricolage_Grotesque'] font-extrabold text-sm sm:text-base text-[#14171F] leading-tight">
                  Boletín e Informe del Alumno
                </span>
                <span className="bg-[#EEF2FF] text-[#3730A3] font-semibold text-[11px] px-2.5 py-0.5 rounded-lg border border-[#C7D2FE]">
                  {studentName}
                </span>
              </div>
              <p className="text-[11px] font-medium text-[#475063] truncate hidden sm:block">
                Materia: <strong className="text-[#14171F]">{className}</strong> · DNI: <span className="font-mono">{dni}</span>
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button 
            onClick={handleDownloadFormalPDF} 
            className="bg-[#14171F] hover:bg-[#1E293B] text-white rounded-xl h-9 px-4 font-semibold text-xs tracking-wide flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#C7D2FE]" /> 
            <span>Descargar PDF Formal</span>
          </Button>

          <Button 
            variant="outline"
            onClick={handlePrint} 
            className="bg-[#F6F5F0] hover:bg-[#EFECE4] border-[#D5D0BC] text-[#14171F] rounded-xl h-9 px-3 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
            title="Imprimir"
          >
            <Printer className="w-4 h-4 text-[#475063]" /> 
            <span className="hidden md:inline">Imprimir</span>
          </Button>

          <button 
            type="button"
            onClick={onClose} 
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6E7687] hover:text-[#14171F] hover:bg-[#EFECE4] transition-colors border border-transparent hover:border-[#D5D0BC] cursor-pointer"
            title="Cerrar (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Workspace (Smooth scrolling with bottom safety padding) */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-8 flex justify-center bg-[#F6F5F0] print:p-0 print:bg-white print:overflow-visible">
        
        {/* Printable Document Sheet (Clean, standard A4 presentation) */}
        <div 
          id="printable-student-report"
          ref={printRef} 
          className="w-full max-w-4xl bg-white rounded-2xl border border-[#E2DEC9] shadow-[0_4px_16px_rgba(20,23,31,0.06)] p-6 sm:p-10 md:p-12 space-y-8 mb-20 print:border-none print:shadow-none print:p-0 print:m-0 print:max-w-none print:w-full print:rounded-none"
        >
          {/* Header Membrete Formal Institucional */}
          <div className="border-t-4 border-[#14171F] pt-5 border-b-2 border-[#14171F] pb-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[#1E3A8A] font-mono font-bold text-[11px] uppercase tracking-[0.14em]">
                <GraduationCap className="w-4 h-4" /> NOTYX EDU · REGISTRO ACADÉMICO OFICIAL
              </div>
              <h2 className="text-2xl sm:text-3xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] mt-2 tracking-tight">
                {studentName}
              </h2>
              <p className="text-[#475063] font-medium text-xs uppercase tracking-widest mt-1">
                DNI: <span className="text-[#14171F] font-mono font-bold">{dni}</span> · Espacio Curricular: <span className="text-[#14171F] font-bold">{className}</span>
              </p>
            </div>
            <div className="sm:text-right">
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#1E3A8A] block">
                Boletín de Calificaciones · Ciclo {new Date().getFullYear()}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#6E7687] block mt-1">
                Fecha de Emisión
              </span>
              <span className="font-mono font-bold text-[#14171F] text-sm">
                {format(new Date(), "d 'de' MMMM yyyy", { locale: es })}
              </span>
            </div>
          </div>

          {/* Academic Overview Summary Grid (General + 3 Categories + Attendance) */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="p-4 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] text-center">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#3730A3] block">
                Prom. General
              </span>
              <span className="font-mono font-bold tabular-nums text-2xl sm:text-3xl text-[#1E1B4B] mt-1 block">
                {formatAverageScore(catAvgs.overallAvg)}
              </span>
              <span className="text-[10px] font-mono text-[#3730A3]">
                {catAvgs.overallPct !== null ? `${percentage}%` : "Sin notas"}
              </span>
            </div>
            <div className="p-4 rounded-xl bg-[#FBF9F5] border border-[#E2DEC9] text-center">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#6E7687] block">
                Prom. Clases
              </span>
              <span className="font-mono font-bold tabular-nums text-2xl text-[#14171F] mt-1 block">
                {formatAverageScore(catAvgs.classAvg)}
              </span>
              <span className="text-[10px] font-mono text-[#6E7687]">{catAvgs.classGradedCount} calif.</span>
            </div>
            <div className="p-4 rounded-xl bg-[#ECFDF5]/60 border border-[#A7F3D0] text-center">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#065F46] block">
                Prom. TPs
              </span>
              <span className="font-mono font-bold tabular-nums text-2xl text-[#065F46] mt-1 block">
                {formatAverageScore(catAvgs.tpAvg)}
              </span>
              <span className="text-[10px] font-mono text-[#065F46]">{catAvgs.tpGradedCount} calif.</span>
            </div>
            <div className="p-4 rounded-xl bg-[#EEF2FF]/50 border border-[#C7D2FE] text-center">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#3730A3] block">
                Prom. Exámenes
              </span>
              <span className="font-mono font-bold tabular-nums text-2xl text-[#3730A3] mt-1 block">
                {formatAverageScore(catAvgs.examAvg)}
              </span>
              <span className="text-[10px] font-mono text-[#3730A3]">{catAvgs.examGradedCount} calif.</span>
            </div>
            <div className={`col-span-2 sm:col-span-1 p-4 rounded-xl ${currentAtt.bg} border ${currentAtt.border} text-center`}>
              <span className={`text-[10px] font-bold uppercase tracking-widest ${currentAtt.text} block`}>
                Asistencia
              </span>
              <span className={`font-['Bricolage_Grotesque'] font-extrabold text-base sm:text-lg ${currentAtt.text} mt-2 flex items-center justify-center gap-1.5`}>
                <AttIcon className="w-4 h-4" /> {currentAtt.label}
              </span>
            </div>
          </div>

          {/* Criteria Evaluation Table */}
          <div>
            <h4 className="font-['Bricolage_Grotesque'] font-extrabold text-sm uppercase tracking-widest text-[#14171F] mb-3 flex items-center gap-2">
              <Award className="w-4 h-4 text-[#3730A3]" /> Calificaciones por Criterio
            </h4>
            <div className="overflow-x-auto rounded-xl border border-[#E2DEC9]">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-[#FBF9F5] text-[#475063]">
                    <th className="text-left px-5 py-3 font-bold border-b border-[#E2DEC9]">Criterio de Evaluación</th>
                    <th className="text-center px-4 py-3 font-bold border-b border-[#E2DEC9]">Nota Obtenida</th>
                    <th className="text-center px-4 py-3 font-bold border-b border-[#E2DEC9]">Puntaje Máximo</th>
                    <th className="text-right px-5 py-3 font-bold border-b border-[#E2DEC9]">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2DEC9]/70">
                  {criteriaScores.map(c => (
                    <tr key={c.id} className="hover:bg-[#FBF9F5]/60">
                      <td className="px-5 py-3.5 font-semibold text-[#14171F]">
                        <div className="flex items-center gap-2">
                          <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-md border shrink-0 ${getCriteriaTypeMeta(getCriteriaType(c.name)).badgeClass}`}>
                            {getCriteriaTypeMeta(getCriteriaType(c.name)).icon} {getCriteriaTypeMeta(getCriteriaType(c.name)).shortLabel}
                          </span>
                          <span className="font-['Bricolage_Grotesque'] font-bold text-[#14171F] text-sm">
                            {getCriteriaCleanName(c.name) || c.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-center font-mono font-bold tabular-nums text-base text-[#14171F]">
                        {c.score !== null ? c.score : "—"}
                      </td>
                      <td className="px-4 py-3.5 text-center font-mono font-semibold tabular-nums text-[#6E7687]">{c.max_score}</td>
                      <td className="px-5 py-3.5 text-right">
                        {c.score !== null ? (
                          <span className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-md border ${
                            c.score / c.max_score >= 0.7 
                              ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]" 
                              : c.score / c.max_score >= 0.4
                              ? "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]"
                              : "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]"
                          }`}>
                            {c.score / c.max_score >= 0.7 ? "Excelente" : c.score / c.max_score >= 0.4 ? "Regular" : "Reforzar"}
                          </span>
                        ) : (
                          <span className="text-[#6E7687] font-semibold text-xs">Pendiente</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Teacher's Pedagogical Observation Section */}
          {(observation || isEditingObs || onSaveObservation) && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h4 className="font-['Bricolage_Grotesque'] font-extrabold text-sm uppercase tracking-widest text-[#14171F] flex items-center gap-2">
                  <MessageSquareQuote className="w-4 h-4 text-[#3730A3]" /> Observaciones Pedagógicas de la Clase
                </h4>
                {onSaveObservation && !isEditingObs && (
                  <div className="flex items-center gap-2 print:hidden">
                    <button
                      type="button"
                      onClick={handleGeneratePedagogicalFeedback}
                      className="text-xs font-semibold text-[#3730A3] bg-[#EEF2FF] hover:bg-[#E0E7FF] border border-[#C7D2FE] px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                      title="Genera automáticamente un informe pedagógico narrativo según notas y asistencia"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Generar informe</span>
                    </button>
                    {isSupported && (
                      <button
                        type="button"
                        onClick={handleToggleVoiceDictation}
                        className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors border cursor-pointer ${
                          isListening
                            ? "bg-[#DC2626] text-white border-[#DC2626]"
                            : "bg-[#F6F5F0] hover:bg-[#EFECE4] text-[#475063] border-[#D5D0BC]"
                        }`}
                        title="Dictar observación por voz"
                      >
                        {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-[#DC2626]" />}
                        <span>{isListening ? "Detener" : "Dictar"}</span>
                      </button>
                    )}
                    <button 
                      type="button"
                      onClick={() => { setObsInput(observation); setIsEditingObs(true); }}
                      className="text-xs font-semibold text-[#3730A3] hover:underline flex items-center gap-1.5 px-2 py-1.5 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" /> {observation ? "Editar" : "Escribir"}
                    </button>
                  </div>
                )}
              </div>

              {isEditingObs ? (
                <div className="p-4 rounded-xl bg-[#FBF9F5] border border-[#E2DEC9] space-y-3 print:hidden">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <p className="text-xs text-[#475063] font-semibold">
                      Observación cualitativa o informe de desempeño:
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleGeneratePedagogicalFeedback}
                        className="text-xs font-semibold text-[#3730A3] bg-[#EEF2FF] hover:bg-[#E0E7FF] border border-[#C7D2FE] px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Autocompletar Pedagógico</span>
                      </button>
                      {isSupported && (
                        <button
                          type="button"
                          onClick={handleToggleVoiceDictation}
                          className={`text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors border cursor-pointer ${
                            isListening
                              ? "bg-[#DC2626] text-white border-[#DC2626]"
                              : "bg-white hover:bg-[#FEF2F2] text-[#475063] border-[#D5D0BC]"
                          }`}
                        >
                          {isListening ? (
                            <>
                              <MicOff className="w-3.5 h-3.5" />
                              <span>Detener micrófono</span>
                            </>
                          ) : (
                            <>
                              <Mic className="w-3.5 h-3.5 text-[#DC2626]" />
                              <span>Dictar por voz</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {isListening && (
                    <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs font-medium">
                      <span className="w-2 h-2 rounded-full bg-[#DC2626] animate-ping shrink-0" />
                      <span>Escuchando... dictá tu observación pedagógica en voz alta (hablá cerca del micrófono).</span>
                    </div>
                  )}

                  {/* Quick tag chips */}
                  <div className="flex flex-wrap gap-1.5">
                    {quickTags.map((tag, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleAddTag(tag)}
                        className="text-[11px] font-semibold bg-white text-[#3730A3] hover:bg-[#EEF2FF] border border-[#C7D2FE] px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                      >
                        {tag}
                      </button>
                    ))}
                  </div>

                  <textarea
                    rows={4}
                    value={obsInput}
                    onChange={(e) => setObsInput(e.target.value)}
                    placeholder="Ej: Excelente predisposición y participación durante la clase práctica..."
                    className="w-full bg-white border border-[#D5D0BC] rounded-xl p-3.5 text-sm font-medium text-[#14171F] outline-none focus:border-[#3730A3] focus:ring-2 focus:ring-[#3730A3]/20 transition-[border-color,box-shadow] duration-150 resize-none"
                  />

                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        if (isListening) toggleListening();
                        setIsEditingObs(false);
                      }}
                      disabled={savingObs}
                      className="rounded-lg h-9 px-4 text-xs font-semibold text-[#475063]"
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="button"
                      onClick={() => {
                        if (isListening) toggleListening();
                        handleSaveObs();
                      }}
                      disabled={savingObs}
                      className="bg-[#3730A3] hover:bg-[#2A2380] text-white rounded-lg h-9 px-5 text-xs font-semibold tracking-wide flex items-center gap-1.5 cursor-pointer"
                    >
                      {savingObs ? "Guardando..." : <><Check className="w-3.5 h-3.5" /> Guardar</>}
                    </Button>
                  </div>
                </div>
              ) : observation ? (
                <div className="p-4 sm:p-5 rounded-xl bg-[#FBF9F5] border border-[#E2DEC9] text-[#14171F] text-sm leading-relaxed">
                  <div className="flex items-start gap-3">
                    <FileText className="w-5 h-5 text-[#3730A3] shrink-0 mt-0.5" />
                    <p className="italic font-medium text-[#475063]">
                      "{observation}"
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-dashed border-[#D5D0BC] text-center print:hidden">
                  <p className="text-xs text-[#6E7687] font-medium italic">
                    Sin observaciones registradas para esta clase.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Formal Academic Scale Note & 3-Column Signature Box */}
          <div className="pt-6 border-t border-[#E2DEC9] space-y-6">
            <p className="text-[11px] text-[#6E7687] italic">
              Escala numérica de 0 a 10. El promedio general surge del promedio equitativo entre las categorías evaluadas (Clases, Trabajos Prácticos y Exámenes).
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div className="text-center">
                <div className="border-b border-[#6E7687] mb-2 h-10" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#14171F] block">Docente Responsable</span>
                <span className="text-[9px] text-[#6E7687]">Firma y aclaración</span>
              </div>
              <div className="text-center">
                <div className="border-b border-[#6E7687] mb-2 h-10" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#14171F] block">Dirección / Coordinación</span>
                <span className="text-[9px] text-[#6E7687]">Firma y sello institucional</span>
              </div>
              <div className="text-center">
                <div className="border-b border-[#6E7687] mb-2 h-10" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#14171F] block">Notificación Padre / Tutor</span>
                <span className="text-[9px] text-[#6E7687]">Firma y aclaración</span>
              </div>
            </div>
          </div>

        </div>
      </main>

      {/* Print Specific CSS */}
      <style>{`
        @media print {
          body {
            visibility: hidden !important;
            background: white !important;
          }
          #printable-student-report, #printable-student-report * {
            visibility: visible !important;
          }
          #printable-student-report {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 1.5cm !important;
            border: none !important;
            box-shadow: none !important;
            background: white !important;
          }
          .print\\:hidden {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );

  return createPortal(modalContent, document.body);
}
