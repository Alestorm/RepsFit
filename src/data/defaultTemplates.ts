import catalog from './exercises_unificado-v2.json' with { type: 'json' };
import { Exercise, SeedTemplate, WorkoutTemplate, WorkoutTemplateExercise } from '../types';
import { DEFAULT_EXERCISES } from './defaultExercises';

const exerciseMap = new Map<string, Exercise>(DEFAULT_EXERCISES.map(ex => [ex.id, ex]));

const TEMPLATE_METADATA: Record<
  string,
  { categoria: WorkoutTemplate['categoria']; descripcion: string }
> = {
  'tren-inferior-gluteo-sentadilla': {
    categoria: 'Pierna',
    descripcion: 'Enfocado en glúteos y cuádriceps con alternativas listas si alguna máquina o barra está ocupada.'
  },
  'tren-inferior-cadena-posterior': {
    categoria: 'Pierna',
    descripcion: 'Enfocado en isquiotibiales, glúteos y cuádriceps con respaldos en mancuernas o peso corporal.'
  },
  'espalda-biceps': {
    categoria: 'Tirón',
    descripcion: 'Rutina guiada de tirón con opciones sin polea si solo cuentas con mancuernas o barra en un gimnasio pequeño.'
  },
  'pecho-hombros-triceps': {
    categoria: 'Empuje',
    descripcion: 'Rutina guiada de empuje con transiciones ágiles y sustitutos directos sin depender de máquinas específicas.'
  },
  'tren-superior-completo': {
    categoria: 'Torso',
    descripcion: 'Sesión completa de tren superior pensada para avanzar con calma y cambiar de ejercicio al instante si hace falta.'
  }
};

function buildTemplateExerciseItem(exerciseId: string, minSets: number): WorkoutTemplateExercise {
  const ex = exerciseMap.get(exerciseId);
  const isCompound = ex ? ex.patronMovimiento !== 'Aislamiento' : false;
  return {
    exerciseId,
    seriesCalentamiento: 1,
    seriesEfectivas: minSets,
    descansoSegundos: isCompound ? 90 : 60,
    repsObjetivo: isCompound ? '6-10' : '10-15',
    rirObjetivo: isCompound ? 2 : 1
  };
}

export function seedTemplateToWorkoutTemplate(seed: SeedTemplate, index = 0): WorkoutTemplate {
  const meta = TEMPLATE_METADATA[seed.id] || {
    categoria: 'Personalizada' as const,
    descripcion: seed.notaPrincipiante || `Rutina sugerida de ${seed.seriesSugeridas} series por ejercicio.`
  };

  return {
    id: seed.id,
    nombre: seed.nombre,
    descripcion: seed.notaPrincipiante || meta.descripcion,
    categoria: meta.categoria,
    seriesSugeridas: seed.seriesSugeridas,
    seriesObjetivo: seed.seriesObjetivo,
    opcionales: seed.opcionales,
    superserieSugerida: seed.superserieSugerida,
    modoGuiado: seed.modoGuiado ?? true,
    notaPrincipiante: seed.notaPrincipiante,
    esPersonalizada: false,
    creadoEn: 1700000000000 + index * 1000,
    ejercicios: seed.exerciseIds.map(id => buildTemplateExerciseItem(id, seed.seriesObjetivo.min))
  };
}

export const SEED_TEMPLATES: SeedTemplate[] = catalog.workoutTemplates as SeedTemplate[];

export const DEFAULT_TEMPLATES: WorkoutTemplate[] = SEED_TEMPLATES.map((seed, idx) =>
  seedTemplateToWorkoutTemplate(seed, idx)
);
