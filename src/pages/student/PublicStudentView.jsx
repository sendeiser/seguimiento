import { useEffect, useState, useRef } from "react";
import { supabase } from "../../lib/supabase";
import { useParams, useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { 
  GraduationCap, CheckCircle2, Clock, Award, TrendingUp, Star, 
  ShieldCheck, Trophy, Target, Sparkles, Flame, Crown, Flag, 
  Medal, Heart, ChevronLeft, XCircle, ShoppingBag, Coins as CoinsIcon, 
  Check, AlertCircle, ShoppingCart, Gamepad2, Play, RotateCcw, 
  Brain, Puzzle, Sparkle, Binary, Hash, Zap, Timer, BarChart3, Lock, Eye, Camera, Upload, History, BookOpen
} from "lucide-react";
import confetti from "canvas-confetti";
import { calculateGamification, BADGE_DEFS } from "../../lib/gamificationEngine";
import StudentCard from "../../components/gamification/StudentCard";
import SudokuGame from "../../components/games/SudokuGame";
import PyramidGame from "../../components/games/PyramidGame";
import MemoryGame from "../../components/games/MemoryGame";
import MathBlitzGame from "../../components/games/MathBlitzGame";
import PokemonStoreTab from "../../components/pokemon/PokemonStoreTab";
import PokedexTab from "../../components/pokemon/PokedexTab";
import { ShopCard } from "../../components/shop/ShopCards";
import { RewardIcon } from "../../lib/skinThemes";
import ArenaHub from "../../components/arena/ArenaHub";
import {
  fetchClassBazarSettings,
  resolveClassBazarCatalog,
  calculateClassSpentCoins,
} from "../../lib/classStoreSettings";
import {
  calculateCategoryAverages,
  formatAverageScore,
} from "../../lib/gradeCalculations";

export default function PublicStudentView() {
  const { token } = useParams();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("progress"); 
  const [purchasing, setPurchasing] = useState(null);
  const [showDniModal, setShowDniModal] = useState(false);
  const [dniInput, setDniInput] = useState("");
  const [selectedReward, setSelectedReward] = useState(null);
  const [dniError, setDniError] = useState("");
  const [previewSkin, setPreviewSkin] = useState(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [activeShopTab, setActiveShopTab] = useState("rewards"); // rewards, pokemon, pokedex
  const [rewardCategory, setRewardCategory] = useState("all"); // all, skins, powerups, class

  const [classmates, setClassmates] = useState([]);
  const [minigameBonusCoins, setMinigameBonusCoins] = useState(0);
  const [bazarSettings, setBazarSettings] = useState(null);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 10000); // Increased interval to reduce load
    return () => clearInterval(interval);
  }, [token]);

  const resolvedBazarCatalog = data
    ? resolveClassBazarCatalog(data.rewards || [], data.class_id, bazarSettings)
    : null;
  const spentBreakdown = data
    ? calculateClassSpentCoins(
        data.purchases || [],
        data.pokemon || [],
        resolvedBazarCatalog?.effectiveRewardById || {},
        data.cs_id,
        data.class_id
      )
    : { totalSpentCoins: 0 };
  const spentCoins = spentBreakdown.totalSpentCoins;
  const gami = data?.sessions ? calculateGamification(data.sessions, null, null, spentCoins, data.class_max_xp) : null;
  const totalNotyxCoins = Math.max(0, (gami?.notyxCoins || 0) + minigameBonusCoins);

  const fetchData = async () => {
    const { data: result, error: rpcError } = await supabase.rpc("get_student_live_data", { p_token: token });
    if (rpcError || result?.error) {
      setError(rpcError?.message || result?.error || "Link inválido.");
      setLoading(false);
      return;
    }

    if (result.class_id) {
      const classBazar = await fetchClassBazarSettings(supabase, result.class_id);
      setBazarSettings(classBazar);
    }

    setData(result);
    setLoading(false);

    // Fetch classmates for duels and rankings
    if (result.class_id) {
      const { data: cData } = await supabase
        .from("class_students")
        .select("id, student_name, avatar_url, house_id")
        .eq("class_id", result.class_id);
      setClassmates(cData || []);
    }

    // Fetch minigame bonus coins
    const { data: logs } = await supabase
      .from("student_minigame_logs")
      .select("reward_coins")
      .eq("class_student_id", result.cs_id);
    const bonus = (logs || []).reduce((sum, l) => sum + (l.reward_coins || 0), 0);
    setMinigameBonusCoins(bonus);
  };

  const handlePurchase = (reward) => {
    if (totalNotyxCoins < reward.cost_coins) return;
    setSelectedReward(reward);
    setDniInput("");
    setDniError("");
    setShowDniModal(true);
  };

  const handlePokemonPurchase = (pokemon) => {
    if (totalNotyxCoins < pokemon.cost_coins) return;
    setSelectedReward({ ...pokemon, isPokemon: true });
    setDniInput("");
    setDniError("");
    setShowDniModal(true);
  };

  const confirmPurchase = async () => {
    if (!dniInput.trim()) { setDniError("Debes ingresar tu DNI."); return; }
    setPurchasing(selectedReward.id);
    setDniError("");
    try {
      const { data: isValid } = await supabase.rpc("validate_student_dni", { p_cs_id: data.cs_id, p_dni: dniInput });
      if (!isValid) { setDniError("DNI incorrecto."); setPurchasing(null); return; }

      if (selectedReward.isPokemon) {
        // Find the actual student_id (profile UUID) since class_student_id doesn't directly map to pokemon store if they don't have a profile yet.
        // But if they don't have a profile, they can't save pokemon globally. 
        // For now, we'll try to insert using an RPC to bypass RLS, or directly if allowed.
        const { error: rpcErr } = await supabase.rpc('buy_pokemon_public', { 
           p_cs_id: data.cs_id, 
           p_pokemon_id: selectedReward.id,
           p_pokemon_name: selectedReward.name,
           p_sprite_url: selectedReward.sprite,
           p_cost_coins: selectedReward.cost_coins
        });
        if (rpcErr) throw rpcErr;
      } else {
        const initialStatus = selectedReward.category === 'cosmetic' ? 'equipped' : 'pending';

        if (selectedReward.category === 'cosmetic') {
          const cosmeticIds = data.rewards.filter(r => r.category === 'cosmetic').map(r => r.id);
          await supabase.from("student_purchases").update({ status: 'purchased' }).eq('class_student_id', data.cs_id).in('reward_id', cosmeticIds);
        }

        await supabase.from("student_purchases").insert([{ class_student_id: data.cs_id, reward_id: selectedReward.id, status: initialStatus }]);
      }

      confetti({ particleCount: 100, spread: 70, origin: { y: 0.8 } });
      setShowDniModal(false);
      await fetchData();
    } catch (err) { console.error(err); }
    setPurchasing(null);
  };

  const handleEquip = async (reward) => {
    setPurchasing(reward.id);
    try {
      const cosmeticIds = data.rewards.filter(r => r.category === 'cosmetic').map(r => r.id);
      await supabase.from("student_purchases").update({ status: 'purchased' }).eq('class_student_id', data.cs_id).in('reward_id', cosmeticIds);
      await supabase.from("student_purchases").update({ status: 'equipped' }).eq('class_student_id', data.cs_id).eq('reward_id', reward.id);
      await fetchData();
    } catch (err) { console.error(err); }
    setPurchasing(null);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingAvatar(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${data.cs_id}_${Math.random()}.${fileExt}`;
      const filePath = `${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(filePath);

      const { error: updateError } = await supabase.rpc("update_student_avatar", { 
        p_token: token, 
        p_avatar_url: publicUrl 
      });

      if (updateError) throw updateError;

      confetti({ particleCount: 50, spread: 60 });
      await fetchData();
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleGameWin = async (xpGain) => {
    confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 } });
    await fetchData();
  };

  if (error) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-6 text-center">
      <div className="w-20 h-20 bg-red-50 text-red-500 rounded-3xl flex items-center justify-center mb-6 shadow-inner"><XCircle className="w-10 h-10" /></div>
      <h2 className="text-2xl font-black text-slate-800 mb-2">¡Ups! Algo salió mal</h2>
      <p className="text-slate-500 font-medium mb-8 max-w-xs">{error}</p>
      <button onClick={() => window.location.reload()} className="bg-slate-900 text-white px-8 py-4 rounded-2xl font-black uppercase text-xs tracking-widest shadow-xl shadow-slate-900/20">Reintentar</button>
    </div>
  );

  if (loading || !data) return <div className="flex min-h-screen items-center justify-center bg-[#F6F5F0] font-['Bricolage_Grotesque'] font-bold text-[#14171F]">Cargando...</div>;

  const allStudentCriteria = (data?.sessions || []).flatMap((s) => s.criteria || []);
  const gradeAvgs = calculateCategoryAverages(allStudentCriteria, (c) => c.score);
  const overallPct = gradeAvgs.overallPct !== null ? gradeAvgs.overallPct / 100 : 0;

  const hasPhotoPower = data?.purchases?.some(p => {
    const reward = resolvedBazarCatalog?.effectiveRewardById?.[p.reward_id] || data?.rewards?.find(r => r.id === p.reward_id);
    return reward?.metadata?.type === 'custom_avatar';
  });

  const cosmetics = resolvedBazarCatalog?.activeSkins || [];
  const powerups = resolvedBazarCatalog?.activePowerups || [];
  const classRewards = resolvedBazarCatalog?.classItems || [];

  const currentEquippedSkin = (() => {
    const equipped = data?.purchases?.find(p => p.status === 'equipped');
    if (!equipped) return null;
    return (
      resolvedBazarCatalog?.effectiveRewardById?.[equipped.reward_id]?.name ||
      data?.rewards?.find(r => r.id === equipped.reward_id)?.name
    );
  })();

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#14171F] pb-20">
      <header className="sticky top-0 bg-[#FBF9F5]/95 backdrop-blur-md border-b border-[#E2DEC9] z-50">
        <div className="w-full max-w-7xl mx-auto px-3 sm:px-4 py-2 sm:py-2.5">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 sm:gap-3">
            {/* Left: Back button + Student Info */}
            <div className="flex items-center justify-between md:justify-start gap-2.5 min-w-0">
               <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                 <button
                   onClick={() => navigate(-1)}
                   className="p-1.5 sm:p-2 rounded-xl bg-white hover:bg-[#EFECE4] text-[#14171F] border border-[#E2DEC9] shrink-0 active:scale-95 transition-[background-color,transform] duration-150 cursor-pointer"
                   title="Volver"
                 >
                   <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                 </button>
                 <div className="min-w-0">
                     <h1 className="font-['Bricolage_Grotesque'] font-extrabold text-sm sm:text-base md:text-lg tracking-tight text-[#14171F] truncate leading-tight">{data.class_name}</h1>
                     <p className="text-[11px] sm:text-xs font-medium text-[#6E7687] truncate leading-none mt-0.5">{data.student_name}</p>
                 </div>
               </div>
               
               {/* Mobile Coins Badge */}
               <div className="flex md:hidden items-center gap-1.5 bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-1 rounded-xl shrink-0">
                  <CoinsIcon className="w-3.5 h-3.5 text-[#D97706]" />
                  <span className="text-xs font-mono font-bold tabular-nums text-[#92400E] leading-none">{totalNotyxCoins}</span>
               </div>
            </div>
            
            {/* Center: Navigation Tabs */}
            <div className="flex items-center justify-center">
              <div className="grid grid-cols-3 sm:flex items-center bg-[#EFECE4] p-0.5 sm:p-1 rounded-xl border border-[#E2DEC9] w-full sm:w-auto gap-0.5">
                 <button
                   onClick={() => setActiveTab("progress")}
                   className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-1 sm:py-1.5 rounded-lg text-xs font-semibold transition-[background-color,color] duration-150 cursor-pointer ${
                     activeTab === 'progress' 
                       ? 'bg-[#14171F] text-white' 
                       : 'text-[#475063] hover:text-[#14171F]'
                   }`}
                 >
                   <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                   <span>Progreso</span>
                 </button>
                 <button
                   onClick={() => setActiveTab("shop")}
                   className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-1 sm:py-1.5 rounded-lg text-xs font-semibold transition-[background-color,color] duration-150 cursor-pointer ${
                     activeTab === 'shop' 
                       ? 'bg-[#14171F] text-white' 
                       : 'text-[#475063] hover:text-[#14171F]'
                   }`}
                 >
                   <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                   <span>Bazar</span>
                 </button>
                 <button
                   onClick={() => setActiveTab("games")}
                   className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-1 sm:py-1.5 rounded-lg text-xs font-semibold transition-[background-color,color] duration-150 cursor-pointer ${
                     activeTab === 'games' 
                       ? 'bg-[#14171F] text-white' 
                       : 'text-[#475063] hover:text-[#14171F]'
                   }`}
                 >
                   <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                   <span>Arena</span>
                 </button>
              </div>
            </div>

            {/* Desktop Coins Badge */}
            <div className="hidden md:flex items-center gap-1.5 bg-[#FFFBEB] border border-[#FDE68A] px-3 py-1.5 rounded-xl shrink-0">
               <CoinsIcon className="w-4 h-4 text-[#D97706]" />
               <span className="text-sm font-mono font-bold tabular-nums text-[#92400E] leading-none">{totalNotyxCoins}</span>
            </div>
          </div>
        </div>
      </header>

      <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 sm:space-y-6">
        {activeTab === "progress" && (
          <div className="space-y-5 sm:space-y-6 animate-in fade-in duration-500">
            <div className="bg-white rounded-2xl p-5 sm:p-6 overflow-hidden relative flex flex-col md:flex-row items-center gap-6 sm:gap-8 border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)]">
               <div className="w-[220px] sm:w-[240px] shrink-0 relative group">
                  <StudentCard 
                    student={{
                      name: data.student_name,
                      pct: overallPct,
                      gami: gami,
                      avatar_url: data.avatar_url,
                      equipped_skin: currentEquippedSkin
                    }}
                  />
                  {hasPhotoPower && (
                    <button 
                      onClick={() => fileInputRef.current.click()}
                      className="absolute bottom-4 right-4 bg-white p-2 rounded-xl border border-[#D5D0BC] hover:bg-[#FBF9F5] active:scale-95 transition-[background-color,transform] duration-150 z-50 text-[#3730A3] cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      <input ref={fileInputRef} type="file" className="hidden" accept="image/*" onChange={handleFileUpload} />
                    </button>
                  )}
               </div>
               <div className="flex-1 w-full space-y-4">
                  <div className="space-y-1 text-center md:text-left">
                     <h2 className="text-xl sm:text-2xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight leading-tight">Mi Perfil Notyx</h2>
                     <p className="text-[#475063] font-medium text-xs sm:text-sm">Tu rango actual es <span className="text-[#3730A3] font-bold">{gami?.rank?.name || 'Hierro'}</span></p>
                  </div>
                  
                  {hasPhotoPower && !data.avatar_url && (
                    <div className="bg-[#EEF2FF] border border-[#C7D2FE] p-3 rounded-xl flex items-center gap-3">
                      <div className="w-8 h-8 bg-white border border-[#C7D2FE] rounded-lg flex items-center justify-center shrink-0">
                        <Camera className="w-4 h-4 text-[#3730A3]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-[#1E1B4B] leading-none">Poder Desbloqueado</p>
                        <p className="text-xs font-normal text-[#475063] truncate mt-0.5">Sube tu foto personalizada</p>
                      </div>
                      <button 
                        onClick={() => fileInputRef.current.click()}
                        className="bg-[#3730A3] hover:bg-[#2A2380] text-white px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                      >
                        Subir
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 sm:gap-4">
                    <div className="bg-[#F6F5F0] p-3.5 sm:p-4 rounded-xl border border-[#E2DEC9]">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#6E7687] block mb-0.5">Puntos XP</span>
                      <span className="text-xl sm:text-2xl font-mono font-bold tabular-nums text-[#3730A3] tracking-tight">{gami.currentXP}</span>
                    </div>
                    <div className="bg-[#F6F5F0] p-3.5 sm:p-4 rounded-xl border border-[#E2DEC9]">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#6E7687] block mb-0.5">Vitalidad</span>
                      <div className="flex items-center gap-2">
                         <Heart className="w-4 h-4 sm:w-5 sm:h-5 text-[#DC2626] fill-[#DC2626]" />
                         <span className="text-xl sm:text-2xl font-mono font-bold tabular-nums text-[#14171F] tracking-tight">{gami.hp}</span>
                      </div>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-mono font-semibold text-[#475063] px-0.5 tabular-nums">
                      <span>Nivel {gami.currentLevel}</span>
                      <span>{gami.currentLevelXP} / {gami.nextLevelXP} XP</span>
                    </div>
                    <div className="xp-bar h-2.5"><div className="xp-bar-fill transition-[width] duration-700" style={{ width: `${(gami.currentLevelXP / gami.nextLevelXP) * 100}%` }} /></div>
                  </div>

                  {/* 3 Independent Category Averages + General Average */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
                    <div className="bg-[#F6F5F0] p-3 rounded-xl border border-[#E2DEC9]">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E7687] block mb-0.5">Prom. Clases</span>
                      <span className="text-base sm:text-lg font-mono font-bold tabular-nums text-[#14171F]">
                        {gradeAvgs.classAvg !== null ? `${formatAverageScore(gradeAvgs.classAvg)}/10` : "—"}
                      </span>
                    </div>
                    <div className="bg-[#ECFDF5]/60 p-3 rounded-xl border border-[#A7F3D0]">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#065F46] block mb-0.5">Prom. TPs</span>
                      <span className="text-base sm:text-lg font-mono font-bold tabular-nums text-[#065F46]">
                        {gradeAvgs.tpAvg !== null ? `${formatAverageScore(gradeAvgs.tpAvg)}/10` : "—"}
                      </span>
                    </div>
                    <div className="bg-[#EEF2FF]/60 p-3 rounded-xl border border-[#C7D2FE]">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#3730A3] block mb-0.5">Prom. Exámenes</span>
                      <span className="text-base sm:text-lg font-mono font-bold tabular-nums text-[#3730A3]">
                        {gradeAvgs.examAvg !== null ? `${formatAverageScore(gradeAvgs.examAvg)}/10` : "—"}
                      </span>
                    </div>
                    <div className="bg-[#EEF2FF] p-3 rounded-xl border border-[#C7D2FE]">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#1E1B4B] block mb-0.5">Prom. General</span>
                      <span className="text-base sm:text-lg font-mono font-bold tabular-nums text-[#1E1B4B]">
                        {gradeAvgs.overallAvg !== null ? `${formatAverageScore(gradeAvgs.overallAvg)}/10` : "—"}
                      </span>
                    </div>
                  </div>
               </div>
            </div>

            {/* Logros Section */}
            <div className="space-y-3 sm:space-y-4">
               <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2.5">
                     <div className="bg-[#FFFBEB] border border-[#FDE68A] p-1.5 rounded-lg"><Award className="w-4 h-4 sm:w-5 sm:h-5 text-[#D97706]" /></div>
                     <h3 className="text-lg sm:text-xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight">Mis Logros</h3>
                  </div>
                  <span className="text-[11px] font-mono font-bold text-[#6E7687] uppercase tracking-wider tabular-nums">
                     {gami?.unlockedBadges?.filter(b => b.unlocked).length || 0} / {Object.keys(BADGE_DEFS).length} Desbloqueados
                  </span>
               </div>
               
               <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                  {Object.keys(BADGE_DEFS).map((key) => {
                    const badge = BADGE_DEFS[key];
                    const isUnlocked = gami?.unlockedBadges?.find(b => b.id === key)?.unlocked;
                    const BadgeIcon = { Star, Flame, Crown, TrendingUp, Heart, Sparkles, Flag, ShieldCheck }[badge.icon] || Star;
                    return (
                      <div 
                        key={key}
                        className={`relative p-3.5 sm:p-4 rounded-xl border transition-[opacity,border-color] duration-200 ${
                          isUnlocked 
                            ? 'bg-[#FFFBEB] border-[#FDE68A]' 
                            : 'bg-white border-[#E2DEC9] opacity-55'
                        }`}
                      >
                        <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center mb-2.5 ${
                          isUnlocked ? 'bg-[#D97706] text-white' : 'bg-[#EFECE4] text-[#9CA3AF]'
                        }`}>
                          {isUnlocked ? <BadgeIcon className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                        </div>
                        <h4 className={`font-['Bricolage_Grotesque'] font-bold text-xs sm:text-sm mb-0.5 leading-snug ${isUnlocked ? 'text-[#92400E]' : 'text-[#475063]'}`}>
                          {badge.label}
                        </h4>
                        <p className={`text-[10px] font-medium leading-tight ${isUnlocked ? 'text-[#B45309]' : 'text-[#6E7687]'}`}>
                          {badge.req}
                        </p>
                        {isUnlocked && (
                          <div className="absolute top-2.5 right-2.5">
                            <CheckCircle2 className="w-4 h-4 text-[#059669]" />
                          </div>
                        )}
                      </div>
                    );
                  })}
               </div>
            </div>

            {/* Class History Section */}
            <div className="space-y-3 sm:space-y-4">
               <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2.5">
                     <div className="bg-[#EEF2FF] border border-[#C7D2FE] p-1.5 rounded-lg"><History className="w-4 h-4 sm:w-5 sm:h-5 text-[#3730A3]" /></div>
                     <h3 className="text-lg sm:text-xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight">Historial de Clases</h3>
                  </div>
                  <span className="text-[11px] font-mono font-bold text-[#6E7687] uppercase tracking-wider tabular-nums">{data.sessions?.length || 0} Sesiones</span>
               </div>
               
               <div className="bg-white rounded-2xl border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] overflow-hidden">
                  <div className="overflow-x-auto no-scrollbar">
                     <table className="w-full text-sm border-collapse min-w-[500px] md:min-w-full">
                        <thead>
                           <tr className="border-b border-[#E2DEC9] bg-[#FBF9F5]">
                              <th className="px-4 sm:px-5 py-3 text-left text-[10px] font-bold text-[#6E7687] uppercase tracking-wider">Fecha</th>
                              <th className="px-4 sm:px-5 py-3 text-left text-[10px] font-bold text-[#6E7687] uppercase tracking-wider">Asistencia</th>
                              <th className="px-4 sm:px-5 py-3 text-left text-[10px] font-bold text-[#6E7687] uppercase tracking-wider">Rendimiento</th>
                              <th className="px-4 sm:px-5 py-3 text-right text-[10px] font-bold text-[#6E7687] uppercase tracking-wider">Puntaje</th>
                           </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2DEC9]/70">
                           {data.sessions?.map((session) => {
                              const sessTotal = session.criteria?.reduce((sum, c) => sum + (c.score || 0), 0) || 0;
                              const sessMax = session.criteria?.reduce((sum, c) => sum + (c.max_score || 0), 0) || 0;
                              const sessPct = sessMax > 0 ? (sessTotal / sessMax) * 100 : 0;
                              
                              return (
                                 <tr key={session.id} className="hover:bg-[#FBF9F5] transition-colors">
                                    <td className="px-4 sm:px-5 py-3">
                                       <span className="text-xs sm:text-sm font-semibold text-[#14171F]">{format(new Date(session.date + "T12:00:00"), "d 'de' MMMM", { locale: es })}</span>
                                    </td>
                                    <td className="px-4 sm:px-5 py-3">
                                       {session.attendance ? (
                                          <span className="bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase">Presente</span>
                                       ) : (
                                          <span className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase">Ausente</span>
                                       )}
                                    </td>
                                    <td className="px-4 sm:px-5 py-3">
                                       <div className="flex items-center gap-2 sm:gap-3">
                                          <div className="flex-1 h-1.5 w-16 sm:w-20 bg-[#EFECE4] rounded-full overflow-hidden">
                                             <div className={`h-full rounded-full ${sessPct >= 80 ? 'bg-[#059669]' : sessPct >= 60 ? 'bg-[#D97706]' : 'bg-[#DC2626]'}`} style={{ width: `${sessPct}%` }} />
                                          </div>
                                          <span className="text-[11px] font-mono font-bold tabular-nums text-[#475063]">{Math.round(sessPct)}%</span>
                                       </div>
                                    </td>
                                    <td className="px-4 sm:px-5 py-3 text-right">
                                       <span className="text-xs sm:text-sm font-mono font-bold tabular-nums text-[#14171F]">{sessTotal} / {sessMax}</span>
                                    </td>
                                 </tr>
                              );
                           })}
                        </tbody>
                     </table>
                  </div>
               </div>
            </div>
          </div>
        )}

        {activeTab === "shop" && (
          <div className="space-y-4 sm:space-y-5 animate-in slide-up duration-300">
             {/* Unified Bazar Control Bar */}
             <div className="bg-white p-2 sm:px-3 sm:py-2 rounded-xl border border-[#E2DEC9] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                {/* Left: Sub-tabs (Premios / Pokémon / Pokedex) */}
                <div className="flex items-center justify-center bg-[#EFECE4] p-0.5 rounded-lg border border-[#E2DEC9] gap-0.5">
                   {[
                      { id: 'rewards', label: 'Premios', icon: <Trophy className="w-3.5 h-3.5" /> },
                      { id: 'pokemon', label: 'Tienda Pokémon', icon: <Sparkles className="w-3.5 h-3.5" /> },
                      { id: 'pokedex', label: 'Mi Pokedex', icon: <BookOpen className="w-3.5 h-3.5" /> }
                   ].map((tab) => (
                      <button
                         key={tab.id}
                         onClick={() => setActiveShopTab(tab.id)}
                         className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md font-semibold text-xs transition-colors cursor-pointer ${
                            activeShopTab === tab.id 
                               ? 'bg-[#14171F] text-white' 
                               : 'text-[#475063] hover:text-[#14171F]'
                         }`}
                      >
                         {tab.icon}
                         <span>{tab.label}</span>
                      </button>
                   ))}
                </div>

                {/* Right (when in rewards): Category filter pills */}
                {activeShopTab === "rewards" && (
                   <div className="flex items-center justify-center sm:justify-end gap-1 overflow-x-auto no-scrollbar pt-1 sm:pt-0 border-t sm:border-t-0 border-[#E2DEC9]">
                      <span className="text-[10px] font-bold text-[#6E7687] uppercase tracking-wider mr-0.5 shrink-0">Filtrar:</span>
                      {[
                         { id: 'all', label: 'Todo', icon: <ShoppingBag className="w-3 h-3" /> },
                         { id: 'skins', label: 'Skins', icon: <Sparkles className="w-3 h-3" /> },
                         { id: 'powerups', label: 'Poderes', icon: <Zap className="w-3 h-3" /> },
                         { id: 'class', label: 'Clase', icon: <Trophy className="w-3 h-3" /> }
                      ].map(cat => (
                         <button
                            key={cat.id}
                            onClick={() => setRewardCategory(cat.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold text-xs transition-colors cursor-pointer shrink-0 border ${
                               rewardCategory === cat.id 
                                  ? 'bg-[#3730A3] text-white border-[#3730A3]' 
                                  : 'bg-[#F6F5F0] text-[#475063] hover:text-[#14171F] border-[#D5D0BC]'
                            }`}
                         >
                            {cat.icon}
                            <span>{cat.label}</span>
                         </button>
                      ))}
                   </div>
                )}
             </div>

             {activeShopTab === "rewards" && (
                <div className="space-y-5 sm:space-y-6 animate-in slide-in-from-bottom-2 duration-300">
                   {/* Powerups Section */}
                   {(rewardCategory === 'all' || rewardCategory === 'powerups') && powerups.length > 0 && (
                      <div className="space-y-3 sm:space-y-4">
                         <div className="flex items-center gap-2.5 px-1">
                            <div className="bg-[#FFFBEB] border border-[#FDE68A] p-1.5 rounded-lg"><Zap className="w-4 h-4 sm:w-5 sm:h-5 text-[#D97706]" /></div>
                            <h3 className="text-lg sm:text-xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight">Superpoderes</h3>
                         </div>
                         <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {powerups.map(reward => {
                               const isBought = data.purchases?.some(p => p.reward_id === reward.id);
                               const canAfford = totalNotyxCoins >= reward.cost_coins;
                               return (
                                 <div key={reward.id} className={`bg-white rounded-2xl p-4 sm:p-5 border transition-[border-color] duration-150 flex flex-col justify-between shadow-[0_2px_6px_rgba(20,23,31,0.04)] ${isBought ? 'border-[#FDE68A] bg-[#FFFBEB]' : 'border-[#E2DEC9] hover:border-[#D5D0BC]'}`}>
                                    <div>
                                       <div className="w-11 h-11 rounded-xl bg-[#FFFBEB] flex items-center justify-center border border-[#FDE68A] mb-3">
                                         <RewardIcon reward={reward} name={reward.name} icon={reward.icon} className="w-5 h-5 text-[#D97706]" textClassName="text-xl" />
                                       </div>
                                       <h4 className="text-base sm:text-lg font-['Bricolage_Grotesque'] font-bold text-[#14171F] mb-1">{reward.name}</h4>
                                       <p className="text-[#475063] text-xs sm:text-sm font-medium mb-4 leading-relaxed">{reward.description}</p>
                                    </div>
                                    <Button 
                                      disabled={isBought || !canAfford} 
                                      onClick={() => handlePurchase(reward)}
                                      className={`w-full h-10 rounded-xl font-mono font-bold uppercase text-xs tracking-wider cursor-pointer ${isBought ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]' : canAfford ? 'bg-[#D97706] text-white hover:bg-[#B45309]' : 'bg-[#EFECE4] text-[#6E7687]'}`}
                                    >
                                       {isBought ? 'Desbloqueado' : <><CoinsIcon className="w-3.5 h-3.5 mr-1.5" /> {reward.cost_coins}</>}
                                    </Button>
                                 </div>
                               )
                            })}
                         </div>
                      </div>
                   )}

                   {/* Skins Section */}
                   {(rewardCategory === 'all' || rewardCategory === 'skins') && cosmetics.length > 0 && (
                      <div className="space-y-3 sm:space-y-4">
                         <div className="flex items-center gap-2.5 px-1">
                            <div className="bg-[#EEF2FF] border border-[#C7D2FE] p-1.5 rounded-lg"><Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-[#3730A3]" /></div>
                            <div>
                              <h3 className="text-lg sm:text-xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight">Temas Legendarios</h3>
                              <p className="text-xs text-[#6E7687] font-medium">Personalizá tu tarjeta de estudiante con efectos, halos y partículas animadas</p>
                            </div>
                         </div>
                         <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {cosmetics.map(reward => {
                               const purchase = data.purchases?.find(p => p.reward_id === reward.id);
                               const isBought = !!purchase;
                               const isEquipped = purchase?.status === 'equipped';
                               const canAfford = totalNotyxCoins >= reward.cost_coins;

                               return (
                                 <ShopCard
                                   key={reward.id}
                                   reward={reward}
                                   purchase={purchase}
                                   isBought={isBought}
                                   isEquipped={isEquipped}
                                   notyxCoins={totalNotyxCoins}
                                   canAfford={canAfford}
                                   onPurchase={handlePurchase}
                                   onEquip={handleEquip}
                                   onPreview={setPreviewSkin}
                                   isLoading={purchasing === reward.id}
                                 />
                               );
                            })}
                         </div>
                      </div>
                   )}

                   {/* Class Rewards Section */}
                   {(rewardCategory === 'all' || rewardCategory === 'class') && classRewards.length > 0 && (
                      <div className="space-y-3 sm:space-y-4">
                         <div className="flex items-center gap-2.5 px-1">
                            <div className="bg-[#EEF2FF] border border-[#C7D2FE] p-1.5 rounded-lg"><Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-[#3730A3]" /></div>
                            <div>
                              <h3 className="text-lg sm:text-xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight">Premios de Clase</h3>
                              <p className="text-xs text-[#6E7687] font-medium">Recompensas especiales canjeables en el aula</p>
                            </div>
                         </div>
                         <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {classRewards.map(reward => {
                               const isBought = data.purchases?.some(p => p.reward_id === reward.id);
                               const canAfford = totalNotyxCoins >= reward.cost_coins;
                               return (
                                 <div key={reward.id} className={`bg-white rounded-2xl p-4 sm:p-5 border transition-[border-color] duration-150 flex flex-col justify-between shadow-[0_2px_6px_rgba(20,23,31,0.04)] ${isBought ? 'border-[#C7D2FE] bg-[#EEF2FF]' : 'border-[#E2DEC9] hover:border-[#D5D0BC]'}`}>
                                    <div>
                                       <div className="w-11 h-11 rounded-xl bg-[#EEF2FF] flex items-center justify-center border border-[#C7D2FE] mb-3">
                                         <RewardIcon reward={reward} name={reward.name} icon={reward.icon} className="w-5 h-5 text-[#3730A3]" textClassName="text-xl" />
                                       </div>
                                       <h4 className="text-base sm:text-lg font-['Bricolage_Grotesque'] font-bold text-[#14171F] mb-1">{reward.name}</h4>
                                       <p className="text-[#475063] text-xs sm:text-sm font-medium mb-4 leading-relaxed">{reward.description}</p>
                                    </div>
                                    <Button 
                                      disabled={isBought || !canAfford} 
                                      onClick={() => handlePurchase(reward)}
                                       className={`w-full h-10 rounded-xl font-mono font-bold uppercase text-xs tracking-wider cursor-pointer ${isBought ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]' : canAfford ? 'bg-[#3730A3] text-white hover:bg-[#2A2380]' : 'bg-[#EFECE4] text-[#6E7687]'}`}
                                    >
                                       {isBought ? 'Adquirido' : <><CoinsIcon className="w-3.5 h-3.5 mr-1.5" /> {reward.cost_coins}</>}
                                    </Button>
                                 </div>
                               )
                            })}
                         </div>
                      </div>
                   )}
                </div>
             )}

             {activeShopTab === "pokemon" && (
                <div className="animate-in slide-in-from-bottom-4 duration-500">
                   <PokemonStoreTab 
                     classId={data.class_id}
                     notyxCoins={totalNotyxCoins} 
                     onBuySuccess={fetchData} 
                     onBuyRequest={handlePokemonPurchase} 
                     ownedPokemonIds={data?.pokemon?.map(p => p.pokemon_id) || []}
                     classStudentId={data.cs_id}
                   />
                </div>
             )}

             {activeShopTab === "pokedex" && (
                 <div className="animate-in slide-in-from-bottom-4 duration-700">
                   <PokedexTab studentId={data.profile_id} classStudentId={data.cs_id} />
                 </div>
             )}
          </div>
        )}

        {activeTab === "games" && (
           <ArenaHub 
             classStudentId={data.cs_id}
             classId={data.class_id}
             studentName={data.student_name}
             avatarUrl={data.avatar_url}
             notyxCoins={totalNotyxCoins}
             studentsList={classmates}
             onRewardEarned={() => fetchData()}
           />
        )}
      </div>

      {/* DNI Modal */}
      {showDniModal && (
        <div className="modal-backdrop z-[100]">
           <div className="modal max-w-sm text-center space-y-5">
              <div className="w-16 h-16 bg-[#FFFBEB] text-[#D97706] border border-[#FDE68A] rounded-2xl flex items-center justify-center mx-auto"><ShieldCheck className="w-8 h-8" /></div>
              <div>
                 <h3 className="text-2xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight mb-1">Seguridad Notyx</h3>
                 <p className="text-[#475063] text-sm font-medium">Ingresa tu DNI para autorizar el canje de <span className="font-bold text-[#14171F]">{selectedReward?.name}</span>.</p>
              </div>
              <input type="password" placeholder="Tu DNI aquí..." className={`w-full bg-[#F6F5F0] border-2 rounded-xl px-5 py-4 font-mono font-bold text-center text-xl outline-none transition-[border-color,background-color] duration-150 ${dniError ? 'border-[#DC2626] bg-[#FEF2F2]' : 'border-[#D5D0BC] focus:border-[#3730A3] focus:bg-white'}`} value={dniInput} onChange={e => setDniInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && confirmPurchase()} />
              {dniError && <p className="text-[#DC2626] text-xs font-bold uppercase tracking-wider">{dniError}</p>}
              <div className="flex gap-3">
                 <Button onClick={confirmPurchase} disabled={purchasing === selectedReward?.id} className="flex-1 bg-[#3730A3] hover:bg-[#2A2380] text-white h-12 rounded-xl font-semibold text-xs tracking-wide cursor-pointer">Confirmar</Button>
                 <Button onClick={() => setShowDniModal(false)} variant="ghost" className="flex-1 text-[#475063] hover:bg-[#EFECE4] rounded-xl font-semibold text-xs">Cerrar</Button>
              </div>
           </div>
        </div>
      )}
      {/* Skin Preview Modal */}
      {previewSkin && (
        <div className="fixed inset-0 bg-[#14171F]/90 backdrop-blur-md z-[200] flex items-center justify-center p-6" onClick={() => setPreviewSkin(null)}>
           <div className="w-full max-w-sm animate-in zoom-in duration-300" onClick={e => e.stopPropagation()}>
              <div>
                 <StudentCard 
                    student={{
                       ...data,
                       name: data.student_name,
                       pct: overallPct,
                       gami: gami,
                       equipped_skin: previewSkin.name
                    }} 
                 />
              </div>
              <div className="mt-8 text-center space-y-5">
                 <div>
                    <h3 className="text-2xl font-['Bricolage_Grotesque'] font-extrabold text-white tracking-tight mb-1">{previewSkin.name}</h3>
                    <p className="text-[#A8B0C2] font-medium text-sm">{previewSkin.description}</p>
                 </div>
                 <Button onClick={() => setPreviewSkin(null)} className="mx-auto bg-white/15 hover:bg-white/25 text-white px-8 py-3 rounded-xl font-semibold text-xs tracking-wide border border-white/15 transition-colors cursor-pointer">
                    Cerrar Vista Previa
                 </Button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
}

function Button({ children, className, onClick, disabled, variant = "solid" }) {
  return (
    <button disabled={disabled} onClick={onClick} className={`flex items-center justify-center transition-[transform,background-color,border-color,color,opacity] duration-150 active:scale-95 disabled:opacity-50 ${className}`}>
      {children}
    </button>
  );
}
