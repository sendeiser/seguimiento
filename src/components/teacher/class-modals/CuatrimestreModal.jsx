import { CalendarPlus, X } from "lucide-react";
import { Button } from "../../ui/button";

export default function CuatrimestreModal({
  isOpen,
  onClose,
  activeCuatrimestre,
  setActiveCuatrimestre,
  handleResetCuatrimestreGrades,
  toast,
}) {
  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal max-w-xl" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} className="modal-close">
          <X className="w-5 h-5" />
        </button>

        <div className="mb-5">
          <div className="w-12 h-12 bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE] rounded-xl flex items-center justify-center mb-3.5">
            <CalendarPlus className="w-6 h-6" />
          </div>
          <h3 className="text-xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight">
            Gestión de Cuatrimestres y Notas
          </h3>
          <p className="text-[#475063] font-medium text-sm mt-1">
            Configurá el cuatrimestre activo o reiniciá las notas cargadas para el nuevo periodo.
          </p>
        </div>

        <div className="space-y-4">
          <div className="bg-[#F6F5F0] p-4 rounded-xl border border-[#E2DEC9] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#6E7687] uppercase tracking-wider">
                Cuatrimestre Activo para Nuevas Sesiones
              </span>
              <span className="text-xs font-mono font-bold text-[#3730A3] bg-[#EEF2FF] border border-[#C7D2FE] px-2.5 py-0.5 rounded-lg">
                {activeCuatrimestre}º Cuatrimestre
              </span>
            </div>
            <div className="flex gap-2 pt-1">
              <Button
                onClick={() => {
                  setActiveCuatrimestre(1);
                  toast("1º Cuatrimestre configurado como activo", "info");
                }}
                variant={activeCuatrimestre === 1 ? "default" : "outline"}
                className="flex-1 rounded-xl font-semibold text-xs h-10"
              >
                1º Cuatrimestre
              </Button>
              <Button
                onClick={() => {
                  setActiveCuatrimestre(2);
                  toast("¡2º Cuatrimestre activado para nuevas sesiones!", "success");
                }}
                variant={activeCuatrimestre === 2 ? "default" : "outline"}
                className="flex-1 rounded-xl font-semibold text-xs h-10"
              >
                2º Cuatrimestre
              </Button>
            </div>
          </div>

          <div className="border-t border-[#E2DEC9] pt-4 space-y-3">
            <h4 className="text-[10px] font-bold text-[#6E7687] uppercase tracking-widest">
              Acciones de Reinicio de Notas
            </h4>

            <div className="p-4 bg-[#EEF2FF] rounded-xl border border-[#C7D2FE] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-['Bricolage_Grotesque'] font-bold text-[#14171F] text-sm">Resetear Notas del 2º Cuatrimestre</p>
                <p className="text-[#475063] text-xs font-medium">
                  Borra las notas registradas en el 2ºC para empezar de cero. Mantiene el 1ºC intacto.
                </p>
              </div>
              <Button
                onClick={() => handleResetCuatrimestreGrades(2)}
                className="bg-[#3730A3] hover:bg-[#2A2380] text-white rounded-xl h-10 px-4 font-semibold text-xs shrink-0 cursor-pointer"
              >
                Resetear 2ºC
              </Button>
            </div>

            <div className="p-4 bg-[#FEF2F2] rounded-xl border border-[#FECACA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-['Bricolage_Grotesque'] font-bold text-[#991B1B] text-sm">Resetear Notas del 1º Cuatrimestre</p>
                <p className="text-[#B91C1C] text-xs font-medium">
                  Borra únicamente las notas cargadas durante el 1er Cuatrimestre.
                </p>
              </div>
              <Button
                onClick={() => handleResetCuatrimestreGrades(1)}
                variant="outline"
                className="border-[#FCA5A5] bg-white text-[#DC2626] hover:bg-[#FEE2E2] rounded-xl h-10 px-4 font-semibold text-xs shrink-0 cursor-pointer"
              >
                Resetear 1ºC
              </Button>
            </div>
          </div>

          <div className="pt-2">
            <Button
              variant="ghost"
              onClick={onClose}
              className="w-full h-10 rounded-xl font-semibold text-[#475063] hover:bg-[#EFECE4] cursor-pointer text-xs"
            >
              Cerrar
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
