import { useMemo } from "react";
import {
  Gamepad2,
  Trophy,
  Zap,
  Puzzle,
  Brain,
  Binary,
  Swords,
  BarChart3,
} from "lucide-react";

export default function ClassArenaTab({
  students,
  arenaProgress,
  classDuels,
  getStudentName,
}) {
  const {
    mathLeader,
    memoryLeader,
    sudokuLeader,
    pyramidLeader,
    totalAttempts,
    totalCoinsWagered,
  } = useMemo(() => {
    const getGameLeader = (gameName) => {
      const filtered = arenaProgress.filter(
        (p) => p.game_name === gameName && (p.high_score || 0) > 0
      );
      if (!filtered.length) return null;
      const sorted = [...filtered].sort((a, b) => (b.high_score || 0) - (a.high_score || 0));
      const top = sorted[0];
      const student = students.find((s) => s.id === top.class_student_id);
      return {
        studentName: student ? getStudentName(student) : "Estudiante",
        score: top.high_score,
        difficulty: top.difficulty,
      };
    };

    const math = getGameLeader("Math Blitz");
    const memory = getGameLeader("Memory Match");
    const sudoku = getGameLeader("Sudoku");
    const pyramid = getGameLeader("Pyramid");

    const attempts = arenaProgress.reduce((acc, p) => acc + (p.total_games_played || 0), 0);
    const wagered = classDuels.reduce((acc, d) => acc + ((d.wager_coins || 0) * 2), 0);

    return {
      mathLeader: math,
      memoryLeader: memory,
      sudokuLeader: sudoku,
      pyramidLeader: pyramid,
      totalAttempts: attempts,
      totalCoinsWagered: wagered,
    };
  }, [arenaProgress, classDuels, students, getStudentName]);

  return (
    <div className="space-y-6 animate-in slide-up">
      {/* Header Banner */}
      <div className="bg-[#14171F] rounded-2xl p-6 sm:p-7 text-white border border-[#2A2E3D] shadow-[0_2px_8px_rgba(20,23,31,0.12)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="bg-[#3730A3] p-4 rounded-xl border border-[#4F46E5] shrink-0">
              <Gamepad2 className="w-8 h-8 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#C7D2FE] bg-white/10 px-2.5 py-0.5 rounded-full">
                  Torneo &amp; Arena
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-['Bricolage_Grotesque'] font-extrabold tracking-tight leading-none mb-1.5">
                Desempeño en la Arena
              </h2>
              <p className="text-[#A8B0C2] font-medium text-xs sm:text-sm">
                Supervisión en vivo de récords, monarcas de clase y duelos 1v1 con monedas
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-white/10 px-4 py-2.5 rounded-xl border border-white/10 text-center min-w-[96px]">
              <span className="text-[10px] text-[#C7D2FE] font-bold uppercase tracking-wider block">Partidas</span>
              <span className="text-xl font-mono font-bold tabular-nums text-white">{totalAttempts}</span>
            </div>
            <div className="bg-white/10 px-4 py-2.5 rounded-xl border border-white/10 text-center min-w-[96px]">
              <span className="text-[10px] text-[#FDE68A] font-bold uppercase tracking-wider block">Duelos 1v1</span>
              <span className="text-xl font-mono font-bold tabular-nums text-[#FDE68A]">{classDuels.length}</span>
            </div>
            <div className="bg-white/10 px-4 py-2.5 rounded-xl border border-white/10 text-center min-w-[110px]">
              <span className="text-[10px] text-[#A7F3D0] font-bold uppercase tracking-wider block">En Juego</span>
              <span className="text-xl font-mono font-bold tabular-nums text-[#34D399]">{totalCoinsWagered}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4 REYES DE LA ARENA (CHAMPIONS BENTO) */}
      <div>
        <div className="flex items-center justify-between mb-3.5 px-1">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#D97706]" />
            <h3 className="text-lg font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight">Monarcas Actuales de la Clase</h3>
          </div>
          <span className="text-xs font-medium text-[#6E7687]">Récords más altos registrados</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Math Blitz */}
          <div className="bg-white rounded-2xl p-5 border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] hover:border-[#F59E0B] transition-colors">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-[#FFFBEB] text-[#D97706] border border-[#FDE68A] flex items-center justify-center">
                <Zap className="w-5 h-5" />
              </div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-0.5 rounded-full">
                Math Blitz
              </span>
            </div>
            {mathLeader ? (
              <div>
                <p className="text-[10px] font-bold text-[#6E7687] uppercase tracking-wider">Rey del Cálculo</p>
                <h4 className="text-base font-['Bricolage_Grotesque'] font-bold text-[#14171F] truncate">{mathLeader.studentName}</h4>
                <div className="flex items-baseline gap-1.5 mt-2">
                  <span className="text-2xl font-mono font-bold tabular-nums text-[#D97706]">{mathLeader.score}</span>
                  <span className="text-xs font-mono text-[#6E7687]">pts</span>
                </div>
              </div>
            ) : (
              <div className="py-2">
                <p className="text-xs font-semibold text-[#6E7687]">Aún sin rey coronado</p>
                <p className="text-xs text-[#9CA3AF] italic mt-1">Nadie jugó este minijuego</p>
              </div>
            )}
          </div>

          {/* Memory Match */}
          <div className="bg-white rounded-2xl p-5 border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] hover:border-[#3730A3] transition-colors">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE] flex items-center justify-center">
                <Puzzle className="w-5 h-5" />
              </div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#3730A3] bg-[#EEF2FF] border border-[#C7D2FE] px-2.5 py-0.5 rounded-full">
                Memory
              </span>
            </div>
            {memoryLeader ? (
              <div>
                <p className="text-[10px] font-bold text-[#6E7687] uppercase tracking-wider">Mente Fotográfica</p>
                <h4 className="text-base font-['Bricolage_Grotesque'] font-bold text-[#14171F] truncate">{memoryLeader.studentName}</h4>
                <div className="flex items-baseline gap-1.5 mt-2">
                  <span className="text-2xl font-mono font-bold tabular-nums text-[#3730A3]">{memoryLeader.score}</span>
                  <span className="text-xs font-mono text-[#6E7687]">pts</span>
                </div>
              </div>
            ) : (
              <div className="py-2">
                <p className="text-xs font-semibold text-[#6E7687]">Aún sin rey coronado</p>
                <p className="text-xs text-[#9CA3AF] italic mt-1">Nadie jugó este minijuego</p>
              </div>
            )}
          </div>

          {/* Sudoku */}
          <div className="bg-white rounded-2xl p-5 border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] hover:border-[#14171F] transition-colors">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-[#EFECE4] text-[#14171F] border border-[#D5D0BC] flex items-center justify-center">
                <Brain className="w-5 h-5" />
              </div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#14171F] bg-[#EFECE4] border border-[#D5D0BC] px-2.5 py-0.5 rounded-full">
                Sudoku
              </span>
            </div>
            {sudokuLeader ? (
              <div>
                <p className="text-[10px] font-bold text-[#6E7687] uppercase tracking-wider">Gran Estratega</p>
                <h4 className="text-base font-['Bricolage_Grotesque'] font-bold text-[#14171F] truncate">{sudokuLeader.studentName}</h4>
                <div className="flex items-baseline gap-1.5 mt-2">
                  <span className="text-2xl font-mono font-bold tabular-nums text-[#14171F]">{sudokuLeader.score}</span>
                  <span className="text-xs font-mono text-[#6E7687]">pts</span>
                </div>
              </div>
            ) : (
              <div className="py-2">
                <p className="text-xs font-semibold text-[#6E7687]">Aún sin rey coronado</p>
                <p className="text-xs text-[#9CA3AF] italic mt-1">Nadie jugó este minijuego</p>
              </div>
            )}
          </div>

          {/* Pyramid */}
          <div className="bg-white rounded-2xl p-5 border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] hover:border-[#059669] transition-colors">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0] flex items-center justify-center">
                <Binary className="w-5 h-5" />
              </div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] px-2.5 py-0.5 rounded-full">
                Pyramid
              </span>
            </div>
            {pyramidLeader ? (
              <div>
                <p className="text-[10px] font-bold text-[#6E7687] uppercase tracking-wider">Cúspide Aritmética</p>
                <h4 className="text-base font-['Bricolage_Grotesque'] font-bold text-[#14171F] truncate">{pyramidLeader.studentName}</h4>
                <div className="flex items-baseline gap-1.5 mt-2">
                  <span className="text-2xl font-mono font-bold tabular-nums text-[#059669]">{pyramidLeader.score}</span>
                  <span className="text-xs font-mono text-[#6E7687]">pts</span>
                </div>
              </div>
            ) : (
              <div className="py-2">
                <p className="text-xs font-semibold text-[#6E7687]">Aún sin rey coronado</p>
                <p className="text-xs text-[#9CA3AF] italic mt-1">Nadie jugó este minijuego</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 1V1 DUELS SECTION */}
      <div className="bg-white rounded-2xl border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] overflow-hidden p-5 sm:p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FFFBEB] text-[#D97706] border border-[#FDE68A] flex items-center justify-center">
              <Swords className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-['Bricolage_Grotesque'] font-extrabold text-[#14171F]">Duelos 1v1 Disputados en la Clase</h3>
              <p className="text-xs text-[#475063] font-medium">Batallas cara a cara con apuestas de Notyx Coins</p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-lg bg-[#EFECE4] border border-[#D5D0BC] text-[#14171F] text-xs font-mono font-bold tabular-nums">
            {classDuels.length} {classDuels.length === 1 ? "Duelo" : "Duelos"}
          </span>
        </div>

        {classDuels.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-[#FBF9F5] border-b border-[#E2DEC9] text-[10px] font-bold uppercase tracking-widest text-[#6E7687]">
                  <th className="px-5 py-3.5">Enfrentamiento</th>
                  <th className="px-5 py-3.5">Juego &amp; Dificultad</th>
                  <th className="px-5 py-3.5 text-center">Puntajes</th>
                  <th className="px-5 py-3.5 text-center">Apuesta</th>
                  <th className="px-5 py-3.5 text-center">Estado / Ganador</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2DEC9]/70 text-sm">
                {classDuels.map((duel) => {
                  const challengerSt = students.find((s) => s.id === duel.challenger_cs_id);
                  const challengedSt = students.find((s) => s.id === duel.challenged_cs_id);
                  const challengerName = challengerSt
                    ? getStudentName(challengerSt)
                    : duel.challenger?.student_name || "Retador";
                  const challengedName = challengedSt
                    ? getStudentName(challengedSt)
                    : duel.challenged?.student_name || "Rival";

                  let winnerName = null;
                  if (duel.status === "completed") {
                    if (duel.winner_cs_id === duel.challenger_cs_id) winnerName = challengerName;
                    else if (duel.winner_cs_id === duel.challenged_cs_id) winnerName = challengedName;
                    else winnerName = "Empate";
                  }

                  return (
                    <tr key={duel.id} className="hover:bg-[#FBF9F5] transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#14171F]">{challengerName}</span>
                          <span className="text-[10px] font-mono font-bold text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] px-1.5 py-0.5 rounded">
                            VS
                          </span>
                          <span className="font-semibold text-[#14171F]">{challengedName}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#14171F]">{duel.game_name}</span>
                          <span className="text-[10px] uppercase font-mono font-bold text-[#475063] bg-[#EFECE4] border border-[#D5D0BC] px-2 py-0.5 rounded">
                            {duel.difficulty}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <div className="inline-flex items-center gap-2 font-mono font-bold tabular-nums text-xs bg-[#F6F5F0] border border-[#E2DEC9] px-3 py-1 rounded-lg">
                          <span
                            className={
                              duel.winner_cs_id === duel.challenger_cs_id
                                ? "text-[#059669]"
                                : "text-[#475063]"
                            }
                          >
                            {duel.challenger_score !== null && duel.challenger_score !== undefined
                              ? duel.challenger_score
                              : "-"}
                          </span>
                          <span className="text-[#9CA3AF]">:</span>
                          <span
                            className={
                              duel.winner_cs_id === duel.challenged_cs_id
                                ? "text-[#059669]"
                                : "text-[#475063]"
                            }
                          >
                            {duel.challenged_score !== null && duel.challenged_score !== undefined
                              ? duel.challenged_score
                              : "-"}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <span className="font-mono font-bold tabular-nums text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-1 rounded-lg text-xs">
                          🪙 {duel.wager_coins || 0}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        {duel.status === "completed" ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                            🏆 {winnerName}
                          </span>
                        ) : duel.status === "pending" ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE]">
                            ⏳ Esperando rival
                          </span>
                        ) : duel.status === "pending_challenger" ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                            ⚔️ Retador jugando
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#EFECE4] text-[#475063]">
                            {duel.status}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-10 text-center">
            <Swords className="w-10 h-10 text-[#D5D0BC] mx-auto mb-3" />
            <p className="text-[#475063] font-bold text-xs uppercase tracking-widest">
              Aún no se han disputado duelos 1v1 en esta clase
            </p>
            <p className="text-[#6E7687] text-xs mt-1">
              Los estudiantes pueden retarse entre sí apostando Notyx Coins desde su panel.
            </p>
          </div>
        )}
      </div>

      {/* DETAILED SOLO RECORDS TABLE */}
      <div className="bg-white rounded-2xl border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-[#E2DEC9] bg-[#FBF9F5] flex items-center justify-between">
          <div>
            <h3 className="text-lg font-['Bricolage_Grotesque'] font-extrabold text-[#14171F]">Registro General de Puntajes</h3>
            <p className="text-xs text-[#475063] font-medium">Historial de récords en modo práctica y clasificatoria</p>
          </div>
          <span className="px-3 py-1 rounded-lg bg-white border border-[#D5D0BC] text-[#14171F] text-xs font-mono font-bold tabular-nums">
            {arenaProgress.length} Registros
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-[#F6F5F0] border-b border-[#E2DEC9]">
                <th className="px-6 py-3.5 font-bold text-[10px] uppercase tracking-widest text-[#6E7687]">Estudiante</th>
                <th className="px-6 py-3.5 font-bold text-[10px] uppercase tracking-widest text-[#6E7687]">Juego</th>
                <th className="px-6 py-3.5 font-bold text-[10px] uppercase tracking-widest text-[#6E7687]">Dificultad</th>
                <th className="px-6 py-3.5 font-bold text-[10px] uppercase tracking-widest text-[#6E7687]">Máximo Récord</th>
                <th className="px-6 py-3.5 font-bold text-[10px] uppercase tracking-widest text-[#6E7687]">Intentos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DEC9]/70">
              {arenaProgress.length > 0 ? (
                arenaProgress.map((p) => {
                  const student = students.find((s) => s.id === p.class_student_id);
                  return (
                    <tr key={p.id} className="hover:bg-[#FBF9F5] transition-colors">
                      <td className="px-6 py-4">
                        <span className="font-semibold text-[#14171F]">
                          {student ? getStudentName(student) : "Estudiante Desconocido"}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          {p.game_name === "Memory Match" && <Puzzle className="w-4 h-4 text-[#3730A3]" />}
                          {p.game_name === "Sudoku" && <Brain className="w-4 h-4 text-[#14171F]" />}
                          {p.game_name === "Pyramid" && <Binary className="w-4 h-4 text-[#059669]" />}
                          {p.game_name === "Math Blitz" && <Zap className="w-4 h-4 text-[#D97706]" />}
                          <span className="font-semibold text-[#475063] text-sm">{p.game_name}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider border ${
                            p.difficulty === "easy"
                              ? "bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]"
                              : p.difficulty === "medium"
                              ? "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]"
                              : "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]"
                          }`}
                        >
                          {p.difficulty === "easy"
                            ? "Principiante"
                            : p.difficulty === "medium"
                            ? "Caballero"
                            : "Leyenda"}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <BarChart3 className="w-4 h-4 text-[#9CA3AF]" />
                          <span className="font-mono font-bold tabular-nums text-[#14171F]">{p.high_score}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-[#475063] font-mono font-bold tabular-nums">{p.total_games_played}</span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="5" className="px-6 py-16 text-center">
                    <div className="max-w-xs mx-auto">
                      <Gamepad2 className="w-10 h-10 text-[#D5D0BC] mx-auto mb-3" />
                      <p className="text-[#6E7687] font-bold uppercase text-[10px] tracking-widest">
                        Aún no hay registros de juegos en esta clase
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
