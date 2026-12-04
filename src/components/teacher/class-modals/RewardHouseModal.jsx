import { Button } from "../../ui/button";

export default function RewardHouseModal({
  showRewardModal,
  showHouseModal,
  onClose,
  editingItem,
  modalForm,
  setModalForm,
  handleSaveReward,
  handleSaveHouse,
}) {
  if (!showRewardModal && !showHouseModal) return null;

  return (
    <div className="modal-backdrop">
      <div className="modal max-w-md max-h-[90vh] overflow-y-auto space-y-5">
        <h3 className="text-xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight">
          {editingItem ? "Editar" : "Crear"} {showRewardModal ? "Premio" : "Casa"}
        </h3>
        <div className="space-y-4">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-[#6E7687] mb-1.5 block">
              Nombre
            </label>
            <input
              className="input"
              value={modalForm.name}
              onChange={(e) => setModalForm({ ...modalForm, name: e.target.value })}
            />
          </div>

          {showRewardModal && (
            <>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#6E7687] mb-1.5 block">
                  Costo en Coins
                </label>
                <input
                  type="number"
                  className="input font-mono tabular-nums"
                  value={modalForm.cost_coins}
                  onChange={(e) => setModalForm({ ...modalForm, cost_coins: e.target.value })}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#6E7687] mb-1.5 block">
                  Descripción
                </label>
                <textarea
                  className="input min-h-[84px]"
                  rows={3}
                  value={modalForm.description}
                  onChange={(e) => setModalForm({ ...modalForm, description: e.target.value })}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#6E7687] mb-1.5 block">
                  Categoría
                </label>
                <select
                  className="input"
                  value={modalForm.category}
                  onChange={(e) => setModalForm({ ...modalForm, category: e.target.value })}
                >
                  <option value="item">Objeto Físico / Ventaja</option>
                  <option value="game_pass">Pase de Juego (Temporal)</option>
                </select>
              </div>
              {modalForm.category === "game_pass" && (
                <div className="space-y-3 animate-in fade-in duration-200">
                  <div className="p-3 bg-[#ECFDF5] rounded-xl border border-[#A7F3D0]">
                    <p className="text-[10px] font-bold text-[#065F46] uppercase tracking-widest">
                      🎮 Pase de Juego Temporal
                    </p>
                    <p className="text-xs text-[#047857] font-medium mt-0.5">
                      El alumno podrá jugar durante el tiempo indicado
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-bold uppercase tracking-widest text-[#6E7687] mb-1.5 block">
                        Juego a Desbloquear
                      </label>
                      <select
                        className="input"
                        value={modalForm.game_name || "Sudoku"}
                        onChange={(e) => setModalForm({ ...modalForm, game_name: e.target.value })}
                      >
                        <option value="Sudoku">🧩 Sudoku</option>
                        <option value="Pyramid">🔺 Pirámide Numérica</option>
                        <option value="Memory Match">🃏 Memory Match</option>
                        <option value="Math Blitz">⚡ Math Blitz</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold uppercase tracking-widest text-[#6E7687] mb-1.5 block">
                        Duración (min)
                      </label>
                      <input
                        type="number"
                        min="5"
                        max="120"
                        className="input font-mono tabular-nums"
                        value={modalForm.duration_minutes || 60}
                        onChange={(e) => setModalForm({ ...modalForm, duration_minutes: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-[#6E7687] mb-1.5 block">
                Icono (Emoji)
              </label>
              <input
                className="input text-center text-2xl h-14"
                value={modalForm.icon}
                onChange={(e) => setModalForm({ ...modalForm, icon: e.target.value })}
              />
            </div>
            {showHouseModal && (
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#6E7687] mb-1.5 block">
                  Color
                </label>
                <input
                  type="color"
                  className="w-full h-14 bg-[#F6F5F0] border border-[#D5D0BC] rounded-xl p-1.5 cursor-pointer"
                  value={modalForm.color}
                  onChange={(e) => setModalForm({ ...modalForm, color: e.target.value })}
                />
              </div>
            )}
          </div>

          <div className="flex gap-2.5 pt-3 border-t border-[#E2DEC9]">
            <Button
              onClick={showRewardModal ? handleSaveReward : handleSaveHouse}
              className="flex-1 h-11 rounded-xl bg-[#3730A3] hover:bg-[#2A2380] text-white font-semibold tracking-wide text-xs cursor-pointer"
            >
              Guardar Cambios
            </Button>
            <Button
              variant="ghost"
              onClick={onClose}
              className="flex-1 h-11 rounded-xl font-semibold text-[#475063] hover:bg-[#EFECE4] cursor-pointer text-xs"
            >
              Cancelar
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
