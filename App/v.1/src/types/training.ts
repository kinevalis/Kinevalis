export type MuscleGroup =
  | 'Petto'
  | 'Dorso'
  | 'Quadricipiti'
  | 'Femorali'
  | 'Glutei'
  | 'Spalle'
  | 'Bicipiti'
  | 'Tricipiti'
  | 'Polpacci'
  | 'Avambracci'
  | 'Core';

export type EquipmentType =
  | 'Bilanciere'
  | 'Manubri'
  | 'Cavi'
  | 'Macchine'
  | 'Corpo Libero'
  | 'Kettlebell';

export type SetType = 'warmup' | 'working' | 'failure';
export type EffortMetric = 'rpe' | 'rir';
export type RestTimerAlertMode = 'sound' | 'vibrate' | 'both' | 'visual';

export interface ExerciseCatalogItem {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  equipment?: EquipmentType;
  isCustom?: boolean;
  /** Optional compressed 240x240 JPEG data URL associated with this exercise */
  customImageUrl?: string;
}

/** Shared device-wide dictionary mapping normalized exercise name -> compressed JPEG data URL */
export type ExerciseImageMap = Record<string, string>;

export interface RoutineSetTemplate {
  id: string;
  type: SetType;
}

export interface RoutineExercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  tut: string; // e.g. "3-1-1-0"
  restSeconds: number;
  notes: string;
  sets: RoutineSetTemplate[];
}

export interface WorkoutRoutine {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  exercises: RoutineExercise[];
}

export interface WorkoutSetLog {
  id: string;
  type: SetType;
  weightKg: string;
  reps: string;
  rpe: string;
  rir: string;
  completed: boolean;
}

export interface WorkoutExerciseLog {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  tut: string;
  restSeconds: number;
  notes: string;
  sets: WorkoutSetLog[];
}

export interface ActiveWorkoutSession {
  id: string;
  name: string;
  sourceRoutineId: string | null;
  startedAt: string; // ISO timestamp
  effortMetric: EffortMetric;
  exercises: WorkoutExerciseLog[];
}

export interface ExerciseSessionMetrics {
  exerciseName: string;
  muscleGroup: MuscleGroup;
  workingSets: number;
  volumeKg: number;
  bestEstimated1RM: number | null;
}

export interface WorkoutSessionSummary {
  totalTonnageKg: number;
  totalWorkingSets: number;
  workingSetsByMuscle: Partial<Record<MuscleGroup, number>>;
  exerciseMetrics: ExerciseSessionMetrics[];
}

export interface WorkoutSessionRecord {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  sourceRoutineId: string | null;
  startedAt: string;
  finishedAt: string;
  durationSeconds: number;
  effortMetric: EffortMetric;
  exercises: WorkoutExerciseLog[];
  summary: WorkoutSessionSummary;
}
