import { useState } from "react";
import {
  ShoppingBag,
  Sparkles,
  Plus,
  Pencil,
  Trash2,
  Coins as LucideCoins,
  ShoppingCart,
  CheckCircle2,
  Save,
  Search,
  Loader2,
  Eye,
  EyeOff,
  Lock,
} from "lucide-react";
import { Button } from "../../ui/button";
import { RewardIcon, getSkinByName } from "../../../lib/skinThemes";
import PokemonStoreTab from "../../pokemon/PokemonStoreTab";

export default function ClassGamificationTab({
  classId,
  className,
  rewards,
  houses,
  purchases,
  skinRewards,
  skinPriceDrafts,
  setSkinPriceDrafts,
  savingSkinId,
  savingAllSkins,
  bazarEnabled = true,
  togglingBazar = false,
  onToggleBazarEnabled,
  onToggleSkinEnabled,
  onOpenCreateReward,
  onEditReward,
  onDeleteReward,
  onOpenCreateHouse,
  onEditHouse,
  onDeleteHouse,
  handleUpdatePurchaseStatus,
  handleUpdateSkinPrice,
  handleSaveAllSkinPrices,
}) {
  const [gamificationSubTab, setGamificationSubTab] = useState("items"); // "items" | "skins"
  const [skinSearchTerm, setSkinSearchTerm] = useState("");
  const [skinSortFilter, setSkinSortFilter] = useState("all"); // "all" | "cheapest" | "expensive" | "modified"

  const modifiedCount = skinRewards.filter(
    (s) =>
      skinPriceDrafts[s.id] !== undefined &&
      parseInt(skinPriceDrafts[s.id], 10) !== s.cost_coins
  ).length;

  const filteredSkins = skinRewards
    .filter((s) => s.name.toLowerCase().includes(skinSearchTerm.toLowerCase()))
    .sort((a, b) => {
      if (skinSortFilter === "cheapest") return a.cost_coins - b.cost_coins;
      if (skinSortFilter === "expensive") return b.cost_coins - a.cost_coins;
      if (skinSortFilter === "modified") {
        const aM = parseInt(skinPriceDrafts[a.id], 10) !== a.cost_coins;
        const bM = parseInt(skinPriceDrafts[b.id], 10) !== b.cost_coins;
        return (bM ? 1 : 0) - (aM ? 1 : 0);
      }
      return a.name.localeCompare(b.name);
    });

  return (
    <div className="space-y-6">
      {/* Sub-tab Switcher (Premios del Aula | Bazar de Skins | Tienda Pokémon — Todo aislado por clase) */}
      <div className="apple-segmented-control w-fit flex-wrap">
        <button
          type="button"
          onClick={() => setGamificationSubTab("items")}
          className={`apple-segmented-item ${
            gamificationSubTab === "items" ? "active" : ""
          }`}
        >
          <ShoppingBag className="w-4 h-4" /> Premios &amp; Casas
        </button>
        <button
          type="button"
          onClick={() => setGamificationSubTab("skins")}
          className={`apple-segmented-item ${
            gamificationSubTab === "skins" ? "active" : ""
          }`}
        >
          <Sparkles className="w-4 h-4" /> Bazar de Skins
          {modifiedCount > 0 && (
            <span className="w-2 h-2 rounded-full bg-[#D97706]" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setGamificationSubTab("pokemon")}
          className={`apple-segmented-item ${
            gamificationSubTab === "pokemon" ? "active" : ""
          }`}
        >
          <span>🐾</span> Tienda Pokémon
        </button>
      </div>

      {/* ---- SUB-TAB: ITEMS & CASAS ---- */}
      {gamificationSubTab === "items" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Rewards Management */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight">Tienda Notyx</h3>
              <Button
                onClick={onOpenCreateReward}
                className="rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white h-10 px-4 gap-2 font-semibold text-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Crear Premio
              </Button>
            </div>
            <div className="grid gap-3">
              {rewards.map((r) => (
                <div
                  key={r.id}
                  className={`rounded-2xl p-4 sm:p-5 border flex items-center justify-between transition-[border-color,box-shadow] duration-150 group shadow-[0_2px_6px_rgba(20,23,31,0.04)] ${
                    r.category === "game_pass"
                      ? "border-[#A7F3D0] bg-[#ECFDF5]"
                      : "bg-white border-[#E2DEC9] hover:border-[#D5D0BC]"
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center border ${
                        r.category === "game_pass"
                          ? "bg-white border-[#A7F3D0]"
                          : "bg-[#F6F5F0] border-[#E2DEC9]"
                      }`}
                    >
                      <RewardIcon
                        reward={r}
                        name={r.name}
                        icon={r.icon}
                        className="w-5 h-5 text-[#14171F]"
                        textClassName="text-xl"
                      />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                        <h4 className="font-['Bricolage_Grotesque'] font-bold text-[#14171F] leading-none">{r.name}</h4>
                        {r.category === "game_pass" && (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white text-[#065F46] border border-[#A7F3D0]">
                            Pase de Juego
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#475063] font-medium">
                        {r.category === "game_pass" && r.metadata?.game_name
                          ? `${r.metadata.game_name} · ${r.metadata.duration_minutes || 60} min`
                          : r.description || "Sin descripción"}
                      </p>
                      <p className="text-[11px] font-mono font-bold tabular-nums text-[#D97706] mt-1 flex items-center gap-1">
                        <LucideCoins className="w-3.5 h-3.5" /> {r.cost_coins} Coins
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button onClick={() => onEditReward(r)} variant="ghost" size="icon" className="rounded-lg">
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button
                      onClick={() => onDeleteReward(r.id)}
                      variant="ghost"
                      size="icon"
                      className="rounded-lg text-[#DC2626] hover:bg-[#FEF2F2]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
              {rewards.length === 0 && (
                <p className="text-center py-10 text-[#6E7687] font-medium italic bg-white rounded-2xl border border-[#E2DEC9]">No hay premios creados.</p>
              )}
            </div>

            {/* Pending Purchases Section */}
            <div className="pt-6 space-y-4">
              <h3 className="text-xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight flex items-center gap-2.5">
                <ShoppingCart className="w-5 h-5 text-[#059669]" />
                Compras Pendientes
              </h3>
              <div className="space-y-3">
                {purchases
                  .filter((p) => p.status === "pending")
                  .map((p) => (
                    <div
                      key={p.id}
                      className="bg-[#ECFDF5] rounded-2xl p-4 sm:p-5 border border-[#A7F3D0] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center border border-[#A7F3D0]">
                          <RewardIcon
                            reward={p.rewards}
                            name={p.rewards?.name}
                            icon={p.rewards?.icon}
                            className="w-5 h-5 text-[#059669]"
                            textClassName="text-xl"
                          />
                        </div>
                        <div>
                          <h4 className="font-['Bricolage_Grotesque'] font-bold text-[#14171F] leading-none mb-1">
                            {p.student_name || p.profiles?.full_name || "Estudiante"}
                          </h4>
                          <p className="text-xs text-[#065F46] font-medium">
                            Compró: <span className="font-bold uppercase tracking-tight">{p.rewards?.name}</span>
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          onClick={() => handleUpdatePurchaseStatus(p.id, "delivered")}
                          className="bg-[#059669] hover:bg-[#047857] text-white rounded-xl h-9 px-3.5 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" /> Entregar
                        </Button>
                        <Button
                          onClick={() => handleUpdatePurchaseStatus(p.id, "cancelled")}
                          variant="ghost"
                          className="text-[#DC2626] hover:bg-[#FEF2F2] rounded-xl h-9 px-3 font-semibold text-xs cursor-pointer"
                        >
                          Rechazar
                        </Button>
                      </div>
                    </div>
                  ))}
                {purchases.filter((p) => p.status === "pending").length === 0 && (
                  <div className="bg-[#FBF9F5] rounded-2xl p-8 text-center border border-dashed border-[#D5D0BC]">
                    <CheckCircle2 className="w-8 h-8 text-[#D5D0BC] mx-auto mb-2" />
                    <p className="text-[#6E7687] font-medium italic text-sm">No hay compras por entregar.</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* House Management */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight">Casas y Escudos</h3>
              <Button
                onClick={onOpenCreateHouse}
                className="rounded-xl bg-[#3730A3] hover:bg-[#2A2380] text-white h-10 px-4 gap-2 font-semibold text-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Nueva Casa
              </Button>
            </div>
            <div className="grid gap-4">
              {houses.map((h) => (
                <div
                  key={h.id}
                  className="bg-white rounded-2xl p-5 border border-[#E2DEC9] hover:border-[#D5D0BC] shadow-[0_2px_6px_rgba(20,23,31,0.04)] transition-[border-color] duration-150 group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="text-3xl w-14 h-14 rounded-xl bg-[#F6F5F0] flex items-center justify-center border border-[#E2DEC9]">
                        {h.icon}
                      </div>
                      <div>
                        <h4 className="font-['Bricolage_Grotesque'] font-bold text-lg text-[#14171F]">{h.name}</h4>
                        <div className="flex items-center gap-2 mt-1">
                          <div className="w-3 h-3 rounded-full border border-[#D5D0BC]" style={{ backgroundColor: h.color }} />
                          <span className="text-[10px] font-bold text-[#6E7687] uppercase tracking-wider">
                            Identificador de Casa
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button onClick={() => onEditHouse(h)} variant="outline" size="icon" className="rounded-lg border-[#D5D0BC]">
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        onClick={() => onDeleteHouse(h.id)}
                        variant="outline"
                        size="icon"
                        className="rounded-lg text-[#DC2626] hover:bg-[#FEF2F2] border-[#FECACA]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
              {houses.length === 0 && (
                <p className="text-center py-10 text-[#6E7687] font-medium italic bg-white rounded-2xl border border-[#E2DEC9]">No hay casas registradas.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ---- SUB-TAB: SKINS DE TARJETAS ---- */}
      {gamificationSubTab === "skins" && (
        <div className="space-y-5 animate-in fade-in duration-300">
          {/* Header Banner */}
          <div className="bg-[#14171F] rounded-2xl p-6 text-white border border-[#2A2E3D] shadow-[0_2px_8px_rgba(20,23,31,0.12)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="flex items-center gap-4">
                <div className="bg-[#3730A3] p-3.5 rounded-xl border border-[#4F46E5]">
                  <Sparkles className="w-6 h-6 text-white" />
                </div>
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#C7D2FE] bg-white/10 px-2.5 py-0.5 rounded-full">
                    Bazar Único · {className || "Esta Clase"}
                  </span>
                  <h2 className="text-xl sm:text-2xl font-['Bricolage_Grotesque'] font-extrabold tracking-tight mt-1">
                    Catálogo y Precios de Skins
                  </h2>
                  <p className="text-[#A8B0C2] text-xs font-mono tabular-nums mt-0.5">
                    {skinRewards.filter((s) => s.enabled_in_class !== false).length} de {skinRewards.length} skins activas en esta clase ·{" "}
                    {modifiedCount > 0 ? `${modifiedCount} cambios pendientes` : "Configuración independiente por clase"}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {onToggleBazarEnabled && (
                  <Button
                    type="button"
                    onClick={onToggleBazarEnabled}
                    disabled={togglingBazar}
                    className={`rounded-xl h-10 px-4 font-semibold text-xs flex items-center gap-2 cursor-pointer border ${
                      bazarEnabled
                        ? "bg-[#059669]/20 hover:bg-[#059669]/30 text-[#A7F3D0] border-[#059669]/50"
                        : "bg-[#DC2626]/20 hover:bg-[#DC2626]/30 text-[#FECACA] border-[#DC2626]/50"
                    }`}
                  >
                    {bazarEnabled ? <CheckCircle2 className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                    {bazarEnabled ? "Bazar Activo en Clase" : "Bazar Pausado en Clase"}
                  </Button>
                )}
                <Button
                  onClick={handleSaveAllSkinPrices}
                  disabled={savingAllSkins || modifiedCount === 0}
                  className="bg-[#3730A3] hover:bg-[#4338CA] text-white rounded-xl h-10 px-5 font-semibold text-xs flex items-center gap-2 disabled:opacity-40 cursor-pointer"
                >
                  {savingAllSkins ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Guardar Todo (<span className="font-mono tabular-nums">{modifiedCount}</span>)
                </Button>
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6E7687]" />
              <input
                type="text"
                placeholder="Buscar skin..."
                value={skinSearchTerm}
                onChange={(e) => setSkinSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#D5D0BC] bg-white text-sm font-medium text-[#14171F] placeholder-[#6E7687] focus:outline-none focus:border-[#3730A3] focus:ring-2 focus:ring-[#3730A3]/15"
              />
            </div>
            <div className="apple-segmented-control w-fit">
              {[
                { id: "all", label: "Todas" },
                { id: "cheapest", label: "Más baratas" },
                { id: "expensive", label: "Más caras" },
                { id: "modified", label: "Modificadas" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSkinSortFilter(opt.id)}
                  className={`apple-segmented-item ${
                    skinSortFilter === opt.id ? "active" : ""
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Skin Grid */}
          {filteredSkins.length === 0 ? (
            <div className="text-center py-16 text-[#6E7687] font-medium italic bg-white rounded-2xl border border-[#E2DEC9]">No se encontraron skins.</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredSkins.map((skin) => {
                const currentDraft = skinPriceDrafts[skin.id] ?? skin.cost_coins;
                const isDirty = parseInt(currentDraft, 10) !== skin.cost_coins;
                const isSaving = savingSkinId === skin.id;
                const isSkinEnabled = skin.enabled_in_class !== false;
                const skinTheme = getSkinByName(skin.name);

                return (
                  <div
                    key={skin.id}
                    className={`bg-white rounded-2xl border overflow-hidden transition-[border-color,box-shadow,opacity] duration-150 shadow-[0_2px_6px_rgba(20,23,31,0.04)] ${
                      !isSkinEnabled ? "opacity-65 border-[#E2DEC9]" : isDirty ? "border-[#3730A3] ring-2 ring-[#3730A3]/15" : "border-[#E2DEC9]"
                    }`}
                  >
                    {/* Skin Preview */}
                    <div
                      className="h-28 relative flex items-center justify-center overflow-hidden"
                      style={{
                        background: skinTheme
                          ? `linear-gradient(135deg, ${skinTheme.bg?.dark || "#14171F"}, ${skinTheme.bg?.light || "#2A2E3D"})`
                          : "#14171F",
                      }}
                    >
                      <div className="relative z-10 text-center">
                        <p className="text-white font-['Bricolage_Grotesque'] font-bold text-sm tracking-tight drop-shadow">{skin.name}</p>
                        {skinTheme?.icon && (
                          <skinTheme.icon
                            className="w-6 h-6 mx-auto mt-1 opacity-80"
                            style={{ color: skinTheme.accent || "#fff" }}
                          />
                        )}
                      </div>
                      {onToggleSkinEnabled && (
                        <button
                          type="button"
                          onClick={() => onToggleSkinEnabled(skin.id)}
                          disabled={isSaving}
                          className={`absolute top-2 left-2 text-[9px] font-mono font-bold uppercase tracking-wider px-2 py-1 rounded-full flex items-center gap-1 cursor-pointer border transition-colors ${
                            isSkinEnabled
                              ? "bg-[#ECFDF5]/95 text-[#065F46] border-[#A7F3D0]"
                              : "bg-[#14171F]/85 text-[#E2DEC9] border-white/20"
                          }`}
                          title={isSkinEnabled ? "Ocultar skin en esta clase" : "Habilitar skin en esta clase"}
                        >
                          {isSkinEnabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                          {isSkinEnabled ? "Activa" : "Oculta"}
                        </button>
                      )}
                      {isDirty && (
                        <div className="absolute top-2 right-2 bg-[#3730A3] text-white text-[9px] font-mono font-bold uppercase tracking-widest px-2 py-0.5 rounded-full">
                          Editado
                        </div>
                      )}
                    </div>

                    {/* Price Editor */}
                    <div className="p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-[#6E7687] uppercase tracking-widest">
                          Precio actual
                        </span>
                        <span className="text-xs font-mono font-bold tabular-nums text-[#14171F] flex items-center gap-1">
                          <LucideCoins className="w-3.5 h-3.5 text-[#D97706]" /> {skin.cost_coins}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <LucideCoins className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#D97706]" />
                          <input
                            type="number"
                            min={0}
                            value={currentDraft}
                            onChange={(e) =>
                              setSkinPriceDrafts((prev) => ({ ...prev, [skin.id]: e.target.value }))
                            }
                            className={`w-full pl-8 pr-2 py-2 rounded-xl border text-sm font-mono font-bold tabular-nums text-[#14171F] focus:outline-none focus:ring-2 transition-[border-color,background-color] duration-150 ${
                              isDirty
                                ? "border-[#3730A3] bg-[#EEF2FF] focus:ring-[#3730A3]/20"
                                : "border-[#D5D0BC] bg-[#F6F5F0] focus:ring-[#3730A3]/15"
                            }`}
                          />
                        </div>
                        <Button
                          onClick={() => handleUpdateSkinPrice(skin.id)}
                          disabled={!isDirty || isSaving}
                          size="icon"
                          className={`rounded-xl w-9 h-9 flex-shrink-0 transition-colors cursor-pointer ${
                            isDirty
                              ? "bg-[#3730A3] hover:bg-[#2A2380] text-white"
                              : "bg-[#EFECE4] text-[#9CA3AF]"
                          }`}
                        >
                          {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ---- SUB-TAB: TIENDA POKÉMON POR CLASE ---- */}
      {gamificationSubTab === "pokemon" && (
        <div className="animate-in fade-in duration-300">
          <PokemonStoreTab
            classId={classId}
            isTeacher={true}
            isDark={false}
          />
        </div>
      )}
    </div>
  );
}
