import {
  WorkoutTemplate,
  WorkoutSession,
  SessionExercise,
  WorkoutSet,
  IntensityMode,
  Exercise,
  WorkoutTemplateExercise
} from '../types';

export interface BuildSessionOptions {
  selectedOptionalIds?: string[];
}

/**
 * Creates an independent WorkoutSession from a WorkoutTemplate transformed by the chosen IntensityMode.
 * Honors template.seriesObjetivo, template.opcionales, and template.superserieSugerida.
 */
export function buildWorkoutSessionFromTemplate(
  template: WorkoutTemplate,
  mode: IntensityMode,
  exerciseCatalog: Map<string, Exercise>,
  lastSessionHistory?: Map<string, { weightKg: number; reps: number; rir?: number }>,
  options: BuildSessionOptions = {}
): WorkoutSession {
  const sessionId = `session-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const optionalSet = new Set(template.opcionales || []);

  // Base exercises always exclude any legacy entries marked optional when running in 'rapida'
  let templateExercises: WorkoutTemplateExercise[] = template.ejercicios.filter(item => {
    if (mode === 'rapida' && optionalSet.has(item.exerciseId)) return false;
    return true;
  });

  // In 'normal' or 'intensa' mode, append any optional exercises explicitly activated by the user
  if (mode !== 'rapida' && options.selectedOptionalIds && options.selectedOptionalIds.length > 0) {
    const existingIds = new Set(templateExercises.map(e => e.exerciseId));
    const minSets = template.seriesObjetivo?.min ?? 3;
    for (const optId of options.selectedOptionalIds) {
      if (!existingIds.has(optId) && exerciseCatalog.has(optId)) {
        const ex = exerciseCatalog.get(optId)!;
        const isCompound = ex.patronMovimiento !== 'Aislamiento';
        templateExercises.push({
          exerciseId: optId,
          seriesCalentamiento: 1,
          seriesEfectivas: minSets,
          descansoSegundos: isCompound ? 90 : 60,
          repsObjetivo: isCompound ? '6-10' : '10-15',
          rirObjetivo: isCompound ? 2 : 1
        });
        existingIds.add(optId);
      }
    }
  }

  // In 'rapida' mode, filter down to 3-4 priority exercises:
  // Prioritize compounds over isolation, preserving relative order
  if (mode === 'rapida' && templateExercises.length > 4) {
    const scoredExercises = templateExercises.map((item, index) => {
      const exercise = exerciseCatalog.get(item.exerciseId);
      const isCompound = exercise && exercise.patronMovimiento !== 'Aislamiento';
      return {
        item,
        originalIndex: index,
        score: isCompound ? 2 : 1
      };
    });

    scoredExercises.sort((a, b) => b.score - a.score);
    const selected = scoredExercises.slice(0, 4);
    selected.sort((a, b) => a.originalIndex - b.originalIndex);
    templateExercises = selected.map(s => s.item);
  }

  const seriesMin = template.seriesObjetivo?.min ?? 3;
  const seriesMax = template.seriesObjetivo?.max ?? 4;

  const sessionExercises: SessionExercise[] = [];
  const intensityTechniques = [
    'Drop Set (-20% peso)',
    'Pausa isométrica (2s)',
    'Excéntrica lenta (3s)'
  ];

  for (let i = 0; i < templateExercises.length; i++) {
    const tItem = templateExercises[i];
    const exercise = exerciseCatalog.get(tItem.exerciseId);
    const isCompound = exercise ? exercise.patronMovimiento !== 'Aislamiento' : false;

    let targetEffectiveSets = tItem.seriesEfectivas;
    let targetWarmupSets = Math.min(tItem.seriesCalentamiento, 1);
    let restSeconds = tItem.descansoSegundos;
    let targetRir = tItem.rirObjetivo ?? 2;

    if (mode === 'rapida') {
      targetEffectiveSets = Math.max(2, Math.min(seriesMin, tItem.seriesEfectivas) - 1);
      targetWarmupSets = Math.min(targetWarmupSets, 1);
      restSeconds = isCompound ? 60 : 45;
      targetRir = 2;
    } else if (mode === 'normal') {
      targetEffectiveSets = Math.min(seriesMax, Math.max(seriesMin, tItem.seriesEfectivas));
      restSeconds = isCompound ? Math.max(75, restSeconds) : 60;
      targetRir = 1;
    } else if (mode === 'intensa') {
      targetEffectiveSets = seriesMax;
      restSeconds = isCompound ? Math.max(90, Math.min(120, restSeconds + 15)) : 75;
      targetRir = 0;
    }

    const history = lastSessionHistory?.get(tItem.exerciseId);
    const baseWeight = history?.weightKg || 0;
    const baseReps = history?.reps || 10;

    const sets: WorkoutSet[] = [];

    for (let w = 0; w < targetWarmupSets; w++) {
      const warmupWeight = baseWeight > 0 ? Math.round((baseWeight * (0.5 + w * 0.15)) * 2) / 2 : 0;
      sets.push({
        id: `set-${i}-w${w}-${Math.random().toString(36).substring(2, 6)}`,
        tipoSerie: 'calentamiento',
        pesoKg: warmupWeight,
        repeticiones: Math.max(5, baseReps - 2),
        rir: 4,
        completada: false
      });
    }

    for (let s = 0; s < targetEffectiveSets; s++) {
      const isLastSet = s === targetEffectiveSets - 1;
      let technique: string | undefined = undefined;

      if (mode === 'intensa' && isLastSet) {
        if (exercise?.patronMovimiento === 'Aislamiento') {
          technique = intensityTechniques[0];
        } else if (isCompound) {
          technique = intensityTechniques[1];
        } else {
          technique = intensityTechniques[2];
        }
      }

      sets.push({
        id: `set-${i}-s${s}-${Math.random().toString(36).substring(2, 6)}`,
        tipoSerie: 'efectiva',
        pesoKg: baseWeight,
        repeticiones: baseReps,
        rir: targetRir,
        completada: false,
        tecnicaIntensidad: technique
      });
    }

    sessionExercises.push({
      exerciseId: tItem.exerciseId,
      orden: i + 1,
      series: sets,
      descansoSegundos: restSeconds
    });
  }

  // First priority: apply template.superserieSugerida if both exercises are present in the session
  if (template.superserieSugerida && template.superserieSugerida.length === 2) {
    const [idA, idB] = template.superserieSugerida;
    const exA = sessionExercises.find(e => e.exerciseId === idA);
    const exB = sessionExercises.find(e => e.exerciseId === idB);
    if (exA && exB) {
      exA.superserieConId = exB.exerciseId;
      exB.superserieConId = exA.exerciseId;
    }
  }

  // In 'rapida' mode, also auto-pair compatible remaining isolation exercises
  if (mode === 'rapida') {
    for (let i = 0; i < sessionExercises.length - 1; i++) {
      const currentEx = exerciseCatalog.get(sessionExercises[i].exerciseId);
      const nextEx = exerciseCatalog.get(sessionExercises[i + 1].exerciseId);

      if (
        currentEx &&
        nextEx &&
        currentEx.patronMovimiento === 'Aislamiento' &&
        nextEx.patronMovimiento === 'Aislamiento' &&
        currentEx.grupoPrincipal !== nextEx.grupoPrincipal &&
        currentEx.demandaLumbar !== 'Alta' &&
        nextEx.demandaLumbar !== 'Alta' &&
        !sessionExercises[i].superserieConId &&
        !sessionExercises[i + 1].superserieConId
      ) {
        sessionExercises[i].superserieConId = sessionExercises[i + 1].exerciseId;
        sessionExercises[i + 1].superserieConId = sessionExercises[i].exerciseId;
        i++;
      }
    }
  }

  return {
    id: sessionId,
    templateId: template.id,
    nombre: `${template.nombre} (${mode.toUpperCase()})`,
    modoIntensidad: mode,
    fechaInicio: Date.now(),
    estado: 'en_progreso',
    ejercicios: sessionExercises
  };
}
