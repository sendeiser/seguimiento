import { useEffect, useState, lazy, Suspense } from "react";
import { supabase } from "../../lib/supabase";
import { useParams, Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { ArrowLeft, CheckCircle2, Trophy, Medal, ShoppingBag, ShoppingCart, Swords, Heart, Sparkles, Flame, Crown, Flag, ShieldCheck, Star, Gamepad2, Loader2, List, FileSpreadsheet, Layers } from "lucide-react";
import { useAuth } from "../../providers/AuthProvider";
import { useToast } from "../../providers/ToastProvider";
import { calculateGamification } from "../../lib/gamificationEngine";
import { RewardIcon } from "../../lib/skinThemes";
import {
  getCriteriaType,
  getCriteriaCleanName,
  getCriteriaTypeMeta,
} from "../../lib/pedagogicalReportEngine";
import {
  calculateCategoryAverages,
  formatAverageScore,
} from "../../lib/gradeCalculations";
import {
  fetchClassBazarSettings,
  resolveClassBazarCatalog,
  calculateClassSpentCoins,
} from "../../lib/classStoreSettings";

// Vercel bundle-dynamic-imports: Lazy load heavy components (recharts & arena)
const SkillsRadar = lazy(() => import("../../components/ui/SkillsRadar").then(m => ({ default: m.SkillsRadar })));
const ArenaHub = lazy(() => import("../../components/arena/ArenaHub"));

export default function StudentClassView() {
  const { id } = useParams(); // class id
  const { user } = useAuth();
  const { toast } = useToast();
  const [classData, setClassData] = useState(null);
  const [sessionsData, setSessionsData] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [rewards, setRewards] = useState([]);
  const [myPurchases, setMyPurchases] = useState([]);
  const [notyxCoins, setNotyxCoins] = useState(0);
  const [myGami, setMyGami] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeMainTab, setActiveMainTab] = useState("academic"); // "academic" | "arena"
  const [myCsId, setMyCsId] = useState(null);
  const [classmates, setClassmates] = useState([]);

  // Icon mapping for dynamic badge rendering
  const IconMap = { Flag, Flame, Star, Crown, TrendingUp: ShieldCheck };

  useEffect(() => {
    fetchData();

    if (!user) return;

    // Listen to MY grades dynamically to update the UI specifically for this student
    const subscription = supabase
      .channel('public:my_grades')
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'grades',
        filter: `student_id=eq.${user.id}`
      }, payload => {
        fetchData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(subscription);
    };
  }, [id, user]);

  const fetchData = async () => {
    if (!user) return;

    // Vercel async-parallel: Fetch core class data in a single unified Promise.all (zero waterfalls)
    const [
      { data: c },
      { data: sData },
      { data: stData },
      { data: housesData },
      { data: allPurchases },
      { data: rwData },
      { data: baseSkins },
      classBazarConfig,
    ] = await Promise.all([
      supabase.from("classes").select("*").eq("id", id).single(),
      supabase.from("sessions").select("id, date, cuatrimestre, session_criteria(id, name, max_score)").eq("class_id", id).order("date", { ascending: false }),
      supabase.from("class_students").select("id, house_id, student_id, student_name, avatar_url, profiles(id, full_name)").eq("class_id", id),
      supabase.from("class_houses").select("*").eq("class_id", id),
      supabase.from("student_purchases").select("*, rewards(cost_coins, class_id, category)").eq("student_id", user.id).neq("status", "cancelled"),
      supabase.from("rewards").select("*").eq("class_id", id),
      supabase.from("rewards").select("*").in("category", ["cosmetic", "powerup"]).is("class_id", null),
      fetchClassBazarSettings(supabase, id),
    ]);
    if (c) setClassData(c);

    // Get criteria IDs for fetching grades
    const criteriaIds = [];
    sData?.forEach(s => s.session_criteria?.forEach(crit => criteriaIds.push(crit.id)));

    const myCs = (stData || []).find(s => s.student_id === user.id) || null;

    // Fetch all grades, attendance, and class-scoped Pokémon purchases in parallel
    const [
      { data: allGData },
      { data: attData },
      { data: myClassPokemon },
    ] = await Promise.all([
      supabase.from("grades").select("student_id, criteria_id, score").in("criteria_id", criteriaIds.length > 0 ? criteriaIds : [0]),
      supabase.from("attendance").select("student_id, session_id, is_present").in("session_id", sData && sData.length > 0 ? sData.map(s => s.id) : [0]),
      myCs
        ? supabase.from("student_pokemon_store").select("cost_coins, class_student_id").eq("class_student_id", myCs.id)
        : Promise.resolve({ data: [] }),
    ]);

    const resolvedCatalog = resolveClassBazarCatalog(
      [...(rwData || []), ...(baseSkins || [])],
      id,
      classBazarConfig
    );

    const spentBreakdown = calculateClassSpentCoins(
      allPurchases || [],
      myClassPokemon || [],
      resolvedCatalog.effectiveRewardById,
      myCs?.id || null,
      id
    );
    const mySpentCoins = spentBreakdown.totalSpentCoins;

    let minigameBonus = 0;
    if (stData) {
      if (myCs) {
        setMyCsId(myCs.id);
        const { data: logs } = await supabase
          .from("student_minigame_logs")
          .select("reward_coins")
          .eq("class_student_id", myCs.id);
        minigameBonus = (logs || []).reduce((sum, l) => sum + (l.reward_coins || 0), 0);
      }
      setClassmates(stData);

      // Vercel js-index-maps: Build O(1) lookup dictionaries for instant access instead of nested O(N*M) filters
      const gradesByStudent = {};
      (allGData || []).forEach(g => {
        if (!gradesByStudent[g.student_id]) gradesByStudent[g.student_id] = {};
        gradesByStudent[g.student_id][g.criteria_id] = g.score;
      });

      const attByStudent = {};
      (attData || []).forEach(a => {
        if (!attByStudent[a.student_id]) attByStudent[a.student_id] = {};
        attByStudent[a.student_id][a.session_id] = a.is_present;
      });

      const housesMap = new Map((housesData || []).map(h => [h.id, h]));

      const lb = stData.map(st => {
          const p = st.profiles;
          if (!p) return null;
          const userGrades = gradesByStudent[p.id] || {};
          const userAtt = attByStudent[p.id] || {};
          
          // Rebuild sessions array for gamification engine
          const baseSessions = sData.map(s => ({
            ...s,
            criteria: s.session_criteria || []
          }));

          const gami = calculateGamification(baseSessions, userGrades, userAtt, p.id === user.id ? mySpentCoins : 0);
          
          if (p.id === user.id) {
             setNotyxCoins(Math.max(0, gami.notyxCoins + minigameBonus));
             setMyGami(gami);
          }
          
          const house = housesMap.get(st.house_id) || null;
          
          return { id: p.id, name: p.full_name, xp: gami.currentXP, level: gami.currentLevel, rank: gami.rank, house };
      }).filter(Boolean).sort((a, b) => b.xp - a.xp);
      
      setLeaderboard(lb);
    }

    // Update sessions data with my grades for UI using O(1) lookup map
    const myGradesMap = (allGData || []).filter(g => g.student_id === user.id).reduce((acc, curr) => { acc[curr.criteria_id] = curr.score; return acc; }, {});
    const enhancedSessions = (sData || []).map(sess => {
      const sCuatrimestre = sess.cuatrimestre || (new Date(sess.date).getMonth() >= 6 ? 2 : 1);
      return {
        ...sess,
        cuatrimestre: sCuatrimestre,
        criteriaWithGrades: (sess.session_criteria || []).map(crit => {
          const type = getCriteriaType(crit.name);
          const cleanName = getCriteriaCleanName(crit.name) || crit.name;
          const meta = getCriteriaTypeMeta(type);
          return {
            ...crit,
            session_id: sess.id,
            sessionDate: sess.date,
            cuatrimestre: sCuatrimestre,
            type,
            cleanName,
            meta,
            score: myGradesMap[crit.id] !== undefined ? myGradesMap[crit.id] : null
          };
        })
      };
    });
    setSessionsData(enhancedSessions);
    setRewards(resolvedCatalog.classItems);
    setMyPurchases(spentBreakdown.scopedPurchases || []);
    setLoading(false);
  };

  const handleBuy = async (reward) => {
    if (notyxCoins < reward.cost_coins) {
       toast("No tienes suficientes Notyx Coins.", "warning");
       return;
    }
    if (myPurchases.some(p => p.reward_id === reward.id && p.status === 'pending')) {
       toast("Ya compraste este item y está pendiente de entrega.", "info");
       return;
    }

    const { error } = await supabase.from("student_purchases").insert({
       student_id: user.id,
       class_student_id: myCsId,
       reward_id: reward.id,
       status: 'pending'
    });

    if (!error) {
       toast("¡Compra exitosa! Esperando entrega del profesor.", "success");
       fetchData();
    }
  };

  const handleChallenge = async (opponentId) => {
    const { error } = await supabase.from("challenges").insert({
       class_id: id,
       challenger_id: user.id,
       challenged_id: opponentId,
       status: 'pending'
    });
    if (!error) {
       toast("¡Desafío enviado! Prepárate para la próxima clase.", "success");
    }
  };

  const [selectedCuatrimestre, setSelectedCuatrimestre] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all"); // "all" | "exam" | "assignment" | "class"
  const [academicSubView, setAcademicSubView] = useState("sessions"); // "sessions" | "table"

  if (loading) return <div className="p-8">Cargando progreso en vivo...</div>;

  const filteredSessionsData = sessionsData.filter(s => {
    if (selectedCuatrimestre === "all") return true;
    const sCuatrimestre = s.cuatrimestre || (new Date(s.date).getMonth() >= 6 ? 2 : 1);
    return sCuatrimestre === Number(selectedCuatrimestre);
  });

  const allCriteria = filteredSessionsData.flatMap(s => s.criteriaWithGrades);

  // Category counts across selected cuatrimestre
  const criteriaCounts = {
    all: allCriteria.length,
    exam: allCriteria.filter(c => c.type === "exam").length,
    assignment: allCriteria.filter(c => c.type === "assignment").length,
    class: allCriteria.filter(c => c.type === "class").length,
  };

  // Separated averages across the 3 categories: Clases, Trabajos Prácticos y Exámenes
  const periodAvgs = calculateCategoryAverages(allCriteria, (crit) => crit.score);
  const classAvg = periodAvgs.classAvg;
  const tpAvg = periodAvgs.tpAvg;
  const examAvg = periodAvgs.examAvg;
  const overallAvg = periodAvgs.overallAvg;
  const overallPct = periodAvgs.overallPct !== null ? periodAvgs.overallPct / 100 : 0;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <Link to="/home">
            <Button variant="ghost" size="icon" className="rounded-xl bg-white border border-[#E2DEC9] hover:bg-[#FBF9F5] text-[#14171F] w-10 h-10 cursor-pointer">
              <ArrowLeft className="w-4 h-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl sm:text-3xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-[-0.025em] leading-snug">{classData?.name}</h1>
            <p className="text-[#475063] mt-0.5 font-medium text-xs sm:text-sm">Progreso en vivo y rendimiento académico.</p>
          </div>
        </div>

        {/* Cuatrimestre Selector */}
        <div className="apple-segmented-control self-start md:self-auto">
          <button
            onClick={() => setSelectedCuatrimestre("all")}
            className={`apple-segmented-item ${selectedCuatrimestre === "all" ? "active" : ""}`}
          >
            Año Completo
          </button>
          <button
            onClick={() => setSelectedCuatrimestre("1")}
            className={`apple-segmented-item ${selectedCuatrimestre === "1" ? "active" : ""}`}
          >
            1º Cuatrimestre
          </button>
          <button
            onClick={() => setSelectedCuatrimestre("2")}
            className={`apple-segmented-item ${selectedCuatrimestre === "2" ? "active" : ""}`}
          >
            2º Cuatrimestre
          </button>
        </div>
      </div>

      {/* Main View Switcher Tabs + Direct Link to This Class's Bazar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="apple-segmented-control self-start w-fit">
          <button
            onClick={() => setActiveMainTab("academic")}
            className={`apple-segmented-item flex items-center gap-2 ${activeMainTab === 'academic' ? 'active' : ''}`}
          >
            <Trophy className="w-3.5 h-3.5 text-[#3730A3]" />
            <span>Progreso y Clases</span>
          </button>
          <button
            onClick={() => setActiveMainTab("arena")}
            className={`apple-segmented-item flex items-center gap-2 ${activeMainTab === 'arena' ? 'active' : ''}`}
          >
            <Gamepad2 className="w-3.5 h-3.5 text-[#DC2626]" />
            <span>Arena Competitiva</span>
          </button>
        </div>

        <Link to={`/shop?classId=${id}`}>
          <Button
            type="button"
            className="rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white h-10 px-4 text-xs font-semibold flex items-center gap-2 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Tienda de {classData?.name || "esta clase"} ({notyxCoins} Coins)</span>
          </Button>
        </Link>
      </div>

      {activeMainTab === 'arena' ? (
        <Suspense fallback={
          <div className="min-h-[300px] flex items-center justify-center bg-white rounded-2xl border border-[#E2DEC9] p-8 shadow-[0_2px_6px_rgba(20,23,31,0.04)]">
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="w-8 h-8 text-[#3730A3] animate-spin" />
              <p className="text-xs font-bold text-[#6E7687] uppercase tracking-widest">Cargando Arena...</p>
            </div>
          </div>
        }>
          <ArenaHub
            classStudentId={myCsId}
            classId={id}
            studentName={user?.user_metadata?.full_name || 'Estudiante'}
            notyxCoins={notyxCoins}
            studentsList={classmates}
            onRewardEarned={fetchData}
          />
        </Suspense>
      ) : (
        <>
          {/* Main Editorial RPG Plaque */}
          {myGami && (
            <div className="bg-white rounded-2xl p-6 sm:p-7 border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] overflow-hidden">
          <div className="flex flex-col md:flex-row items-center gap-7">
            <div className="relative shrink-0">
              <div className={`w-28 h-28 rounded-2xl flex flex-col items-center justify-center font-bold border-2 ${myGami.rank.bg} ${myGami.rank.border} ${myGami.rank.color}`}>
                <Trophy className="w-9 h-9 mb-1" />
                <span className="text-[10px] uppercase tracking-widest leading-none">Rango</span>
                <span className="text-sm font-['Bricolage_Grotesque'] tracking-tight leading-none mt-1">{myGami.rank.name}</span>
              </div>
              <div className="absolute -bottom-2.5 -right-2.5 w-11 h-11 bg-[#14171F] text-white rounded-xl flex items-center justify-center font-mono font-bold text-base border-2 border-white shadow-sm tabular-nums">
                {myGami.currentLevel}
              </div>
            </div>

            <div className="flex-1 w-full space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-end">
                 <div className="col-span-2 sm:col-span-1">
                    <p className="text-[10px] font-bold text-[#6E7687] uppercase tracking-widest leading-none mb-1">Tu Experiencia</p>
                    <h3 className="text-2xl sm:text-3xl font-mono font-bold tabular-nums text-[#14171F] leading-none tracking-tight">{myGami.currentXP} <span className="text-xs text-[#6E7687] font-semibold">XP</span></h3>
                 </div>
                 <div className="bg-[#F6F5F0] p-3 rounded-xl border border-[#E2DEC9]">
                    <p className="text-[10px] font-bold text-[#6E7687] uppercase tracking-widest leading-none mb-1">Prom. Clases</p>
                    <p className="text-lg sm:text-xl font-mono font-bold tabular-nums text-[#14171F] leading-none">{typeof classAvg === 'number' ? `${formatAverageScore(classAvg)}/10` : "—"}</p>
                 </div>
                 <div className="bg-[#ECFDF5]/60 p-3 rounded-xl border border-[#A7F3D0]">
                    <p className="text-[10px] font-bold text-[#065F46] uppercase tracking-widest leading-none mb-1">Prom. TPs</p>
                    <p className="text-lg sm:text-xl font-mono font-bold tabular-nums text-[#065F46] leading-none">{typeof tpAvg === 'number' ? `${formatAverageScore(tpAvg)}/10` : "—"}</p>
                 </div>
                 <div className="bg-[#EEF2FF]/60 p-3 rounded-xl border border-[#C7D2FE]">
                    <p className="text-[10px] font-bold text-[#3730A3] uppercase tracking-widest leading-none mb-1">Prom. Exámenes</p>
                    <p className="text-lg sm:text-xl font-mono font-bold tabular-nums text-[#3730A3] leading-none">{typeof examAvg === 'number' ? `${formatAverageScore(examAvg)}/10` : "—"}</p>
                 </div>
                 <div className="bg-[#ECFDF5] p-3 rounded-xl border border-[#A7F3D0]">
                    <p className="text-[10px] font-bold text-[#065F46] uppercase tracking-widest leading-none mb-1">Prom. General</p>
                    <p className="text-lg sm:text-xl font-mono font-bold tabular-nums text-[#059669] leading-none">
                      {overallAvg !== null ? `${formatAverageScore(overallAvg)}/10` : "—"}
                    </p>
                 </div>
              </div>

              <div className="space-y-4">
                 <div className="space-y-1.5">
                   <div className="flex justify-between text-[11px] font-mono font-bold uppercase tracking-wider">
                     <span className="text-[#3730A3]">Nivel {myGami.currentLevel}</span>
                     <span className="text-[#6E7687] tabular-nums">{myGami.currentLevelXP} / {myGami.nextLevelXP} XP</span>
                   </div>
                   <div className="xp-bar h-3.5">
                     <div 
                       className="xp-bar-fill transition-[width] duration-700" 
                       style={{ width: `${(myGami.currentLevelXP / myGami.nextLevelXP) * 100}%` }}
                     />
                   </div>
                 </div>
                 
                 <div className={`space-y-2 p-3.5 rounded-xl border ${myGami.hp <= 30 ? 'bg-[#FEF2F2] border-[#FECACA]' : 'bg-[#F6F5F0] border-[#E2DEC9]'}`}>
                   <div className="flex justify-between items-center text-[11px] font-mono font-bold uppercase tracking-wider">
                     <span className="flex items-center gap-2 text-[#14171F]">
                       <Heart className={`w-4 h-4 ${myGami.hp <= 30 ? 'text-[#DC2626] fill-[#DC2626]' : 'text-[#DC2626] fill-[#FECACA]'}`} /> 
                       Tu Vitalidad (HP)
                     </span>
                     <span className={myGami.hp <= 30 ? 'text-[#DC2626] tabular-nums' : 'text-[#475063] tabular-nums'}>{myGami.hp} / {myGami.MAX_HP} HP</span>
                   </div>
                   <div className="relative h-2.5 bg-[#EFECE4] rounded-full overflow-hidden border border-[#E2DEC9]">
                     <div 
                       className={`absolute top-0 left-0 h-full rounded-full transition-[width] duration-700 ${myGami.hp <= 30 ? 'bg-[#DC2626]' : 'bg-[#059669]'}`} 
                       style={{ width: `${(myGami.hp / myGami.MAX_HP) * 100}%` }}
                     />
                   </div>
                 </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Achievements */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)]">
         <div className="flex items-center gap-2.5 mb-5">
            <Medal className="w-5 h-5 text-[#3730A3]" />
           <h3 className="text-base font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] uppercase tracking-wider">Tus Medallas &amp; Logros</h3>
         </div>
         <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3.5">
            {myGami?.unlockedBadges.map((badge) => {
              const Icon = IconMap[badge.icon] || Star;
              return (
                <div key={badge.id} className={`rounded-xl p-3.5 flex flex-col items-center justify-center gap-2.5 border transition-[border-color,opacity] duration-200 ${badge.unlocked ? `${badge.bg} border-[#FDE68A]` : 'bg-[#F6F5F0] border-[#E2DEC9] opacity-45 grayscale'}`}>
                   <Icon className={`w-7 h-7 ${badge.color}`} />
                   <div className="text-center">
                     <span className="text-xs font-bold uppercase tracking-tight text-[#14171F] block leading-tight">{badge.label}</span>
                     <span className="text-[10px] font-medium text-[#6E7687] leading-tight mt-1 max-w-[120px] text-center mx-auto block">{badge.req}</span>
                   </div>
                </div>
              );
            })}
         </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {leaderboard.length > 0 && (
          <div className="bg-white rounded-2xl border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] p-5 sm:p-6 h-fit">
            <div className="flex items-center gap-2.5 mb-5">
              <Trophy className="w-6 h-6 text-[#D97706]" />
              <h3 className="text-xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight">Top de la Clase</h3>
            </div>
            <div className="space-y-2.5">
              {leaderboard.slice(0, 5).map((student, idx) => {
                const isMe = student.id === user?.id;
                return (
                  <div key={student.id} className={`flex items-center justify-between p-3.5 rounded-xl border ${isMe ? 'bg-[#EEF2FF] border-[#C7D2FE]' : 'bg-[#F6F5F0] border-[#E2DEC9]'}`}>
                    <div className="flex items-center gap-3.5">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-mono font-bold text-xs ${idx === 0 ? 'bg-[#D97706] text-white' : idx === 1 ? 'bg-[#6E7687] text-white' : idx === 2 ? 'bg-[#92400E] text-white' : 'bg-white text-[#475063] border border-[#D5D0BC]'}`}>
                        {idx + 1}
                      </div>
                      <div>
                        <span className="font-['Bricolage_Grotesque'] font-bold text-[#14171F] text-base flex items-center gap-2">
                          {student.name} {isMe && <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#3730A3] text-white">Tú</span>}
                          {student.house && <span className="text-lg" title={student.house.name}>{student.house.icon}</span>}
                        </span>
                        <p className="text-[11px] font-mono text-[#6E7687] uppercase tracking-wider">{student.rank.name} • Nv {student.level}</p>
                      </div>
                    </div>
                    <div className="text-right font-mono font-bold tabular-nums">
                      <span className="text-lg text-[#14171F]">{student.xp}</span>
                      <span className="text-xs text-[#6E7687] ml-1">XP</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {rewards.length > 0 && (
          <div className="bg-[#FFFBEB] rounded-2xl border border-[#FDE68A] shadow-[0_2px_6px_rgba(20,23,31,0.04)] p-5 sm:p-6 h-fit">
            <div className="flex items-center justify-between mb-5 flex-wrap gap-2">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-6 h-6 text-[#D97706]" />
                <h3 className="text-xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight">Tienda Notyx</h3>
              </div>
              <div className="bg-white px-3.5 py-1.5 rounded-xl flex items-center gap-2 border border-[#FDE68A]">
                 <span className="text-[10px] font-bold uppercase tracking-widest text-[#6E7687]">Tus Coins</span>
                 <span className="text-lg font-mono font-bold tabular-nums text-[#D97706]">{notyxCoins}</span>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
               {rewards.slice(0, 4).map(reward => {
                  const isBought = myPurchases.some(p => p.reward_id === reward.id && p.status === 'pending');
                  const canAfford = notyxCoins >= reward.cost_coins;
                  return (
                     <div key={reward.id} className="bg-white rounded-xl p-4 border border-[#FDE68A] flex flex-col">
                        <div className="w-11 h-11 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-center text-[#D97706] mb-3 text-xl">
                          <RewardIcon reward={reward} name={reward.name} icon={reward.icon} className="w-5 h-5 text-[#D97706]" textClassName="text-xl" />
                        </div>
                        <h4 className="font-['Bricolage_Grotesque'] font-bold text-[#14171F] text-base mb-1">{reward.name}</h4>
                       <p className="text-xs text-[#475063] font-medium mb-4 flex-1">{reward.description}</p>
                       <Button 
                         onClick={() => handleBuy(reward)}
                         disabled={isBought || !canAfford}
                          className={`w-full rounded-lg font-mono font-bold uppercase tracking-wider text-[11px] h-10 cursor-pointer ${isBought ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]' : canAfford ? 'bg-[#D97706] hover:bg-[#B45309] text-white' : 'bg-[#EFECE4] text-[#6E7687]'}`}
                       >
                         {isBought ? "Comprado" : `${reward.cost_coins} Coins`}
                       </Button>
                    </div>
                  );
               })}
            </div>
          </div>
        )}
      </div>

      {/* Student Academic View & Category Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#EFECE4] p-2.5 sm:p-3 rounded-2xl border border-[#E2DEC9]">
        <div className="flex items-center gap-2">
          <div className="apple-segmented-control bg-white border border-[#D5D0BC] w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setAcademicSubView("sessions")}
              className={`apple-segmented-item flex items-center justify-center gap-1.5 text-xs font-semibold ${
                academicSubView === "sessions" ? "active" : ""
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Por Sesiones</span>
            </button>
            <button
              type="button"
              onClick={() => setAcademicSubView("table")}
              className={`apple-segmented-item flex items-center justify-center gap-1.5 text-xs font-semibold ${
                academicSubView === "table" ? "active" : ""
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Planilla Completa</span>
            </button>
          </div>
        </div>

        {/* Category Quick Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#6E7687] mr-1 hidden md:inline">Dividir:</span>
          {[
            { key: "all", label: "Todas", count: criteriaCounts.all },
            { key: "exam", label: "Exámenes", count: criteriaCounts.exam },
            { key: "assignment", label: "TPs", count: criteriaCounts.assignment },
            { key: "class", label: "Clases", count: criteriaCounts.class },
          ].map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setCategoryFilter(cat.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 border ${
                categoryFilter === cat.key
                  ? "bg-[#14171F] text-white border-[#14171F]"
                  : "bg-white text-[#475063] hover:text-[#14171F] border-[#D5D0BC]"
              }`}
            >
              <span>{cat.label}</span>
              <span className={`text-[10px] font-mono tabular-nums px-1.5 rounded ${categoryFilter === cat.key ? "bg-white/20 text-white" : "bg-[#EFECE4] text-[#475063]"}`}>
                {cat.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-6">
        {filteredSessionsData.length > 0 && (
          <Suspense fallback={
            <div className="h-64 flex items-center justify-center bg-white rounded-2xl border border-[#E2DEC9] p-8 text-[#6E7687]">
              <Loader2 className="w-6 h-6 text-[#3730A3] animate-spin mr-2" /> Cargando estadísticas...
            </div>
          }>
            <SkillsRadar sessions={filteredSessionsData.map(s => ({...s, criteria: s.criteriaWithGrades}))} />
          </Suspense>
        )}

        {academicSubView === "table" ? (
          /* Consolidated Student Grades Matrix Table */
          <div className="bg-white rounded-2xl border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-[#E2DEC9] bg-[#FBF9F5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-[#3730A3]" />
                  Sábana de Calificaciones del Alumno
                </h3>
                <p className="text-xs text-[#475063] font-medium mt-0.5">
                  Desglose exhaustivo de todas tus notas registradas, divididas entre clases y exámenes.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold tabular-nums text-[#14171F] bg-white px-3 py-1 rounded-lg border border-[#D5D0BC]">
                  Total: {allCriteria.filter(c => c.score !== null).length} / {allCriteria.length} evaluados
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-[#F6F5F0] text-[#475063] border-b border-[#E2DEC9]">
                    <th className="text-left px-6 py-3.5 font-bold text-[10px] uppercase tracking-wider">
                      Fecha / Sesión
                    </th>
                    <th className="text-center px-4 py-3.5 font-bold text-[10px] uppercase tracking-wider">
                      Cuatrimestre
                    </th>
                    <th className="text-left px-6 py-3.5 font-bold text-[10px] uppercase tracking-wider">
                      Evaluación
                    </th>
                    <th className="text-center px-6 py-3.5 font-bold text-[10px] uppercase tracking-wider">
                      Nota
                    </th>
                    <th className="text-center px-6 py-3.5 font-bold text-[10px] uppercase tracking-wider">
                      Máximo
                    </th>
                    <th className="text-center px-6 py-3.5 font-bold text-[10px] uppercase tracking-wider">
                      Rendimiento
                    </th>
                    <th className="text-right px-6 py-3.5 font-bold text-[10px] uppercase tracking-wider">
                      Estado
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2DEC9]/70">
                  {allCriteria
                    .filter(c => categoryFilter === "all" || c.type === categoryFilter)
                    .map(crit => {
                      const numScore = crit.score !== null ? Number(crit.score) : null;
                      const pct = numScore !== null && crit.max_score > 0 ? numScore / crit.max_score : 0;
                      return (
                        <tr key={crit.id} className="hover:bg-[#FBF9F5] transition-colors">
                          <td className="px-6 py-3.5 font-semibold text-[#14171F] whitespace-nowrap">
                            {format(new Date(crit.sessionDate + "T12:00:00"), "d 'de' MMMM", { locale: es })}
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            <span className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-md border ${
                              crit.cuatrimestre === 2 
                                ? "bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]" 
                                : "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                            }`}>
                              {crit.cuatrimestre}ºC
                            </span>
                          </td>
                          <td className="px-6 py-3.5">
                            <div className="flex items-center gap-2">
                              <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-md border shrink-0 ${crit.meta.badgeClass}`}>
                                {crit.meta.icon} {crit.meta.shortLabel}
                              </span>
                              <span className="font-['Bricolage_Grotesque'] font-bold text-[#14171F] text-sm">
                                {crit.cleanName}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-3.5 text-center">
                            {numScore !== null ? (
                              <span className={`font-mono font-bold tabular-nums text-lg ${
                                pct >= 0.7 ? "text-[#059669]" : pct >= 0.4 ? "text-[#D97706]" : "text-[#DC2626]"
                              }`}>
                                {crit.score}
                              </span>
                            ) : (
                              <span className="text-[#D5D0BC] font-mono text-sm">—</span>
                            )}
                          </td>
                          <td className="px-6 py-3.5 text-center font-mono font-semibold tabular-nums text-[#6E7687]">
                            {crit.max_score}
                          </td>
                          <td className="px-6 py-3.5 text-center">
                            {numScore !== null ? (
                              <span className="text-xs font-mono font-bold tabular-nums text-[#14171F] bg-[#EFECE4] px-2 py-0.5 rounded-md border border-[#D5D0BC]">
                                {Math.round(pct * 100)}%
                              </span>
                            ) : (
                              <span className="text-[#D5D0BC]">—</span>
                            )}
                          </td>
                          <td className="px-6 py-3.5 text-right">
                            <span className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-lg border ${
                              numScore === null
                                ? "bg-[#F6F5F0] text-[#6E7687] border-[#E2DEC9]"
                                : pct >= 0.7
                                ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                                : pct >= 0.4
                                ? "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]"
                                : "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]"
                            }`}>
                              {numScore === null ? "Pendiente" : pct >= 0.7 ? "Excelente" : pct >= 0.4 ? "Regular" : "A Reforzar"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          /* Session by Session Cards with Clean Names & Badges */
          filteredSessionsData.map(session => {
            const sessionGami = myGami?.sessionScores?.find(s => s.id === session.id);
            const visibleCrits = session.criteriaWithGrades.filter(
              crit => categoryFilter === "all" || crit.type === categoryFilter
            );
            if (visibleCrits.length === 0 && categoryFilter !== "all") return null;

            return (
              <div key={session.id} className={`bg-white rounded-2xl border shadow-[0_2px_6px_rgba(20,23,31,0.04)] overflow-hidden ${sessionGami?.died ? 'border-[#FECACA]' : 'border-[#E2DEC9]'}`}>
                <div className={`border-b border-[#E2DEC9] px-5 sm:px-6 py-4 sm:py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${sessionGami?.died ? 'bg-[#FEF2F2]' : 'bg-[#FBF9F5]'}`}>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <p className="text-[10px] font-bold text-[#3730A3] uppercase tracking-widest">Registro de Sesión</p>
                      <span className={`text-[9px] font-mono font-bold uppercase px-2 py-0.5 rounded-md border ${
                        (session.cuatrimestre || (new Date(session.date).getMonth() >= 6 ? 2 : 1)) === 2 
                          ? "bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]" 
                          : "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                      }`}>
                        {(session.cuatrimestre || (new Date(session.date).getMonth() >= 6 ? 2 : 1))}º Cuatrimestre
                      </span>
                    </div>
                    <h3 className="capitalize text-lg sm:text-xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight">
                      {format(new Date(session.date + 'T12:00:00'), "EEEE d 'de' MMMM", { locale: es })}
                    </h3>
                  </div>
                  {sessionGami && (
                    <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-bold tabular-nums uppercase border ${sessionGami.hpChange > 0 ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]" : "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]"}`}>
                       <Heart className={`w-3.5 h-3.5 ${sessionGami.hpChange > 0 ? 'fill-[#059669]' : 'fill-[#DC2626]'}`} />
                       {sessionGami.hpChange > 0 ? '+' : ''}{sessionGami.hpChange} HP
                    </div>
                  )}
                </div>
                <div className="p-0 overflow-x-auto">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="bg-[#F6F5F0] border-b border-[#E2DEC9]">
                        <th className="text-left px-5 sm:px-6 py-3 font-bold text-[10px] uppercase tracking-widest text-[#6E7687]">Criterio / Evaluación</th>
                        <th className="text-center px-5 py-3 font-bold text-[10px] uppercase tracking-widest text-[#6E7687]">Nota</th>
                        <th className="text-right px-5 sm:px-6 py-3 font-bold text-[10px] uppercase tracking-widest text-[#6E7687]">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2DEC9]/70">
                      {visibleCrits.map(crit => (
                        <tr key={crit.id} className="hover:bg-[#FBF9F5]">
                          <td className="px-5 sm:px-6 py-4 font-bold text-[#14171F]">
                            <div className="flex items-center gap-2">
                              <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-md border shrink-0 ${crit.meta.badgeClass}`}>
                                {crit.meta.icon} {crit.meta.shortLabel}
                              </span>
                              <span className="text-[#14171F] font-['Bricolage_Grotesque'] font-bold text-sm">{crit.cleanName}</span>
                            </div>
                          </td>
                          <td className="px-5 py-4 text-center font-mono font-bold tabular-nums text-lg text-[#14171F]">
                            {crit.score !== null ? crit.score : '--'} <span className="text-xs text-[#6E7687]">/ {crit.max_score}</span>
                          </td>
                          <td className="px-5 sm:px-6 py-4 text-right">
                             <span className={`text-[10px] font-bold uppercase px-2.5 py-1 rounded-lg border ${crit.score !== null ? 'bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]' : 'bg-[#F6F5F0] text-[#6E7687] border-[#E2DEC9]'}`}>
                              {crit.score !== null ? 'Evaluado' : 'Pendiente'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })
        )}
      </div>
      </>
      )}
    </div>
  );
}
