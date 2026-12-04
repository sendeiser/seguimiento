import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { Card, CardContent } from "../../components/ui/card";
import { Search, Trophy, Medal, Star } from "lucide-react";
import { calculateGamification } from "../../lib/gamificationEngine";

export default function GlobalRanking() {
  const [ranking, setRanking] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    fetchGlobalRanking();
  }, []);

  const fetchGlobalRanking = async () => {
    setLoading(true);
    try {
      const [
        { data: allClassStudents },
        { data: allSessions },
        { data: allCriteria },
        { data: allGrades },
        { data: allAttendance },
        { data: allPurchases }
      ] = await Promise.all([
        supabase.from("class_students").select("id, student_id, student_name, class_id, profiles(full_name)"),
        supabase.from("sessions").select("id, class_id, date"),
        supabase.from("session_criteria").select("id, session_id, name, max_score"),
        supabase.from("grades").select("class_student_id, criteria_id, score"),
        supabase.from("attendance").select("class_student_id, session_id, is_present"),
        supabase.from("student_purchases").select("class_student_id, student_id, rewards(cost_coins)").neq("status", "cancelled")
      ]);

      if (allClassStudents) {
        // Prepare criteria lookup
        const criteriaBySession = (allCriteria || []).reduce((acc, c) => {
          if (!acc[c.session_id]) acc[c.session_id] = [];
          acc[c.session_id].push(c);
          return acc;
        }, {});

        // Prepare sessions lookup
        const sessionsByClass = (allSessions || []).reduce((acc, s) => {
          if (!acc[s.class_id]) acc[s.class_id] = [];
          acc[s.class_id].push({
            ...s,
            criteria: criteriaBySession[s.id] || []
          });
          return acc;
        }, {});

        // Prepare grades and attendance lookup
        const gradesByStudent = (allGrades || []).reduce((acc, g) => {
          if (!acc[g.class_student_id]) acc[g.class_student_id] = {};
          acc[g.class_student_id][g.criteria_id] = g.score;
          return acc;
        }, {});

        const attByStudent = (allAttendance || []).reduce((acc, a) => {
          if (!acc[a.class_student_id]) acc[a.class_student_id] = {};
          acc[a.class_student_id][a.session_id] = a.is_present;
          return acc;
        }, {});

        const spentByStudent = (allPurchases || []).reduce((acc, p) => {
          const sid = p.class_student_id;
          if (sid) {
            acc[sid] = (acc[sid] || 0) + (p.rewards?.cost_coins || 0);
          }
          return acc;
        }, {});

        const globalStats = allClassStudents.map(cs => {
          const studentSessions = sessionsByClass[cs.class_id] || [];
          const studentGrades = gradesByStudent[cs.id] || {};
          const studentAtt = attByStudent[cs.id] || {};
          const spentCoins = spentByStudent[cs.id] || 0;

          const gami = calculateGamification(studentSessions, studentGrades, studentAtt, spentCoins);

          return {
            id: cs.id,
            name: cs.profiles?.full_name || cs.student_name || "Alumno",
            xp: gami.currentXP,
            level: gami.currentLevel,
            rank: gami.rank,
            coins: gami.notyxCoins
          };
        })
        .filter(st => st.xp > 0)
        .sort((a, b) => b.xp - a.xp);

        setRanking(globalStats);
      }
    } catch (err) {
      console.error("Error en ranking global:", err);
    }
    setLoading(false);
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
      <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      <p className="font-mono font-bold text-[#3730A3] uppercase tracking-widest text-xs">Calculando Ranking Mundial...</p>
    </div>
  );

  const filteredRanking = ranking.filter(st => st.name.toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-16">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div>
           <h1 className="text-3xl sm:text-4xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-[-0.025em]">Ranking Global Notyx</h1>
           <p className="text-[#475063] font-medium text-sm sm:text-base">Los mejores estudiantes de toda la plataforma.</p>
        </div>
        <div className="relative w-full md:w-80">
           <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6E7687]" />
           <input 
             type="text" 
             placeholder="Buscar leyenda..." 
             className="w-full bg-white border border-[#D5D0BC] rounded-xl py-3 pl-10 pr-4 text-sm font-medium text-[#14171F] placeholder-[#6E7687] focus:border-[#3730A3] focus:ring-2 focus:ring-[#3730A3]/15 outline-none transition-[border-color,box-shadow] duration-150"
             value={searchTerm}
             onChange={e => setSearchTerm(e.target.value)}
           />
        </div>
      </div>

      {/* Top 3 Podium */}
      {filteredRanking.length >= 3 && !searchTerm && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end pt-8 pb-2">
           {/* 2nd Place */}
           <div className="order-2 md:order-1 bg-white rounded-2xl p-6 sm:p-7 border border-[#D5D0BC] shadow-[0_2px_6px_rgba(20,23,31,0.04)] flex flex-col items-center text-center relative">
              <div className="absolute -top-5 bg-[#6E7687] text-white w-10 h-10 rounded-xl flex items-center justify-center font-mono font-bold text-base border-2 border-white shadow-sm">2</div>
              <div className="w-16 h-16 rounded-2xl bg-[#F6F5F0] border border-[#E2DEC9] flex items-center justify-center text-2xl mb-3.5">🥈</div>
              <h3 className="font-['Bricolage_Grotesque'] font-bold text-lg text-[#14171F] leading-none">{filteredRanking[1].name}</h3>
              <p className="text-[10px] font-mono font-bold text-[#6E7687] uppercase tracking-widest mt-2">{filteredRanking[1].rank.name}</p>
              <div className="mt-4 bg-[#F6F5F0] border border-[#E2DEC9] px-4 py-1.5 rounded-xl font-mono font-bold tabular-nums text-base text-[#14171F]">{filteredRanking[1].xp} XP</div>
           </div>
           {/* 1st Place */}
           <div className="order-1 md:order-2 bg-[#FFFBEB] rounded-2xl p-6 sm:p-8 shadow-[0_6px_18px_rgba(217,119,6,0.1)] flex flex-col items-center text-center relative md:scale-105 z-10 border-2 border-[#F59E0B] min-w-0">
               <div className="absolute -top-6 bg-[#D97706] text-white w-12 h-12 rounded-xl flex items-center justify-center font-mono font-bold text-xl border-2 border-white shadow-sm">1</div>
              <div className="w-20 h-20 rounded-2xl bg-[#FEF3C7] border border-[#FDE68A] flex items-center justify-center text-4xl mb-4">👑</div>
              <h3 className="font-['Bricolage_Grotesque'] font-extrabold text-xl text-[#14171F] leading-none">{filteredRanking[0].name}</h3>
              <p className="text-[10px] font-mono font-bold text-[#92400E] uppercase tracking-[0.2em] mt-2.5">{filteredRanking[0].rank.name}</p>
              <div className="mt-5 bg-white px-5 py-2.5 rounded-xl text-xl font-mono font-bold tabular-nums text-[#92400E] border border-[#FDE68A]">{filteredRanking[0].xp} XP</div>
           </div>
           {/* 3rd Place */}
           <div className="order-3 bg-[#FFF7ED] rounded-2xl p-6 sm:p-7 border border-[#FDBA74] shadow-[0_2px_6px_rgba(20,23,31,0.04)] flex flex-col items-center text-center relative">
              <div className="absolute -top-5 bg-[#B45309] text-white w-10 h-10 rounded-xl flex items-center justify-center font-mono font-bold text-base border-2 border-white shadow-sm">3</div>
              <div className="w-16 h-16 rounded-2xl bg-white border border-[#FED7AA] flex items-center justify-center text-2xl mb-3.5">🥉</div>
              <h3 className="font-['Bricolage_Grotesque'] font-bold text-lg text-[#14171F] leading-none">{filteredRanking[2].name}</h3>
              <p className="text-[10px] font-mono font-bold text-[#9A3412] uppercase tracking-widest mt-2">{filteredRanking[2].rank.name}</p>
              <div className="mt-4 bg-white border border-[#FED7AA] px-4 py-1.5 rounded-xl font-mono font-bold tabular-nums text-base text-[#9A3412]">{filteredRanking[2].xp} XP</div>
           </div>
        </div>
      )}

      {/* Full List */}
      <div className="bg-white rounded-2xl border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] overflow-hidden">
         <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
               <thead>
                  <tr className="bg-[#FBF9F5] border-b border-[#E2DEC9]">
                     <th className="px-6 py-4 font-bold text-[10px] uppercase tracking-widest text-[#6E7687]">Posición</th>
                     <th className="px-6 py-4 font-bold text-[10px] uppercase tracking-widest text-[#6E7687]">Estudiante</th>
                     <th className="px-6 py-4 font-bold text-[10px] uppercase tracking-widest text-[#6E7687]">Rango &amp; Nivel</th>
                     <th className="px-6 py-4 font-bold text-[10px] uppercase tracking-widest text-[#6E7687] text-right">Poder Total (XP)</th>
                  </tr>
               </thead>
               <tbody className="divide-y divide-[#E2DEC9]/70">
                  {filteredRanking.map((st, idx) => (
                     <tr key={st.id} className="hover:bg-[#FBF9F5] transition-colors">
                        <td className="px-6 py-4">
                           <span className={`w-8 h-8 rounded-lg flex items-center justify-center font-mono font-bold tabular-nums text-sm ${idx === 0 ? 'bg-[#D97706] text-white' : idx === 1 ? 'bg-[#6E7687] text-white' : idx === 2 ? 'bg-[#B45309] text-white' : 'bg-[#EFECE4] text-[#475063]'}`}>
                              {idx + 1}
                           </span>
                        </td>
                        <td className="px-6 py-4">
                           <div className="flex items-center gap-3.5">
                              <div className="w-9 h-9 rounded-xl bg-[#14171F] text-white flex items-center justify-center font-['Bricolage_Grotesque'] font-bold text-sm">
                                 {st.name[0]}
                              </div>
                              <span className="font-['Bricolage_Grotesque'] font-bold text-[#14171F] text-base">{st.name}</span>
                           </div>
                        </td>
                        <td className="px-6 py-4">
                           <div className="flex items-center gap-2.5">
                              <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-lg border border-[#E2DEC9] ${st.rank.bg} ${st.rank.color}`}>
                                 {st.rank.name}
                              </span>
                              <span className="text-xs font-mono font-semibold text-[#6E7687] tabular-nums">Nv {st.level}</span>
                           </div>
                        </td>
                        <td className="px-6 py-4 text-right font-mono tabular-nums">
                           <span className="text-lg font-bold text-[#14171F]">{st.xp}</span>
                           <span className="text-[10px] font-bold text-[#6E7687] uppercase tracking-widest ml-1.5">XP</span>
                        </td>
                     </tr>
                  ))}
               </tbody>
            </table>
            {filteredRanking.length === 0 && (
              <div className="p-16 text-center text-[#6E7687] font-medium italic">No hay suficientes datos para mostrar el ranking aún.</div>
            )}
         </div>
      </div>
    </div>
  );
}
