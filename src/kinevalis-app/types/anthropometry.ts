import type {
  ActiveWorkoutSession,
  ExerciseCatalogItem,
  ExerciseImageMap,
  ScheduledWorkout,
  WorkoutRoutine,
  WorkoutSessionRecord,
} from './training';
import type { ClientNutritionState } from './nutrition';

export type Sex = 'M' | 'F';
export type ThemeMode = 'light' | 'dark';
export type AppRole = 'operator' | 'client';
export type MeasurementSource = 'operator_full' | 'client_weight';

export interface RoleSessionState {
  role: AppRole;
  clientId?: string;
}

export interface OperatorProfile {
  id: string;
  /** Unique cryptographic Operator Code in KVO-XXXXXX format */
  operatorCode: string;
  firstName: string;
  lastName: string;
  /** Optional professional qualification or studio name */
  qualification?: string;
  /** Optional private password for recovery login by Full Name + Password */
  privatePassword?: string;
  /** Personal numeric Operator access PIN (4–8 digits) */
  pin?: string;
  /** Dedicated personal self-tracking profile ID belonging to this Operator */
  personalClientId?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface SavedDeviceAccess {
  code: string;
  role: AppRole;
  fullName: string;
}

export type ActiveAuthSession =
  | { role: 'operator'; operatorId: string; code?: string }
  | { role: 'client'; clientId: string; code?: string };

export type SyncStatus = 'synced' | 'syncing' | 'offline';

export type SyncSectionKey =
  | 'identity'
  | 'avatar'
  | 'fitCheck'
  | 'measurements'
  | 'routines'
  | 'scheduledWorkouts'
  | 'workoutSessions'
  | 'activeWorkout'
  | 'customExercises'
  | 'nutritionTargets'
  | 'dailyLogs'
  | 'wellnessHistory'
  | 'sweatChecks';

export interface ClientSyncDeletedIds {
  measurements?: string[];
  fitCheckHistory?: string[];
  scheduledWorkouts?: string[];
  workoutSessions?: string[];
  wellnessHistory?: string[];
  sweatChecks?: string[];
  foodEntries?: string[];
  waterEntries?: string[];
}

export interface ClientSyncMeta {
  updatedAt: string;
  sections?: Partial<Record<SyncSectionKey, string>>;
  deletedIds?: ClientSyncDeletedIds;
}

export interface SharedCatalogDocument {
  customExercises: ExerciseCatalogItem[];
  exerciseImages: ExerciseImageMap;
  updatedAt: string;
}

export type TrainingType = 'Aerobico' | 'Misto' | 'Anaerobico';
export type TrainingIntensity = 'Leggera' | 'Moderata' | 'Pesante';
export type WeightTrend = 'Aumentato' | 'Diminuito';

export type BadgeSeverity = 'green' | 'amber' | 'orange' | 'red' | 'sky' | 'neutral';

export type StandardizationMode = 'standardized' | 'flexible';

export type WaistProtocol = 'WHO' | 'NIH';

export type HydrationStatus = 'normal' | 'low' | 'high' | 'unknown';

export type MenstrualHormonalPhase =
  | 'unspecified'
  | 'follicular'
  | 'ovulation'
  | 'luteal_premenstrual'
  | 'hormonal_contraceptive'
  | 'amenorrhea_irregular'
  | 'menopause';

export type ProtocolQualityStatus =
  | 'standardized'
  | 'non_standardized'
  | 'interference';

export interface MeasurementPreTestData {
  assessmentTime: string; // HH:mm
  lastMealTime: string; // HH:mm or empty
  hoursSinceLastMeal: number | null;
  recentLargeFluids: boolean | null;
  hydrationStatus: HydrationStatus;
  bladderEmptied: boolean | null;
  trainingLast24h: boolean | null;
  recentHeatOrSauna: boolean | null;
  intensePreTestActivity: boolean | null;
  /** Optional female hormonal / menstrual phase context for history & comparison */
  menstrualHormonalPhase?: MenstrualHormonalPhase;
  /** True when 100% of strict Pre-Test methodological requirements were verified compliant */
  strictlyCompliant?: boolean;
  notes: string;
}

export interface ProtocolWarning {
  id: string;
  title: string;
  detail: string;
  affectedAreas: Array<'peso' | 'plicometria' | 'circonferenze' | 'confronto'>;
}

export interface ProtocolEvaluation {
  status: ProtocolQualityStatus;
  statusLabel: string;
  shortLabel: string;
  warnings: ProtocolWarning[];
}

export interface ClassifiedMetric {
  value: number | null;
  label: string;
  severity: BadgeSeverity;
}

export interface FitCheckData {
  heavyPhysicalJob: boolean | null;
  activeLeisure: boolean | null;
  structuredTraining: boolean | null;
  trainingType: TrainingType | null;
  trainingIntensity: TrainingIntensity | null;
  weightAffectingConditionsOrMeds: boolean | null;
  stableWeightLastYear: boolean | null;
  weightChangeDirection: WeightTrend | null;
  updatedAt?: string;
}

export interface FitCheckHistoryEntry {
  id: string;
  savedAt: string; // ISO timestamp
  data: FitCheckData;
}

export interface ProfileDefaults {
  sex: Sex;
  age: string;
  heightCm: string;
}

export interface SkinfoldInputs {
  tricipite: string;
  bicipite: string;
  sottoscapolare: string;
  crestaIliaca: string;
  spinaleIliaca: string;
  addome: string;
  cosciaAnteriore: string;
  polpaccioMediale: string;
  petto: string;
}

export interface SkinfoldValues {
  tricipite: number | null;
  bicipite: number | null;
  sottoscapolare: number | null;
  crestaIliaca: number | null;
  spinaleIliaca: number | null;
  addome: number | null;
  cosciaAnteriore: number | null;
  polpaccioMediale: number | null;
  petto: number | null;
}

export interface MeasurementFormState {
  date: string;
  sex: Sex;
  age: string;
  weightKg: string;
  heightCm: string;
  waistCm: string;
  hipCm: string;
  skinfolds: SkinfoldInputs;
  standardizationMode: StandardizationMode;
  waistProtocol: WaistProtocol;
  preTest: MeasurementPreTestData;
}

export interface CalculatedMetrics {
  bmi: ClassifiedMetric;
  waistRisk: ClassifiedMetric;
  whtr: ClassifiedMetric;
  whr: ClassifiedMetric;
  sum8Isak: number | null;
  filledIsakCount: number;
  jp3Sum: number | null;
  bodyDensity: number | null;
  fmPercent: number | null;
  fmKg: number | null;
  ffmKg: number | null;
  bmrKcal: number | null;
}

export interface MeasurementRecord {
  id: string;
  date: string; // YYYY-MM-DD
  createdAt: string; // ISO timestamp
  updatedAt?: string; // ISO timestamp when edited
  /** Optional origin tag: legacy records without source default to 'operator_full' */
  source?: MeasurementSource;
  sex: Sex;
  age: number;
  weightKg: number | null;
  heightCm: number;
  waistCm: number | null;
  hipCm: number | null;
  skinfolds: SkinfoldValues;
  calculated: CalculatedMetrics;
  /** Optional ISAK / pre-test standardization context (retrocompatible) */
  standardizationMode?: StandardizationMode;
  waistProtocol?: WaistProtocol;
  preTest?: MeasurementPreTestData;
  protocolEvaluation?: ProtocolEvaluation;
}

export interface ClientProfile {
  id: string;
  /** Owner Operator ID for strict multi-operator client isolation on Firestore */
  operatorId?: string;
  /** True when this client profile is the Operator's own personal self-tracking profile */
  isOperatorPersonalProfile?: boolean;
  firstName: string;
  lastName: string;
  /** Unique cryptographic client code in KVC-XXXXXX format */
  inviteCode: string;
  /** Optional private password for recovery login by Full Name + Password */
  privatePassword?: string;
  /** Salted SHA-256 hash of optional 4-digit Client privacy PIN (never plaintext) */
  pinHash?: string;
  /** Random 16-byte hex salt for Client privacy PIN verification */
  pinSalt?: string;
  /** True once the Client has either configured a PIN or explicitly skipped PIN setup */
  pinPromptCompleted?: boolean;
  /** Optional compressed 160x160 JPEG data URL for client profile avatar */
  avatarUrl?: string;
  /** Optional ISO local birth date (YYYY-MM-DD, range 1926–2026) for automatic age updates */
  birthDate?: string;
  createdAt: string;
  onboardingCompleted: boolean;
  defaults: ProfileDefaults;
  fitCheck: FitCheckData;
  fitCheckHistory: FitCheckHistoryEntry[];
  measurements: MeasurementRecord[];
  routines: WorkoutRoutine[];
  scheduledWorkouts: ScheduledWorkout[];
  workoutSessions: WorkoutSessionRecord[];
  customExercises: ExerciseCatalogItem[];
  activeWorkout: ActiveWorkoutSession | null;
  nutrition: ClientNutritionState;
  /** Optional per-section timestamps & deletion tombstones for conflict-free cloud merging */
  syncMeta?: ClientSyncMeta;
}

export interface PerfTrackAppState {
  activeClientId: string;
  clients: ClientProfile[];
}

export interface PerfTrackBackupV2 {
  app: 'Kinevalis - Modulo Antropometria' | 'PerfTrack - Modulo Antropometria';
  version: 2;
  exportedAt: string;
  activeClientId: string;
  clients: ClientProfile[];
  /** Optional shared custom exercise photos (retrocompatible with older v2 backups) */
  exerciseImages?: ExerciseImageMap;
}
