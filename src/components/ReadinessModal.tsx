import React, { useState, useEffect } from 'react';
import { BatteryCharging, HeartPulse, Check } from 'lucide-react';
import { MuscleGroup, DemandLevel, ReadinessCheck } from '../types';
import { ALL_MUSCLE_GROUPS } from '../utils/fatigueEngine';
import { Modal } from './Modal';

interface ReadinessModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (check: ReadinessCheck) => void;
  initialCheck?: ReadinessCheck | null;
}

export const ReadinessModal: React.FC<ReadinessModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialCheck
}) => {
  const [energy, setEnergy] = useState<number>(initialCheck?.nivelEnergia ?? 4);
  const [soreness, setSoreness] = useState<Partial<Record<MuscleGroup, DemandLevel>>>(
    initialCheck?.agujetas ?? {}
  );
  const [notes, setNotes] = useState<string>(initialCheck?.notas ?? '');

  useEffect(() => {
    if (isOpen) {
      setEnergy(initialCheck?.nivelEnergia ?? 4);
      setSoreness(initialCheck?.agujetas ?? {});
      setNotes(initialCheck?.notas ?? '');
    }
  }, [isOpen, initialCheck]);

  const energyLabels: Record<number, { text: string; color: string }> = {
    1: { text: 'Agotado / Sin recuperación', color: 'text-red-400' },
    2: { text: 'Baja energía', color: 'text-orange-400' },
    3: { text: 'Energía normal', color: 'text-yellow-400' },
    4: { text: 'Buena energía', color: 'text-emerald-400' },
    5: { text: 'Óptimo / 100% recuperado', color: 'text-lime-400' }
  };

  const handleToggleSoreness = (muscle: MuscleGroup) => {
    const current = soreness[muscle];
    let next: DemandLevel | undefined;
    if (!current) next = 'Media';
    else if (current === 'Media') next = 'Alta';
    else next = undefined;

    setSoreness(prev => {
      const copy = { ...prev };
      if (!next) delete copy[muscle];
      else copy[muscle] = next;
      return copy;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const today = new Date().toISOString().split('T')[0];
    const newCheck: ReadinessCheck = {
      id: `readiness-${today}`,
      fecha: today,
      timestamp: Date.now(),
      nivelEnergia: energy,
      agujetas: soreness,
      notas: notes.trim()
    };
    onSave(newCheck);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Chequeo Físico & Fatiga"
      subtitle="Adapta el volumen y previene lesiones"
      icon={
        <div className="p-2 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
          <HeartPulse className="w-5 h-5" />
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Energy Rating */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
              <BatteryCharging className="w-4 h-4 text-emerald-400" />
              Nivel de Energía Hoy
            </label>
            <span className={`text-xs font-bold ${energyLabels[energy].color}`}>
              {energy}/5 — {energyLabels[energy].text}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map(num => (
              <button
                key={num}
                type="button"
                onClick={() => setEnergy(num)}
                className={`h-11 rounded-xl font-bold text-sm transition-all flex items-center justify-center border ${
                  energy === num
                    ? 'border-transparent shadow-md'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:bg-zinc-800'
                }`}
                style={
                  energy === num
                    ? { backgroundColor: 'var(--accent-primary)', color: 'var(--accent-foreground)' }
                    : {}
                }
              >
                {num}
              </button>
            ))}
          </div>
        </div>

        {/* Soreness by Muscle */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <label className="text-xs font-semibold text-zinc-300">
              Dolor Muscular o Molestias
            </label>
            <span className="text-[11px] text-zinc-400 text-right">Toca: OK / Leve / Alta</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {ALL_MUSCLE_GROUPS.map(muscle => {
              const level = soreness[muscle];
              let badgeClass = 'border-zinc-800 bg-zinc-900 text-zinc-400';
              if (level === 'Media') {
                badgeClass = 'border-amber-500/50 bg-amber-500/10 text-amber-300 font-medium';
              } else if (level === 'Alta') {
                badgeClass = 'border-red-500/60 bg-red-500/20 text-red-300 font-bold';
              }

              return (
                <button
                  key={muscle}
                  type="button"
                  onClick={() => handleToggleSoreness(muscle)}
                  className={`p-2.5 rounded-xl border text-xs text-left transition flex items-center justify-between ${badgeClass}`}
                >
                  <span className="truncate">{muscle}</span>
                  <span className="text-[10px] uppercase font-bold ml-1 shrink-0">
                    {level === 'Alta' ? 'Alta' : level === 'Media' ? 'Leve' : 'OK'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Physical Notes */}
        <div>
          <label className="text-xs font-semibold text-zinc-300 block mb-1">
            Notas Físicas o Molestias Particulares
          </label>
          <input
            type="text"
            placeholder="Ej. Molestia leve en hombro derecho, evitar peso libre"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            className="w-full h-11 px-3 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-[var(--accent-primary)]"
          />
        </div>

        {/* Submit */}
        <button
          type="submit"
          className="w-full h-12 rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-lg transition active:scale-[0.98]"
          style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-foreground)' }}
        >
          <Check className="w-4 h-4 stroke-[2.5]" />
          Guardar Estado Físico
        </button>
      </form>
    </Modal>
  );
};
