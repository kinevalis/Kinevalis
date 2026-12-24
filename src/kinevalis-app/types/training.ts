export type MuscleGroup =
  | 'Petto'
  | 'Dorso'
  | 'Spalle'
  | 'Bicipiti'
  | 'Tricipiti'
  | 'Avambracci'
  | 'Quadricipiti'
  | 'Femorali'
  | 'Glutei'
  | 'Polpacci'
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
  | 'potenza'
  | 'circuit'
  | 'corsa'
  | 'mobilita';

export type SetType = 'warmup' | 'working' | 'failure';

export type EffortMetric = 'rpe' | 'rir';

export type RestTimerAlertMode = 'sound' | 'vibrate' | 'both' | 'visual';

export type ExerciseImageMap = Record<string, string>;

export interface CircuitConfig {
  rounds: number;
  workSeconds: number;
  restSeconds: number;
  roundRestSeconds: number;
  stations: string[];
}

export interface RunningConfig {
  prescription: string;
  mode?: string;
  distanceValue?: string;
  distanceUnit?: 'km' | 'm';
  durationMinutes?: string;
  pace?: string;
  hrZoneOrRpe?: string;
  intervalsCount?: number;
  intervalWork?: string;
  intervalRest?: string;
  distanceKm?: string;
  durationText?: string;
  durationSeconds?: number;
  paceMinPerKm?: string;
  avgSpeedKmh?: string;
  avgHrBpm?: string;
  maxHrBpm?: string;
  elevationGainM?: string;
  rpe?: string;
}

export type RunningLogSource = 'manual' | 'gps_live' | 'gpx' | 'tcx';

export interface RunningLog {
  distanceValue?: string;
  distanceUnit?: 'km' | 'm';
  durationMinutes?: string;
  pace?: string;
  hrZoneOrRpe?: string;
  distanceKm?: string;
  durationText?: string;
  durationSeconds?: number;
  paceMinPerKm?: string;
  avgSpeedKmh?: string;
  avgHrBpm?: string;
  maxHrBpm?: string;
  elevationGainM?: string;
  rpe?: string;
  source?: RunningLogSource;
  sourceActivityName?: string;
}

export interface MobilityConfig {
  mode?: 'duration' | 'reps';
  holdSeconds?: string;
  reps?: string;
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

export interface ExerciseCatalogItem {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  equipment?: EquipmentType;
  category?: TrainingCategory;
  isCustom?: boolean;
  customImageUrl?: string;
}

export interface RoutineSetTemplate {
  id: string;
  type: SetType;
  targetLoad?: string;
  targetReps?: string;
  targetEffortMetric?: EffortMetric;
  targetRpe?: string;
  targetRir?: string;
}

export interface RoutineExercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  category?: TrainingCategory;
  tut: string;
  restSeconds: number;
  notes: string;
  sets: RoutineSetTemplate[];
  targetReps?: string;
  targetLoad?: string;
  targetEffortMetric?: EffortMetric;
  targetRpe?: string;
  targetRir?: string;
  isBodyweight?: boolean;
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
  targetLoad?: string;
  targetReps?: string;
  targetEffortMetric?: EffortMetric;
  targetRpe?: string;
  targetRir?: string;
}

export interface WorkoutExerciseLog {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  category?: TrainingCategory;
  tut: string;
  restSeconds: number;
  notes: string;
  sets: WorkoutSetLog[];
  targetReps?: string;
  targetLoad?: string;
  targetEffortMetric?: EffortMetric;
  targetRpe?: string;
  targetRir?: string;
  isBodyweight?: boolean;
  circuitConfig?: CircuitConfig;
  runningConfig?: RunningConfig;
  mobilityConfig?: MobilityConfig;
  runningLog?: RunningLog;
}

export interface ActiveWorkoutSession {
  id: string;
  name: string;
  sourceRoutineId: string | null;
  scheduledWorkoutId?: string;
  scheduledDate?: string;
  startedAt: string;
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
  date: string;
  name: string;
  sourceRoutineId: string | null;
  startedAt: string;
  finishedAt: string;
  durationSeconds: number;
  effortMetric: EffortMetric;
  exercises: WorkoutExerciseLog[];
  summary: WorkoutSessionSummary;
}
