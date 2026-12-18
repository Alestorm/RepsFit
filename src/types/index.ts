export const CURRENT_SCHEMA_VERSION = 1;

export type MuscleGroup =
  | 'Pecho'
  | 'Espalda'
  | 'Hombros'
  | 'Bíceps'
  | 'Tríceps'
  | 'Cuádriceps'
  | 'Isquiotibiales'
  | 'Glúteos'
  | 'Pantorrillas'
  | 'Antebrazo'
  | 'Abdomen'
  | 'Aductores';

export type MovementPattern =
  | 'Empuje horizontal'
  | 'Empuje vertical'
  | 'Tirón horizontal'
  | 'Tirón vertical'
  | 'Sentadilla'
  | 'Bisagra de cadera'
  | 'Empuje de cadera'
  | 'Aislamiento';

export type Equipment =
  | 'Barra libre'
  | 'Mancuernas'
  | 'Máquina Smith'
  | 'Polea'
  | 'Máquina guiada'
  | 'Peso corporal';

export type DemandLevel = 'Baja' | 'Media' | 'Alta';

export interface ExerciseVisuals {
  stepImages?: [string, string];
  cues?: string[];
}

export interface Exercise {
  id: string;
  nombre: string;
  grupoPrincipal: MuscleGroup;
  gruposSecundarios: MuscleGroup[];
  patronMovimiento: MovementPattern;
  equipo: Equipment;
  demandaLumbar: DemandLevel;
  demandaAgarre: DemandLevel;
  equivalentes: string[]; // Exercise IDs
  esPersonalizado: boolean;
  visuals?: ExerciseVisuals;
  videoUrl?: string;
  notas?: string;
  searchTags?: string[];
}

export interface CatalogAppConfig {
  targetAudience: string;
  guidedMode: boolean;
  trackTonnage: boolean;
  trackEstimated1RM: boolean;
  requireDetailedFormLogging: boolean;
  smallGymFallbackPriority: Equipment[];
}

export interface SeedTemplate {
  id: string;
  nombre: string;
  seriesSugeridas: string;
  seriesObjetivo: { min: number; max: number };
  exerciseIds: string[];
  opcionales?: string[];
  superserieSugerida?: [string, string];
  modoGuiado?: boolean;
  notaPrincipiante?: string;
}

export type IntensityMode = 'rapida' | 'normal' | 'intensa';
export type SetType = 'calentamiento' | 'efectiva';

export interface WorkoutSet {
  id: string;
  tipoSerie: SetType;
  pesoKg: number; // Canonical unit internally is always KG (optional in guided beginner UI)
  repeticiones: number;
  rir?: number; // Reps In Reserve (0 to 4)
  completada: boolean;
  completadaEn?: number; // timestamp
  tecnicaIntensidad?: string; // Drop Set, Pausa isométrica, Excéntrica lenta
}

export interface SessionExercise {
  exerciseId: string;
  orden: number;
  series: WorkoutSet[];
  descansoSegundos: number;
  superserieConId?: string; // ExerciseId if grouped into superset
  notas?: string;
}

export interface WorkoutTemplateExercise {
  exerciseId: string;
  seriesEfectivas: number;
  seriesCalentamiento: number;
  descansoSegundos: number;
  repsObjetivo: string;
  rirObjetivo?: number;
}

export interface WorkoutTemplate {
  id: string;
  nombre: string;
  descripcion?: string;
  categoria: 'Empuje' | 'Tirón' | 'Pierna' | 'Torso' | 'Full Body' | 'Personalizada';
  seriesSugeridas?: string;
  seriesObjetivo?: { min: number; max: number };
  ejercicios: WorkoutTemplateExercise[];
  opcionales?: string[];
  superserieSugerida?: [string, string];
  modoGuiado?: boolean;
  notaPrincipiante?: string;
  esPersonalizada?: boolean;
  creadoEn: number;
  actualizadoEn?: number;
}

export interface WorkoutSession {
  id: string;
  templateId?: string;
  nombre: string;
  modoIntensidad: IntensityMode;
  fechaInicio: number; // timestamp
  fechaFin?: number; // timestamp
  estado: 'en_progreso' | 'completada' | 'cancelada';
  ejercicios: SessionExercise[];
  duracionSegundos?: number;
  tonelajeTotalKg?: number;
  seriesEfectivasTotales?: number;
  notas?: string;
  calificacionSensacion?: number; // 1-5
}

export interface ReadinessCheck {
  id: string;
  fecha: string; // YYYY-MM-DD
  timestamp: number;
  nivelEnergia: number; // 1 to 5
  agujetas: Partial<Record<MuscleGroup, DemandLevel>>;
  notas?: string;
}

export interface VideoSearchPrefs {
  preferShorts?: boolean;
  preferredChannel?: string;
}

export interface UserSettings {
  id: 'current';
  accentColor: string; // Hex color
  unit: 'kg' | 'lb';
  secondaryMuscleWeight: number; // 0.5 default
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  autoStartTimer: boolean;
  defaultRestSeconds: number;
  catalogVersion?: string;
  videoSearchPrefs?: VideoSearchPrefs;
  schemaVersion: number;
}

export interface ExportData {
  schemaVersion: number;
  exportedAt: string;
  userSettings: UserSettings;
  exercises: Exercise[];
  templates: WorkoutTemplate[];
  sessions: WorkoutSession[];
  readiness: ReadinessCheck[];
}

export interface MuscleRecoveryStatus {
  muscle: MuscleGroup;
  lastTrainedTimestamp?: number;
  hoursSinceTrained?: number;
  status: 'recuperado' | 'en_recuperacion' | 'agujetas_altas' | 'sin_entrenar';
  effectiveSetsLast7Days: number;
}

export interface FatigueAlert {
  type: 'lumbar_overload' | 'muscle_recovery' | 'deload_recommended';
  level: 'advertencia' | 'critica';
  titulo: string;
  mensaje: string;
  detalles?: string[];
}
