import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  Clock,
  Check,
  Plus,
  ArrowRightLeft,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Award,
  Star,
  Flame,
  Timer,
  AlertTriangle,
  SlidersHorizontal
} from 'lucide-react';
import {
  WorkoutSession,
  WorkoutTemplate,
  Exercise,
  SessionExercise,
  WorkoutSet,
  UserSettings,
  ReadinessCheck
} from '../types';
import { LiveSubstituteModal } from './LiveSubstituteModal';
import { Modal } from './Modal';
import { ExerciseIcon } from './ExerciseIcon';
import { getExerciseVideoUrl, isOnline } from '../utils/videoHelper';
import { checkLumbarOverload } from '../utils/fatigueEngine';
import {
  formatWeight,
  displayToCanonicalKg,
  getDisplayWeightNumber
} from '../utils/unitConverter';
import { unlockAudioContext } from '../utils/audioAlert';

interface ActiveWorkoutViewProps {
  session: WorkoutSession;
  template?: WorkoutTemplate;
  exerciseCatalog: Map<string, Exercise>;
  settings: UserSettings;
  latestReadiness?: ReadinessCheck | null;
  historicalSetsMap: Map<string, { weightKg: number; reps: number; rir?: number }>;
  restRemainingSeconds: number;
  timerAlertActive: boolean;
  onStartRestTimer: (seconds: number) => void;
  onAdjustRestTimer: (deltaSeconds: number) => void;
  onStopRestTimer: () => void;
  onUpdateSession: (updatedSession: WorkoutSession) => void;
  onFinishSession: (finishedSession: WorkoutSession) => void;
  onCancelSession: () => void;
}

export const ActiveWorkoutView: React.FC<ActiveWorkoutViewProps> = ({
  session,
  template,
  exerciseCatalog,
  settings,
  latestReadiness,
  historicalSetsMap,
  restRemainingSeconds,
  timerAlertActive,
  onStartRestTimer,
  onAdjustRestTimer,
  onStopRestTimer,
  onUpdateSession,
  onFinishSession,
  onCancelSession
}) => {
  const wakeLockRef = useRef<any>(null);

  const [substitutingExerciseIndex, setSubstitutingExerciseIndex] = useState<number | null>(null);
  const [expandedCues, setExpandedCues] = useState<Record<string, boolean>>({});
  const [expandedSetInputs, setExpandedSetInputs] = useState<Record<string, boolean>>({});
  const [showFinishModal, setShowFinishModal] = useState<boolean>(false);
  const [sensationScore, setSensationScore] = useState<number>(4);
  const [sessionNotes, setSessionNotes] = useState<string>(session.notas || '');

  // Track raw string input for weights while focused so decimals like "12.5" type smoothly
  const [weightDrafts, setWeightDrafts] = useState<Record<string, string>>({});

  // Workout duration timer
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(() => {
    return Math.floor((Date.now() - session.fechaInicio) / 1000);
  });

  const online = isOnline();

  // Wake Lock setup
  useEffect(() => {
    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator && !wakeLockRef.current) {
          wakeLockRef.current = await (navigator as any).wakeLock.request('screen');
        }
      } catch (err) {
        // Ignored when unsupported
      }
    };

    requestWakeLock();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        requestWakeLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    };
  }, []);

  // Elapsed workout timer
  useEffect(() => {
    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - session.fechaInicio) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [session.fechaInicio]);

  const updateSessionExercises = (newExercises: SessionExercise[]) => {
    const updated: WorkoutSession = {
      ...session,
      ejercicios: newExercises
    };
    onUpdateSession(updated);
  };

  const handleToggleSetComplete = (exIndex: number, setIndex: number) => {
    unlockAudioContext();
    const newExercises = [...session.ejercicios];
    const targetEx = { ...newExercises[exIndex] };
    const sets = [...targetEx.series];
    const targetSet = { ...sets[setIndex] };

    const willBeCompleted = !targetSet.completada;
    targetSet.completada = willBeCompleted;
    targetSet.completadaEn = willBeCompleted ? Date.now() : undefined;
    sets[setIndex] = targetSet;
    targetEx.series = sets;
    newExercises[exIndex] = targetEx;

    updateSessionExercises(newExercises);

    if (willBeCompleted && settings.autoStartTimer) {
      onStartRestTimer(targetEx.descansoSegundos || settings.defaultRestSeconds);
    }
  };

  const handleWeightChange = (exIndex: number, setIndex: number, setId: string, rawValue: string) => {
    setWeightDrafts(prev => ({ ...prev, [setId]: rawValue }));

    const parsed = parseFloat(rawValue);
    const displayVal = isNaN(parsed) || parsed < 0 ? 0 : parsed;
    const newExercises = [...session.ejercicios];
    const targetEx = { ...newExercises[exIndex] };
    const sets = [...targetEx.series];
    const canonicalKg = displayToCanonicalKg(displayVal, settings.unit);
    sets[setIndex] = { ...sets[setIndex], pesoKg: canonicalKg };
    targetEx.series = sets;
    newExercises[exIndex] = targetEx;
    updateSessionExercises(newExercises);
  };

  const handleWeightBlur = (setId: string) => {
    setWeightDrafts(prev => {
      const copy = { ...prev };
      delete copy[setId];
      return copy;
    });
  };

  const handleUpdateReps = (exIndex: number, setIndex: number, delta: number) => {
    const newExercises = [...session.ejercicios];
    const targetEx = { ...newExercises[exIndex] };
    const sets = [...targetEx.series];
    const curReps = sets[setIndex].repeticiones || 0;
    const nextReps = Math.max(1, curReps + delta);
    sets[setIndex] = { ...sets[setIndex], repeticiones: nextReps };
    targetEx.series = sets;
    newExercises[exIndex] = targetEx;
    updateSessionExercises(newExercises);
  };

  const handleToggleSetType = (exIndex: number, setIndex: number) => {
    const newExercises = [...session.ejercicios];
    const targetEx = { ...newExercises[exIndex] };
    const sets = [...targetEx.series];
    const curType = sets[setIndex].tipoSerie;
    sets[setIndex] = {
      ...sets[setIndex],
      tipoSerie: curType === 'calentamiento' ? 'efectiva' : 'calentamiento'
    };
    targetEx.series = sets;
    newExercises[exIndex] = targetEx;
    updateSessionExercises(newExercises);
  };

  const handleAddSet = (exIndex: number) => {
    const newExercises = [...session.ejercicios];
    const targetEx = { ...newExercises[exIndex] };
    const sets = [...targetEx.series];
    const lastSet = sets[sets.length - 1];

    const newSet: WorkoutSet = {
      id: `set-${exIndex}-${sets.length}-${Math.random().toString(36).substring(2, 6)}`,
      tipoSerie: 'efectiva',
      pesoKg: lastSet ? lastSet.pesoKg : 0,
      repeticiones: lastSet ? lastSet.repeticiones : 10,
      rir: lastSet?.rir ?? 1,
      completada: false
    };

    targetEx.series = [...sets, newSet];
    newExercises[exIndex] = targetEx;
    updateSessionExercises(newExercises);
  };

  const handleRemoveSet = (exIndex: number, setIndex: number) => {
    const newExercises = [...session.ejercicios];
    const targetEx = { ...newExercises[exIndex] };
    if (targetEx.series.length <= 1) return;
    targetEx.series = targetEx.series.filter((_, i) => i !== setIndex);
    newExercises[exIndex] = targetEx;
    updateSessionExercises(newExercises);
  };

  const handleSubstituteExercise = (newExerciseId: string) => {
    if (substitutingExerciseIndex === null) return;
    const newExercises = [...session.ejercicios];
    const oldEx = newExercises[substitutingExerciseIndex];

    newExercises[substitutingExerciseIndex] = {
      ...oldEx,
      exerciseId: newExerciseId
    };
    updateSessionExercises(newExercises);
    setSubstitutingExerciseIndex(null);
  };

  const handleAddOptionalExercise = (exerciseId: string) => {
    const ex = exerciseCatalog.get(exerciseId);
    if (!ex || session.ejercicios.some(e => e.exerciseId === exerciseId)) return;

    const history = historicalSetsMap.get(exerciseId);
    const baseWeight = history?.weightKg || 0;
    const baseReps = history?.reps || 10;
    const effectiveCount = session.modoIntensidad === 'intensa' ? (template?.seriesObjetivo?.max ?? 4) : (template?.seriesObjetivo?.min ?? 3);
    const isCompound = ex.patronMovimiento !== 'Aislamiento';

    const sets: WorkoutSet[] = [];
    sets.push({
      id: `opt-w0-${Date.now().toString(36)}`,
      tipoSerie: 'calentamiento',
      pesoKg: baseWeight > 0 ? Math.round(baseWeight * 0.5 * 2) / 2 : 0,
      repeticiones: Math.max(5, baseReps - 2),
      rir: 4,
      completada: false
    });
    for (let s = 0; s < effectiveCount; s++) {
      sets.push({
        id: `opt-s${s}-${Date.now().toString(36)}-${s}`,
        tipoSerie: 'efectiva',
        pesoKg: baseWeight,
        repeticiones: baseReps,
        rir: session.modoIntensidad === 'intensa' ? 0 : 1,
        completada: false
      });
    }

    const addedEx: SessionExercise = {
      exerciseId,
      orden: session.ejercicios.length + 1,
      series: sets,
      descansoSegundos: isCompound ? 90 : 60
    };
    updateSessionExercises([...session.ejercicios, addedEx]);
  };

  const liveLumbarAlert = checkLumbarOverload(
    session.ejercicios.map(ex => ({
      exerciseId: ex.exerciseId,
      effectiveSets: ex.series.filter(s => s.tipoSerie === 'efectiva').length
    })),
    exerciseCatalog
  );

  const availableOptionals =
    session.modoIntensidad !== 'rapida' && template?.opcionales
      ? template.opcionales
          .filter(id => !session.ejercicios.some(e => e.exerciseId === id))
          .map(id => exerciseCatalog.get(id))
          .filter((ex): ex is Exercise => Boolean(ex))
      : [];

  const totalCompletedEffectiveSets = session.ejercicios.reduce((sum, ex) => {
    return sum + ex.series.filter(s => s.tipoSerie === 'efectiva' && s.completada).length;
  }, 0);

  const totalEffectiveSetsTarget = Math.max(
    1,
    session.ejercicios.reduce(
      (sum, ex) => sum + ex.series.filter(s => s.tipoSerie === 'efectiva').length,
      0
    )
  );

  const totalTonnageKg = session.ejercicios.reduce((sum, ex) => {
    return (
      sum +
      ex.series
        .filter(s => s.tipoSerie === 'efectiva' && s.completada)
        .reduce((sSum, s) => sSum + s.pesoKg * s.repeticiones, 0)
    );
  }, 0);

  const handleCompleteWorkout = () => {
    try {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 }
      });
    } catch (e) {
      // Ignored
    }

    onStopRestTimer();

    const finished: WorkoutSession = {
      ...session,
      estado: 'completada',
      fechaFin: Date.now(),
      duracionSegundos: elapsedSeconds,
      tonelajeTotalKg: Math.round(totalTonnageKg),
      seriesEfectivasTotales: totalCompletedEffectiveSets,
      calificacionSensacion: sensationScore,
      notas: sessionNotes.trim()
    };

    setShowFinishModal(false);
    onFinishSession(finished);
  };

  const formatDuration = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const substitutingExercise =
    substitutingExerciseIndex !== null && session.ejercicios[substitutingExerciseIndex]
      ? exerciseCatalog.get(session.ejercicios[substitutingExerciseIndex].exerciseId)
      : undefined;

  return (
    <div className="p-4 max-w-lg mx-auto pb-44 animate-fade-in relative">
      {/* Top Session Status Bar */}
      <div className="bg-[#18181B]/95 border border-[#27272A] rounded-2xl p-4 shadow-xl mb-4 sticky top-[62px] z-20 backdrop-blur-md">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}>
                {session.modoIntensidad}
              </span>
              <span className="text-xs text-zinc-400 font-semibold flex items-center gap-1 tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                {formatDuration(elapsedSeconds)}
              </span>
            </div>
            <h2 className="text-base font-black text-zinc-100 mt-1 truncate">{session.nombre}</h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              title="Iniciar temporizador de descanso"
              aria-label="Iniciar temporizador de descanso"
              onClick={() => onStartRestTimer(settings.defaultRestSeconds)}
              className="h-10 w-10 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-200 hover:bg-zinc-700 flex items-center justify-center transition"
            >
              <Timer className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowFinishModal(true)}
              className="h-10 px-4 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md active:scale-95 transition"
              style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-foreground)' }}
            >
              <Check className="w-4 h-4 stroke-[3]" />
              Finalizar
            </button>
          </div>
        </div>

        {/* Progress bar of completed sets */}
        <div className="mt-3">
          <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
            <span>Series Efectivas Completadas</span>
            <span className="font-bold text-zinc-200 tabular-nums">
              {totalCompletedEffectiveSets} / {totalEffectiveSetsTarget} series
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(100, (totalCompletedEffectiveSets / totalEffectiveSetsTarget) * 100)}%`,
                backgroundColor: 'var(--accent-primary)'
              }}
            />
          </div>
        </div>
      </div>

      {/* Live Lumbar Overload Alert */}
      {liveLumbarAlert && (
        <div className="mb-4 p-3.5 bg-red-950/45 border border-red-800/80 rounded-2xl flex items-start gap-2.5 shadow-md">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <div className="min-w-0 text-xs">
            <p className="font-bold text-red-200">{liveLumbarAlert.titulo}</p>
            <p className="text-[11px] text-red-300/90 mt-0.5 leading-relaxed">
              {liveLumbarAlert.mensaje} Puedes usar el botón de sustituir para cambiar por una variante de menor demanda lumbar.
            </p>
          </div>
        </div>
      )}

      {/* Exercises List */}
      <div className="space-y-4">
        {session.ejercicios.map((sessionEx, exIndex) => {
          const exercise = exerciseCatalog.get(sessionEx.exerciseId);
          if (!exercise) return null;

          const history = historicalSetsMap.get(exercise.id);
          const isSuperset = !!sessionEx.superserieConId;
          const cuesOpen = expandedCues[exercise.id] ?? false;
          const exKey = `${exercise.id}-${exIndex}`;
          const manualInputsOpen = expandedSetInputs[exKey] ?? false;
          let effectiveSetCounter = 0;

          return (
            <div
              key={exKey}
              className="bg-[#18181B] border border-[#27272A] rounded-2xl p-4 shadow-lg"
            >
              {/* Exercise Header */}
              <div className="mb-3 space-y-2">
                <div className="flex items-start gap-2.5">
                  <ExerciseIcon exercise={exercise} size="sm" className="mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="w-5 h-5 rounded-full bg-zinc-800 text-zinc-300 text-xs font-bold flex items-center justify-center shrink-0">
                        {exIndex + 1}
                      </span>
                      <h3 className="text-sm font-bold text-zinc-100 leading-snug">{exercise.nombre}</h3>
                      {isSuperset && (
                        <span className="text-[10px] bg-purple-950 text-purple-300 border border-purple-800/80 px-2 py-0.5 rounded-full font-bold">
                          Superserie
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-[11px] text-zinc-400 flex-wrap">
                      <span>{exercise.grupoPrincipal}</span>
                      <span>•</span>
                      <span>{exercise.equipo}</span>
                      <span>•</span>
                      <button
                        type="button"
                        onClick={() => onStartRestTimer(sessionEx.descansoSegundos)}
                        className="tabular-nums underline decoration-zinc-600 hover:text-zinc-200 transition"
                      >
                        Descanso: {sessionEx.descansoSegundos}s
                      </button>
                    </div>
                  </div>
                </div>

                {/* Exercise Actions: Substitute & Video */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    title="Sustituir ejercicio en vivo"
                    aria-label={`Sustituir ${exercise.nombre}`}
                    onClick={() => setSubstitutingExerciseIndex(exIndex)}
                    className="h-9 px-3 rounded-xl bg-zinc-800 text-zinc-200 hover:bg-zinc-700 transition flex items-center gap-1.5 text-[11px] font-semibold"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    <span>Sustituir</span>
                  </button>

                  {online && (
                    <a
                      href={getExerciseVideoUrl(exercise, settings.videoSearchPrefs)}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Ver técnica correcta en YouTube"
                      aria-label={`Ver técnica de ${exercise.nombre}`}
                      className="h-9 px-3 rounded-xl bg-zinc-800 text-zinc-200 hover:text-[var(--accent-primary)] hover:bg-zinc-700 transition flex items-center gap-1.5 text-[11px] font-semibold"
                    >
                      <span>Ver técnica</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>

              {/* Technical Cues Accordion + Collapsible Manual Weight/Reps Toggle */}
              <div className="mb-3 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  {exercise.visuals?.cues && exercise.visuals.cues.length > 0 ? (
                    <button
                      type="button"
                      aria-expanded={cuesOpen}
                      onClick={() =>
                        setExpandedCues(prev => ({ ...prev, [exercise.id]: !cuesOpen }))
                      }
                      className="text-[11px] font-semibold text-zinc-400 hover:text-zinc-200 flex items-center gap-1 py-1"
                    >
                      <span>Puntos clave de técnica</span>
                      {cuesOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  ) : (
                    <span />
                  )}

                  <button
                    type="button"
                    aria-expanded={manualInputsOpen}
                    aria-label={`Ajustar reps y peso de ${exercise.nombre}`}
                    onClick={() =>
                      setExpandedSetInputs(prev => ({ ...prev, [exKey]: !manualInputsOpen }))
                    }
                    className={`text-[11px] font-semibold flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition ${
                      manualInputsOpen
                        ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                        : 'bg-zinc-900/80 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                    }`}
                  >
                    <SlidersHorizontal className="w-3 h-3" />
                    <span>{manualInputsOpen ? 'Ocultar kg/reps' : 'Ajustar kg/reps'}</span>
                  </button>
                </div>

                {cuesOpen && exercise.visuals?.cues && (
                  <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800/80 text-[11px] text-zinc-300 space-y-1">
                    {exercise.visuals.cues.map((cue, i) => (
                      <p key={i} className="flex items-start gap-1.5">
                        <span className="text-[var(--accent-primary)] font-bold">•</span>
                        <span>{cue}</span>
                      </p>
                    ))}
                  </div>
                )}
              </div>

              {/* Inline Historical Reference Banner (only when previous weight exists) */}
              {history && history.weightKg > 0 && (
                <div className="mb-3 px-3 py-1.5 rounded-xl bg-zinc-900/90 border border-zinc-800 text-[11px] text-zinc-400 flex items-center justify-between">
                  <span>Última referencia:</span>
                  <span className="font-semibold text-zinc-200 tabular-nums">
                    {formatWeight(history.weightKg, settings.unit)} × {history.reps} reps
                  </span>
                </div>
              )}

              {/* Lightweight Set Rows (prioritizing LISTO over optional manual inputs) */}
              <div className="space-y-2">
                {sessionEx.series.map((set, setIndex) => {
                  const isWarmup = set.tipoSerie === 'calentamiento';
                  if (!isWarmup) {
                    effectiveSetCounter += 1;
                  }
                  const setCode = isWarmup ? 'CAL' : `S${effectiveSetCounter}`;
                  const setTitle = isWarmup ? 'Calentamiento' : `Serie ${effectiveSetCounter}`;

                  const displayWeight = getDisplayWeightNumber(set.pesoKg, settings.unit);
                  const weightValue =
                    weightDrafts[set.id] !== undefined
                      ? weightDrafts[set.id]
                      : displayWeight > 0
                      ? String(displayWeight)
                      : '';
                  const isCompleted = set.completada;

                  return (
                    <div
                      key={set.id}
                      className={`p-2 rounded-xl border transition ${
                        isCompleted
                          ? 'bg-emerald-950/20 border-emerald-800/50 text-emerald-200'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2.5">
                        {/* Left: Set Type Badge & Concise Label */}
                        <div className="flex items-center gap-2.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => handleToggleSetType(exIndex, setIndex)}
                            className={`h-10 min-w-[46px] px-2.5 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 transition ${
                              isWarmup
                                ? 'bg-amber-950/60 text-amber-400 border border-amber-800/60'
                                : 'bg-zinc-800 text-zinc-200'
                            }`}
                            title="Toca para cambiar entre Calentamiento y Efectiva"
                          >
                            {setCode}
                          </button>

                          <div className="min-w-0">
                            <p className="text-xs font-bold text-zinc-100 truncate">{setTitle}</p>
                            <p className="text-[11px] text-zinc-400 tabular-nums truncate">
                              {set.repeticiones} reps
                              {displayWeight > 0 ? ` • ${displayWeight} ${settings.unit}` : ''}
                            </p>
                          </div>
                        </div>

                        {/* Right: Prominent LISTO Action Button */}
                        <button
                          type="button"
                          aria-label={isCompleted ? `Desmarcar ${setTitle}` : `Completar ${setTitle}`}
                          onClick={() => handleToggleSetComplete(exIndex, setIndex)}
                          className={`h-11 min-w-[126px] px-4 rounded-xl flex items-center justify-center gap-1.5 text-xs font-black tracking-wide shrink-0 transition-all active:scale-95 ${
                            isCompleted
                              ? 'bg-emerald-500 text-zinc-950 shadow-md'
                              : 'bg-zinc-800 border border-[var(--accent-border)] text-zinc-100 hover:bg-zinc-700'
                          }`}
                        >
                          <Check className="w-4 h-4 stroke-[3]" />
                          <span>LISTO</span>
                        </button>
                      </div>

                      {/* Optional Collapsible Reps & Weight Controls */}
                      {manualInputsOpen && (
                        <div className="mt-2 pt-2 border-t border-zinc-800/80 grid grid-cols-2 gap-2">
                          <div className="flex items-center gap-1.5 bg-zinc-950/60 rounded-lg p-1 border border-zinc-800">
                            <span className="text-[10px] font-bold uppercase text-zinc-500 pl-1.5">Reps</span>
                            <div className="flex items-center flex-1 justify-end">
                              <button
                                type="button"
                                aria-label="Restar repetición"
                                onClick={() => handleUpdateReps(exIndex, setIndex, -1)}
                                className="w-7 h-8 rounded bg-zinc-800 text-zinc-300 hover:text-zinc-100 font-bold text-sm flex items-center justify-center"
                              >
                                -
                              </button>
                              <span className="w-8 text-center font-bold text-xs text-zinc-100 tabular-nums">
                                {set.repeticiones}
                              </span>
                              <button
                                type="button"
                                aria-label="Sumar repetición"
                                onClick={() => handleUpdateReps(exIndex, setIndex, 1)}
                                className="w-7 h-8 rounded bg-zinc-800 text-zinc-300 hover:text-zinc-100 font-bold text-sm flex items-center justify-center"
                              >
                                +
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 bg-zinc-950/60 rounded-lg px-2 py-1 border border-zinc-800">
                            <span className="text-[10px] font-bold uppercase text-zinc-500 shrink-0">
                              {settings.unit} opc.
                            </span>
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.5"
                              min="0"
                              aria-label={`Peso opcional ${setTitle} de ${exercise.nombre}`}
                              value={weightValue}
                              onChange={e => handleWeightChange(exIndex, setIndex, set.id, e.target.value)}
                              onBlur={() => handleWeightBlur(set.id)}
                              placeholder="Opc."
                              className="w-full h-8 text-right rounded bg-transparent font-bold text-xs text-zinc-100 placeholder-zinc-500 tabular-nums focus:outline-none"
                            />
                          </div>
                        </div>
                      )}

                      {/* Optional Intensity Technique Tag */}
                      {set.tecnicaIntensidad && (
                        <div className="mt-2 px-2 py-1 text-[10px] font-bold text-orange-400 bg-orange-950/40 rounded border border-orange-800/40 flex items-center gap-1">
                          <Flame className="w-3 h-3 shrink-0" />
                          <span>Técnica: {set.tecnicaIntensidad}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Set Actions: Add Set & Remove Set */}
              <div className="flex items-center justify-between mt-3 pt-2 border-t border-zinc-800/60">
                <button
                  type="button"
                  onClick={() => handleAddSet(exIndex)}
                  className="text-xs font-semibold flex items-center gap-1 text-zinc-400 hover:text-zinc-100 transition py-1"
                >
                  <Plus className="w-4 h-4" />
                  <span>Añadir Serie</span>
                </button>

                {sessionEx.series.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveSet(exIndex, sessionEx.series.length - 1)}
                    className="text-[11px] text-zinc-500 hover:text-red-400 transition py-1"
                  >
                    Eliminar última
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Optional Exercises Quick-Add (Normal / Intensa) */}
      {availableOptionals.length > 0 && (
        <div className="mt-4 bg-[#18181B] border border-[#27272A] rounded-2xl p-4 shadow-md">
          <p className="text-xs font-bold text-zinc-200">Opcionales sugeridos de esta rutina</p>
          <p className="text-[11px] text-zinc-400 mt-0.5 mb-3">
            Añade trabajo accesorio con 1 toque si tienes energía y tiempo extra.
          </p>
          <div className="flex flex-wrap gap-2">
            {availableOptionals.map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleAddOptionalExercise(opt.id)}
                className="px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-[var(--accent-border)] text-xs font-semibold text-zinc-200 flex items-center gap-1.5 transition"
              >
                <Plus className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                <span>{opt.nombre}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Floating Rest Timer Bar (Positioned cleanly ABOVE bottom nav bar) */}
      {(restRemainingSeconds > 0 || timerAlertActive) && (
        <div
          className={`fixed bottom-20 left-0 right-0 z-25 px-4 animate-slide-up`}
        >
          <div
            className={`max-w-md mx-auto rounded-2xl p-3 border shadow-2xl flex items-center justify-between gap-2 transition-all ${
              timerAlertActive
                ? 'animate-flash-alert border-[var(--accent-primary)] bg-zinc-900'
                : 'bg-[#18181B]/95 backdrop-blur-md border-[#27272A]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center font-black text-base tabular-nums animate-rest-pulse shrink-0"
                style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-foreground)' }}
              >
                {restRemainingSeconds}s
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-zinc-100 flex items-center gap-1.5">
                  <span>{timerAlertActive ? '¡Descanso completado!' : 'Tiempo de Descanso'}</span>
                </p>
                <p className="text-[11px] text-zinc-400 truncate">
                  {timerAlertActive ? 'Listo para tu siguiente serie' : 'Respira hondo e hidrátate'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onAdjustRestTimer(-15)}
                className="px-2.5 py-2 rounded-lg bg-zinc-800 text-zinc-200 text-xs font-bold hover:bg-zinc-700"
              >
                -15s
              </button>
              <button
                type="button"
                onClick={() => onAdjustRestTimer(15)}
                className="px-2.5 py-2 rounded-lg bg-zinc-800 text-zinc-200 text-xs font-bold hover:bg-zinc-700"
              >
                +15s
              </button>
              <button
                type="button"
                onClick={onStopRestTimer}
                className="px-3 py-2 rounded-lg text-xs font-bold transition"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
              >
                {timerAlertActive ? 'OK' : 'Saltar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Exercise Substitution Modal */}
      {substitutingExercise && (
        <LiveSubstituteModal
          isOpen={true}
          onClose={() => setSubstitutingExerciseIndex(null)}
          currentExercise={substitutingExercise}
          exerciseCatalog={exerciseCatalog}
          latestReadiness={latestReadiness}
          onSelectSubstitute={handleSubstituteExercise}
        />
      )}

      {/* FINISH WORKOUT MODAL */}
      <Modal
        isOpen={showFinishModal}
        onClose={() => setShowFinishModal(false)}
        title="¡Entrenamiento Finalizado!"
        subtitle="Gran trabajo, revisa tu resumen"
        maxWidthClass="max-w-md"
        icon={
          <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400">
            <Award className="w-5 h-5" />
          </div>
        }
      >
        {/* Metrics Grid */}
        <div className="grid grid-cols-3 gap-2 mb-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-center">
            <p className="text-[10px] text-zinc-400 uppercase font-semibold">Duración</p>
            <p className="text-base font-black text-zinc-100 tabular-nums mt-0.5">
              {Math.round(elapsedSeconds / 60)} min
            </p>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-center">
            <p className="text-[10px] text-zinc-400 uppercase font-semibold">Series Ef.</p>
            <p className="text-base font-black text-zinc-100 tabular-nums mt-0.5">
              {totalCompletedEffectiveSets}
            </p>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-center">
            <p className="text-[10px] text-zinc-400 uppercase font-semibold">Ejercicios</p>
            <p className="text-base font-black text-zinc-100 tabular-nums mt-0.5">
              {session.ejercicios.length}
            </p>
          </div>
        </div>

        {/* Sensation / RPE Score */}
        <div className="mb-4">
          <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
            Sensación General de la Sesión
          </label>
          <div className="flex items-center justify-between gap-1.5">
            {[1, 2, 3, 4, 5].map(score => (
              <button
                key={score}
                type="button"
                aria-label={`Calificación ${score} estrellas`}
                onClick={() => setSensationScore(score)}
                className={`flex-1 h-11 rounded-xl flex items-center justify-center border transition ${
                  sensationScore >= score
                    ? 'border-amber-500/50 bg-amber-500/10 text-amber-400'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-600'
                }`}
              >
                <Star className={`w-5 h-5 ${sensationScore >= score ? 'fill-current' : ''}`} />
              </button>
            ))}
          </div>
        </div>

        {/* Session Notes */}
        <div className="mb-5">
          <label className="text-xs font-semibold text-zinc-300 block mb-1">
            Notas de la Sesión (Opcional)
          </label>
          <textarea
            rows={2}
            placeholder="Sensaciones, récord personal, ajustes para la próxima semana..."
            value={sessionNotes}
            onChange={e => setSessionNotes(e.target.value)}
            className="w-full p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-[var(--accent-primary)] resize-none"
          />
        </div>

        {/* Confirm buttons */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={handleCompleteWorkout}
            className="w-full h-12 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition active:scale-[0.98]"
            style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-foreground)' }}
          >
            <Check className="w-4 h-4 stroke-[3]" />
            Guardar y Celebrar
          </button>

          <button
            type="button"
            onClick={() => {
              setShowFinishModal(false);
              onStopRestTimer();
              onCancelSession();
            }}
            className="w-full h-10 rounded-xl font-medium text-xs text-red-400 hover:bg-red-950/30 transition"
          >
            Descartar Entrenamiento
          </button>
        </div>
      </Modal>
    </div>
  );
};
