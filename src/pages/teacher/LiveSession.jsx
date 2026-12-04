import { useEffect, useState, useRef, lazy, Suspense } from "react";
import { supabase } from "../../lib/supabase";
import { useParams, Link } from "react-router-dom";
import { Button } from "../../components/ui/button";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { 
  CheckCircle2, X, Users, XCircle, ChevronLeft, ChevronRight, LayoutGrid, 
  ArrowLeft, PlusCircle, Sparkles, Trash2, TrendingUp, Pencil, Download, 
  Printer, Wifi, WifiOff, MessageSquareQuote, Clock, AlertCircle, Check, 
  FileText, CheckSquare, ShieldAlert, Sparkle, Mic, MicOff
} from "lucide-react";
import { useTheme } from "../../providers/ThemeProvider";
import { useToast } from "../../providers/ToastProvider";
import { addXPToAllStudentPokemon } from "../../lib/pokemonStore";
import { exportClassToCSV } from "../../lib/reportExporter";
import { queueOfflineUpdate, setupOfflineSyncListeners, getOfflineQueue } from "../../lib/offlineSync";
import { useSpeechToText } from "../../hooks/useSpeechToText";
import { generatePedagogicalFeedback, getCriteriaType, getCriteriaCleanName, getCriteriaTypeMeta } from "../../lib/pedagogicalReportEngine";

const StudentReportModal = lazy(() => import("../../components/reports/StudentReportModal"));

export default function LiveSession() {
  const { id } = useParams();
  const [session, setSession] = useState(null);
  const [className, setClassName] = useState("");
  const [criteria, setCriteria] = useState([]);
  const [students, setStudents] = useState([]);
  const [grades, setGrades] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState({});
  const [viewMode, setViewMode] = useState("table");
  const [focusIndex, setFocusIndex] = useState(0);
  const [showStudentList, setShowStudentList] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [sortOrder, setSortOrder] = useState("asc");
  const [attendance, setAttendance] = useState({});
  const [observations, setObservations] = useState({});
  const [attendanceFilter, setAttendanceFilter] = useState("all"); // all | present | late | justified | absent | with_obs
  const [selectedStudentForObs, setSelectedStudentForObs] = useState(null);
  const [obsModalText, setObsModalText] = useState("");
  const [savingObs, setSavingObs] = useState(false);
  const [inheritedGrades, setInheritedGrades] = useState({});
  const [showOverallAverage, setShowOverallAverage] = useState(false);
  const [gradeFlash, setGradeFlash] = useState({});
  const [sparklineData, setSparklineData] = useState({});
  const [selectedStudentForReport, setSelectedStudentForReport] = useState(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingQueueCount, setPendingQueueCount] = useState(getOfflineQueue().length);
  const [showCriteriaModal, setShowCriteriaModal] = useState(false);
  const [criteriaForm, setCriteriaForm] = useState({
    name: "",
    maxScore: "10",
    type: "class" // class | assignment | exam
  });

  const baseObsModalRef = useRef("");
  const { isListening: isListeningObs, isSupported: isSpeechSupported, toggleListening: toggleListeningObs } = useSpeechToText({
    lang: "es-AR",
    onTranscript: (spokenText) => {
      setObsModalText(() => {
        const base = baseObsModalRef.current ? baseObsModalRef.current.trim() : "";
        return base ? `${base} ${spokenText}` : spokenText;
      });
    },
  });

  const handleToggleObsVoice = () => {
    baseObsModalRef.current = obsModalText || "";
    toggleListeningObs();
  };

  const handleAutoPedagogicalFeedback = () => {
    if (!selectedStudentForObs) return;
    const csId = selectedStudentForObs.cs_id;
    const studentGrades = (criteria || []).map((c) => ({
      ...c,
      score: grades[`${csId}_${c.id}`] !== undefined ? parseFloat(grades[`${csId}_${c.id}`]) : null,
    }));
    const attRecord = attendance[csId];
    const isAttPresent = attRecord?.is_present !== false && attRecord !== "absent";
    const feedback = generatePedagogicalFeedback({
      studentName: selectedStudentForObs.name || "El estudiante",
      criteriaScores: studentGrades,
      attendanceRate: isAttPresent ? 100 : 50,
      className: className || "la materia",
    });
    setObsModalText(feedback);
  };

  const inputRefs = useRef({});
  const { theme } = useTheme();
  const { toast, confirm } = useToast();
  const isDark = theme === 'dark';

  useEffect(() => {
    const cleanupSync = setupOfflineSyncListeners((result) => {
      toast.success(`Sincronizados ${result.count} cambios guardados sin conexión`);
      setPendingQueueCount(getOfflineQueue().length);
      fetchGrades();
    });

    const updateOnlineStatus = () => setIsOnline(navigator.onLine);
    window.addEventListener("online", updateOnlineStatus);
    window.addEventListener("offline", updateOnlineStatus);

    return () => {
      cleanupSync();
      window.removeEventListener("online", updateOnlineStatus);
      window.removeEventListener("offline", updateOnlineStatus);
    };
  }, []);

  useEffect(() => {
    fetchData();
    const subscription = supabase
      .channel(`live-session-grades-${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "grades" }, () => {
        fetchGrades();
      })
      .subscribe();
    return () => { supabase.removeChannel(subscription); };
  }, [id]);

  const fetchData = async () => {
    try {
      // 1. Fire core requests in parallel on millisecond 0
      const [sessionRes, critRes, attRes] = await Promise.all([
        supabase
          .from("sessions")
          .select("*, classes(id, name, class_students(id, student_id, student_name, dni, profiles(full_name))))")
          .eq("id", id)
          .single(),
        supabase
          .from("session_criteria")
          .select("*, grades(*)")
          .eq("session_id", id)
          .order("created_at"),
        supabase
          .from("attendance")
          .select("*")
          .eq("session_id", id),
      ]);

      const s = sessionRes.data;
      if (!s) {
        setLoading(false);
        return;
      }

      setSession(s);
      setClassName(s.classes?.name || "Clase");

      // Extract and map students (with fallback if nested relation isn't populated)
      let rawStudents = s.classes?.class_students || [];
      if (!rawStudents.length && s.classes?.id) {
        const { data: stFallback } = await supabase
          .from("class_students")
          .select("id, student_id, student_name, dni, profiles(full_name)")
          .eq("class_id", s.classes.id);
        rawStudents = stFallback || [];
      }

      const mappedStudents = rawStudents.map(st => ({
        cs_id: st.id,
        student_id: st.student_id,
        dni: st.dni,
        name: st.profiles?.full_name || st.student_name || "Sin nombre",
      }));
      setStudents(mappedStudents);

      // Criteria & Current Session Grades from single nested join
      const cData = critRes.data || [];
      setCriteria(cData);

      const gMap = {};
      cData.forEach(c => {
        (c.grades || []).forEach(g => {
          gMap[`${g.class_student_id}_${c.id}`] = g.score;
        });
      });
      setGrades(gMap);

      // Attendance & Observations map
      const aMap = {};
      const obsMap = {};
      (attRes.data || []).forEach(a => {
        // Normalize status: determine canonical status from both fields
        let computedStatus;
        if (a.is_present === false || a.is_present === 0) {
          // Explicitly absent
          computedStatus = (a.status === "justified") ? "justified" : "absent";
        } else if (a.status === "late") {
          computedStatus = "late";
        } else if (a.status === "absent") {
          // Edge case: status says absent but is_present is true — trust status
          computedStatus = "absent";
        } else if (a.status === "justified") {
          computedStatus = "justified";
        } else {
          // Default: present (covers null, undefined, "present")
          computedStatus = "present";
        }

        aMap[a.class_student_id] = {
          status: computedStatus,
          is_present: computedStatus === "present" || computedStatus === "late",
          observation: a.observation || ""
        };
        if (a.observation) {
          obsMap[a.class_student_id] = a.observation;
        }
      });
      setAttendance(aMap);
      setObservations(obsMap);

      // TABLE READY! Immediately reveal the interface to the teacher (0 waiting)
      setLoading(false);

      // 2. Load historical fallback grades and sparklines in the background (non-blocking)
      if (s.classes?.id) {
        loadHistoricalAndSparklines(s.classes.id, id, mappedStudents);
      }
    } catch (err) {
      console.error("Error al cargar la clase:", err);
      setLoading(false);
    }
  };

  // Background non-blocking loader for inherited grades and sparklines in a single query
  const loadHistoricalAndSparklines = async (classId, currentSessionId, studentList) => {
    try {
      const { data: pastSessions } = await supabase
        .from("sessions")
        .select("id, date, session_criteria(id, name, max_score, grades(class_student_id, score, updated_at))")
        .eq("class_id", classId)
        .order("date", { ascending: false })
        .limit(6);

      if (!pastSessions || pastSessions.length === 0) return;

      // 1. Compute inherited grades from previous sessions
      const otherSessions = pastSessions.filter(ps => ps.id !== currentSessionId);
      const iMap = {};
      otherSessions.forEach(os => {
        (os.session_criteria || []).forEach(crit => {
          (crit.grades || []).forEach(g => {
            const iKey = `${g.class_student_id}_${crit.name}`;
            if (iMap[iKey] === undefined) {
              iMap[iKey] = g.score;
            }
          });
        });
      });
      setInheritedGrades(iMap);

      // 2. Compute sparkline trends
      if (pastSessions.length > 1) {
        const sData = {};
        const sessionsOldFirst = [...pastSessions].reverse();
        sessionsOldFirst.forEach(ss => {
          const critList = ss.session_criteria || [];
          const maxTotal = critList.reduce((sum, c) => sum + (c.max_score || 0), 0);
          studentList.forEach(st => {
            if (!sData[st.cs_id]) sData[st.cs_id] = [];
            const total = critList.reduce((sum, c) => {
              const g = (c.grades || []).find(gr => gr.class_student_id === st.cs_id);
              return sum + (g ? Number(g.score) : 0);
            }, 0);
            sData[st.cs_id].push({ pct: maxTotal > 0 ? Math.round((total / maxTotal) * 100) : null });
          });
        });
        setSparklineData(sData);
      }
    } catch (e) {
      console.error("Error cargando historial de notas:", e);
    }
  };

  const fetchGrades = async () => {
    if (!criteria.length) return;
    const cIds = criteria.map(c => c.id);
    const { data: gData } = await supabase.from("grades").select("class_student_id, criteria_id, score").in("criteria_id", cIds);
    const map = {};
    (gData || []).forEach(g => { map[`${g.class_student_id}_${g.criteria_id}`] = g.score; });
    setGrades(prev => ({ ...prev, ...map }));
  };

  const handleAddCriteria = () => {
    setCriteriaForm({ name: "", maxScore: "10", type: "class" });
    setShowCriteriaModal(true);
  };

  const saveNewCriteria = async () => {
    if (!criteriaForm.name.trim()) {
      toast("Ingresá un nombre para la evaluación o criterio.", "error");
      return;
    }
    const cleanName = criteriaForm.name.trim();
    let prefix = "";
    if (criteriaForm.type === "exam") prefix = "[Examen] ";
    else if (criteriaForm.type === "assignment") prefix = "[TP] ";

    const finalName = `${prefix}${cleanName}`;
    const maxScore = parseFloat(criteriaForm.maxScore) || 10;

    const { data, error } = await supabase
      .from("session_criteria")
      .insert([{ session_id: id, name: finalName, max_score: maxScore }])
      .select()
      .single();

    if (error) {
      toast("Error al crear el criterio: " + error.message, "error");
      return;
    }

    if (data) {
      setCriteria([...criteria, data]);
      setCriteriaForm({ name: "", maxScore: "10", type: "class" });
      setShowCriteriaModal(false);
      toast("Evaluación creada exitosamente.", "success");
    }
  };

  const handleDeleteCriteria = async (criteriaId) => {
    if (!(await confirm("¿Eliminar este criterio y todas sus notas?"))) return;
    await supabase.from("session_criteria").delete().eq("id", criteriaId);
    setCriteria(prev => prev.filter(c => c.id !== criteriaId));
  };

  const handleFillMaxGrades = async (crit) => {
    if (!(await confirm(`¿Llenar con nota MÁXIMA (${crit.max_score}) a todos los alumnos presentes?`))) return;
    const studentsToUpdate = students.filter(s => {
      const isPresent = attendance[s.cs_id] !== false;
      const key = `${s.cs_id}_${crit.id}`;
      const val = grades[key];
      return isPresent && (val === undefined || val === "");
    });
    if (studentsToUpdate.length === 0) { toast("Todos los alumnos presentes ya tienen nota.", "info"); return; }
    const newGrades = { ...grades };
    const upserts = [];
    studentsToUpdate.forEach(s => {
      const key = `${s.cs_id}_${crit.id}`;
      newGrades[key] = crit.max_score.toString();
      upserts.push({ class_student_id: s.cs_id, criteria_id: crit.id, score: crit.max_score, updated_at: new Date().toISOString() });
    });
    setGrades(newGrades);
    await supabase.from("grades").upsert(upserts, { onConflict: "class_student_id,criteria_id" });

    // Recompensa Pokémon para todos (XP según puntaje máximo)
    studentsToUpdate.forEach(s => {
      if (s.student_id) {
        addXPToAllStudentPokemon(s.student_id, Math.floor(crit.max_score * 10));
      }
    });
  };

  const handleGradeChange = (csId, criteriaId, value) => setGrades(prev => ({ ...prev, [`${csId}_${criteriaId}`]: value }));

  const saveGrade = async (csId, criteriaId, value, maxScore) => {
    const score = parseFloat(value);
    if (value === "" || isNaN(score)) return;
    const key = `${csId}_${criteriaId}`;
    setSaving(prev => ({ ...prev, [key]: true }));

    if (!navigator.onLine) {
      queueOfflineUpdate("grade", { session_id: id, student_id: csId, criteria_id: criteriaId, score });
      setPendingQueueCount(getOfflineQueue().length);
    } else {
      await supabase.from("grades").upsert({ class_student_id: csId, criteria_id: criteriaId, score, updated_at: new Date().toISOString() }, { onConflict: "class_student_id,criteria_id" });
    }
    
    // Recompensa Pokémon
    const student = students.find(s => s.cs_id === csId);
    if (student?.student_id) {
      addXPToAllStudentPokemon(student.student_id, Math.floor(score * 10));
    }

    setSaving(prev => ({ ...prev, [key]: false }));
    const flashType = maxScore > 0 && score / maxScore > 0.5 ? "success" : "danger";
    setGradeFlash(prev => ({ ...prev, [key]: flashType }));
    setTimeout(() => {
      setGradeFlash(prev => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }, 900);
  };

  const setQuickGrade = async (csId, criteriaId, score, maxScore) => {
    handleGradeChange(csId, criteriaId, score.toString());
    await saveGrade(csId, criteriaId, score.toString(), maxScore);
  };

  const handleKeyDown = (e, studentIndex, criteriaIndex) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const nextStudentIndex = (studentIndex + 1) % filteredStudents.length;
      const nextStudent = filteredStudents[nextStudentIndex];
      const nextCriteria = criteria[criteriaIndex];
      if (nextStudent && nextCriteria) inputRefs.current[`${nextStudent.cs_id}_${nextCriteria.id}`]?.focus();
    } else if (e.key === "Tab") {
      e.preventDefault();
      const nextCriteriaIndex = (criteriaIndex + 1) % criteria.length;
      const nextStudent = filteredStudents[studentIndex];
      const nextCriteria = criteria[nextCriteriaIndex];
      if (nextStudent && nextCriteria) inputRefs.current[`${nextStudent.cs_id}_${nextCriteria.id}`]?.focus();
    }
  };

  const getAttendanceStatus = (csId) => {
    const rec = attendance[csId];
    // No record means we haven't set attendance yet — default to present visually
    if (!rec) return "present";
    // Normalized objects always have .status set correctly
    if (rec.status) return rec.status;
    // Fallback for any legacy string values
    if (typeof rec === "string") return rec;
    // Fallback: derive from is_present
    if (rec.is_present === false) return "absent";
    return "present";
  };

  const isStudentPresent = (csId) => {
    const st = getAttendanceStatus(csId);
    return st === "present" || st === "late";
  };

  const setStudentAttendanceStatus = async (csId, newStatus) => {
    const isPres = newStatus === "present" || newStatus === "late";
    const existingObs = observations[csId] || attendance[csId]?.observation || "";
    
    setAttendance(prev => ({
      ...prev,
      [csId]: {
        status: newStatus,
        is_present: isPres,
        observation: existingObs
      }
    }));

    if (!navigator.onLine) {
      queueOfflineUpdate("attendance", { session_id: id, class_student_id: csId, status: newStatus, is_present: isPres });
      setPendingQueueCount(getOfflineQueue().length);
    } else {
      await supabase.from("attendance").upsert({
        session_id: id,
        class_student_id: csId,
        status: newStatus,
        is_present: isPres,
        observation: existingObs || null
      }, { onConflict: "session_id,class_student_id" });
    }

    // Recompensa Pokémon por asistencia (+20 XP al marcar presente o tarde)
    if (isPres) {
      const student = students.find(s => s.cs_id === csId);
      if (student?.student_id) {
        addXPToAllStudentPokemon(student.student_id, 20);
      }
    }
  };

  const saveStudentObservation = async (csId, newObs) => {
    const cleanObs = newObs?.trim() || "";
    const currentStatus = getAttendanceStatus(csId);
    const isPres = currentStatus === "present" || currentStatus === "late";

    setObservations(prev => ({ ...prev, [csId]: cleanObs }));
    setAttendance(prev => ({
      ...prev,
      [csId]: {
        ...(prev[csId] || {}),
        status: currentStatus,
        is_present: isPres,
        observation: cleanObs
      }
    }));

    await supabase.from("attendance").upsert({
      session_id: id,
      class_student_id: csId,
      status: currentStatus,
      is_present: isPres,
      observation: cleanObs || null
    }, { onConflict: "session_id,class_student_id" });

    toast("Observación pedagógica guardada", "success");
    setSelectedStudentForObs(null);
  };

  const deleteStudentObservation = async (csId) => {
    const currentStatus = getAttendanceStatus(csId);
    const isPres = currentStatus === "present" || currentStatus === "late";

    setObservations(prev => {
      const copy = { ...prev };
      delete copy[csId];
      return copy;
    });

    setAttendance(prev => ({
      ...prev,
      [csId]: {
        ...(prev[csId] || {}),
        status: currentStatus,
        is_present: isPres,
        observation: null
      }
    }));

    await supabase.from("attendance").upsert({
      session_id: id,
      class_student_id: csId,
      status: currentStatus,
      is_present: isPres,
      observation: null
    }, { onConflict: "session_id,class_student_id" });

    toast("Observación eliminada", "info");
    setSelectedStudentForObs(null);
  };

  const markAllAttendance = async (statusToSet = "present") => {
    const isPres = statusToSet === "present" || statusToSet === "late";
    const newAtt = { ...attendance };
    const records = [];

    students.forEach(s => {
      const existingObs = observations[s.cs_id] || attendance[s.cs_id]?.observation || "";
      newAtt[s.cs_id] = {
        status: statusToSet,
        is_present: isPres,
        observation: existingObs
      };
      records.push({
        session_id: id,
        class_student_id: s.cs_id,
        status: statusToSet,
        is_present: isPres,
        observation: existingObs || null
      });
    });

    setAttendance(newAtt);
    const { error } = await supabase.from("attendance").upsert(records, { onConflict: "session_id,class_student_id" });
    if (error) {
      toast("Error al guardar asistencia masiva: " + error.message, "error");
    } else {
      toast(statusToSet === "present" ? "¡Todos los alumnos marcados como Presentes!" : "Asistencia actualizada", "success");
    }
  };

  // Live attendance tally statistics
  const attStats = students.reduce((acc, s) => {
    const status = getAttendanceStatus(s.cs_id);
    if (status === "present") acc.present++;
    else if (status === "late") acc.late++;
    else if (status === "justified") acc.justified++;
    else if (status === "absent") acc.absent++;
    
    if (observations[s.cs_id] || attendance[s.cs_id]?.observation) {
      acc.withObs++;
    }
    return acc;
  }, { present: 0, late: 0, justified: 0, absent: 0, withObs: 0 });

  const totalStudents = students.length;
  const attendedCount = attStats.present + attStats.late;
  const attendanceRate = totalStudents > 0 ? Math.round((attendedCount / totalStudents) * 100) : 100;

  const filteredStudents = students.filter(s => {
    const matchesSearch = s.name.toLowerCase().includes(searchTerm.toLowerCase());
    if (!matchesSearch) return false;

    const status = getAttendanceStatus(s.cs_id);
    if (attendanceFilter === "present") return status === "present";
    if (attendanceFilter === "late") return status === "late";
    if (attendanceFilter === "absent") return status === "absent";
    if (attendanceFilter === "justified") return status === "justified";
    if (attendanceFilter === "with_obs") return Boolean(observations[s.cs_id] || attendance[s.cs_id]?.observation);
    return true;
  }).sort((a, b) => sortOrder === "asc" ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name));

  const generateAIFeedback = (csId) => {
    const studentGrades = criteria.map(c => {
      const key = `${csId}_${c.id}`;
      const score = parseFloat(grades[key]) || parseFloat(inheritedGrades[`${csId}_${c.name}`]) || 0;
      return { name: c.name, score, max_score: c.max_score };
    });
    let feedback = "El alumno ha mostrado un desempeño ";
    const totalScore = studentGrades.reduce((sum, g) => sum + g.score, 0);
    const maxPossibleScore = studentGrades.reduce((sum, g) => sum + g.max_score, 0);
    const percentage = (totalScore / maxPossibleScore) * 100;
    if (percentage >= 90) feedback += "excelente. ¡Felicidades!";
    else if (percentage >= 70) feedback += "bueno. Podría mejorar en algunos aspectos.";
    else if (percentage >= 50) feedback += "aceptable. Necesita reforzar ciertos conceptos.";
    else feedback += "que requiere atención. Es fundamental practicar más.";
    const areasToImprove = studentGrades.filter(g => g.score < g.max_score / 2);
    if (areasToImprove.length > 0) feedback += ` Áreas de mejora: ${areasToImprove.map(a => a.name).join(', ')}.`;
    return feedback;
  };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-[#F6F5F0]">
      <div className="w-10 h-10 rounded-full animate-spin border-2 border-[#3730A3] border-t-transparent" />
    </div>
  );

  return (
    <div className="min-h-screen p-4 md:p-6 relative bg-[#F6F5F0] text-[#14171F]">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3.5">
          <Link to={`/class/${session.class_id}`}>
            <button
              type="button"
              className="w-10 h-10 rounded-xl transition-[background-color,border-color,transform] duration-150 active:scale-95 bg-white border border-[#E2DEC9] hover:bg-[#FBF9F5] flex items-center justify-center shadow-[0_1px_2px_rgba(20,23,31,0.04)] cursor-pointer"
              aria-label="Volver al curso"
            >
              <ArrowLeft className="w-4 h-4 text-[#14171F]" />
            </button>
          </Link>
          <div>
            <h1 className="text-2xl md:text-3xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-[-0.025em] leading-tight">
              Evaluación en Vivo
            </h1>
            <p className="font-medium text-xs mt-0.5 flex items-center gap-2 flex-wrap text-[#475063]">
              <span>{className} · {format(new Date(session.date + "T12:00:00"), "d 'de' MMMM", { locale: es })}</span>
              <span className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-lg border ${
                (session.cuatrimestre || (new Date(session.date).getMonth() >= 6 ? 2 : 1)) === 2 
                  ? "bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]" 
                  : "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
              }`}>
                {(session.cuatrimestre || (new Date(session.date).getMonth() >= 6 ? 2 : 1))}º Cuatrimestre
              </span>
              <button
                type="button"
                onClick={() => {
                  const newDate = prompt("Nueva fecha (YYYY-MM-DD):", session.date);
                  if (newDate && newDate !== session.date) {
                    supabase.from("sessions").update({ date: newDate }).eq("id", id).then(() => setSession(prev => ({...prev, date: newDate})));
                  }
                }}
                className="p-1 rounded-lg transition-colors bg-[#EFECE4] border border-[#D5D0BC] text-[#475063] hover:text-[#14171F] cursor-pointer"
                title="Editar fecha de sesión"
              >
                <Pencil className="w-3 h-3" />
              </button>
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative w-full sm:w-64">
            <input 
              type="text" 
              placeholder="Buscar alumno..." 
              value={searchTerm} 
              onChange={(e) => { setSearchTerm(e.target.value); setFocusIndex(0); }}
              className="w-full bg-white border border-[#D5D0BC] rounded-xl pl-10 pr-4 py-2 text-xs font-medium text-[#14171F] placeholder-[#6E7687] outline-none focus:border-[#3730A3] focus:ring-2 focus:ring-[#3730A3]/15 transition-[border-color,box-shadow] duration-150"
            />
            <Users className="w-4 h-4 text-[#6E7687] absolute left-3.5 top-1/2 -translate-y-1/2" />
          </div>

          <div className="apple-segmented-control">
            {[
              { mode: "table", icon: LayoutGrid, label: "Lista" },
              { mode: "cards", icon: Users, label: "Tarjetas" }
            ].map(({ mode, icon: Icon, label }) => (
              <button 
                key={mode} 
                type="button"
                onClick={() => setViewMode(mode)}
                className={`apple-segmented-item ${
                  viewMode === mode ? 'active' : ''
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] overflow-hidden">
        {/* Executive Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between p-5 sm:p-6 gap-4 border-b border-[#E2DEC9] bg-[#FBF9F5]">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="font-['Bricolage_Grotesque'] font-extrabold text-xl text-[#14171F] tracking-tight">Planilla de Evaluaciones</h2>
              {/* Online / Offline Status Badge */}
              <span className={`text-[10px] font-mono font-bold px-2.5 py-1 rounded-full flex items-center gap-1 border ${
                isOnline 
                  ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]" 
                  : "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]"
              }`}>
                {isOnline ? <Wifi className="w-3 h-3 text-[#059669]" /> : <WifiOff className="w-3 h-3 text-[#D97706]" />}
                {isOnline ? "En línea" : `Sin conexión (${pendingQueueCount} pend.)`}
              </span>
            </div>
            <p className="text-xs text-[#6E7687] mt-0.5">
              Navegá rápidamente entre celdas con <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#EFECE4] border border-[#D5D0BC]">Enter</kbd> o <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#EFECE4] border border-[#D5D0BC]">Tab</kbd>
            </p>
          </div>
          
          <div className="flex flex-wrap items-center gap-2">
            <Button
              onClick={() => exportClassToCSV(className || "Clase", students, criteria, grades, attendance, "all", observations)}
              className="bg-[#EFECE4] hover:bg-[#E2DEC9] text-[#14171F] rounded-xl h-10 px-4 font-semibold flex items-center gap-2 text-xs transition-[background-color,transform] duration-150 border border-[#D5D0BC] active:scale-95 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#059669]" /> Excel / CSV
            </Button>
            <Button onClick={handleAddCriteria} className="bg-[#3730A3] hover:bg-[#2A2380] text-white rounded-xl h-10 px-5 font-semibold shadow-[0_1px_3px_rgba(55,48,163,0.22)] flex items-center gap-2 text-xs tracking-wide transition-[background-color,transform] duration-150 cursor-pointer">
              <PlusCircle className="w-4 h-4" /> Agregar Criterio
            </Button>
          </div>
        </div>

        {/* Attendance & Pedagogical Observations Control Panel */}
        <div className="p-4 sm:p-5 bg-[#EFECE4] border-b border-[#E2DEC9] space-y-3.5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Tally Metrics */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#6E7687] mr-1">Asistencia:</span>
              
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] text-xs font-mono font-bold tabular-nums">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" />
                <span>{attStats.present} Pres. ({attendanceRate}%)</span>
              </div>

              <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] text-xs font-mono font-bold tabular-nums">
                <Clock className="w-3.5 h-3.5 text-[#D97706]" />
                <span>{attStats.late} Tardes</span>
              </div>

              <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE] text-xs font-mono font-bold tabular-nums">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>{attStats.justified} Justif.</span>
              </div>

              <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] text-xs font-mono font-bold tabular-nums">
                <X className="w-3.5 h-3.5 text-[#DC2626]" />
                <span>{attStats.absent} Ausentes</span>
              </div>

              <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white text-[#14171F] border border-[#D5D0BC] text-xs font-mono font-bold tabular-nums">
                <MessageSquareQuote className="w-3.5 h-3.5 text-[#3730A3]" />
                <span>{attStats.withObs} notas</span>
              </div>
            </div>

            {/* Quick Bulk Actions */}
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => markAllAttendance("present")}
                className="rounded-lg font-semibold text-xs h-9 px-3 bg-white border-[#D5D0BC] text-[#14171F] hover:bg-[#ECFDF5] hover:text-[#065F46] hover:border-[#A7F3D0] gap-1.5 cursor-pointer"
                title="Marcar todos como presentes"
              >
                <CheckSquare className="w-3.5 h-3.5 text-[#059669]" /> Todos Presentes
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => markAllAttendance("absent")}
                className="rounded-lg font-semibold text-xs h-9 px-3 bg-white border-[#D5D0BC] text-[#14171F] hover:bg-[#FEF2F2] hover:text-[#991B1B] hover:border-[#FECACA] gap-1.5 cursor-pointer"
                title="Marcar todos como ausentes"
              >
                <X className="w-3.5 h-3.5 text-[#DC2626]" /> Todos Ausentes
              </Button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar text-xs">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#6E7687] mr-1 shrink-0">Filtrar:</span>
            {[
              { id: "all", label: `Todos (${students.length})` },
              { id: "present", label: `Presentes (${attStats.present})` },
              { id: "late", label: `Tardes (${attStats.late})` },
              { id: "justified", label: `Justificados (${attStats.justified})` },
              { id: "absent", label: `Ausentes (${attStats.absent})` },
              { id: "with_obs", label: `Con Nota (${attStats.withObs})` }
            ].map(f => (
              <button
                key={f.id}
                onClick={() => setAttendanceFilter(f.id)}
                className={`px-3 py-1 rounded-lg font-semibold text-[11px] transition-[background-color,color,border-color] duration-150 shrink-0 border cursor-pointer ${
                  attendanceFilter === f.id
                    ? "bg-[#14171F] text-white border-[#14171F]"
                    : "bg-white text-[#475063] hover:bg-[#FBF9F5] border-[#D5D0BC]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
        
        <div className="p-0">
          {criteria.length === 0 ? (
            <div className="py-20 text-center px-6">
              <div className="w-16 h-16 rounded-2xl bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE] flex items-center justify-center mx-auto mb-4">
                <PlusCircle className="w-8 h-8" />
              </div>
              <p className="font-['Bricolage_Grotesque'] font-extrabold text-xl text-[#14171F]">No hay criterios de evaluación</p>
              <p className="font-medium mt-1.5 text-sm text-[#475063]">Definí los aspectos a evaluar en la clase de hoy</p>
              <Button onClick={handleAddCriteria} className="bg-[#3730A3] hover:bg-[#2A2380] text-white mt-6 gap-2 rounded-xl h-11 px-6 font-semibold text-xs tracking-wide cursor-pointer">
                <PlusCircle className="w-4 h-4" /> Crear Criterio
              </Button>
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="py-20 text-center">
              <Users className="w-14 h-14 mx-auto mb-3 text-[#D5D0BC]" />
              <p className="font-['Bricolage_Grotesque'] font-bold text-[#6E7687]">No se encontraron alumnos con el filtro seleccionado</p>
            </div>
          ) : viewMode === "table" ? (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-[#FBF9F5] text-[#14171F] border-b border-[#E2DEC9]">
                    <th onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")} className="text-left px-6 py-4 font-bold text-[10px] uppercase tracking-widest text-[#475063] cursor-pointer hover:text-[#3730A3] transition-colors w-72">
                      Alumno &amp; Asistencia
                    </th>
                    {criteria.map(c => {
                      const type = getCriteriaType(c.name);
                      const typeMeta = getCriteriaTypeMeta(type);
                      const cleanName = getCriteriaCleanName(c.name);
                      return (
                        <th key={c.id} className="px-4 py-3.5 text-center font-bold text-xs relative group border-l border-[#E2DEC9] min-w-[145px]">
                          <div className="flex flex-col items-center gap-1">
                            <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md border flex items-center gap-1 ${typeMeta.badgeClass}`}>
                              <span>{typeMeta.icon}</span>
                              <span>{typeMeta.shortLabel}</span>
                            </span>
                            <div className="truncate font-['Bricolage_Grotesque'] font-bold text-sm text-[#14171F] max-w-[140px]" title={c.name}>
                              {cleanName}
                            </div>
                            <div className="text-[10px] font-mono font-semibold text-[#6E7687] bg-white border border-[#E2DEC9] px-2 py-0.5 rounded-md inline-block">
                              Máx: {c.max_score}
                            </div>
                          </div>
                          <button onClick={() => handleFillMaxGrades(c)} title="Llenar nota máxima" className="absolute top-2 left-2 p-1 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity bg-[#059669] hover:bg-[#047857] text-white cursor-pointer">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => handleDeleteCriteria(c.id)} title="Eliminar criterio" className="absolute top-2 right-2 p-1 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity bg-[#DC2626] hover:bg-[#B91C1C] text-white cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </th>
                      );
                    })}
                    <th className="hidden sm:table-cell px-4 py-4 text-center font-bold text-[10px] uppercase tracking-widest text-[#475063] border-l border-[#E2DEC9] w-32">
                      Tendencia
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2DEC9]/70">
                    {filteredStudents.map((student, sIdx) => {
                      const names = student.name.split(" ");
                      const mobileName = names.length > 1 ? `${names[0]} ${names[1][0]}.` : names[0];
                      const studentObs = observations[student.cs_id] || attendance[student.cs_id]?.observation;

                      return (
                        <tr key={student.cs_id} className="group hover:bg-[#FBF9F5] transition-colors">
                          <td className="px-6 py-3.5">
                            <div className="space-y-2">
                              {/* Top row: Avatar + Name + Report button */}
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-[#14171F] text-white font-['Bricolage_Grotesque'] font-bold text-sm flex items-center justify-center shrink-0">
                                  {student.name[0].toUpperCase()}
                                </div>
                                <div className="flex items-center gap-2 min-w-0 flex-1">
                                  <span className="font-['Bricolage_Grotesque'] font-bold text-sm text-[#14171F] tracking-tight truncate">
                                    <span className="sm:hidden">{mobileName}</span>
                                    <span className="hidden sm:inline">{student.name}</span>
                                  </span>
                                  {student.dni && (
                                    <span className="hidden xl:inline text-[10px] font-mono text-[#6E7687]">
                                      · {student.dni}
                                    </span>
                                  )}
                                  <button
                                    onClick={(e) => { e.stopPropagation(); setSelectedStudentForReport(student); }}
                                    className="p-1 rounded-lg text-[#6E7687] hover:text-[#3730A3] hover:bg-[#EEF2FF] transition-colors shrink-0 cursor-pointer"
                                    title="Imprimir Boletín / Informe PDF"
                                  >
                                    <Printer className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              {/* Bottom row: 4-state switcher + Observation button */}
                              <div className="flex items-center gap-2 pt-0.5">
                                {/* Segmented 4-state buttons */}
                                <div className="inline-flex items-center p-0.5 rounded-lg bg-[#EFECE4] border border-[#D5D0BC]">
                                  {[
                                    { key: "present", label: "P", full: "Presente", activeClass: "bg-[#059669] text-white" },
                                    { key: "late", label: "T", full: "Tarde", activeClass: "bg-[#D97706] text-white" },
                                    { key: "justified", label: "J", full: "Justificado", activeClass: "bg-[#3730A3] text-white" },
                                    { key: "absent", label: "A", full: "Ausente", activeClass: "bg-[#DC2626] text-white" }
                                  ].map(s => {
                                    const currentStatus = getAttendanceStatus(student.cs_id);
                                    const isSelected = currentStatus === s.key;
                                    return (
                                      <button
                                        key={s.key}
                                        type="button"
                                        onClick={() => setStudentAttendanceStatus(student.cs_id, s.key)}
                                        title={`Marcar como ${s.full}`}
                                        className={`w-6 h-6 rounded-md font-mono text-[10px] font-bold transition-colors flex items-center justify-center cursor-pointer ${
                                          isSelected ? s.activeClass : "text-[#475063] hover:text-[#14171F] hover:bg-white/60"
                                        }`}
                                      >
                                        {s.label}
                                      </button>
                                    );
                                  })}
                                </div>

                                {/* Observation Button */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedStudentForObs(student);
                                    setObsModalText(studentObs || "");
                                  }}
                                  title={studentObs ? `Observación: "${studentObs}"` : "Agregar observación pedagógica"}
                                  className={`px-2 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 transition-colors border cursor-pointer ${
                                    studentObs
                                      ? "bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE] hover:bg-[#E0E7FF]"
                                      : "bg-white text-[#6E7687] border-[#D5D0BC] hover:text-[#14171F] hover:bg-[#FBF9F5]"
                                  }`}
                                >
                                  <MessageSquareQuote className="w-3 h-3" />
                                  {studentObs ? (
                                    <span className="max-w-[70px] truncate normal-case font-semibold">{studentObs}</span>
                                  ) : (
                                    <span>+ Nota</span>
                                  )}
                                </button>
                              </div>
                            </div>
                          </td>
                          {criteria.map((c, cIdx) => {
                            const key = `${student.cs_id}_${c.id}`;
                            const val = grades[key] ?? "";
                            const inheritedVal = inheritedGrades[`${student.cs_id}_${c.name}`] ?? "";
                            const isSaving = saving[key];
                            const displayVal = val !== "" ? val : inheritedVal;
                            const isInherited = val === "" && inheritedVal !== "";
                            const flash = gradeFlash[key];
                            const numVal = parseFloat(displayVal);

                            let inputColorClass = "bg-[#F6F5F0] text-[#14171F] border-[#D5D0BC] hover:border-[#9CA3AF] focus:bg-white focus:text-[#14171F] focus:border-[#3730A3] focus:ring-2 focus:ring-[#3730A3]/20";
                            
                            if (isInherited) {
                              inputColorClass = "bg-[#EEF2FF] text-[#3730A3] border-[#A5B4FC] font-bold";
                            } else if (val !== "") {
                              if (numVal >= 7) {
                                inputColorClass = "bg-[#ECFDF5] text-[#065F46] border-[#6EE7B7] font-bold";
                              } else if (numVal >= 4) {
                                inputColorClass = "bg-[#FFFBEB] text-[#92400E] border-[#FCD34D] font-bold";
                              } else {
                                inputColorClass = "bg-[#FEF2F2] text-[#991B1B] border-[#FCA5A5] font-bold";
                              }
                            }

                            return (
                              <td key={c.id} className={`px-4 py-3 text-center border-l border-[#E2DEC9]/70 transition-colors ${flash === "success" ? "flash-success" : flash === "danger" ? "flash-danger" : ""}`}>
                                <div className="relative inline-flex items-center justify-center">
                                  <input 
                                    ref={el => inputRefs.current[key] = el} 
                                    type="number" 
                                    min="0" 
                                    max={c.max_score} 
                                    step="0.5" 
                                    value={displayVal}
                                    onChange={e => handleGradeChange(student.cs_id, c.id, e.target.value)}
                                    onBlur={e => saveGrade(student.cs_id, c.id, e.target.value, c.max_score)}
                                    onKeyDown={e => handleKeyDown(e, sIdx, cIdx)}
                                    placeholder="—"
                                    className={`w-20 h-11 text-center font-mono font-bold tabular-nums text-lg rounded-xl border-2 transition-[border-color,background-color,box-shadow] duration-150 outline-none ${inputColorClass}`}
                                  />
                                  {isSaving && (
                                    <div className="absolute -right-3 top-1/2 -translate-y-1/2">
                                      <div className="w-2.5 h-2.5 rounded-full animate-ping bg-[#3730A3]" />
                                    </div>
                                  )}
                                </div>
                              </td>
                            );
                          })}
                          <td className="hidden sm:table-cell px-4 py-3 border-l border-[#E2DEC9]/70 text-center">
                            {(() => {
                              const spark = sparklineData[student.cs_id]?.filter(d => d.pct !== null);
                              if (!spark || spark.length < 2) return <span className="font-mono text-xs text-[#D5D0BC]">—</span>;
                              const last = spark[spark.length - 1].pct;
                              const prev = spark[spark.length - 2].pct;
                              const isUp = last >= prev;
                              return (
                                <div className="flex items-center justify-center">
                                  <span className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold tabular-nums flex items-center gap-1 border ${
                                    isUp 
                                      ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]" 
                                      : "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]"
                                  }`}>
                                    {isUp ? "▲" : "▼"} {last}%
                                  </span>
                                </div>
                              );
                            })()}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {filteredStudents.map(student => {
                  const studentObs = observations[student.cs_id] || attendance[student.cs_id]?.observation;
                  return (
                    <div key={student.cs_id} className="p-5 rounded-2xl transition-[border-color,box-shadow] duration-150 bg-white border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] hover:border-[#D5D0BC] space-y-4">
                      {/* Card Header with 4-state switcher and Obs button */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-xl flex items-center justify-center font-['Bricolage_Grotesque'] font-bold text-white text-base bg-[#14171F] shrink-0">
                            {student.name[0].toUpperCase()}
                          </div>
                          <div>
                            <h3 className="font-['Bricolage_Grotesque'] font-bold text-[#14171F] text-base leading-tight">{student.name}</h3>
                            <p className="font-mono font-medium text-[11px] text-[#6E7687] mt-0.5">
                              {student.dni ? `DNI: ${student.dni}` : "Alumno"}
                            </p>
                          </div>
                        </div>

                        <button
                          onClick={(e) => { e.stopPropagation(); setSelectedStudentForReport(student); }}
                          className="p-1.5 rounded-lg text-[#6E7687] hover:text-[#3730A3] hover:bg-[#EEF2FF] transition-colors shrink-0 cursor-pointer"
                          title="Imprimir Boletín"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Attendance 4-state switcher & Obs row */}
                      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#E2DEC9]">
                        <div className="inline-flex items-center p-0.5 rounded-lg bg-[#EFECE4] border border-[#D5D0BC]">
                          {[
                            { key: "present", label: "P", full: "Presente", activeClass: "bg-[#059669] text-white" },
                            { key: "late", label: "T", full: "Tarde", activeClass: "bg-[#D97706] text-white" },
                            { key: "justified", label: "J", full: "Justificado", activeClass: "bg-[#3730A3] text-white" },
                            { key: "absent", label: "A", full: "Ausente", activeClass: "bg-[#DC2626] text-white" }
                          ].map(s => {
                            const currentStatus = getAttendanceStatus(student.cs_id);
                            const isSelected = currentStatus === s.key;
                            return (
                              <button
                                key={s.key}
                                type="button"
                                onClick={() => setStudentAttendanceStatus(student.cs_id, s.key)}
                                title={`Marcar como ${s.full}`}
                                className={`w-6 h-6 rounded-md font-mono text-[10px] font-bold transition-colors flex items-center justify-center cursor-pointer ${
                                  isSelected ? s.activeClass : "text-[#475063] hover:text-[#14171F] hover:bg-white/60"
                                }`}
                              >
                                {s.label}
                              </button>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStudentForObs(student);
                            setObsModalText(studentObs || "");
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 border transition-colors cursor-pointer ${
                            studentObs
                              ? "bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]"
                              : "bg-[#F6F5F0] text-[#475063] border-[#D5D0BC] hover:bg-[#EFECE4]"
                          }`}
                        >
                          <MessageSquareQuote className="w-3.5 h-3.5" />
                          <span>{studentObs ? "Nota guardada" : "+ Nota"}</span>
                        </button>
                      </div>

                      {/* Observation snippet if exists */}
                      {studentObs && (
                        <div className="p-2.5 rounded-xl bg-[#FBF9F5] border border-[#E2DEC9] text-xs italic text-[#475063] flex items-start gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-[#3730A3] shrink-0 mt-0.5" />
                          <p className="truncate">{studentObs}</p>
                        </div>
                      )}

                      <div className="space-y-2">
                        {criteria.map(c => {
                          const key = `${student.cs_id}_${c.id}`;
                          const val = grades[key] ?? "";
                          const inheritedVal = inheritedGrades[`${student.cs_id}_${c.name}`] ?? "";
                          const displayVal = val !== "" ? val : inheritedVal;
                          return (
                            <div key={c.id} className="flex items-center justify-between p-2.5 rounded-xl bg-[#F6F5F0] border border-[#E2DEC9]">
                              <span className="font-semibold text-xs uppercase tracking-wider truncate flex-1 text-[#475063]">{c.name}</span>
                              <input type="number" min="0" max={c.max_score} step="0.5" value={displayVal} 
                                onChange={e => handleGradeChange(student.cs_id, c.id, e.target.value)} 
                                onBlur={e => saveGrade(student.cs_id, c.id, e.target.value, c.max_score)}
                                className="w-16 h-9 text-center font-mono font-bold tabular-nums text-base bg-white border border-[#D5D0BC] rounded-lg outline-none focus:border-[#3730A3] focus:ring-2 focus:ring-[#3730A3]/20" />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

      {/* Observation Modal */}
      {selectedStudentForObs && (
        <div className="modal-backdrop">
          <div className="modal max-w-lg space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#EEF2FF] text-[#3730A3] flex items-center justify-center border border-[#C7D2FE]">
                  <MessageSquareQuote className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-['Bricolage_Grotesque'] font-extrabold text-lg text-[#14171F]">Observación de Clase</h3>
                  <p className="text-[#475063] text-xs font-medium">
                    {selectedStudentForObs.name} · {format(new Date(session.date + "T12:00:00"), "d 'de' MMMM", { locale: es })}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setSelectedStudentForObs(null)}
                className="p-2 rounded-lg text-[#6E7687] hover:text-[#14171F] hover:bg-[#EFECE4] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick tags chips */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#6E7687] block">Etiquetas rápidas sugeridas:</span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  "Gran participación en clase",
                  "Trabajo destacado",
                  "Excelente compañerismo",
                  "Tarea incompleta",
                  "Falta de entrega / materiales",
                  "Retiro por motivos de salud",
                  "Superó los objetivos planteados",
                  "Requiere apoyo y refuerzo en el tema"
                ].map((tag, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setObsModalText(prev => prev ? `${prev}. ${tag}` : tag)}
                    className="text-[11px] font-semibold bg-[#F6F5F0] hover:bg-[#EEF2FF] text-[#475063] hover:text-[#3730A3] border border-[#D5D0BC] hover:border-[#C7D2FE] px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            {/* Textarea & Smart Pedagogical Tools */}
            <div className="space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#6E7687] block">
                  Comentario pedagógico del docente:
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleAutoPedagogicalFeedback}
                    className="text-xs font-semibold text-[#3730A3] bg-[#EEF2FF] hover:bg-[#E0E7FF] border border-[#C7D2FE] px-2.5 py-1 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="Genera automáticamente una redacción pedagógica basada en los criterios y asistencia de este alumno"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Autocompletar Pedagógico</span>
                  </button>
                  {isSpeechSupported && (
                    <button
                      type="button"
                      onClick={handleToggleObsVoice}
                      className={`text-xs font-semibold px-2.5 py-1 rounded-lg flex items-center gap-1.5 transition-colors border cursor-pointer ${
                        isListeningObs
                          ? "bg-[#DC2626] text-white border-[#DC2626]"
                          : "bg-[#F6F5F0] hover:bg-[#FEF2F2] hover:text-[#DC2626] text-[#475063] border-[#D5D0BC]"
                      }`}
                      title="Dictar por voz con el micrófono"
                    >
                      {isListeningObs ? (
                        <>
                          <MicOff className="w-3.5 h-3.5" />
                          <span>Detener mic</span>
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

              {isListeningObs && (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs font-medium">
                  <span className="w-2 h-2 rounded-full bg-[#DC2626] animate-ping shrink-0" />
                  <span>Escuchando... dictá tu comentario en voz alta.</span>
                </div>
              )}

              <textarea
                rows={4}
                value={obsModalText}
                onChange={(e) => setObsModalText(e.target.value)}
                placeholder="Escribí aquí observaciones cualitativas, dificultades, logros o notas para el informe del alumno..."
                className="w-full bg-[#F6F5F0] border border-[#D5D0BC] rounded-xl p-3.5 text-sm font-medium text-[#14171F] outline-none focus:bg-white focus:border-[#3730A3] focus:ring-2 focus:ring-[#3730A3]/20 transition-[border-color,background-color,box-shadow] duration-150 resize-none"
              />
            </div>

            {/* Action buttons */}
            <div className="flex items-center justify-between pt-3 border-t border-[#E2DEC9]">
              {observations[selectedStudentForObs.cs_id] ? (
                <Button
                  variant="ghost"
                  type="button"
                  onClick={() => {
                    if (isListeningObs) toggleListeningObs();
                    deleteStudentObservation(selectedStudentForObs.cs_id);
                  }}
                  className="text-[#DC2626] hover:bg-[#FEF2F2] rounded-xl h-10 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Borrar nota
                </Button>
              ) : <div />}

              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  onClick={() => {
                    if (isListeningObs) toggleListeningObs();
                    setSelectedStudentForObs(null);
                  }}
                  className="rounded-xl h-10 px-4 text-xs font-semibold text-[#475063]"
                >
                  Cancelar
                </Button>
                <Button
                  onClick={() => {
                    if (isListeningObs) toggleListeningObs();
                    saveStudentObservation(selectedStudentForObs.cs_id, obsModalText);
                  }}
                  className="bg-[#3730A3] hover:bg-[#2A2380] text-white rounded-xl h-10 px-5 text-xs font-semibold tracking-wide flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" /> Guardar Observación
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedStudentForReport && (
        <Suspense fallback={null}>
          <StudentReportModal
            student={selectedStudentForReport}
            className={className}
            criteria={criteria}
            grades={grades}
            attendance={attendance}
            observation={observations[selectedStudentForReport.cs_id] || attendance[selectedStudentForReport.cs_id]?.observation || ""}
            onSaveObservation={saveStudentObservation}
            onClose={() => setSelectedStudentForReport(null)}
          />
        </Suspense>
      )}

      {/* Modal para Agregar Criterio con Categoría */}
      {showCriteriaModal && (
        <div className="modal-backdrop" onClick={() => setShowCriteriaModal(false)}>
          <div className="modal max-w-md space-y-5" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight">Nueva Calificación / Criterio</h3>
                <p className="text-xs font-medium text-[#475063] mt-1">Elegí el tipo de evaluación y definí su nombre y puntaje.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCriteriaModal(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E7687] hover:text-[#14171F] hover:bg-[#EFECE4] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-[11px] font-bold text-[#475063] uppercase tracking-wider block mb-2">
                  Tipo de Evaluación
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "class", label: "Clase Normal", icon: "📝", desc: "Seguimiento diario" },
                    { id: "assignment", label: "Trabajo Práctico", icon: "📄", desc: "TP / Entrega" },
                    { id: "exam", label: "Examen", icon: "🎯", desc: "Parcial / Prueba" }
                  ].map(t => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setCriteriaForm(prev => ({ ...prev, type: t.id }))}
                      className={`p-3 rounded-xl border text-center transition-[background-color,border-color] duration-150 flex flex-col items-center gap-1 cursor-pointer ${
                        criteriaForm.type === t.id
                          ? "bg-[#EEF2FF] border-[#3730A3] text-[#1E1B4B] font-bold"
                          : "bg-white border-[#D5D0BC] text-[#475063] hover:bg-[#FBF9F5]"
                      }`}
                    >
                      <span className="text-lg">{t.icon}</span>
                      <span className="text-xs font-bold">{t.label}</span>
                      <span className="text-[10px] text-[#6E7687] font-medium leading-none">{t.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-[#475063] uppercase tracking-wider block mb-1.5">
                  Nombre de la Evaluación
                </label>
                <input
                  type="text"
                  autoFocus
                  placeholder={
                    criteriaForm.type === "exam"
                      ? "Ej: Primer Parcial de Funciones"
                      : criteriaForm.type === "assignment"
                      ? "Ej: TP 1 - Guía de Ejercicios"
                      : "Ej: Participación en Clase / Tarea"
                  }
                  value={criteriaForm.name}
                  onChange={(e) => setCriteriaForm(prev => ({ ...prev, name: e.target.value }))}
                  onKeyDown={(e) => e.key === "Enter" && saveNewCriteria()}
                  className="input"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-[#475063] uppercase tracking-wider block mb-1.5">
                  Puntaje Máximo
                </label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={criteriaForm.maxScore}
                  onChange={(e) => setCriteriaForm(prev => ({ ...prev, maxScore: e.target.value }))}
                  className="input font-mono tabular-nums"
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setShowCriteriaModal(false)}
                  className="flex-1 h-10 rounded-xl font-semibold text-xs text-[#475063] hover:bg-[#EFECE4] cursor-pointer"
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  onClick={saveNewCriteria}
                  disabled={!criteriaForm.name.trim()}
                  className="flex-1 h-10 rounded-xl bg-[#3730A3] hover:bg-[#2A2380] text-white font-semibold text-xs tracking-wide active:scale-95 transition-[background-color,transform] duration-150 cursor-pointer"
                >
                  Crear Criterio
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .flash-success { background: hsl(140 70% 90%) !important; }
        .flash-danger { background: hsl(0 70% 90%) !important; }
      `}</style>
    </div>
  );
}