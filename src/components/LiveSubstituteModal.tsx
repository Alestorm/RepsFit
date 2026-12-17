import React, { useState, useEffect, useMemo } from 'react';
import { X, Search, ShieldCheck, ArrowRightLeft, Hand } from 'lucide-react';
import { Exercise, Equipment, ReadinessCheck } from '../types';
import { matchesQueryTokens, rankSubstituteExercises } from '../utils/searchHelper';
import { Modal } from './Modal';
import { ExerciseIcon } from './ExerciseIcon';

interface LiveSubstituteModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentExercise: Exercise;
  exerciseCatalog: Map<string, Exercise>;
  latestReadiness?: ReadinessCheck | null;
  onSelectSubstitute: (newExerciseId: string) => void;
}

export const LiveSubstituteModal: React.FC<LiveSubstituteModalProps> = ({
  isOpen,
  onClose,
  currentExercise,
  exerciseCatalog,
  latestReadiness,
  onSelectSubstitute
}) => {
  const hasActiveLumbarFatigue = Boolean(
    latestReadiness &&
      (latestReadiness.agujetas.Espalda === 'Alta' ||
        latestReadiness.agujetas.Espalda === 'Media' ||
        latestReadiness.agujetas.Glúteos === 'Alta' ||
        latestReadiness.agujetas.Isquiotibiales === 'Alta' ||
        latestReadiness.nivelEnergia <= 2)
  );

  const hasActiveGripFatigue = Boolean(
    latestReadiness &&
      (latestReadiness.agujetas.Antebrazo === 'Alta' ||
        latestReadiness.agujetas.Antebrazo === 'Media')
  );

  const [filterEquipment, setFilterEquipment] = useState<Equipment | 'Todos'>('Todos');
  const [protectLumbar, setProtectLumbar] = useState(hasActiveLumbarFatigue);
  const [protectGrip, setProtectGrip] = useState(hasActiveGripFatigue);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAllCatalog, setShowAllCatalog] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSearchTerm('');
      setFilterEquipment('Todos');
      setProtectLumbar(hasActiveLumbarFatigue);
      setProtectGrip(hasActiveGripFatigue);
      setShowAllCatalog(false);
    }
  }, [isOpen, currentExercise.id, hasActiveLumbarFatigue, hasActiveGripFatigue]);

  const allExercises = useMemo(
    () => Array.from(exerciseCatalog.values()),
    [exerciseCatalog]
  );

  const rankedCandidates = useMemo(() => {
    return rankSubstituteExercises(currentExercise, allExercises, {
      protectLumbar,
      protectGrip,
      showAllCatalog
    });
  }, [currentExercise, allExercises, protectLumbar, protectGrip, showAllCatalog]);

  const filteredList = useMemo(() => {
    return rankedCandidates.filter(ex => {
      if (filterEquipment !== 'Todos' && ex.equipo !== filterEquipment) return false;
      if (searchTerm.trim()) {
        return matchesQueryTokens(
          [ex.nombre, ex.grupoPrincipal, ...ex.gruposSecundarios, ex.equipo, ex.patronMovimiento],
          searchTerm
        );
      }
      return true;
    });
  }, [rankedCandidates, filterEquipment, searchTerm]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Sustituir Ejercicio en Vivo"
      subtitle={`Reemplazar: ${currentExercise.nombre}`}
      icon={
        <div className="p-2 rounded-xl bg-sky-950/50 text-sky-400">
          <ArrowRightLeft className="w-5 h-5" />
        </div>
      }
    >
      {/* Quick Filters */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-3 pointer-events-none" />
          <input
            type="search"
            placeholder="Buscar sustituto..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full h-10 pl-9 pr-9 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-[var(--accent-primary)]"
          />
          {searchTerm && (
            <button
              type="button"
              aria-label="Limpiar búsqueda"
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-2.5 p-0.5 text-zinc-400 hover:text-zinc-200"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Priority & Scope Toggles */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setProtectLumbar(prev => !prev)}
            className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap flex items-center gap-1.5 border transition ${
              protectLumbar
                ? 'bg-emerald-950/60 border-emerald-600/80 text-emerald-300'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Priorizar lumbar baja</span>
          </button>

          <button
            type="button"
            onClick={() => setProtectGrip(prev => !prev)}
            className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap flex items-center gap-1.5 border transition ${
              protectGrip
                ? 'bg-sky-950/60 border-sky-600/80 text-sky-300'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Hand className="w-3.5 h-3.5 shrink-0" />
            <span>Priorizar agarre bajo</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAllCatalog(prev => !prev)}
            className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap border transition ${
              showAllCatalog
                ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
            }`}
          >
            {showAllCatalog ? 'Todos los grupos' : 'Ver todo el catálogo'}
          </button>
        </div>

        {/* Equipment Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {(['Todos', 'Mancuernas', 'Barra libre', 'Polea', 'Máquina guiada', 'Máquina Smith', 'Peso corporal'] as const).map(eq => (
            <button
              key={eq}
              type="button"
              onClick={() => setFilterEquipment(eq)}
              className={`h-7 px-2.5 rounded-lg text-[11px] font-medium whitespace-nowrap border transition ${
                filterEquipment === eq
                  ? 'border-zinc-500 bg-zinc-800 text-zinc-100'
                  : 'bg-zinc-900/90 border-zinc-800 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
              }`}
            >
              {eq}
            </button>
          ))}
        </div>
      </div>

      {/* Candidate List */}
      <div className="mt-3 space-y-2">
        {filteredList.length === 0 ? (
          <div className="py-6 text-center space-y-2">
            <p className="text-xs text-zinc-500">
              No se encontraron ejercicios compatibles con los filtros seleccionados.
            </p>
            {!showAllCatalog && (
              <button
                type="button"
                onClick={() => setShowAllCatalog(true)}
                className="text-xs font-bold underline"
                style={{ color: 'var(--accent-primary)' }}
              >
                Buscar en todo el catálogo
              </button>
            )}
          </div>
        ) : (
          filteredList.map(candidate => {
            const isDirectEquiv = currentExercise.equivalentes.includes(candidate.id);

            return (
              <button
                key={candidate.id}
                type="button"
                onClick={() => {
                  onSelectSubstitute(candidate.id);
                  onClose();
                }}
                className="w-full text-left p-3 rounded-xl bg-zinc-900/80 border border-zinc-800 hover:border-zinc-600 transition flex items-center justify-between gap-2.5 group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <ExerciseIcon exercise={candidate} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-zinc-100 group-hover:text-[var(--accent-primary)] transition">
                        {candidate.nombre}
                      </span>
                      {isDirectEquiv && (
                        <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-400 font-bold border border-emerald-800">
                          Equivalente directo
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-[11px] text-zinc-400 flex-wrap">
                      <span>{candidate.equipo}</span>
                      <span>•</span>
                      <span>{candidate.patronMovimiento}</span>
                      {candidate.demandaLumbar === 'Baja' && (
                        <span className="text-emerald-400 text-[10px]">• Lumbar Baja</span>
                      )}
                      {candidate.demandaAgarre === 'Baja' && protectGrip && (
                        <span className="text-sky-400 text-[10px]">• Agarre Bajo</span>
                      )}
                    </div>
                  </div>
                </div>
                <span
                  className="text-xs font-bold px-3 py-1.5 rounded-lg transition shrink-0"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
                >
                  Elegir
                </span>
              </button>
            );
          })
        )}
      </div>
    </Modal>
  );
};
