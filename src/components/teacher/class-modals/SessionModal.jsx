import { Button } from "../../ui/button";

export default function SessionModal({
  isOpen,
  onClose,
  editingSession,
  sessionForm,
  setSessionForm,
  onSaveSession,
}) {
  if (!isOpen) return null;

  return (
    <div className="modal-backdrop">
      <div className="modal max-w-sm space-y-5">
        <div>
          <h3 className="text-xl font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight mb-1">
            {editingSession ? "Editar Sesión" : "Nueva Sesión"}
          </h3>
          <p className="text-[#475063] text-xs font-medium">
            Seleccioná la fecha y el período de la clase.
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-[#6E7687] mb-1.5 block">
              Fecha de la Clase
            </label>
            <input
              type="date"
              className="input font-mono tabular-nums"
              value={sessionForm.date}
              onChange={(e) => setSessionForm({ ...sessionForm, date: e.target.value })}
            />
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-[#6E7687] mb-1.5 block">
              Cuatrimestre
            </label>
            <select
              className="input"
              value={sessionForm.cuatrimestre || 1}
              onChange={(e) => setSessionForm({ ...sessionForm, cuatrimestre: Number(e.target.value) })}
            >
              <option value={1}>1º Cuatrimestre</option>
              <option value={2}>2º Cuatrimestre</option>
            </select>
          </div>

          <div className="flex flex-col gap-2 pt-2">
            <Button
              onClick={onSaveSession}
              className="h-11 rounded-xl bg-[#3730A3] hover:bg-[#2A2380] text-white font-semibold tracking-wide text-xs cursor-pointer"
            >
              {editingSession ? "Actualizar Sesión" : "Comenzar Clase"}
            </Button>
            <Button
              variant="ghost"
              onClick={onClose}
              className="h-10 rounded-xl font-semibold text-[#475063] hover:bg-[#EFECE4] cursor-pointer text-xs"
            >
              Cancelar
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
