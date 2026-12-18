import Dexie, { Table } from 'dexie';
import {
  Exercise,
  WorkoutTemplate,
  WorkoutSession,
  ReadinessCheck,
  UserSettings,
  ExportData,
  CURRENT_SCHEMA_VERSION
} from '../types';
import { DEFAULT_EXERCISES, CATALOG_VERSION } from '../data/defaultExercises';
import { DEFAULT_TEMPLATES } from '../data/defaultTemplates';

export class RepsFitDatabase extends Dexie {
  exercises!: Table<Exercise, string>;
  templates!: Table<WorkoutTemplate, string>;
  sessions!: Table<WorkoutSession, string>;
  readiness!: Table<ReadinessCheck, string>;
  userSettings!: Table<UserSettings, string>;

  constructor() {
    super('RepsFitDB');
    this.version(1).stores({
      exercises: 'id, nombre, grupoPrincipal, patronMovimiento, equipo, demandaLumbar, demandaAgarre, esPersonalizado',
      templates: 'id, nombre, categoria, creadoEn',
      sessions: 'id, templateId, modoIntensidad, fechaInicio, estado',
      readiness: 'id, fecha, timestamp',
      userSettings: 'id'
    });
  }
}

export const db = new RepsFitDatabase();

const LEGACY_STARTER_TEMPLATE_IDS = new Set(['push-1', 'pull-1', 'legs-1', 'fullbody-1']);

export const DEFAULT_SETTINGS: UserSettings = {
  id: 'current',
  accentColor: '#A3E635', // Electric lime
  unit: 'kg',
  secondaryMuscleWeight: 0.5,
  soundEnabled: true,
  vibrationEnabled: true,
  autoStartTimer: true,
  defaultRestSeconds: 90,
  catalogVersion: CATALOG_VERSION,
  videoSearchPrefs: {
    preferShorts: false,
    preferredChannel: ''
  },
  schemaVersion: CURRENT_SCHEMA_VERSION
};

/**
 * Idempotently seeds or upgrades the unified exercise catalog and starter templates using catalogVersion.
 * Preserves user's custom exercises, custom templates, completed sessions, readiness checks, and preferences.
 */
export async function initializeDatabase(): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      const isPersisted = await navigator.storage.persisted();
      if (!isPersisted) {
        await navigator.storage.persist();
      }
    }

    const existingSettings = await db.userSettings.get('current');
    const currentExercisesSnapshot = await db.exercises.toArray();
    const exerciseIdsInDb = new Set(currentExercisesSnapshot.map(ex => ex.id));
    const hasMissingCatalogExercises = DEFAULT_EXERCISES.some(ex => !exerciseIdsInDb.has(ex.id));
    const templateCount = await db.templates.count();

    const needsCatalogSeedOrUpgrade =
      !existingSettings ||
      existingSettings.catalogVersion !== CATALOG_VERSION ||
      currentExercisesSnapshot.length === 0 ||
      hasMissingCatalogExercises ||
      templateCount === 0;

    if (needsCatalogSeedOrUpgrade) {
      await db.transaction('rw', db.exercises, db.templates, db.userSettings, async () => {
        const newExerciseIds = new Set(DEFAULT_EXERCISES.map(ex => ex.id));

        // Remove legacy non-custom seed exercises that were replaced in unified catalog
        const currentExercises = await db.exercises.toArray();
        const obsoleteExerciseIds = currentExercises
          .filter(ex => !ex.esPersonalizado && !newExerciseIds.has(ex.id))
          .map(ex => ex.id);
        if (obsoleteExerciseIds.length > 0) {
          await db.exercises.bulkDelete(obsoleteExerciseIds);
        }

        // Preserve any user-fixed videoUrl on matching exercise IDs (except clearing the temporary v1.2.2 default URL)
        const existingById = new Map(currentExercises.map(ex => [ex.id, ex]));
        const exercisesToPut = DEFAULT_EXERCISES.map(ex => {
          const prev = existingById.get(ex.id);
          const isTempSeededUrl =
            existingSettings?.catalogVersion === '1.2.2' &&
            ex.id === 'aduccion-cadera-maquina' &&
            prev?.videoUrl === 'https://www.youtube.com/shorts/hc3Sx_ZOjzk';
          return prev?.videoUrl && !isTempSeededUrl ? { ...ex, videoUrl: prev.videoUrl } : ex;
        });
        await db.exercises.bulkPut(exercisesToPut);

        // Remove legacy default starter templates so unified 5 templates replace them cleanly
        const currentTemplates = await db.templates.toArray();
        const obsoleteTemplateIds = currentTemplates
          .filter(t => LEGACY_STARTER_TEMPLATE_IDS.has(t.id))
          .map(t => t.id);
        if (obsoleteTemplateIds.length > 0) {
          await db.templates.bulkDelete(obsoleteTemplateIds);
        }

        const existingTemplatesById = new Map(currentTemplates.map(t => [t.id, t]));
        const templatesToPut = DEFAULT_TEMPLATES.filter(t => !existingTemplatesById.get(t.id)?.esPersonalizada);
        if (templatesToPut.length > 0) {
          await db.templates.bulkPut(templatesToPut);
        }

        const mergedSettings: UserSettings = {
          ...DEFAULT_SETTINGS,
          ...(existingSettings || {}),
          id: 'current',
          catalogVersion: CATALOG_VERSION,
          schemaVersion: CURRENT_SCHEMA_VERSION
        };
        await db.userSettings.put(mergedSettings);
      });
    }
  } catch (error) {
    console.error('Error initializing RepsFit database:', error);
  }
}

/**
 * Exports all user data into a portable JSON structure with schemaVersion.
 */
export async function exportDatabaseJSON(): Promise<string> {
  const settings = (await db.userSettings.get('current')) || DEFAULT_SETTINGS;
  const exercises = await db.exercises.toArray();
  const templates = await db.templates.toArray();
  const sessions = await db.sessions.toArray();
  const readiness = await db.readiness.toArray();

  const exportPayload: ExportData = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    userSettings: settings,
    exercises,
    templates,
    sessions,
    readiness
  };

  return JSON.stringify(exportPayload, null, 2);
}

/**
 * Imports backup JSON into database, validating schemaVersion.
 */
export async function importDatabaseJSON(jsonString: string): Promise<{ success: boolean; message: string }> {
  try {
    const data: Partial<ExportData> = JSON.parse(jsonString);

    if (!data.schemaVersion || data.schemaVersion > CURRENT_SCHEMA_VERSION) {
      return {
        success: false,
        message: 'Versión de esquema no compatible o archivo corrupto.'
      };
    }

    await db.transaction('rw', db.exercises, db.templates, db.sessions, db.readiness, db.userSettings, async () => {
      if (data.userSettings) {
        await db.userSettings.put({
          ...DEFAULT_SETTINGS,
          ...data.userSettings,
          id: 'current'
        });
      }
      if (Array.isArray(data.exercises) && data.exercises.length > 0) {
        await db.exercises.clear();
        await db.exercises.bulkPut(data.exercises);
      }
      if (Array.isArray(data.templates) && data.templates.length > 0) {
        await db.templates.clear();
        await db.templates.bulkPut(data.templates);
      }
      if (Array.isArray(data.sessions)) {
        await db.sessions.clear();
        if (data.sessions.length > 0) {
          await db.sessions.bulkPut(data.sessions);
        }
      }
      if (Array.isArray(data.readiness)) {
        await db.readiness.clear();
        if (data.readiness.length > 0) {
          await db.readiness.bulkPut(data.readiness);
        }
      }
    });

    return { success: true, message: 'Datos importados correctamente.' };
  } catch (err) {
    return {
      success: false,
      message: `Error al procesar el archivo JSON: ${(err as Error).message}`
    };
  }
}

/**
 * Clears all user progress (completed & active workout sessions, readiness check-ins, and rest timer).
 * Preserves exercise catalog, routines/templates, and app settings.
 */
export async function clearAllProgress(): Promise<void> {
  await db.transaction('rw', db.sessions, db.readiness, async () => {
    await db.sessions.clear();
    await db.readiness.clear();
  });

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem('pulsefit_rest_end_time');
    } catch {
      // ignore
    }
  }
}
