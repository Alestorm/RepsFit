import React, { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  ShieldCheck,
  ExternalLink,
  ChevronRight,
  X,
  Check,
  Link2,
  RotateCcw,
  Play
} from 'lucide-react';
import { Exercise, MuscleGroup, MovementPattern, Equipment, DemandLevel, VideoSearchPrefs } from '../types';
import { ALL_MUSCLE_GROUPS } from '../utils/fatigueEngine';
import { getExerciseVideoUrl, isOnline } from '../utils/videoHelper';
import { filterExercises } from '../utils/searchHelper';
import { Modal } from './Modal';
import { AnatomyMap } from './AnatomyMap';
import { ExerciseIcon } from './ExerciseIcon';

interface ExercisesCatalogViewProps {
  exercises: Exercise[];
  videoSearchPrefs?: VideoSearchPrefs;
  onSaveExercise: (exercise: Exercise) => void;
}

export const ExercisesCatalogView: React.FC<ExercisesCatalogViewProps> = ({
  exercises,
  videoSearchPrefs,
  onSaveExercise
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | 'Todos'>('Todos');
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | 'Todos'>('Todos');
  const [filterLowLumbar, setFilterLowLumbar] = useState(false);

  // Modals
  const [viewingExercise, setViewingExercise] = useState<Exercise | null>(null);
  const [editingVideoUrl, setEditingVideoUrl] = useState('');
  const [videoSavedBanner, setVideoSavedBanner] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Create Form State
  const [customName, setCustomName] = useState('');
  const [customMuscle, setCustomMuscle] = useState<MuscleGroup>('Pecho');
  const [customPattern, setCustomPattern] = useState<MovementPattern>('Empuje horizontal');
  const [customEquipment, setCustomEquipment] = useState<Equipment>('Barra libre');
  const [customLumbar, setCustomLumbar] = useState<DemandLevel>('Baja');
  const [customGrip, setCustomGrip] = useState<DemandLevel>('Baja');
  const [customVideoUrl, setCustomVideoUrl] = useState('');
  const [customCues, setCustomCues] = useState('');
  const [showAdvancedFields, setShowAdvancedFields] = useState(false);

  const online = isOnline();

  const filteredExercises = useMemo(() => {
    return filterExercises(exercises, {
      searchTerm,
      muscle: selectedMuscle,
      equipment: selectedEquipment,
      lowLumbarOnly: filterLowLumbar
    });
  }, [exercises, searchTerm, selectedMuscle, selectedEquipment, filterLowLumbar]);

  const hasActiveFilters =
    searchTerm.trim().length > 0 ||
    selectedMuscle !== 'Todos' ||
    selectedEquipment !== 'Todos' ||
    filterLowLumbar;

  const handleResetFilters = () => {
    setSearchTerm('');
    setSelectedMuscle('Todos');
    setSelectedEquipment('Todos');
    setFilterLowLumbar(false);
  };

  const handleOpenExerciseDetail = (ex: Exercise) => {
    setViewingExercise(ex);
    setEditingVideoUrl(ex.videoUrl || '');
    setVideoSavedBanner(false);
  };

  const handleSaveFixedVideoUrl = () => {
    if (!viewingExercise) return;
    const updated: Exercise = {
      ...viewingExercise,
      videoUrl: editingVideoUrl.trim() || undefined
    };
    onSaveExercise(updated);
    setViewingExercise(updated);
    setVideoSavedBanner(true);
    setTimeout(() => setVideoSavedBanner(false), 2500);
  };

  const handleCreateExercise = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;

    const newEx: Exercise = {
      id: `custom-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      nombre: customName.trim(),
      grupoPrincipal: customMuscle,
      gruposSecundarios: [],
      patronMovimiento: customPattern,
      equipo: customEquipment,
      demandaLumbar: customLumbar,
      demandaAgarre: customGrip,
      equivalentes: [],
      esPersonalizado: true,
      videoUrl: customVideoUrl.trim() || undefined,
      visuals: {
        cues: customCues
          .split('\n')
          .map(c => c.trim())
          .filter(Boolean)
      }
    };

    onSaveExercise(newEx);
    setShowCreateModal(false);
    setShowAdvancedFields(false);
    setCustomName('');
    setCustomVideoUrl('');
    setCustomCues('');
  };

  return (
    <div className="p-4 space-y-4 max-w-lg mx-auto pb-28 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-black text-zinc-100">Catálogo de Ejercicios</h2>
          <p className="text-xs text-zinc-400">
            {hasActiveFilters
              ? `${filteredExercises.length} de ${exercises.length} ejercicios`
              : `${exercises.length} movimientos fundamentales`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="h-9 px-3 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-md transition"
          style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-foreground)' }}
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          Crear Propio
        </button>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3.5 pointer-events-none" />
        <input
          type="search"
          aria-label="Buscar ejercicio, músculo o equipo"
          placeholder="Buscar ejercicio, músculo o equipo..."
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
          className="w-full h-11 pl-10 pr-10 rounded-2xl bg-[#18181B] border border-[#27272A] text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-[var(--accent-primary)] shadow-sm"
        />
        {searchTerm.length > 0 && (
          <button
            type="button"
            aria-label="Limpiar búsqueda"
            onClick={() => setSearchTerm('')}
            className="absolute right-3 top-2.5 p-1 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Muscle Filter Horizontal Scroller */}
      <div className="flex items-center gap-1.5 overflow-x-auto thin-scrollbar pb-1.5">
        <button
          type="button"
          onClick={() => setSelectedMuscle('Todos')}
          className={`h-8 px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
            selectedMuscle === 'Todos'
              ? 'bg-zinc-800 text-zinc-100 shadow-sm border border-zinc-600'
              : 'bg-[#18181B] border border-[#27272A] text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Todos
        </button>
        {ALL_MUSCLE_GROUPS.map(muscle => (
          <button
            key={muscle}
            type="button"
            onClick={() => setSelectedMuscle(muscle)}
            className={`h-8 px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
              selectedMuscle === muscle
                ? 'bg-zinc-800 text-zinc-100 shadow-sm border border-zinc-600'
                : 'bg-[#18181B] border border-[#27272A] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {muscle}
          </button>
        ))}
      </div>

      {/* Secondary filter chips: Lumbar and Equipment */}
      <div className="flex items-center gap-2 overflow-x-auto thin-scrollbar pb-1.5 text-[11px]">
        <button
          type="button"
          onClick={() => setFilterLowLumbar(!filterLowLumbar)}
          className={`h-7 px-2.5 rounded-lg font-medium flex items-center gap-1 whitespace-nowrap transition ${
            filterLowLumbar
              ? 'bg-emerald-950/60 border border-emerald-600/80 text-emerald-300'
              : 'bg-zinc-900 border border-zinc-800 text-zinc-400'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          Baja demanda lumbar
        </button>

        {(['Todos', 'Barra libre', 'Mancuernas', 'Polea', 'Máquina guiada', 'Máquina Smith', 'Peso corporal'] as const).map(eq => (
          <button
            key={eq}
            type="button"
            onClick={() => setSelectedEquipment(eq)}
            className={`h-7 px-2.5 rounded-lg font-medium whitespace-nowrap border transition ${
              selectedEquipment === eq
                ? 'border-zinc-500 bg-zinc-800 text-zinc-100'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:bg-zinc-800'
            }`}
          >
            {eq}
          </button>
        ))}
      </div>

      {/* Exercises List */}
      <div className="space-y-2">
        {filteredExercises.length === 0 ? (
          <div className="bg-[#18181B] border border-[#27272A] rounded-2xl p-8 text-center space-y-3">
            <p className="text-xs text-zinc-400">
              No se encontraron ejercicios con los filtros seleccionados.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-800 text-zinc-200 text-xs font-semibold hover:bg-zinc-700 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Limpiar filtros
              </button>
            )}
          </div>
        ) : (
          filteredExercises.map(ex => (
            <button
              key={ex.id}
              type="button"
              onClick={() => handleOpenExerciseDetail(ex)}
              className="w-full text-left bg-[#18181B] border border-[#27272A] rounded-2xl p-3.5 hover:border-zinc-700 transition flex items-center justify-between gap-3 shadow-sm group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <ExerciseIcon exercise={ex} size="md" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-zinc-100 group-hover:text-[var(--accent-primary)] transition">
                      {ex.nombre}
                    </span>
                    {ex.esPersonalizado && (
                      <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-800 font-bold">
                        Personalizado
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-1 text-[11px] text-zinc-400 flex-wrap">
                    <span className="text-zinc-300 font-medium">{ex.grupoPrincipal}</span>
                    <span>•</span>
                    <span>{ex.equipo}</span>
                    <span>•</span>
                    <span>{ex.patronMovimiento}</span>
                    {ex.demandaLumbar === 'Alta' && (
                      <span className="text-red-400 font-semibold">• Lumbar Alta</span>
                    )}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:translate-x-1 transition shrink-0" />
            </button>
          ))
        )}
      </div>

      {/* EXERCISE DETAIL MODAL */}
      <Modal
        isOpen={!!viewingExercise}
        onClose={() => setViewingExercise(null)}
        title={viewingExercise?.nombre}
        subtitle={
          viewingExercise ? `${viewingExercise.grupoPrincipal} • ${viewingExercise.equipo}` : undefined
        }
        maxWidthClass="max-w-md"
      >
        {viewingExercise && (
          <div className="space-y-4">
            {/* Top Local Visual Summary + Primary Compact Technique Video CTA */}
            <div className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-zinc-900/90 border border-zinc-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <ExerciseIcon exercise={viewingExercise} size="md" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-zinc-100 truncate">{viewingExercise.equipo}</p>
                  <p className="text-[11px] text-zinc-400 truncate">{viewingExercise.patronMovimiento}</p>
                </div>
              </div>

              {online && (
                <a
                  href={getExerciseVideoUrl(viewingExercise, videoSearchPrefs)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-3.5 rounded-xl font-bold text-xs inline-flex items-center gap-1.5 shadow-md hover:brightness-110 active:scale-95 transition shrink-0"
                  style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-foreground)' }}
                >
                  <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                  <span>{viewingExercise.videoUrl ? 'Ver video' : 'Buscar técnica'}</span>
                  <ExternalLink className="w-3 h-3 opacity-80 shrink-0" />
                </a>
              )}
            </div>

            {/* Anatomical SVG highlight */}
            <AnatomyMap
              highlightedPrimary={viewingExercise.grupoPrincipal}
              highlightedSecondary={viewingExercise.gruposSecundarios}
              interactive={false}
            />

            {/* Badges Info */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-2.5">
                <span className="text-[10px] text-zinc-400 uppercase">Patrón de Movimiento</span>
                <p className="font-bold text-zinc-200 mt-0.5">{viewingExercise.patronMovimiento}</p>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-2.5">
                <span className="text-[10px] text-zinc-400 uppercase">Demanda Lumbar</span>
                <p
                  className={`font-bold mt-0.5 ${
                    viewingExercise.demandaLumbar === 'Alta'
                      ? 'text-red-400'
                      : viewingExercise.demandaLumbar === 'Media'
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                  }`}
                >
                  {viewingExercise.demandaLumbar}
                </p>
              </div>
            </div>

            {/* Execution Cues */}
            {viewingExercise.visuals?.cues && viewingExercise.visuals.cues.length > 0 && (
              <div>
                <span className="text-xs font-semibold text-zinc-300 block mb-1.5">
                  Puntos Clave de Ejecución:
                </span>
                <div className="space-y-1.5 p-3 rounded-xl bg-zinc-900 border border-zinc-800/80 text-xs text-zinc-300">
                  {viewingExercise.visuals.cues.map((cue, i) => (
                    <p key={i} className="flex items-start gap-2">
                      <span className="text-[var(--accent-primary)] font-bold">•</span>
                      <span>{cue}</span>
                    </p>
                  ))}
                </div>
              </div>
            )}

            {/* Pin / Save direct Video URL */}
            <div className="p-3 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-2">
              <label className="text-[11px] font-semibold text-zinc-300 flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-zinc-400" />
                Fijar enlace de video preferido (Opcional)
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  placeholder="https://youtu.be/...?t=18"
                  value={editingVideoUrl}
                  onChange={e => setEditingVideoUrl(e.target.value)}
                  className="flex-1 h-9 px-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-[var(--accent-primary)]"
                />
                <button
                  type="button"
                  onClick={handleSaveFixedVideoUrl}
                  className="h-9 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-zinc-100 transition"
                >
                  Fijar
                </button>
              </div>
              {videoSavedBanner && (
                <p className="text-[11px] text-emerald-400 font-semibold">
                  Enlace guardado en tu catálogo local.
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* CREATE CUSTOM EXERCISE MODAL */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Crear Ejercicio Propio"
        subtitle="Guarda un movimiento en tu catálogo local"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCreateExercise} className="space-y-3.5 text-xs">
          <div>
            <label className="font-semibold text-zinc-300 block mb-1">Nombre del Ejercicio</label>
            <input
              type="text"
              required
              placeholder="Ej. Press inclinado con agarre neutro"
              value={customName}
              onChange={e => setCustomName(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-100 focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="font-semibold text-zinc-300 block mb-1">Grupo Principal</label>
              <select
                value={customMuscle}
                onChange={e => setCustomMuscle(e.target.value as MuscleGroup)}
                className="w-full h-10 px-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-200 focus:outline-none"
              >
                {ALL_MUSCLE_GROUPS.map(m => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-semibold text-zinc-300 block mb-1">Equipo</label>
              <select
                value={customEquipment}
                onChange={e => setCustomEquipment(e.target.value as Equipment)}
                className="w-full h-10 px-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-200 focus:outline-none"
              >
                <option value="Barra libre">Barra libre</option>
                <option value="Mancuernas">Mancuernas</option>
                <option value="Máquina Smith">Máquina Smith</option>
                <option value="Polea">Polea</option>
                <option value="Máquina guiada">Máquina guiada</option>
                <option value="Peso corporal">Peso corporal</option>
              </select>
            </div>
          </div>

          <div>
            <label className="font-semibold text-zinc-300 block mb-1">Puntos Clave de Técnica (Opcional, 1 por línea)</label>
            <textarea
              rows={2}
              placeholder="Espalda neutra&#10;Baja con control..."
              value={customCues}
              onChange={e => setCustomCues(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-100 focus:outline-none focus:border-[var(--accent-primary)] resize-none"
            />
          </div>

          {/* Collapsible Advanced Options */}
          <div className="pt-1 border-t border-zinc-800/80">
            <button
              type="button"
              onClick={() => setShowAdvancedFields(prev => !prev)}
              className="text-[11px] font-semibold text-zinc-400 hover:text-zinc-200 py-1 flex items-center justify-between w-full"
            >
              <span>Opciones avanzadas (patrón, demandas, video)</span>
              <span>{showAdvancedFields ? 'Ocultar' : 'Mostrar'}</span>
            </button>

            {showAdvancedFields && (
              <div className="mt-2.5 space-y-3 p-3 rounded-xl bg-zinc-900/50 border border-zinc-800">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-semibold text-zinc-300 block mb-1">Patrón de Movimiento</label>
                    <select
                      value={customPattern}
                      onChange={e => setCustomPattern(e.target.value as MovementPattern)}
                      className="w-full h-10 px-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-200 focus:outline-none"
                    >
                      <option value="Empuje horizontal">Empuje horizontal</option>
                      <option value="Empuje vertical">Empuje vertical</option>
                      <option value="Tirón horizontal">Tirón horizontal</option>
                      <option value="Tirón vertical">Tirón vertical</option>
                      <option value="Sentadilla">Sentadilla</option>
                      <option value="Bisagra de cadera">Bisagra de cadera</option>
                      <option value="Empuje de cadera">Empuje de cadera</option>
                      <option value="Aislamiento">Aislamiento</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-semibold text-zinc-300 block mb-1">Demanda Lumbar</label>
                    <select
                      value={customLumbar}
                      onChange={e => setCustomLumbar(e.target.value as DemandLevel)}
                      className="w-full h-10 px-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-200 focus:outline-none"
                    >
                      <option value="Baja">Baja</option>
                      <option value="Media">Media</option>
                      <option value="Alta">Alta</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-zinc-300 block mb-1">Demanda de Agarre</label>
                  <select
                    value={customGrip}
                    onChange={e => setCustomGrip(e.target.value as DemandLevel)}
                    className="w-full h-10 px-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-200 focus:outline-none"
                  >
                    <option value="Baja">Baja</option>
                    <option value="Media">Media</option>
                    <option value="Alta">Alta</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-zinc-300 block mb-1">URL de Video Directo (Opcional)</label>
                  <input
                    type="url"
                    placeholder="https://youtu.be/... (o deja vacío para búsqueda automática)"
                    value={customVideoUrl}
                    onChange={e => setCustomVideoUrl(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-100 focus:outline-none focus:border-[var(--accent-primary)]"
                  />
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={!customName.trim()}
            className="w-full h-11 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-foreground)' }}
          >
            <Check className="w-4 h-4 stroke-[2.5]" />
            Guardar Ejercicio
          </button>
        </form>
      </Modal>
    </div>
  );
};
