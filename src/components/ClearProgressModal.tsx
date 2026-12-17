import React, { useState, useEffect } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { Modal } from './Modal';

interface ClearProgressModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmClear: () => Promise<void> | void;
}

const CONFIRM_KEYWORD = 'ELIMINAR';

export const ClearProgressModal: React.FC<ClearProgressModalProps> = ({
  isOpen,
  onClose,
  onConfirmClear
}) => {
  const [confirmInput, setConfirmInput] = useState('');
  const [isClearing, setIsClearing] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setConfirmInput('');
      setIsClearing(false);
    }
  }, [isOpen]);

  const isConfirmed = confirmInput.trim().toUpperCase() === CONFIRM_KEYWORD;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConfirmed || isClearing) return;
    setIsClearing(true);
    try {
      await onConfirmClear();
      onClose();
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Limpiar Progreso Total"
      subtitle="Esta acción no se puede deshacer"
      maxWidthClass="max-w-md"
      icon={
        <div className="p-2 rounded-xl bg-red-950/70 text-red-400 border border-red-800/60">
          <AlertTriangle className="w-5 h-5" />
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="p-3 rounded-xl bg-red-950/35 border border-red-900/60 text-red-200 space-y-1.5 leading-relaxed">
          <p className="font-bold">Se borrarán de forma permanente:</p>
          <ul className="list-disc pl-4 space-y-0.5 text-red-300/90">
            <li>Todos tus entrenamientos completados y la sesión en curso.</li>
            <li>El historial del calendario semanal y las gráficas de volumen.</li>
            <li>Tus registros de chequeo físico y molestias reportadas.</li>
          </ul>
          <p className="text-[11px] text-zinc-400 pt-1">
            Tus rutinas, ejercicios propios y ajustes de apariencia se mantendrán intactos.
          </p>
        </div>

        <div>
          <label
            htmlFor="confirm-clear-progress-input"
            className="block font-semibold text-zinc-200 mb-1.5"
          >
            Escribe <span className="font-black text-red-400 tracking-wider">{CONFIRM_KEYWORD}</span> para confirmar:
          </label>
          <input
            id="confirm-clear-progress-input"
            type="text"
            autoComplete="off"
            placeholder={`Escribe ${CONFIRM_KEYWORD}`}
            value={confirmInput}
            onChange={e => setConfirmInput(e.target.value)}
            className="w-full h-11 px-3 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-100 placeholder-zinc-500 font-semibold tracking-wide focus:outline-none focus:border-red-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={isClearing}
            className="h-11 rounded-xl bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 text-zinc-200 font-semibold transition"
          >
            Cancelar
          </button>

          <button
            type="submit"
            disabled={!isConfirmed || isClearing}
            className="h-11 rounded-xl bg-red-600 hover:bg-red-500 disabled:bg-zinc-800 disabled:text-zinc-500 disabled:border disabled:border-zinc-700 text-white font-bold flex items-center justify-center gap-1.5 transition"
          >
            <Trash2 className="w-4 h-4" />
            <span>{isClearing ? 'Limpiando...' : 'Eliminar Todo'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
