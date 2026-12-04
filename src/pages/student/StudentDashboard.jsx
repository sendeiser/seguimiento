import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { Link } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import {
  BookOpen,
  TrendingUp,
  Award,
  Flame,
  Coins,
  ShoppingBag,
  Trophy,
  Star,
  Shield,
  ArrowRight,
  Lock,
  CheckCircle2,
  Flag,
  Crown,
  Heart,
  Sparkles
} from "lucide-react";
import { calculateGamification, RANKS, BADGE_DEFS } from "../../lib/gamificationEngine";

export default function StudentDashboard() {
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [gamificationData, setGamificationData] = useState(null);

  useEffect(() => {
    fetchClasses();
  }, []);

  const fetchClasses = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from("class_students")
      .select(`
        classes (
          id,
          name,
          profiles!classes_teacher_id_fkey (full_name)
        )
      `)
      .eq("student_id", user.id);

    if (data) {
      const userClasses = data.map(item => item.classes);
      setClasses(userClasses);
      
      if (userClasses.length > 0) {
        const classIds = userClasses.map(c => c.id);
        
        // Fetch sessions, grades, attendance, AND purchases
        const [
          { data: sData },
          { data: gData },
          { data: aData },
          { data: pData },
          { data: pokemonData }
        ] = await Promise.all([
          supabase.from("sessions").select("id, date, session_criteria(id, name, max_score)").in("class_id", classIds),
          supabase.from("grades").select("criteria_id, score").eq("student_id", user.id),
          supabase.from("attendance").select("session_id, is_present").eq("student_id", user.id),
          supabase.from("student_purchases").select("*, rewards(cost_coins)").eq("student_id", user.id).neq("status", "cancelled"),
          supabase.from("student_pokemon_store").select("cost_coins").eq("student_id", user.id)
        ]);

        const gradesMap = gData?.reduce((acc, curr) => { acc[curr.criteria_id] = curr.score; return acc; }, {}) || {};
        const attMap = aData?.reduce((acc, curr) => { acc[curr.session_id] = curr.is_present; return acc; }, {}) || {};
        const spentOnPokemon = (pokemonData || []).reduce((acc, curr) => acc + (curr.cost_coins || 0), 0);
        const spentCoins = (pData?.reduce((acc, curr) => acc + (curr.rewards?.cost_coins || 0), 0) || 0) + spentOnPokemon;

        const enhancedSessions = sData?.map(sess => ({
          ...sess,
          criteria: sess.session_criteria || []
        })) || [];

        const globalGami = calculateGamification(enhancedSessions, gradesMap, attMap, spentCoins);
        setGamificationData(globalGami);
      }
    }
    setLoading(false);
  };

  if (loading) return (
    <div className="flex items-center justify-center min-h-[400px]">
      <div className="animate-spin rounded-full h-8 w-8 border-2 border-[#3730A3] border-t-transparent" />
    </div>
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-[-0.025em] leading-tight">Mi Progreso Notyx</h1>
          <p className="text-[#475063] mt-1 font-medium text-sm sm:text-base">Tu desempeño escolar y logros en un solo lugar.</p>
        </div>
        <div className="flex items-center gap-2.5">
           <Link to="/ranking">
             <Button
               variant="outline"
               className="rounded-xl h-10 px-4 bg-white border border-[#E2DEC9] gap-2 font-semibold text-xs text-[#14171F] hover:bg-[#FBF9F5] active:scale-[0.98] transition-[background-color,border-color,transform] duration-150 cursor-pointer"
             >
               <Trophy className="w-4 h-4 text-[#D97706]" /> Ranking
             </Button>
           </Link>
           <Link to="/shop">
             <Button className="rounded-xl h-10 px-4 gap-2 font-semibold text-xs bg-[#3730A3] hover:bg-[#2A2380] text-white shadow-[0_1px_2px_rgba(55,48,163,0.2)] active:scale-[0.98] transition-[background-color,transform] duration-150 cursor-pointer">
               <ShoppingBag className="w-4 h-4" /> Tienda
             </Button>
           </Link>
        </div>
      </div>

      {/* Global Gamification Card */}
      {gamificationData && (
         <div className="rounded-2xl bg-white text-[#14171F] p-6 sm:p-8 border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] min-w-0">
            <div className="flex flex-col lg:flex-row items-center gap-7 lg:gap-10">
               <div className="shrink-0 relative">
                  <div className="w-32 h-32 rounded-2xl border border-[#C7D2FE] flex flex-col items-center justify-center font-bold bg-[#EEF2FF]">
                    <Trophy className="w-11 h-11 mb-1.5 text-[#3730A3]" />
                    <span className="text-[10px] font-bold text-[#475063] uppercase tracking-wider leading-none">Rango</span>
                    <span className="text-base font-['Bricolage_Grotesque'] font-extrabold tracking-tight mt-1 text-[#1E1B4B]">{gamificationData.rank.name}</span>
                  </div>
                  <div className="absolute -bottom-2.5 -right-2.5 w-11 h-11 bg-[#14171F] text-white rounded-xl flex items-center justify-center font-mono font-bold tabular-nums text-base border-2 border-white shadow-sm">
                    {gamificationData.currentLevel}
                  </div>
               </div>
               
               <div className="flex-1 w-full space-y-5">
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 text-center md:text-left">
                    <div>
                      <h2 className="text-2xl sm:text-3xl font-['Bricolage_Grotesque'] font-extrabold tracking-tight mb-1 text-[#14171F]">
                        Nivel Global <span className="font-mono tabular-nums">{gamificationData.currentLevel}</span>
                      </h2>
                      <p className="text-[#475063] font-medium text-xs">
                        Poder Total: <span className="font-mono font-bold tabular-nums text-[#3730A3]">{gamificationData.currentXP} XP</span> acumulados
                      </p>
                    </div>
                    <div className="bg-[#FFFBEB] border border-[#FDE68A] px-4 py-2.5 rounded-xl">
                       <span className="text-[10px] font-bold text-[#92400E] uppercase tracking-wider block mb-0.5">Notyx Coins</span>
                       <span className="text-xl font-mono font-bold tabular-nums text-[#92400E] flex items-center justify-center md:justify-start gap-2">
                         <Coins className="w-4 h-4 text-[#D97706]" /> {gamificationData.notyxCoins}
                       </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                     <div className="flex justify-between text-xs font-medium text-[#475063]">
                       <span>Siguiente Nivel</span>
                       <span className="text-[#3730A3] font-mono font-bold tabular-nums">{gamificationData.currentLevelXP} / {gamificationData.nextLevelXP} XP</span>
                     </div>
                     <div className="xp-bar h-3">
                       <div 
                         className="xp-bar-fill transition-[width] duration-700" 
                         style={{ width: `${(gamificationData.currentLevelXP / gamificationData.nextLevelXP) * 100}%` }}
                       />
                     </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 pt-4 border-t border-[#E2DEC9]">
                     <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-center text-[#D97706]">
                           <Flame className="w-5 h-5" />
                        </div>
                        <div>
                           <span className="text-lg font-mono font-bold tabular-nums block leading-none text-[#14171F]">{gamificationData.maxStreak}</span>
                           <span className="text-xs text-[#6E7687] font-medium">Racha Máxima</span>
                        </div>
                     </div>
                     <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] flex items-center justify-center text-[#3730A3]">
                           <Award className="w-5 h-5" />
                        </div>
                        <div>
                           <span className="text-lg font-mono font-bold tabular-nums block leading-none text-[#14171F]">{gamificationData.unlockedBadges.filter(b => b.unlocked).length}</span>
                           <span className="text-xs text-[#6E7687] font-medium">Medallas</span>
                        </div>
                     </div>
                     <div className="hidden md:flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-center text-[#059669]">
                           <Shield className="w-5 h-5" />
                        </div>
                        <div>
                           <span className="text-lg font-mono font-bold tabular-nums block leading-none text-[#14171F]">{gamificationData.hp}%</span>
                           <span className="text-xs text-[#6E7687] font-medium">Vitalidad</span>
                        </div>
                     </div>
                  </div>
               </div>
            </div>
         </div>
      )}

      {/* Classes Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xl sm:text-2xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight">Mis Materias</h3>
          <span className="text-[#6E7687] font-mono font-semibold text-xs tabular-nums">{classes.length} Clases Activas</span>
        </div>

        {classes.length === 0 ? (
          <div className="bg-white rounded-2xl py-16 text-center border-2 border-dashed border-[#D5D0BC]">
            <BookOpen className="w-11 h-11 mx-auto mb-3 text-[#D5D0BC]" />
            <h3 className="text-base font-['Bricolage_Grotesque'] font-bold text-[#14171F]">No estás inscripto en ninguna clase</h3>
            <p className="text-[#6E7687] text-sm mt-1">Espera a que un docente te agregue para comenzar tu aventura.</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {classes.map((c) => (
              <Link key={c.id} to={`/student/class/${c.id}`} className="group block">
                <div className="bg-white rounded-2xl p-5 sm:p-6 h-full border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] transition-[border-color,box-shadow,transform] duration-200 hover:border-[#3730A3] hover:shadow-[0_6px_16px_rgba(20,23,31,0.07)] hover:-translate-y-0.5 flex flex-col justify-between">
                  <div>
                    <div className="bg-[#EEF2FF] border border-[#C7D2FE] text-[#3730A3] w-11 h-11 rounded-xl flex items-center justify-center mb-4 group-hover:bg-[#3730A3] group-hover:text-white transition-colors duration-200">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <h3 className="text-lg font-['Bricolage_Grotesque'] font-bold text-[#14171F] leading-snug mb-1 group-hover:text-[#3730A3] transition-colors tracking-tight">{c.name}</h3>
                    <p className="text-[#6E7687] font-medium text-xs mb-5">Docente: {c.profiles?.full_name}</p>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-[#E2DEC9]">
                     <span className="text-[11px] font-semibold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] px-2.5 py-0.5 rounded-full">En Curso</span>
                     <div className="w-8 h-8 rounded-lg bg-[#14171F] text-white flex items-center justify-center group-hover:bg-[#3730A3] transition-colors">
                        <ArrowRight className="w-4 h-4" />
                     </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Logros Detallados */}
      {gamificationData && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xl sm:text-2xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight flex items-center gap-2.5">
              <Award className="w-5 h-5 text-[#D97706]" /> Mis Logros
            </h3>
            <span className="text-[#6E7687] font-mono font-semibold text-xs tabular-nums">
              {gamificationData.unlockedBadges.filter(b => b.unlocked).length} / {Object.keys(BADGE_DEFS).length} Desbloqueados
            </span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Object.keys(BADGE_DEFS).map((key) => {
              const badge = BADGE_DEFS[key];
              const isUnlocked = gamificationData.unlockedBadges?.find(b => b.id === key)?.unlocked;
              const BadgeIcon = { Star, Flame, Crown, TrendingUp, Heart, Sparkles, Flag, Shield }[badge.icon] || Star;

              return (
                <div 
                  key={key}
                  className={`relative p-4 sm:p-5 rounded-2xl border transition-[opacity,border-color] duration-200 ${
                    isUnlocked 
                      ? 'bg-[#FFFBEB] border-[#FDE68A]' 
                      : 'bg-[#F6F5F0] border-[#E2DEC9] opacity-60'
                  }`}
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${
                    isUnlocked ? 'bg-[#D97706] text-white' : 'bg-[#EFECE4] text-[#6E7687]'
                  }`}>
                    {isUnlocked ? <BadgeIcon className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                  </div>
                  <h4 className={`font-['Bricolage_Grotesque'] font-bold text-sm mb-1 leading-snug ${isUnlocked ? 'text-[#92400E]' : 'text-[#475063]'}`}>
                    {badge.label}
                  </h4>
                  <p className={`text-xs font-normal leading-relaxed ${isUnlocked ? 'text-[#B45309]' : 'text-[#6E7687]'}`}>
                    {badge.req}
                  </p>
                  {isUnlocked && (
                    <div className="absolute top-3.5 right-3.5">
                      <CheckCircle2 className="w-4 h-4 text-[#059669]" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}