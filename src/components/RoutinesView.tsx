import React, { useState, useMemo } from 'react';
import {
  Plus,
  Play,
  Zap,
  Flame,
  Trash2,
  AlertTriangle,
  ChevronRight,
  X,
  Check,
  Dumbbell,
  Search,
  Edit3
} from 'lucide-react';
import {
  WorkoutTemplate,
  IntensityMode,
  Exercise,
  MuscleRecoveryStatus,
  MuscleGroup
} from '../types';
import { checkLumbarOverload, checkMuscleRecoveryOverlap } from '../utils/fatigueEngine';
import { filterExercises } from '../utils/searchHelper';
import { Modal } from './Modal';

interface RoutinesViewProps {
  templates: WorkoutTemplate[];
  exerciseCatalog: Map<string, Exercise>;
  recoveryMap: Map<MuscleGroup, MuscleRecoveryStatus>;
  onStartSession: (template: WorkoutTemplate, mode: IntensityMode, selectedOptionalIds?: string[]) => void;
  onSaveTemplate: (template: WorkoutTemplate) => void;
  onDeleteTemplate: (templateId: string) => void;
}

interface DraftRoutineExercise {
  exerciseId: string;
  seriesEfectivas: number;
  seriesCalentamiento: number;
  descansoSegundos: number;
  repsObjetivo: string;
  rirObjetivo?: number;
}

export const RoutinesView: React.FC<RoutinesViewProps> = ({
  templates,
  exerciseCatalog,
  recoveryMap,
  onStartSession,
  onSaveTemplate,
  onDeleteTemplate
}) => {
  const [selectedTemplate, setSelectedTemplate] = useState<WorkoutTemplate | null>(null);
  const [selectedOptionalIds, setSelectedOptionalIds] = useState<string[]>([]);
  const [showModeModal, setShowModeModal] = useState(false);
  const [showBuilderModal, setShowBuilderModal] = useState(false);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);

  // Builder Form State
  const [routineName, setRoutineName] = useState('');
  const [routineCategory, setRoutineCategory] = useState<WorkoutTemplate['categoria']>('Personalizada');
  const [draftExercises, setDraftExercises] = useState<DraftRoutineExercise[]>([]);
  const [searchExerciseText, setSearchExerciseText] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const allExercisesList = useMemo(
    () => Array.from(exerciseCatalog.values()),
    [exerciseCatalog]
  );

  const filteredCatalogPicker = useMemo(() => {
    const matched = filterExercises(allExercisesList, { searchTerm: searchExerciseText });
    return searchExerciseText.trim() ? matched : matched.slice(0, 20);
  }, [allExercisesList, searchExerciseText]);

  const handleOpenModeModal = (template: WorkoutTemplate) => {
    setSelectedTemplate(template);
    setSelectedOptionalIds([]);
    setShowModeModal(true);
  };

  const handleToggleOptionalId = (id: string) => {
    setSelectedOptionalIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleConfirmStart = (mode: IntensityMode) => {
    if (!selectedTemplate) return;
    setShowModeModal(false);
    onStartSession(selectedTemplate, mode, mode === 'rapida' ? [] : selectedOptionalIds);
  };

  const handleOpenCreateModal = () => {
    setEditingTemplateId(null);
    setRoutineName('');
    setRoutineCategory('Personalizada');
    setDraftExercises([]);
    setSearchExerciseText('');
    setShowBuilderModal(true);
  };

  const handleOpenEditModal = (template: WorkoutTemplate) => {
    setEditingTemplateId(template.id);
    setRoutineName(template.nombre);
    setRoutineCategory(template.categoria);
    setDraftExercises(template.ejercicios.map(e => ({ ...e })));
    setSearchExerciseText('');
    setShowBuilderModal(true);
  };

  const handleAddExerciseToRoutine = (exerciseId: string) => {
    if (!draftExercises.some(e => e.exerciseId === exerciseId)) {
      setDraftExercises(prev => [
        ...prev,
        {
          exerciseId,
          seriesCalentamiento: 1,
          seriesEfectivas: 3,
          descansoSegundos: 75,
          repsObjetivo: '8-12',
          rirObjetivo: 2
        }
      ]);
    }
  };

  const handleUpdateDraftSets = (exerciseId: string, delta: number) => {
    setDraftExercises(prev =>
      prev.map(item =>
        item.exerciseId === exerciseId
          ? { ...item, seriesEfectivas: Math.max(1, Math.min(8, item.seriesEfectivas + delta)) }
          : item
      )
    );
  };

  const handleRemoveExerciseFromRoutine = (exerciseId: string) => {
    setDraftExercises(prev => prev.filter(item => item.exerciseId !== exerciseId));
  };

  const handleSaveRoutine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!routineName.trim() || draftExercises.length === 0) return;

    const existing = editingTemplateId
      ? templates.find(t => t.id === editingTemplateId)
      : undefined;

    const savedTemplate: WorkoutTemplate = {
      id: editingTemplateId || `template-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      nombre: routineName.trim(),
      descripcion: existing?.descripcion,
      categoria: routineCategory,
      seriesSugeridas: existing?.seriesSugeridas,
      seriesObjetivo: existing?.seriesObjetivo,
      opcionales: existing?.opcionales,
      superserieSugerida: existing?.superserieSugerida,
      modoGuiado: existing?.modoGuiado,
      notaPrincipiante: existing?.notaPrincipiante,
      esPersonalizada: true,
      creadoEn: existing?.creadoEn || Date.now(),
      actualizadoEn: Date.now(),
      ejercicios: draftExercises
    };

    onSaveTemplate(savedTemplate);
    setShowBuilderModal(false);
    setEditingTemplateId(null);
    setRoutineName('');
    setDraftExercises([]);
  };

  // Live lumbar overload check for builder
  const builderLumbarAlert = checkLumbarOverload(
    draftExercises.map(item => ({ exerciseId: item.exerciseId, effectiveSets: item.seriesEfectivas })),
    exerciseCatalog
  );

  // Live muscle volume preview in builder
  const builderMuscleSummary = useMemo(() => {
    const counts: Partial<Record<MuscleGroup, number>> = {};
    for (const item of draftExercises) {
      const ex = exerciseCatalog.get(item.exerciseId);
      if (!ex) continue;
      counts[ex.grupoPrincipal] = (counts[ex.grupoPrincipal] || 0) + item.seriesEfectivas;
    }
    return Object.entries(counts) as [MuscleGroup, number][];
  }, [draftExercises, exerciseCatalog]);

  // Selected template fatigue warnings
  const selectedTemplateRecoveryAlerts = selectedTemplate
    ? checkMuscleRecoveryOverlap(selectedTemplate.ejercicios, recoveryMap, exerciseCatalog)
    : [];

  const selectedTemplateMaxSets = selectedTemplate?.seriesObjetivo?.max ?? 4;
  const selectedTemplateLumbarAlert = selectedTemplate
    ? checkLumbarOverload(
        [
          ...selectedTemplate.ejercicios.map(e => ({
            exerciseId: e.exerciseId,
            effectiveSets: Math.max(e.seriesEfectivas, selectedTemplateMaxSets)
          })),
          ...selectedOptionalIds.map(id => ({
            exerciseId: id,
            effectiveSets: selectedTemplateMaxSets
          }))
        ],
        exerciseCatalog
      )
    : null;

  return (
    <div className="p-4 space-y-4 max-w-lg mx-auto pb-28 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-black text-zinc-100">Mis Rutinas</h2>
          <p className="text-xs text-zinc-400">Selecciona, edita o crea tus entrenamientos</p>
        </div>
        <button
          type="button"
          onClick={handleOpenCreateModal}
          className="h-9 px-3.5 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-md transition whitespace-nowrap shrink-0"
          style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-foreground)' }}
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          Nueva Rutina
        </button>
      </div>

      {/* Routine Cards List */}
      <div className="space-y-3">
        {templates.map(template => {
          const exercisesList = template.ejercicios
            .map(e => exerciseCatalog.get(e.exerciseId)?.nombre)
            .filter(Boolean) as string[];
          const totalEffectiveSets = template.ejercicios.reduce((s, e) => s + e.seriesEfectivas, 0);

          return (
            <div
              key={template.id}
              className="bg-[#18181B] border border-[#27272A] rounded-2xl p-4 shadow-md transition hover:border-zinc-700"
            >
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 bg-zinc-800/80 px-2 py-0.5 rounded-md">
                      {template.categoria}
                    </span>
                    {template.modoGuiado && (
                      <span
                        className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md"
                        style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
                      >
                        Guiada
                      </span>
                    )}
                    <span className="text-[11px] text-zinc-500 tabular-nums">
                      {template.seriesSugeridas
                        ? `${template.seriesSugeridas} series/ej.`
                        : `${totalEffectiveSets} series efectivas`}
                    </span>
                    {template.opcionales && template.opcionales.length > 0 && (
                      <span className="text-[10px] text-zinc-400 bg-zinc-900 border border-zinc-800 px-1.5 py-0.5 rounded">
                        +{template.opcionales.length} opc.
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-zinc-100 mt-1">{template.nombre}</h3>
                  {(template.notaPrincipiante || template.descripcion) && (
                    <p className="text-xs text-zinc-400 mt-0.5 line-clamp-2">
                      {template.notaPrincipiante || template.descripcion}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenModeModal(template)}
                  className="h-10 px-4 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-md active:scale-95 transition shrink-0"
                  style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-foreground)' }}
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Iniciar
                </button>
              </div>

              {/* Exercises tags */}
              <div className="flex flex-wrap gap-1.5 mt-3 pt-3 border-t border-[#27272A]">
                {exercisesList.slice(0, 4).map((name, i) => (
                  <span key={i} className="text-[11px] bg-zinc-900 text-zinc-300 px-2 py-0.5 rounded-md border border-zinc-800">
                    {name}
                  </span>
                ))}
                {exercisesList.length > 4 && (
                  <span className="text-[11px] bg-zinc-900 text-zinc-500 px-2 py-0.5 rounded-md">
                    +{exercisesList.length - 4} más
                  </span>
                )}
              </div>

              {/* Edit & Delete actions */}
              <div className="flex items-center justify-end gap-3 mt-2.5 pt-2 border-t border-zinc-800/50">
                <button
                  type="button"
                  onClick={() => handleOpenEditModal(template)}
                  className="text-[11px] text-zinc-400 hover:text-zinc-100 flex items-center gap-1 py-0.5 transition"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Editar
                </button>

                {templates.length > 1 && (
                  confirmDeleteId === template.id ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteTemplate(template.id);
                          setConfirmDeleteId(null);
                        }}
                        className="text-[11px] font-bold text-red-400 hover:text-red-300 px-2 py-0.5 rounded bg-red-950/60 border border-red-800/60"
                      >
                        Confirmar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-[11px] text-zinc-400 hover:text-zinc-200"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(template.id)}
                      className="text-[11px] text-red-400/80 hover:text-red-300 flex items-center gap-1 py-0.5 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Eliminar
                    </button>
                  )
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* INTENSITY MODE SELECTION MODAL */}
      <Modal
        isOpen={showModeModal && !!selectedTemplate}
        onClose={() => setShowModeModal(false)}
        title="Modo de Intensidad"
        subtitle={selectedTemplate?.nombre}
        maxWidthClass="max-w-md"
      >
        {/* Fatigue Warnings before starting */}
        {(selectedTemplateLumbarAlert || selectedTemplateRecoveryAlerts.length > 0) && (
          <div className="mb-3 p-3 rounded-xl bg-amber-950/40 border border-amber-800/60 space-y-1.5 text-xs">
            {selectedTemplateLumbarAlert && (
              <div className="flex items-start gap-2 text-red-300">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{selectedTemplateLumbarAlert.mensaje}</span>
              </div>
            )}
            {selectedTemplateRecoveryAlerts.map((alert, idx) => (
              <div key={idx} className="flex items-start gap-2 text-amber-300">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{alert.mensaje}</span>
              </div>
            ))}
          </div>
        )}

        {/* Optional Exercises Selector (Normal / Intensa only) */}
        {selectedTemplate?.opcionales && selectedTemplate.opcionales.length > 0 && (
          <div className="mb-3.5 p-3 rounded-xl bg-zinc-900/80 border border-zinc-800 space-y-2">
            <div>
              <p className="text-xs font-bold text-zinc-200">Ejercicios Opcionales Sugeridos</p>
              <p className="text-[11px] text-zinc-400">
                Actívalos para Modo Normal o Intensa (se omiten en Rápida).
              </p>
            </div>
            <div className="space-y-1.5">
              {selectedTemplate.opcionales.map(optId => {
                const ex = exerciseCatalog.get(optId);
                if (!ex) return null;
                const checked = selectedOptionalIds.includes(optId);
                return (
                  <label
                    key={optId}
                    className={`flex items-center justify-between gap-2 p-2 rounded-lg border text-xs cursor-pointer transition ${
                      checked
                        ? 'bg-zinc-800/80 border-[var(--accent-border)] text-zinc-100'
                        : 'bg-zinc-950/60 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="font-semibold block truncate">{ex.nombre}</span>
                      <span className="text-[10px] text-zinc-400">
                        {ex.grupoPrincipal} • {ex.equipo}
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleOptionalId(optId)}
                      className="w-4 h-4 rounded accent-[var(--accent-primary)] shrink-0"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {/* Mode Cards */}
        <div className="space-y-2.5">
          {/* Rápida */}
          <button
            type="button"
            onClick={() => handleConfirmStart('rapida')}
            className="w-full text-left p-3.5 rounded-2xl border border-sky-900/60 bg-sky-950/20 hover:bg-sky-900/30 transition flex items-center justify-between group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-500/20 text-sky-400 flex items-center justify-center shrink-0">
                <Zap className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-sky-300">Rutina Rápida</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-900/60 text-sky-300 font-semibold">
                    ~30-40 min
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  3-4 ejercicios clave • Descansos 45-60s • Superseries
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-sky-400 group-hover:translate-x-1 transition shrink-0" />
          </button>

          {/* Normal */}
          <button
            type="button"
            onClick={() => handleConfirmStart('normal')}
            className="w-full text-left p-3.5 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] hover:opacity-90 transition flex items-center justify-between group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center font-black shrink-0"
                   style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-foreground)' }}>
                <Dumbbell className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-zinc-100">Rutina Normal</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 font-semibold">
                    ~50-60 min
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Plantilla completa • {selectedTemplate?.seriesObjetivo?.min ?? 3} series efectivas • RIR 1-2
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-300 group-hover:translate-x-1 transition shrink-0" />
          </button>

          {/* Intensa */}
          <button
            type="button"
            onClick={() => handleConfirmStart('intensa')}
            className="w-full text-left p-3.5 rounded-2xl border border-orange-900/60 bg-orange-950/20 hover:bg-orange-900/30 transition flex items-center justify-between group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-orange-500/20 text-orange-400 flex items-center justify-center shrink-0">
                <Flame className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-orange-300">Rutina Intensa</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-orange-900/60 text-orange-300 font-semibold">
                    ~60-75 min
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  {selectedTemplate?.seriesObjetivo?.max ?? 4} series • Drop sets / pausas • RIR 0
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-orange-400 group-hover:translate-x-1 transition shrink-0" />
          </button>
        </div>
      </Modal>

      {/* CREATE / EDIT ROUTINE MODAL */}
      <Modal
        isOpen={showBuilderModal}
        onClose={() => setShowBuilderModal(false)}
        title={editingTemplateId ? 'Editar Rutina' : 'Crear Nueva Rutina'}
        subtitle="Arma tu selección con control de volumen y fatiga"
      >
        <form onSubmit={handleSaveRoutine} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-zinc-300 block mb-1">Nombre de la Rutina</label>
            <input
              type="text"
              required
              placeholder="Ej. Torso Pesado, Hipertrofia Glúteos..."
              value={routineName}
              onChange={e => setRoutineName(e.target.value)}
              className="w-full h-11 px-3 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-zinc-300 block mb-1">Categoría</label>
            <select
              value={routineCategory}
              onChange={e => setRoutineCategory(e.target.value as any)}
              className="w-full h-11 px-3 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-[var(--accent-primary)]"
            >
              <option value="Personalizada">Personalizada</option>
              <option value="Empuje">Empuje</option>
              <option value="Tirón">Tirón</option>
              <option value="Pierna">Pierna</option>
              <option value="Torso">Torso</option>
              <option value="Full Body">Full Body</option>
            </select>
          </div>

          {/* Live Lumbar Alert */}
          {builderLumbarAlert && (
            <div className="p-3 bg-red-950/40 border border-red-800/80 rounded-xl text-xs text-red-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Sobrecarga Lumbar Detectada: </span>
                {builderLumbarAlert.mensaje}
              </div>
            </div>
          )}

          {/* Live Volume Summary per Muscle Group */}
          {builderMuscleSummary.length > 0 && (
            <div className="p-3 rounded-xl bg-zinc-900/70 border border-zinc-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1.5">
                Volumen Estimado de la Sesión
              </span>
              <div className="flex flex-wrap gap-1.5">
                {builderMuscleSummary.map(([muscle, sets]) => (
                  <span
                    key={muscle}
                    className="text-[11px] px-2 py-0.5 rounded-lg bg-zinc-800 text-zinc-200 font-medium tabular-nums"
                  >
                    {muscle}: <strong style={{ color: 'var(--accent-primary)' }}>{sets}</strong> series
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Selected exercises list */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-zinc-300">
                Ejercicios Añadidos ({draftExercises.length})
              </label>
            </div>
            {draftExercises.length === 0 ? (
              <p className="text-xs text-zinc-500 py-2">
                Selecciona al menos 1 ejercicio del catálogo inferior.
              </p>
            ) : (
              <div className="space-y-1.5">
                {draftExercises.map(item => {
                  const ex = exerciseCatalog.get(item.exerciseId);
                  return (
                    <div
                      key={item.exerciseId}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-bold text-zinc-200 block truncate">{ex?.nombre}</span>
                        <div className="flex items-center gap-2 text-[10px] text-zinc-400 mt-0.5">
                          <span>{ex?.grupoPrincipal} • {ex?.equipo}</span>
                          {ex?.demandaLumbar === 'Alta' && (
                            <span className="text-red-400 font-semibold">Lumbar Alta</span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <div className="flex items-center bg-zinc-800 rounded-lg border border-zinc-700 h-8 px-1">
                          <button
                            type="button"
                            aria-label="Restar serie"
                            onClick={() => handleUpdateDraftSets(item.exerciseId, -1)}
                            className="w-5 h-7 text-zinc-400 hover:text-zinc-100 font-bold"
                          >
                            -
                          </button>
                          <span className="px-1.5 text-[11px] font-bold tabular-nums text-zinc-100">
                            {item.seriesEfectivas}s
                          </span>
                          <button
                            type="button"
                            aria-label="Sumar serie"
                            onClick={() => handleUpdateDraftSets(item.exerciseId, 1)}
                            className="w-5 h-7 text-zinc-400 hover:text-zinc-100 font-bold"
                          >
                            +
                          </button>
                        </div>

                        <button
                          type="button"
                          aria-label={`Quitar ${ex?.nombre}`}
                          onClick={() => handleRemoveExerciseFromRoutine(item.exerciseId)}
                          className="text-red-400 hover:text-red-300 p-1.5"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Catalog Picker */}
          <div className="pt-2 border-t border-zinc-800">
            <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
              Añadir desde el Catálogo
            </label>
            <div className="relative mb-2">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-3 pointer-events-none" />
              <input
                type="search"
                placeholder="Buscar ejercicio o músculo..."
                value={searchExerciseText}
                onChange={e => setSearchExerciseText(e.target.value)}
                className="w-full h-10 pl-9 pr-9 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-[var(--accent-primary)]"
              />
              {searchExerciseText && (
                <button
                  type="button"
                  aria-label="Limpiar búsqueda de ejercicios"
                  onClick={() => setSearchExerciseText('')}
                  className="absolute right-2.5 top-2.5 p-0.5 text-zinc-400 hover:text-zinc-200"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="max-h-44 overflow-y-auto space-y-1.5 no-scrollbar">
              {filteredCatalogPicker.length === 0 ? (
                <p className="text-xs text-zinc-500 py-3 text-center">
                  No hay ejercicios que coincidan con "{searchExerciseText}".
                </p>
              ) : (
                filteredCatalogPicker.map(ex => {
                  const isAdded = draftExercises.some(item => item.exerciseId === ex.id);
                  return (
                    <div
                      key={ex.id}
                      className="flex items-center justify-between p-2 rounded-lg bg-zinc-900/60 border border-zinc-800/80 text-xs"
                    >
                      <div className="min-w-0 pr-2">
                        <span className="text-zinc-200 block truncate">{ex.nombre}</span>
                        <span className="text-[10px] text-zinc-500">
                          {ex.grupoPrincipal} • {ex.equipo}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={isAdded}
                        onClick={() => handleAddExerciseToRoutine(ex.id)}
                        className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold transition shrink-0 ${
                          isAdded
                            ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                            : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
                        }`}
                      >
                        {isAdded ? 'Añadido' : '+ Añadir'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Submit button */}
          <button
            type="submit"
            disabled={!routineName.trim() || draftExercises.length === 0}
            className="w-full h-12 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-foreground)' }}
          >
            <Check className="w-4 h-4 stroke-[2.5]" />
            {editingTemplateId ? 'Guardar Cambios' : 'Guardar Rutina'}
          </button>
        </form>
      </Modal>
    </div>
  );
};
