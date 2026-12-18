import { Exercise, Equipment, MuscleGroup, DemandLevel } from '../types';

/**
 * Normalizes text by decomposing Unicode accents/diacritics, converting to lowercase,
 * and collapsing extra whitespace. Enables accent-insensitive search in Spanish.
 */
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Checks if every whitespace-separated token in `query` appears anywhere in `target`.
 */
export function matchesQueryTokens(targetFields: string[], rawQuery: string): boolean {
  const normalizedQuery = normalizeText(rawQuery);
  if (!normalizedQuery) return true;

  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  const combinedTarget = normalizeText(targetFields.join(' '));

  return tokens.every(token => combinedTarget.includes(token));
}

export interface ExerciseFilterOptions {
  searchTerm?: string;
  muscle?: MuscleGroup | 'Todos';
  equipment?: Equipment | 'Todos';
  lowLumbarOnly?: boolean;
}

/**
 * Pure filter function for Exercise catalog and routine pickers.
 */
export function filterExercises(
  exercises: Exercise[],
  options: ExerciseFilterOptions
): Exercise[] {
  const {
    searchTerm = '',
    muscle = 'Todos',
    equipment = 'Todos',
    lowLumbarOnly = false
  } = options;

  return exercises.filter(ex => {
    if (muscle !== 'Todos' && ex.grupoPrincipal !== muscle && !ex.gruposSecundarios.includes(muscle)) {
      return false;
    }
    if (equipment !== 'Todos' && ex.equipo !== equipment) {
      return false;
    }
    if (lowLumbarOnly && ex.demandaLumbar === 'Alta') {
      return false;
    }
    if (searchTerm.trim()) {
      return matchesQueryTokens(
        [
          ex.nombre,
          ex.grupoPrincipal,
          ...ex.gruposSecundarios,
          ex.equipo,
          ex.patronMovimiento,
          ...(ex.searchTags || [])
        ],
        searchTerm
      );
    }
    return true;
  });
}

export interface SubstituteRankOptions {
  protectLumbar?: boolean;
  protectGrip?: boolean;
  showAllCatalog?: boolean;
}

const DEMAND_SCORE: Record<DemandLevel, number> = {
  Baja: 0,
  Media: 1,
  Alta: 2
};

const SMALL_GYM_PRIORITY: Record<Equipment, number> = {
  Mancuernas: 0,
  'Peso corporal': 1,
  'Barra libre': 2,
  Polea: 3,
  'Máquina guiada': 4,
  'Máquina Smith': 5
};

/**
 * Ranks substitute candidates according to domain rules:
 * 1. Direct equivalents with same movement pattern and different equipment first, then other direct equivalents (preserving catalog curated order).
 * 2. Same movement pattern or primary muscle group (preferring small-gym equipment).
 * 3. When lumbar/grip protection is active, prioritize 'Baja' demand before 'Media'/'Alta'.
 */
export function rankSubstituteExercises(
  currentExercise: Exercise,
  allExercises: Exercise[],
  options: SubstituteRankOptions = {}
): Exercise[] {
  const { protectLumbar = false, protectGrip = false, showAllCatalog = false } = options;
  const equivOrder = new Map<string, number>(
    currentExercise.equivalentes.map((id, idx) => [id, idx])
  );

  const isIsolation = currentExercise.patronMovimiento === 'Aislamiento';

  const candidates = allExercises.filter(ex => {
    if (ex.id === currentExercise.id) return false;
    if (showAllCatalog) return true;
    const sameMeaningfulPattern =
      !isIsolation && ex.patronMovimiento === currentExercise.patronMovimiento;
    return (
      equivOrder.has(ex.id) ||
      sameMeaningfulPattern ||
      ex.grupoPrincipal === currentExercise.grupoPrincipal
    );
  });

  const getTier = (ex: Exercise): number => {
    const isEquiv = equivOrder.has(ex.id);
    const samePattern =
      ex.patronMovimiento === currentExercise.patronMovimiento &&
      (!isIsolation || ex.grupoPrincipal === currentExercise.grupoPrincipal);
    const diffEquip = ex.equipo !== currentExercise.equipo;
    if (isEquiv && samePattern && diffEquip) return 0;
    if (isEquiv) return 1;
    if (samePattern) return 2;
    if (ex.grupoPrincipal === currentExercise.grupoPrincipal) return 3;
    return 4;
  };

  return [...candidates].sort((a, b) => {
    if (protectLumbar) {
      const lumDiff = DEMAND_SCORE[a.demandaLumbar] - DEMAND_SCORE[b.demandaLumbar];
      if (lumDiff !== 0) return lumDiff;
    }
    if (protectGrip) {
      const gripDiff = DEMAND_SCORE[a.demandaAgarre] - DEMAND_SCORE[b.demandaAgarre];
      if (gripDiff !== 0) return gripDiff;
    }

    const tierDiff = getTier(a) - getTier(b);
    if (tierDiff !== 0) return tierDiff;

    const eqIdxA = equivOrder.get(a.id);
    const eqIdxB = equivOrder.get(b.id);
    if (eqIdxA !== undefined && eqIdxB !== undefined && eqIdxA !== eqIdxB) {
      return eqIdxA - eqIdxB;
    }

    const eqDiffA = a.equipo !== currentExercise.equipo ? 0 : 1;
    const eqDiffB = b.equipo !== currentExercise.equipo ? 0 : 1;
    if (eqDiffA !== eqDiffB) return eqDiffA - eqDiffB;

    const smallGymDiff = SMALL_GYM_PRIORITY[a.equipo] - SMALL_GYM_PRIORITY[b.equipo];
    if (smallGymDiff !== 0) return smallGymDiff;

    return a.nombre.localeCompare(b.nombre, 'es');
  });
}
