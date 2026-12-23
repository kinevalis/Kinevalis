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

export type TrainingCategory =
  | 'forza'
  | 'circuit'
  | 'corsa'
  | 'potenza'
  | 'mobilita';

export type RunningSessionType =
  | 'Fondo lento'
  | 'Ripetute'
  | 'Interval Training'
  | 'Tempo Run';

export interface CircuitConfig {
  rounds: number;
  workSeconds: number;
  restSeconds: number;
  roundRestSeconds: number;
  stations: string[];
}

export interface RunningConfig {
  /** Free-text prescription written by the Operator in natural language */
  prescription?: string;
  /** Legacy optional structured fields retained for backward compatibility with existing Firestore routines */
  runType?: RunningSessionType;
  distanceValue?: string;
  distanceUnit?: 'km' | 'm';
  durationMinutes?: string;
  targetPace?: string;
  hrZoneOrRpe?: string;
}

export interface RunningActualLog {
  distanceValue: string;
  distanceUnit: 'km' | 'm';
  durationMinutes: string;
  pace: string;
  hrZoneOrRpe: string;
}

export interface MobilityConfig {
  mode: 'duration' | 'reps';
  holdSeconds: string;
  reps: string;
}

export type SetType = 'warmup' | 'working' | 'failure';
export type EffortMetric = 'rpe' | 'rir';
export type RestTimerAlertMode = 'sound' | 'vibrate' | 'both' | 'visual';

export interface ExerciseCatalogItem {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  equipment?: EquipmentType;
  /** Training discipline category (defaults to 'forza' when omitted) */
  category?: TrainingCategory;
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
  /** Training discipline category (defaults to 'forza' for retrocompatibility) */
  category?: TrainingCategory;
  tut: string; // e.g. "3-1-1-0"
  restSeconds: number;
  notes: string;
  sets: RoutineSetTemplate[];
  /** Optional planned targets for Forza / Potenza */
  targetReps?: string;
  targetLoad?: string;
  targetRpe?: string;
  isBodyweight?: boolean;
  /** Discipline-specific configuration blocks */
  circuitConfig?: CircuitConfig;
  runningConfig?: RunningConfig;
  mobilityConfig?: MobilityConfig;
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
  /** Training discipline category (defaults to 'forza' for retrocompatibility) */
  category?: TrainingCategory;
  tut: string;
  restSeconds: number;
  notes: string;
  sets: WorkoutSetLog[];
  /** Planned targets carried over from the routine for guidance during Live Session */
  targetReps?: string;
  targetLoad?: string;
  targetRpe?: string;
  isBodyweight?: boolean;
  /** Discipline-specific configuration and live execution logs */
  circuitConfig?: CircuitConfig;
  runningConfig?: RunningConfig;
  runningLog?: RunningActualLog;
  mobilityConfig?: MobilityConfig;
}

export interface ActiveWorkoutSession {
  id: string;
  name: string;
  sourceRoutineId: string | null;
  startedAt: string; // ISO timestamp
  effortMetric: EffortMetric;
  exercises: WorkoutExerciseLog[];
  /** Optional link to a specific calendar ScheduledWorkout launched via Live Workout */
  scheduledWorkoutId?: string;
  /** Optional target YYYY-MM-DD calendar date when launched from a scheduled day */
  scheduledDate?: string;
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

export interface ScheduledWorkout {
  id: string;
  workoutId: string;
  workoutTitle: string;
  category: TrainingCategory;
  date: string; // YYYY-MM-DD
  completed: boolean;
  completedAt?: string;
  sessionId?: string;
  durationSeconds?: number;
}
