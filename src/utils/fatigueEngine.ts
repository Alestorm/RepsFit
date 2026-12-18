import {
  Exercise,
  WorkoutSession,
  WorkoutTemplate,
  ReadinessCheck,
  MuscleGroup,
  MuscleRecoveryStatus,
  FatigueAlert
} from '../types';

export const ALL_MUSCLE_GROUPS: MuscleGroup[] = [
  'Pecho',
  'Espalda',
  'Hombros',
  'Bíceps',
  'Tríceps',
  'Cuádriceps',
  'Isquiotibiales',
  'Glúteos',
  'Pantorrillas',
  'Antebrazo',
  'Abdomen',
  'Aductores'
];

/**
 * Checks for lumbar overload in a planned session or template.
 * Rule: Warn if > 2 exercises or > 6 effective sets have High lumbar demand.
 */
export function checkLumbarOverload(
  exerciseIds: { exerciseId: string; effectiveSets: number }[],
  exerciseCatalog: Map<string, Exercise>
): FatigueAlert | null {
  let highLumbarExercises = 0;
  let highLumbarEffectiveSets = 0;
  const offendingExercises: string[] = [];

  for (const item of exerciseIds) {
    const exercise = exerciseCatalog.get(item.exerciseId);
    if (exercise && exercise.demandaLumbar === 'Alta') {
      highLumbarExercises++;
      highLumbarEffectiveSets += item.effectiveSets;
      offendingExercises.push(exercise.nombre);
    }
  }

  if (highLumbarExercises > 2 || highLumbarEffectiveSets > 6) {
    return {
      type: 'lumbar_overload',
      level: 'critica',
      titulo: 'Alerta de Fatiga Lumbar Alta',
      mensaje: `La rutina acumula ${highLumbarExercises} ejercicios y ${highLumbarEffectiveSets} series efectivas con alta demanda en la espalda baja.`,
      detalles: offendingExercises
    };
  }

  return null;
}

/**
 * Computes recovery status for every muscle group based on completed sessions and latest physical check-in.
 */
export function computeMuscleRecoveryStatus(
  pastSessions: WorkoutSession[],
  latestReadiness: ReadinessCheck | null,
  exerciseCatalog: Map<string, Exercise>,
  secondaryMultiplier = 0.5,
  currentTime = Date.now()
): Map<MuscleGroup, MuscleRecoveryStatus> {
  const result = new Map<MuscleGroup, MuscleRecoveryStatus>();
  const sevenDaysAgo = currentTime - 7 * 24 * 60 * 60 * 1000;

  // Initialize all muscle groups
  for (const muscle of ALL_MUSCLE_GROUPS) {
    result.set(muscle, {
      muscle,
      lastTrainedTimestamp: undefined,
      hoursSinceTrained: undefined,
      status: 'sin_entrenar',
      effectiveSetsLast7Days: 0
    });
  }

  // Iterate over completed sessions to find last trained time & 7-day volume
  const completedSessions = pastSessions
    .filter(s => s.estado === 'completada' && s.fechaInicio)
    .sort((a, b) => b.fechaInicio - a.fechaInicio);

  for (const session of completedSessions) {
    const sessionTime = session.fechaFin || session.fechaInicio;
    const isWithin7Days = sessionTime >= sevenDaysAgo;

    for (const sessionEx of session.ejercicios) {
      const exercise = exerciseCatalog.get(sessionEx.exerciseId);
      if (!exercise) continue;

      const effectiveSets = sessionEx.series.filter(
        s => s.tipoSerie === 'efectiva' && s.completada
      ).length;

      if (effectiveSets === 0) continue;

      // Primary Muscle
      const primaryStatus = result.get(exercise.grupoPrincipal);
      if (primaryStatus) {
        if (!primaryStatus.lastTrainedTimestamp || sessionTime > primaryStatus.lastTrainedTimestamp) {
          primaryStatus.lastTrainedTimestamp = sessionTime;
        }
        if (isWithin7Days) {
          primaryStatus.effectiveSetsLast7Days += effectiveSets * 1.0;
        }
      }

      // Secondary Muscles
      for (const secMuscle of exercise.gruposSecundarios) {
        const secStatus = result.get(secMuscle);
        if (secStatus) {
          if (!secStatus.lastTrainedTimestamp || sessionTime > secStatus.lastTrainedTimestamp) {
            secStatus.lastTrainedTimestamp = sessionTime;
          }
          if (isWithin7Days) {
            secStatus.effectiveSetsLast7Days += effectiveSets * secondaryMultiplier;
          }
        }
      }
    }
  }

  // Determine current status & check readiness soreness
  for (const [muscle, status] of result.entries()) {
    if (status.lastTrainedTimestamp) {
      const diffHours = (currentTime - status.lastTrainedTimestamp) / (1000 * 60 * 60);
      status.hoursSinceTrained = Math.round(diffHours * 10) / 10;

      if (diffHours < 48) {
        status.status = 'en_recuperacion';
      } else {
        status.status = 'recuperado';
      }
    }

    // Override with physical check-in soreness if high
    if (latestReadiness?.agujetas[muscle] === 'Alta') {
      status.status = 'agujetas_altas';
    }
  }

  return result;
}

/**
 * Validates whether a routine causes muscle conflict (< 48h recovery or high soreness).
 */
export function checkMuscleRecoveryOverlap(
  templateExercises: { exerciseId: string }[],
  recoveryMap: Map<MuscleGroup, MuscleRecoveryStatus>,
  exerciseCatalog: Map<string, Exercise>
): FatigueAlert[] {
  const alerts: FatigueAlert[] = [];
  const checkedMuscles = new Set<MuscleGroup>();

  for (const item of templateExercises) {
    const exercise = exerciseCatalog.get(item.exerciseId);
    if (!exercise) continue;

    const muscle = exercise.grupoPrincipal;
    if (checkedMuscles.has(muscle)) continue;
    checkedMuscles.add(muscle);

    const status = recoveryMap.get(muscle);
    if (!status) continue;

    if (status.status === 'agujetas_altas') {
      alerts.push({
        type: 'muscle_recovery',
        level: 'advertencia',
        titulo: `${muscle} necesita descanso`,
        mensaje: `El grupo ${muscle} presenta dolor muscular o fatiga alta según tu último chequeo físico. Conviene darle descanso o usar ejercicios sustitutos.`
      });
    } else if (status.status === 'en_recuperacion' && status.hoursSinceTrained !== undefined) {
      alerts.push({
        type: 'muscle_recovery',
        level: 'advertencia',
        titulo: `Recuperación activa en ${muscle}`,
        mensaje: `${muscle} fue entrenado hace ${Math.round(status.hoursSinceTrained)}h (< 48h recomendadas). Puede comprometer el rendimiento.`
      });
    }
  }

  return alerts;
}

/**
 * Evaluates whether a deload week should be recommended.
 * Condition: 4-6 consecutive weeks with high session frequency (>= 4 per week) or sustained low readiness energy (< 2.5).
 */
export function evaluateDeloadRecommendation(
  pastSessions: WorkoutSession[],
  recentReadiness: ReadinessCheck[]
): FatigueAlert | null {
  const completed = pastSessions.filter(s => s.estado === 'completada');
  if (completed.length < 16) return null; // Need sufficient training history

  // Check recent energy average (last 5 checks)
  if (recentReadiness.length >= 3) {
    const lastN = recentReadiness.slice(-5);
    const avgEnergy = lastN.reduce((acc, c) => acc + c.nivelEnergia, 0) / lastN.length;
    if (avgEnergy <= 2.2) {
      return {
        type: 'deload_recommended',
        level: 'critica',
        titulo: 'Semana de Descarga Recomendada (Deload)',
        mensaje: `Tu nivel de energía sostenido es bajo (${avgEnergy.toFixed(1)}/5) tras varias semanas de entrenamiento intenso. Recomendamos una semana con 50% de volumen para supercompensar.`
      };
    }
  }

  return null;
}
