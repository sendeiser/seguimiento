import { useEffect, useState, useCallback } from "react";
import { supabase } from "../../lib/supabase";
import { Button } from "../../components/ui/button";
import {
  ShoppingBag,
  Coins,
  ShoppingCart,
  CheckCircle2,
  Star,
  Shield,
  Sparkles,
  Search,
  Trophy,
  BookOpen,
  Lock,
} from "lucide-react";
import { calculateGamification } from "../../lib/gamificationEngine";
import StudentCard from "../../components/gamification/StudentCard";
import { ShopCard } from "../../components/shop/ShopCards";
import PokemonStoreTab from "../../components/pokemon/PokemonStoreTab";
import { useAuth } from "../../providers/AuthProvider";
import { useToast } from "../../providers/ToastProvider";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import {
  fetchClassBazarSettings,
  saveClassBazarSettings,
  resolveClassBazarCatalog,
  calculateClassSpentCoins,
} from "../../lib/classStoreSettings";

export default function GlobalMarketplace() {
  const { toast } = useToast();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [availableClasses, setAvailableClasses] = useState([]); // [{ classId, className, csId }]
  const [selectedClassId, setSelectedClassId] = useState(searchParams.get("classId") || "");
  const [bazarSettings, setBazarSettings] = useState(null);
  const [bazarEnabled, setBazarEnabled] = useState(true);

  const [cosmetics, setCosmetics] = useState([]);
  const [classRewards, setClassRewards] = useState([]);
  const [myPurchases, setMyPurchases] = useState([]);
  const [notyxCoins, setNotyxCoins] = useState(0);
  const [loadingClasses, setLoadingClasses] = useState(true);
  const [loadingStore, setLoadingStore] = useState(false);

  const [previewSkin, setPreviewSkin] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [activeSubTab, setActiveSubTab] = useState("rewards");
  const [rewardCategory, setRewardCategory] = useState("all"); // all, skins, class
  const [rewardSearchTerm, setRewardSearchTerm] = useState("");

  const isTeacher = (userProfile?.role || profile?.role) === "teacher";
  const activeClassEntry = availableClasses.find((c) => c.classId === selectedClassId) || null;
  const activeClassStudentId = activeClassEntry?.csId || null;

  // 1. Load user's classes (enrolled classes for students, created classes for teachers)
  useEffect(() => {
    if (profile && profile.role !== "student" && profile.role !== "teacher") {
      navigate("/home");
      return;
    }
    loadUserClasses();
  }, [profile]);

  const loadUserClasses = async () => {
    try {
      setLoadingClasses(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setLoadingClasses(false);
        return;
      }

      const { data: userProf } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();
      const resolvedProf = userProf || profile;
      setUserProfile(resolvedProf);

      let classEntries = [];
      if (resolvedProf?.role === "teacher") {
        const { data: teacherClasses } = await supabase
          .from("classes")
          .select("id, name, created_at")
          .eq("teacher_id", user.id)
          .order("created_at", { ascending: false });

        classEntries = (teacherClasses || []).map((c) => ({
          classId: c.id,
          className: c.name || "Clase sin nombre",
          csId: null,
        }));
      } else {
        const { data: enrollments } = await supabase
          .from("class_students")
          .select("id, class_id, classes(id, name)")
          .eq("student_id", user.id);

        classEntries = (enrollments || [])
          .filter((e) => e.class_id)
          .map((e) => ({
            classId: e.class_id,
            className: e.classes?.name || "Materia",
            csId: e.id,
          }));
      }

      setAvailableClasses(classEntries);

      const paramClassId = searchParams.get("classId");
      const validParam = classEntries.find((c) => c.classId === paramClassId);
      const initialClassId = validParam
        ? validParam.classId
        : classEntries[0]?.classId || "";

      setSelectedClassId(initialClassId);
      setLoadingClasses(false);
    } catch (err) {
      console.error("Error loading user classes for Bazar:", err);
      setLoadingClasses(false);
    }
  };

  const handleSelectClass = (nextClassId) => {
    setSelectedClassId(nextClassId);
    setPreviewSkin(null);
    setSearchParams(nextClassId ? { classId: nextClassId } : {}, { replace: true });
  };

  // 2. Load isolated Bazar & Coin balance for the selected class
  const fetchClassStoreData = useCallback(async () => {
    if (!selectedClassId) return;
    try {
      setLoadingStore(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setLoadingStore(false);
        return;
      }

      const enrollment = availableClasses.find((c) => c.classId === selectedClassId);
      const csId = enrollment?.csId || null;

      const [
        { data: classRwData },
        { data: baseRwData },
        classBazarCfg,
        { data: pData },
        { data: sData },
        { data: gData },
        { data: aData },
        { data: pokemonData },
        { data: minigameLogs },
      ] = await Promise.all([
        supabase.from("rewards").select("*").eq("class_id", selectedClassId),
        supabase
          .from("rewards")
          .select("*")
          .in("category", ["cosmetic", "powerup"])
          .is("class_id", null),
        fetchClassBazarSettings(supabase, selectedClassId),
        csId
          ? supabase
              .from("student_purchases")
              .select("*, rewards(cost_coins, category, class_id)")
              .or(`class_student_id.eq.${csId},student_id.eq.${user.id}`)
              .neq("status", "cancelled")
          : Promise.resolve({ data: [] }),
        supabase
          .from("sessions")
          .select("id, date, cuatrimestre, session_criteria(id, name, max_score)")
          .eq("class_id", selectedClassId),
        supabase.from("grades").select("criteria_id, score").eq("student_id", user.id),
        supabase.from("attendance").select("session_id, is_present").eq("student_id", user.id),
        csId
          ? supabase
              .from("student_pokemon_store")
              .select("cost_coins, class_student_id")
              .eq("class_student_id", csId)
          : Promise.resolve({ data: [] }),
        csId
          ? supabase
              .from("student_minigame_logs")
              .select("reward_coins")
              .eq("class_student_id", csId)
          : Promise.resolve({ data: [] }),
      ]);

      const uniqueRewards = new Map();
      [...(classRwData || []), ...(baseRwData || [])].forEach((r) => {
        if (r?.id) uniqueRewards.set(r.id, r);
      });

      const resolvedCatalog = resolveClassBazarCatalog(
        Array.from(uniqueRewards.values()),
        selectedClassId,
        classBazarCfg
      );

      setBazarSettings(classBazarCfg);
      setBazarEnabled(resolvedCatalog.storeEnabled);
      setCosmetics(isTeacher ? resolvedCatalog.allSkins : resolvedCatalog.activeSkins);
      setClassRewards([
        ...(isTeacher ? resolvedCatalog.allPowerups : resolvedCatalog.activePowerups),
        ...resolvedCatalog.classItems,
      ]);

      const spentInfo = calculateClassSpentCoins(
        pData || [],
        pokemonData || [],
        resolvedCatalog.effectiveRewardById,
        csId,
        selectedClassId
      );

      setMyPurchases(spentInfo.scopedPurchases || []);

      if (!isTeacher) {
        const classSessionIds = new Set((sData || []).map((s) => s.id));
        const classCriteriaIds = new Set(
          (sData || []).flatMap((s) => (s.session_criteria || []).map((c) => c.id))
        );

        const gradesMap = (gData || [])
          .filter((g) => classCriteriaIds.has(g.criteria_id))
          .reduce((acc, curr) => {
            acc[curr.criteria_id] = curr.score;
            return acc;
          }, {});

        const attMap = (aData || [])
          .filter((a) => classSessionIds.has(a.session_id))
          .reduce((acc, curr) => {
            acc[curr.session_id] = curr.is_present;
            return acc;
          }, {});

        const bonusCoins = (minigameLogs || []).reduce(
          (sum, l) => sum + Number(l.reward_coins || 0),
          0
        );

        const gami = calculateGamification(
          (sData || []).map((s) => ({ ...s, criteria: s.session_criteria || [] })),
          gradesMap,
          attMap,
          spentInfo.totalSpentCoins
        );
        setNotyxCoins(Math.max(0, (gami.notyxCoins || 0) + bonusCoins));
      } else {
        setNotyxCoins(0);
      }
    } catch (err) {
      console.error("GlobalMarketplace fetchClassStoreData error:", err);
    } finally {
      setLoadingStore(false);
    }
  }, [selectedClassId, availableClasses, isTeacher]);

  useEffect(() => {
    if (selectedClassId) {
      fetchClassStoreData();
    }
  }, [selectedClassId, fetchClassStoreData]);

  // Teacher: update skin price ONLY for selectedClassId
  const handleUpdateSkinPrice = async (reward, newPrice) => {
    if (!selectedClassId) return;
    try {
      const numericPrice = Math.max(0, parseInt(newPrice, 10) || 0);
      const { payload, error } = await saveClassBazarSettings(
        supabase,
        selectedClassId,
        bazarSettings,
        { priceUpdates: { [reward.id]: numericPrice } }
      );
      if (error) throw error;

      setBazarSettings(payload);
      setCosmetics((prev) =>
        prev.map((r) => (r.id === reward.id ? { ...r, cost_coins: numericPrice } : r))
      );
      if (previewSkin && previewSkin.id === reward.id) {
        setPreviewSkin((prev) => ({ ...prev, cost_coins: numericPrice }));
      }
      toast(
        `Precio de "${reward.name}" actualizado a ${numericPrice} Coins en ${activeClassEntry?.className || "esta clase"}.`,
        "success"
      );
    } catch (err) {
      console.error("Error updating skin price:", err);
      toast("Error al actualizar el precio.", "error");
    }
  };

  // Student: buy reward strictly isolated to activeClassStudentId
  const handleBuy = async (reward) => {
    if (!activeClassStudentId) {
      toast("Selecciona una clase válida para realizar canjes.", "warning");
      return;
    }
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (notyxCoins < reward.cost_coins) {
      toast("No tienes suficientes Notyx Coins en esta clase.", "warning");
      return;
    }

    if (myPurchases.some((p) => p.reward_id === reward.id)) {
      toast("Ya compraste este artículo en esta clase.", "info");
      return;
    }

    const initialStatus = reward.category === "cosmetic" ? "equipped" : "pending";

    if (reward.category === "cosmetic") {
      const cosmeticIds = cosmetics.map((r) => r.id);
      if (cosmeticIds.length > 0) {
        await supabase
          .from("student_purchases")
          .update({ status: "purchased" })
          .eq("class_student_id", activeClassStudentId)
          .in("reward_id", cosmeticIds);
      }
    }

    const { error } = await supabase.from("student_purchases").insert({
      student_id: user.id,
      class_student_id: activeClassStudentId,
      reward_id: reward.id,
      status: initialStatus,
    });

    if (!error) {
      if (reward.category === "cosmetic") {
        toast("¡Skin desbloqueada y equipada en esta clase!", "success");
      } else {
        toast("¡Compra exitosa! El profesor de esta clase te lo entregará pronto.", "success");
      }
      fetchClassStoreData();
    }
  };

  const handleEquip = async (reward) => {
    if (!activeClassStudentId) return;
    const cosmeticIds = cosmetics.map((r) => r.id);
    if (cosmeticIds.length > 0) {
      await supabase
        .from("student_purchases")
        .update({ status: "purchased" })
        .eq("class_student_id", activeClassStudentId)
        .in("reward_id", cosmeticIds);
    }

    await supabase
      .from("student_purchases")
      .update({ status: "equipped" })
      .eq("class_student_id", activeClassStudentId)
      .eq("reward_id", reward.id);

    fetchClassStoreData();
  };

  if (loadingClasses) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F5F0]">
        <div className="w-10 h-10 rounded-full animate-spin border-2 border-[#C7D2FE] border-t-[#3730A3]" />
      </div>
    );
  }

  if (availableClasses.length === 0) {
    return (
      <div className="min-h-screen p-4 md:p-8 bg-[#F6F5F0] flex items-center justify-center">
        <div className="max-w-md w-full bg-white rounded-2xl p-8 border border-[#E2DEC9] text-center space-y-4 shadow-[0_2px_6px_rgba(20,23,31,0.04)]">
          <div className="w-14 h-14 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-[#D97706] flex items-center justify-center mx-auto">
            <ShoppingBag className="w-7 h-7" />
          </div>
          <h2 className="text-2xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F]">
            {isTeacher ? "Aún no creaste clases" : "Aún no estás inscripto en ninguna clase"}
          </h2>
          <p className="text-sm text-[#475063]">
            Cada clase posee su propio Bazar y Tienda Estudiantil independiente.{" "}
            {isTeacher
              ? "Creá una clase desde tu panel docente para configurar su tienda exclusiva."
              : "Unite a una clase con el código de tu profesor para acceder a su bazar."}
          </p>
          <Link to="/home" className="inline-block pt-2">
            <Button className="rounded-xl bg-[#3730A3] hover:bg-[#2A2380] text-white h-10 px-5 text-xs font-semibold cursor-pointer">
              Ir al Inicio
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const filteredSkins = cosmetics.filter((r) =>
    r.name.toLowerCase().includes(rewardSearchTerm.toLowerCase())
  );
  const filteredClassRewards = classRewards.filter((r) =>
    r.name.toLowerCase().includes(rewardSearchTerm.toLowerCase())
  );

  return (
    <div className="min-h-screen p-4 md:p-8 relative bg-[#F6F5F0]">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header + Class Balance */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <div className="flex items-center gap-3.5 mb-2">
              <div className="p-3 rounded-xl bg-[#D97706] text-white border border-[#B45309]">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-2xl md:text-3xl font-['Bricolage_Grotesque'] font-extrabold tracking-[-0.025em] text-[#14171F]">
                    Bazar Estudiantil
                  </h1>
                  {activeClassEntry && (
                    <span className="text-[11px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE]">
                      {activeClassEntry.className}
                    </span>
                  )}
                </div>
                <p className="font-medium text-xs sm:text-sm text-[#475063] mt-0.5">
                  Catálogo, precios, monedas e inventario exclusivos de la clase seleccionada.
                </p>
              </div>
            </div>

            {isTeacher && activeClassEntry && (
              <div className="inline-flex flex-wrap items-center gap-2 mt-1.5 px-3.5 py-1.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs font-bold">
                <Shield className="w-3.5 h-3.5 text-[#D97706]" />
                <span>
                  Modo Docente: Los cambios que hagas aquí aplican solo a{" "}
                  <strong className="underline">{activeClassEntry.className}</strong>
                </span>
                <Link
                  to={`/class/${activeClassEntry.classId}`}
                  className="ml-1 text-[#3730A3] hover:underline font-mono uppercase text-[10px]"
                >
                  Ir al aula →
                </Link>
              </div>
            )}
          </div>

          {/* Per-Class Coins Balance (Students) */}
          {!isTeacher && (
            <div className="flex items-center justify-start lg:justify-end">
              <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] shadow-[0_2px_6px_rgba(20,23,31,0.04)] px-5 py-3 flex items-center gap-3.5">
                <div className="p-2.5 rounded-xl bg-white border border-[#FDE68A]">
                  <Coins className="w-5 h-5 text-[#D97706]" />
                </div>
                <div>
                  <span className="font-bold text-[10px] uppercase tracking-widest block text-[#92400E]">
                    Saldo en {activeClassEntry?.className || "esta clase"}
                  </span>
                  <span className="text-2xl font-mono font-bold tabular-nums text-[#14171F]">
                    {notyxCoins}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Class Selector Bar */}
        <div className="bg-white rounded-2xl p-4 border border-[#E2DEC9] shadow-[0_2px_6px_rgba(20,23,31,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#475063] shrink-0">
            <BookOpen className="w-4 h-4 text-[#3730A3]" />
            <span>Tienda de la Clase:</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {availableClasses.map((cls) => {
              const isSelected = cls.classId === selectedClassId;
              return (
                <button
                  key={cls.classId}
                  type="button"
                  onClick={() => handleSelectClass(cls.classId)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-[background-color,color,border-color] duration-150 cursor-pointer border ${
                    isSelected
                      ? "bg-[#14171F] text-white border-[#14171F]"
                      : "bg-[#F6F5F0] text-[#475063] border-[#D5D0BC] hover:bg-[#EFECE4] hover:text-[#14171F]"
                  }`}
                >
                  {cls.className}
                </button>
              );
            })}
          </div>
        </div>

        {/* Sub-Tabs Navigation */}
        <div className="flex justify-center max-w-full overflow-x-auto pb-1">
          <div className="apple-segmented-control shrink-0">
            {[
              { id: "rewards", label: "Bazar de la Clase", icon: <ShoppingBag className="w-4 h-4" /> },
              { id: "pokemon", label: "Tienda Pokémon", icon: <Sparkles className="w-4 h-4" /> },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveSubTab(tab.id)}
                className={`apple-segmented-item flex items-center gap-2 px-5 py-2.5 ${
                  activeSubTab === tab.id ? "active" : ""
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loadingStore ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 bg-white rounded-2xl border border-[#E2DEC9]">
            <div className="w-8 h-8 rounded-full animate-spin border-2 border-[#C7D2FE] border-t-[#3730A3]" />
            <p className="text-xs font-semibold text-[#6E7687]">
              Cargando tienda exclusiva de {activeClassEntry?.className}...
            </p>
          </div>
        ) : activeSubTab === "rewards" ? (
          <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-300">
            {!isTeacher && !bazarEnabled && (
              <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs font-semibold flex items-center gap-2.5">
                <Lock className="w-4 h-4 text-[#D97706] shrink-0" />
                <span>
                  El docente pausó temporalmente el catálogo de skins en esta clase. Seguís viendo los premios del aula disponibles.
                </span>
              </div>
            )}

            {/* Reward Category Filters */}
            <div className="flex flex-wrap gap-2 justify-center">
              {[
                { id: "all", label: "Todo", icon: <ShoppingBag className="w-4 h-4" /> },
                { id: "skins", label: "Skins de esta Clase", icon: <Sparkles className="w-4 h-4" /> },
                { id: "class", label: "Premios del Aula", icon: <Trophy className="w-4 h-4" /> },
              ].map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setRewardCategory(cat.id)}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-xs uppercase tracking-wider transition-colors cursor-pointer border ${
                    rewardCategory === cat.id
                      ? "bg-[#14171F] text-white border-[#14171F]"
                      : "bg-white text-[#475063] hover:text-[#14171F] border-[#D5D0BC] hover:bg-[#FBF9F5]"
                  }`}
                >
                  {cat.icon}
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Search Bar */}
            <div className="max-w-md mx-auto w-full px-4">
              <div className="relative group">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6E7687] group-focus-within:text-[#3730A3]" />
                <input
                  type="text"
                  placeholder="Buscar premios o skins en esta clase..."
                  value={rewardSearchTerm}
                  onChange={(e) => setRewardSearchTerm(e.target.value)}
                  className="w-full h-11 pl-11 pr-5 rounded-xl text-sm font-medium outline-none transition-[border-color,box-shadow] duration-150 bg-white border border-[#D5D0BC] focus:border-[#3730A3] focus:ring-2 focus:ring-[#3730A3]/15 text-[#14171F] placeholder:text-[#6E7687]"
                />
              </div>
            </div>

            {/* Preview Section */}
            {previewSkin && (
              <div className="p-6 md:p-8 rounded-2xl relative overflow-hidden bg-white border border-[#E2DEC9] shadow-[0_4px_16px_rgba(20,23,31,0.06)]">
                <div className="flex flex-col md:flex-row items-center gap-8 md:gap-10">
                  <div className="shrink-0">
                    <StudentCard
                      student={{
                        name: userProfile?.full_name || "Tu Nombre",
                        pct: 0.85,
                        gami: {
                          currentLevel: 10,
                          streak: 5,
                          hp: 100,
                          MAX_HP: 100,
                          currentLevelXP: 450,
                          nextLevelXP: 1000,
                          rank: { name: "Oro" },
                        },
                        equipped_skin: previewSkin.name,
                      }}
                      isPinned={false}
                      isTop3={false}
                    />
                  </div>

                  <div className="flex-1 text-center md:text-left space-y-4">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EEF2FF] border border-[#C7D2FE]">
                      <Sparkles className="w-3.5 h-3.5 text-[#3730A3]" />
                      <span className="font-bold text-[11px] uppercase tracking-widest text-[#3730A3]">
                        Vista Previa · {activeClassEntry?.className}
                      </span>
                    </div>

                    <h2 className="text-2xl md:text-4xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F]">
                      {previewSkin.name}
                    </h2>
                    <p className="font-medium text-sm sm:text-base max-w-xl text-[#475063]">
                      {previewSkin.description}
                    </p>

                    <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
                      {isTeacher ? (
                        <div className="flex flex-wrap items-center gap-3">
                          <div className="flex items-center gap-2 bg-[#F6F5F0] px-4 py-2 rounded-xl border border-[#D5D0BC]">
                            <Coins className="w-4 h-4 text-[#D97706]" />
                            <input
                              type="number"
                              min="0"
                              step="50"
                              value={previewSkin.cost_coins}
                              onChange={(e) => {
                                const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                                setPreviewSkin((prev) => ({ ...prev, cost_coins: val }));
                              }}
                              className="w-24 font-mono font-bold tabular-nums text-lg text-[#14171F] bg-transparent outline-none"
                            />
                            <span className="font-bold text-xs text-[#6E7687]">Coins</span>
                          </div>
                          <Button
                            onClick={() => handleUpdateSkinPrice(previewSkin, previewSkin.cost_coins)}
                            className="h-11 px-5 rounded-xl font-semibold text-xs flex items-center gap-2 bg-[#059669] hover:bg-[#047857] text-white cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" /> Guardar en esta Clase
                          </Button>
                          <Button
                            variant="secondary"
                            onClick={() => setPreviewSkin(null)}
                            className="h-11 px-5 rounded-xl font-semibold text-xs bg-[#EFECE4] text-[#14171F] hover:bg-[#E2DEC9] border border-[#D5D0BC] cursor-pointer"
                          >
                            Cerrar
                          </Button>
                        </div>
                      ) : (
                        <>
                          <Button
                            onClick={() => handleBuy(previewSkin)}
                            className="h-11 px-6 rounded-xl font-semibold text-xs flex items-center gap-2 bg-[#3730A3] hover:bg-[#2A2380] text-white cursor-pointer"
                          >
                            <ShoppingCart className="w-4 h-4" /> Comprar por{" "}
                            <span className="font-mono tabular-nums">{previewSkin.cost_coins}</span>
                          </Button>
                          <Button
                            variant="secondary"
                            onClick={() => setPreviewSkin(null)}
                            className="h-11 px-5 rounded-xl font-semibold text-xs bg-[#EFECE4] text-[#14171F] hover:bg-[#E2DEC9] border border-[#D5D0BC] cursor-pointer"
                          >
                            Cerrar
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Skins Legendarias Section */}
            {(rewardCategory === "all" || rewardCategory === "skins") && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE]">
                      <Star className="w-5 h-5 text-[#3730A3]" />
                    </div>
                    <h2 className="text-2xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F]">
                      Skins de {activeClassEntry?.className}
                    </h2>
                  </div>
                  <span className="font-mono font-bold text-xs uppercase tracking-wider px-3 py-1 rounded-full bg-white border border-[#E2DEC9] text-[#475063] tabular-nums">
                    {cosmetics.length} Disponibles
                  </span>
                </div>

                {cosmetics.length === 0 ? (
                  <div className="py-16 text-center rounded-2xl bg-white border border-[#E2DEC9]">
                    <div className="w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center bg-[#EEF2FF] border border-[#C7D2FE]">
                      <Sparkles className="w-8 h-8 text-[#3730A3]" />
                    </div>
                    <h3 className="text-lg font-['Bricolage_Grotesque'] font-bold text-[#14171F]">
                      Sin skins habilitadas en esta clase
                    </h3>
                    <p className="text-[#6E7687] mt-1 text-sm">
                      El docente de {activeClassEntry?.className} puede habilitar o personalizar las skins desde la pestaña Tienda del curso.
                    </p>
                  </div>
                ) : filteredSkins.length === 0 ? (
                  <div className="py-12 text-center text-[#6E7687] font-medium italic">
                    No se encontraron skins que coincidan
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    {filteredSkins.map((reward) => (
                      <ShopCard
                        key={reward.id}
                        reward={reward}
                        isBought={myPurchases.some((p) => p.reward_id === reward.id)}
                        isEquipped={
                          myPurchases.find((p) => p.reward_id === reward.id)?.status === "equipped"
                        }
                        notyxCoins={notyxCoins}
                        isDark={false}
                        isTeacher={isTeacher}
                        onEditPrice={handleUpdateSkinPrice}
                        onBuy={() => handleBuy(reward)}
                        onEquip={() => handleEquip(reward)}
                        onPreview={() => setPreviewSkin(reward)}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Premios del Aula Section */}
            {(rewardCategory === "all" || rewardCategory === "class") && (
              <div className="space-y-6 pt-6 border-t border-[#E2DEC9]">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0]">
                    <Trophy className="w-5 h-5 text-[#059669]" />
                  </div>
                  <h2 className="text-2xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F]">
                    Premios del Aula · {activeClassEntry?.className}
                  </h2>
                </div>

                {classRewards.length === 0 ? (
                  <div className="py-16 text-center rounded-2xl bg-white border border-[#E2DEC9]">
                    <div className="w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center bg-[#F6F5F0] border border-[#E2DEC9]">
                      <Shield className="w-8 h-8 text-[#6E7687]" />
                    </div>
                    <h3 className="font-['Bricolage_Grotesque'] font-bold text-xl text-[#14171F]">
                      Sin premios creados en {activeClassEntry?.className}
                    </h3>
                    <p className="font-medium mt-1.5 max-w-xs mx-auto text-sm text-[#6E7687]">
                      Cada clase define sus propios premios y pases de juego independientes.
                    </p>
                  </div>
                ) : filteredClassRewards.length === 0 ? (
                  <div className="py-12 text-center text-[#6E7687] font-medium italic">
                    No se encontraron premios que coincidan
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    {filteredClassRewards.map((reward) => (
                      <ShopCard
                        key={reward.id}
                        reward={reward}
                        isBought={myPurchases.some((p) => p.reward_id === reward.id)}
                        isEquipped={
                          myPurchases.find((p) => p.reward_id === reward.id)?.status === "equipped"
                        }
                        notyxCoins={notyxCoins}
                        isDark={false}
                        isTeacher={isTeacher}
                        onEditPrice={
                          reward.class_id === selectedClassId
                            ? async (rw, price) => {
                                const num = Math.max(0, parseInt(price, 10) || 0);
                                const { error } = await supabase
                                  .from("rewards")
                                  .update({ cost_coins: num })
                                  .eq("id", rw.id)
                                  .eq("class_id", selectedClassId);
                                if (!error) {
                                  setClassRewards((prev) =>
                                    prev.map((item) =>
                                      item.id === rw.id ? { ...item, cost_coins: num } : item
                                    )
                                  );
                                  toast("Precio del premio actualizado en esta clase.", "success");
                                }
                              }
                            : handleUpdateSkinPrice
                        }
                        onBuy={() => handleBuy(reward)}
                        onEquip={() => handleEquip(reward)}
                        onPreview={() => setPreviewSkin(reward)}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="animate-in slide-in-from-bottom-4 duration-500">
            <PokemonStoreTab
              key={selectedClassId}
              classId={selectedClassId}
              notyxCoins={notyxCoins}
              onBuySuccess={() => fetchClassStoreData()}
              classStudentId={activeClassStudentId}
              isTeacher={isTeacher}
              isDark={false}
            />
          </div>
        )}
      </div>
    </div>
  );
}
