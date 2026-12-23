import type {
  ActiveWorkoutSession,
  CircuitConfig,
  EquipmentType,
  ExerciseCatalogItem,
  ExerciseSessionMetrics,
  MobilityConfig,
  MuscleGroup,
  RestTimerAlertMode,
  RoutineExercise,
  RunningConfig,
  RunningSessionType,
  SetType,
  TrainingCategory,
  WorkoutExerciseLog,
  WorkoutRoutine,
  WorkoutSessionRecord,
  WorkoutSessionSummary,
  WorkoutSetLog,
} from '../types/training';

import { EXERCISES_DATABASE } from '../data/exercisesDatabase';

export const MUSCLE_GROUPS: MuscleGroup[] = [
  'Petto',
  'Dorso',
  'Spalle',
  'Bicipiti',
  'Tricipiti',
  'Avambracci',
  'Quadricipiti',
  'Femorali',
  'Glutei',
  'Polpacci',
  'Core',
];

export function formatMuscleGroupLabel(muscle: MuscleGroup): string {
  return muscle === 'Core' ? 'Core / Addome' : muscle;
}

export const EQUIPMENT_TYPES: EquipmentType[] = [
  'Bilanciere',
  'Manubri',
  'Cavi',
  'Macchine',
  'Corpo Libero',
  'Kettlebell',
];

export interface TrainingCategoryMeta {
  id: TrainingCategory;
  label: string;
  shortLabel: string;
  /** Canonical hex color used across badges, accents, and calendar indicators */
  hex: string;
  dotClass: string;
  badgeClass: string;
  cardClass: string;
  calendarCompletedClass: string;
  accentTextClass: string;
  buttonClass: string;
  borderLeftClass: string;
}

export const TRAINING_CATEGORIES: TrainingCategoryMeta[] = [
  {
    id: 'forza',
    label: 'Forza / Ipertrofia',
    shortLabel: 'Forza / Ipertrofia',
    hex: '#F97316',
    dotClass: 'bg-orange-500',
    badgeClass:
      'bg-orange-500/20 text-orange-700 dark:text-orange-300 border-orange-500/40',
    cardClass: 'border-orange-500/70 bg-orange-500/[0.08]',
    calendarCompletedClass: 'bg-orange-500 text-white border-orange-500',
    accentTextClass: 'text-orange-600 dark:text-orange-400',
    buttonClass:
      'bg-orange-600 hover:bg-orange-700 dark:bg-orange-500 dark:hover:bg-orange-600 text-white',
    borderLeftClass: 'border-l-orange-500',
  },
  {
    id: 'potenza',
    label: 'Potenza / Pliometria',
    shortLabel: 'Potenza / Pliometria',
    hex: '#A855F7',
    dotClass: 'bg-purple-500',
    badgeClass:
      'bg-purple-500/20 text-purple-700 dark:text-purple-300 border-purple-500/40',
    cardClass: 'border-purple-500/70 bg-purple-500/[0.08]',
    calendarCompletedClass: 'bg-purple-500 text-white border-purple-500',
    accentTextClass: 'text-purple-600 dark:text-purple-400',
    buttonClass:
      'bg-purple-600 hover:bg-purple-700 dark:bg-purple-500 dark:hover:bg-purple-600 text-white',
    borderLeftClass: 'border-l-purple-500',
  },
  {
    id: 'circuit',
    label: 'Circuit Training',
    shortLabel: 'Circuit Training',
    hex: '#10B981',
    dotClass: 'bg-emerald-500',
    badgeClass:
      'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/40',
    cardClass: 'border-emerald-500/70 bg-emerald-500/[0.08]',
    calendarCompletedClass: 'bg-emerald-500 text-white border-emerald-500',
    accentTextClass: 'text-emerald-600 dark:text-emerald-400',
    buttonClass:
      'bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600 text-white',
    borderLeftClass: 'border-l-emerald-500',
  },
  {
    id: 'corsa',
    label: 'Corsa',
    shortLabel: 'Corsa',
    hex: '#3B82F6',
    dotClass: 'bg-blue-500',
    badgeClass:
      'bg-blue-500/20 text-blue-700 dark:text-blue-300 border-blue-500/40',
    cardClass: 'border-blue-500/70 bg-blue-500/[0.08]',
    calendarCompletedClass: 'bg-blue-500 text-white border-blue-500',
    accentTextClass: 'text-blue-600 dark:text-blue-400',
    buttonClass:
      'bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 text-white',
    borderLeftClass: 'border-l-blue-500',
  },
];

/** Active categories exposed inside the Exercise Library (Forza / Ipertrofia & Potenza / Pliometria only) */
export const LIBRARY_TRAINING_CATEGORIES: TrainingCategoryMeta[] = TRAINING_CATEGORIES.filter(
  (c) => c.id === 'forza' || c.id === 'potenza'
);

export const RUNNING_SESSION_TYPES: RunningSessionType[] = [
  'Fondo lento',
  'Ripetute',
  'Interval Training',
  'Tempo Run',
];

const ACTIVE_TRAINING_CATEGORIES = new Set<TrainingCategory>([
  'forza',
  'potenza',
  'circuit',
  'corsa',
]);

export function normalizeTrainingCategory(raw: unknown): TrainingCategory {
  if (typeof raw === 'string' && ACTIVE_TRAINING_CATEGORIES.has(raw as TrainingCategory)) {
    return raw as TrainingCategory;
  }
  return 'forza';
}

export function getTrainingCategoryMeta(category?: TrainingCategory): TrainingCategoryMeta {
  const normalized = normalizeTrainingCategory(category);
  return (
    TRAINING_CATEGORIES.find((c) => c.id === normalized) ?? TRAINING_CATEGORIES[0]
  );
}

/**
 * Returns the primary training category of a routine or active session (first block's category,
 * defaulting to 'forza' for retro-compatibility with legacy routines).
 */
export function getRoutinePrimaryCategory(
  routine: { exercises?: Array<{ category?: TrainingCategory }> } | null | undefined
): TrainingCategory {
  if (!routine?.exercises || routine.exercises.length === 0) {
    return 'forza';
  }
  return normalizeTrainingCategory(routine.exercises[0].category);
}

/**
 * Returns the unique active training categories present in a routine, ordered canonically.
 */
export function getRoutineCategories(
  routine: { exercises?: Array<{ category?: TrainingCategory }> } | null | undefined
): TrainingCategory[] {
  if (!routine?.exercises || routine.exercises.length === 0) {
    return ['forza'];
  }
  const found = new Set<TrainingCategory>();
  for (const ex of routine.exercises) {
    found.add(normalizeTrainingCategory(ex.category));
  }
  return TRAINING_CATEGORIES.map((c) => c.id).filter((id) => found.has(id));
}

/**
 * Returns the unique active training categories present in a workout session,
 * ordered canonically (Forza / Ipertrofia, Potenza / Pliometria, Circuit Training, Corsa).
 */
export function getSessionCategories(session: WorkoutSessionRecord): TrainingCategory[] {
  const found = new Set<TrainingCategory>();
  for (const ex of session.exercises) {
    found.add(normalizeTrainingCategory(ex.category));
  }
  if (found.size === 0) {
    return ['forza'];
  }
  return TRAINING_CATEGORIES.map((c) => c.id).filter((id) => found.has(id));
}

export function createDefaultCircuitConfig(): CircuitConfig {
  return {
    rounds: 4,
    workSeconds: 40,
    restSeconds: 20,
    roundRestSeconds: 90,
    stations: ['Stazione 1', 'Stazione 2', 'Stazione 3'],
  };
}

export function createDefaultRunningConfig(): RunningConfig {
  return {
    prescription: '',
  };
}

/**
 * Returns the full free-text running prescription written by the Operator,
 * falling back gracefully to legacy structured fields for older Firestore routines.
 */
export function getRunningPrescriptionText(cfg?: RunningConfig): string {
  if (!cfg) return '';
  if (typeof cfg.prescription === 'string' && cfg.prescription.trim()) {
    return cfg.prescription.trim();
  }
  const parts: string[] = [];
  if (cfg.runType) parts.push(cfg.runType);
  if (cfg.distanceValue?.trim()) {
    parts.push(`${cfg.distanceValue.trim()} ${cfg.distanceUnit ?? 'km'}`);
  }
  if (cfg.durationMinutes?.trim()) {
    parts.push(`${cfg.durationMinutes.trim()} min`);
  }
  if (cfg.targetPace?.trim()) {
    parts.push(`${cfg.targetPace.trim()}/km`);
  }
  if (cfg.hrZoneOrRpe?.trim()) {
    parts.push(cfg.hrZoneOrRpe.trim());
  }
  return parts.join(' · ');
}

export function createDefaultMobilityConfig(): MobilityConfig {
  return {
    mode: 'duration',
    holdSeconds: '45',
    reps: '',
  };
}

/**
 * Formats concise discipline-specific summary text for routine cards & session history.
 */
export function formatExerciseDisciplineSummary(
  ex: Pick<
    RoutineExercise,
    | 'category'
    | 'sets'
    | 'restSeconds'
    | 'tut'
    | 'targetReps'
    | 'targetLoad'
    | 'targetRpe'
    | 'isBodyweight'
    | 'circuitConfig'
    | 'runningConfig'
    | 'mobilityConfig'
  >
): string {
  const cat = normalizeTrainingCategory(ex.category);

  if (cat === 'circuit') {
    const cfg = ex.circuitConfig ?? createDefaultCircuitConfig();
    const parts: string[] = [];
    parts.push(`${cfg.rounds} ${cfg.rounds === 1 ? 'giro' : 'giri'}`);
    parts.push(`${cfg.workSeconds}" ON / ${cfg.restSeconds}" OFF`);
    if (cfg.roundRestSeconds > 0) {
      parts.push(`pausa ${cfg.roundRestSeconds}"`);
    }
    const stationCount = cfg.stations.filter((s) => s.trim()).length;
    if (stationCount > 0) {
      parts.push(`${stationCount} ${stationCount === 1 ? 'stazione' : 'stazioni'}`);
    }
    return parts.join(' · ');
  }

  if (cat === 'corsa') {
    const text = getRunningPrescriptionText(ex.runningConfig);
    if (!text) return 'Prescrizione corsa libera';
    const compact = text.replace(/\s*\n+\s*/g, ' · ');
    return compact.length > 96 ? `${compact.slice(0, 93)}...` : compact;
  }

  if (cat === 'potenza') {
    const setCount = ex.sets.length;
    const parts: string[] = [];
    if (ex.targetReps?.trim()) {
      parts.push(`${setCount}×${ex.targetReps.trim()} esplosive`);
    } else {
      parts.push(`${setCount} ${setCount === 1 ? 'serie' : 'serie'} esplosive`);
    }
    if (ex.isBodyweight) {
      parts.push('Corpo libero');
    } else if (ex.targetLoad?.trim()) {
      parts.push(`${ex.targetLoad.trim()} kg`);
    }
    if (ex.restSeconds > 0) {
      parts.push(`rec. ${ex.restSeconds}"`);
    }
    return parts.join(' · ');
  }

  if (cat === 'mobilita') {
    const cfg = ex.mobilityConfig ?? createDefaultMobilityConfig();
    const setCount = ex.sets.length;
    if (cfg.mode === 'duration' && cfg.holdSeconds?.trim()) {
      return `${setCount}×${cfg.holdSeconds.trim()}" tenuta`;
    }
    if (cfg.mode === 'reps' && cfg.reps?.trim()) {
      return `${setCount}×${cfg.reps.trim()} rip.`;
    }
    return `${setCount} ${setCount === 1 ? 'serie' : 'serie'}`;
  }

  // forza (default)
  const workingSets = ex.sets.filter((s) => s.type !== 'warmup').length;
  const parts: string[] = [];
  if (ex.targetReps?.trim()) {
    parts.push(`${workingSets || ex.sets.length}×${ex.targetReps.trim()}`);
  } else {
    parts.push(`${workingSets || ex.sets.length} serie`);
  }
  if (ex.targetLoad?.trim()) {
    parts.push(`${ex.targetLoad.trim()} kg`);
  }
  if (ex.restSeconds > 0) {
    parts.push(`${ex.restSeconds}"`);
  }
  if (ex.targetRpe?.trim()) {
    parts.push(`RPE ${ex.targetRpe.trim()}`);
  }
  if (ex.tut?.trim()) {
    parts.push(`TUT ${ex.tut.trim()}`);
  }
  return parts.join(' · ');
}

const VALID_EQUIPMENT_SET = new Set<string>(EQUIPMENT_TYPES);
const ELASTIC_BAND_NAME_REGEX =
  /\b(elastic[oia]|miniband|mini[\s-]*band|band[ae]?|theraband|clamshell|monster\s+walk)\b/i;

/**
 * Returns true if an exercise name or legacy equipment refers to elastic bands / minibands.
 */
export function isElasticBandExercise(name: string, equipment?: unknown): boolean {
  const normalizedName = name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (ELASTIC_BAND_NAME_REGEX.test(normalizedName)) {
    return true;
  }
  if (typeof equipment === 'string' && ELASTIC_BAND_NAME_REGEX.test(equipment)) {
    return true;
  }
  return false;
}

/**
 * Sanitizes an equipment value loaded from localStorage or legacy backups.
 */
export function normalizeEquipmentType(raw: unknown): EquipmentType | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (VALID_EQUIPMENT_SET.has(trimmed)) {
    return trimmed as EquipmentType;
  }
  return undefined;
}

/**
 * Italian A -> Z case- and accent-insensitive comparator for exercise names.
 */
export function compareExerciseNamesIt(a: string, b: string): number {
  return a.localeCompare(b, 'it', { sensitivity: 'base' });
}

/**
 * Normalizes an exercise name (lowercase, trimmed, accent-stripped, collapsed spaces)
 * for deterministic duplicate detection across built-in catalog and localStorage custom exercises.
 */
export function normalizeExerciseCatalogName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'`]/g, "'")
    .replace(/\s+/g, ' ');
}

function getCanonicalBaseName(name: string): string {
  return normalizeExerciseCatalogName(name)
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Merges custom exercises from localStorage with the built-in catalog, removing duplicates
 * by normalized name (and exact base name without parenthetical suffixes) while keeping
 * all existing custom IDs and saved routine references untouched.
 */
export function deduplicateExerciseCatalog(
  customExercises: ExerciseCatalogItem[],
  baseExercises: ExerciseCatalogItem[] = []
): ExerciseCatalogItem[] {
  const seenExact = new Set<string>();
  const seenCanonical = new Set<string>();
  const merged: ExerciseCatalogItem[] = [];

  for (const item of customExercises) {
    if (isElasticBandExercise(item.name, item.equipment)) continue;
    const exactKey = normalizeExerciseCatalogName(item.name);
    if (!exactKey || seenExact.has(exactKey)) continue;
    seenExact.add(exactKey);
    const canonical = getCanonicalBaseName(item.name);
    if (canonical) seenCanonical.add(canonical);
    const normalizedEq = normalizeEquipmentType(item.equipment);
    merged.push(
      normalizedEq !== item.equipment
        ? { ...item, equipment: normalizedEq }
        : item
    );
  }

  for (const item of baseExercises) {
    if (isElasticBandExercise(item.name, item.equipment)) continue;
    const exactKey = normalizeExerciseCatalogName(item.name);
    const canonical = getCanonicalBaseName(item.name);
    if (!exactKey || seenExact.has(exactKey)) continue;
    if (canonical && seenCanonical.has(canonical)) continue;
    seenExact.add(exactKey);
    merged.push(item);
  }

  return merged;
}

export interface ExerciseCategoryGroup {
  muscleGroup: MuscleGroup;
  label: string;
  exercises: ExerciseCatalogItem[];
}

export interface ExerciseEquipmentGroup {
  equipment: EquipmentType | 'Altro';
  label: string;
  totalCount: number;
  categories: ExerciseCategoryGroup[];
}

/**
 * Groups exercises by Muscle Category (non-empty only) and sorts exercises A -> Z
 * dynamically in Italian collation (including custom exercises from localStorage).
 */
export function groupExercisesByCategory(
  items: ExerciseCatalogItem[]
): ExerciseCategoryGroup[] {
  const byMuscle = new Map<MuscleGroup, ExerciseCatalogItem[]>();
  for (const item of items) {
    const list = byMuscle.get(item.muscleGroup);
    if (list) {
      list.push(item);
    } else {
      byMuscle.set(item.muscleGroup, [item]);
    }
  }

  const groups: ExerciseCategoryGroup[] = [];
  for (const mg of MUSCLE_GROUPS) {
    const list = byMuscle.get(mg);
    if (!list || list.length === 0) continue;
    groups.push({
      muscleGroup: mg,
      label: formatMuscleGroupLabel(mg),
      exercises: [...list].sort((a, b) => compareExerciseNamesIt(a.name, b.name)),
    });
  }

  return groups;
}

/**
 * 3-level hierarchy:
 * Level 1 — Equipment type (non-empty only)
 * Level 2 — Muscle category sub-groups (non-empty only)
 * Level 3 — Exercises sorted alphabetically A -> Z (Italian collation)
 */
export function groupExercisesByEquipmentAndCategory(
  items: ExerciseCatalogItem[]
): ExerciseEquipmentGroup[] {
  const byEquipment = new Map<EquipmentType | 'Altro', ExerciseCatalogItem[]>();
  for (const item of items) {
    const eq: EquipmentType | 'Altro' = normalizeEquipmentType(item.equipment) ?? 'Altro';
    const list = byEquipment.get(eq);
    if (list) {
      list.push(item);
    } else {
      byEquipment.set(eq, [item]);
    }
  }

  const orderedKeys: Array<EquipmentType | 'Altro'> = [...EQUIPMENT_TYPES, 'Altro'];
  const result: ExerciseEquipmentGroup[] = [];

  for (const eq of orderedKeys) {
    const list = byEquipment.get(eq);
    if (!list || list.length === 0) continue;
    const categories = groupExercisesByCategory(list);
    if (categories.length === 0) continue;
    result.push({
      equipment: eq,
      label: eq === 'Altro' ? 'Altra attrezzatura' : eq,
      totalCount: list.length,
      categories,
    });
  }

  return result;
}

export const BASE_EXERCISES: ExerciseCatalogItem[] = deduplicateExerciseCatalog(
  [],
  EXERCISES_DATABASE
);

const REST_ALERT_KEY = 'kinevalis_rest_timer_alert_v1';

export function loadRestTimerAlertMode(): RestTimerAlertMode {
  try {
    const raw = localStorage.getItem(REST_ALERT_KEY);
    if (raw === 'sound' || raw === 'vibrate' || raw === 'both' || raw === 'visual') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'both';
}

export function saveRestTimerAlertMode(mode: RestTimerAlertMode): void {
  try {
    localStorage.setItem(REST_ALERT_KEY, mode);
  } catch {
    // ignore storage errors
  }
}

export function parseTrainingNumber(raw: string): number {
  if (!raw || !raw.trim()) return 0;
  const val = Number(raw.replace(',', '.').trim());
  return Number.isFinite(val) && val >= 0 ? val : 0;
}

/**
 * Epley formula for estimated 1RM:
 * Weight * (1 + Reps / 30).
 * For exactly 1 rep, returns Weight directly.
 */
export function calculateEpley1RM(weightKg: number, reps: number): number | null {
  if (weightKg <= 0 || reps <= 0) return null;
  if (reps === 1) return Number(weightKg.toFixed(1));
  const est = weightKg * (1 + reps / 30);
  return Number(est.toFixed(1));
}

export function nextSetType(current: SetType): SetType {
  if (current === 'warmup') return 'working';
  if (current === 'working') return 'failure';
  return 'warmup';
}

/**
 * Returns display badge label for a set inside an exercise:
 * - warmup -> "W"
 * - failure -> "F"
 * - working -> sequential 1-based working index (skipping warmup sets)
 */
export function getSetBadgeLabel(sets: Array<{ type: SetType | 'warmup' | 'working' }>, index: number): string {
  const current = sets[index];
  if (!current) return '';
  if (current.type === 'warmup') return 'W';
  if (current.type === 'failure') return 'F';
  let workingNumber = 0;
  for (let i = 0; i <= index; i++) {
    if (sets[i].type !== 'warmup') {
      workingNumber++;
    }
  }
  return String(workingNumber);
}

/**
 * Calculates session summary strictly excluding Warmup ('warmup') sets
 * from working volume, tonnage, working set count, and 1RM calculations.
 * Only completed sets count when requireCompleted is true.
 */
export function calculateSessionSummary(
  exercises: WorkoutExerciseLog[],
  requireCompleted = true
): WorkoutSessionSummary {
  let totalTonnageKg = 0;
  let totalWorkingSets = 0;
  const workingSetsByMuscle: Partial<Record<MuscleGroup, number>> = {};
  const exerciseMetrics: ExerciseSessionMetrics[] = [];

  for (const ex of exercises) {
    const cat = normalizeTrainingCategory(ex.category);
    let exWorkingSets = 0;
    let exVolume = 0;
    let best1RM: number | null = null;

    for (const s of ex.sets) {
      if (requireCompleted && !s.completed) continue;
      if (s.type === 'warmup') continue;

      const weight = parseTrainingNumber(s.weightKg);
      const reps = parseTrainingNumber(s.reps);

      const countsAsWorking =
        cat === 'forza' || cat === 'potenza'
          ? reps > 0 || weight > 0 || (cat === 'potenza' && Boolean(ex.isBodyweight) && s.completed)
          : s.completed;

      if (countsAsWorking) {
        exWorkingSets++;
        totalWorkingSets++;
        workingSetsByMuscle[ex.muscleGroup] =
          (workingSetsByMuscle[ex.muscleGroup] ?? 0) + 1;
      }

      if ((cat === 'forza' || cat === 'potenza') && weight > 0 && reps > 0) {
        const setVolume = weight * reps;
        exVolume += setVolume;
        totalTonnageKg += setVolume;

        const est1RM = calculateEpley1RM(weight, reps);
        if (est1RM !== null && (best1RM === null || est1RM > best1RM)) {
          best1RM = est1RM;
        }
      }
    }

    exerciseMetrics.push({
      exerciseName: ex.name,
      muscleGroup: ex.muscleGroup,
      workingSets: exWorkingSets,
      volumeKg: Math.round(exVolume),
      bestEstimated1RM: best1RM,
    });
  }

  return {
    totalTonnageKg: Math.round(totalTonnageKg),
    totalWorkingSets,
    workingSetsByMuscle,
    exerciseMetrics,
  };
}

export interface PreviousSetDisplay {
  loadReps: string;
  effort: string | null;
  weightKg: string;
  reps: string;
  rpe: string;
  rir: string;
}

/**
 * Looks up the most recent completed session for this client containing
 * the given exercise name (case-insensitive) and returns structured previous
 * set info including formatted display strings and raw values for dynamic placeholders.
 */
export function getPreviousExerciseSets(
  sessions: WorkoutSessionRecord[],
  exerciseName: string
): Array<PreviousSetDisplay | null> {
  const normalizedTarget = exerciseName.trim().toLowerCase();
  if (!normalizedTarget) return [];

  const sorted = [...sessions].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.finishedAt.localeCompare(a.finishedAt);
  });

  for (const session of sorted) {
    const match = session.exercises.find(
      (ex) => ex.name.trim().toLowerCase() === normalizedTarget
    );
    if (match) {
      return match.sets.map((s) => {
        if (!s.completed) return null;
        const w = parseTrainingNumber(s.weightKg);
        const r = parseTrainingNumber(s.reps);
        if (w <= 0 && r <= 0) return null;

        const loadReps =
          w > 0 && r > 0 ? `${w}kg × ${r}` : r > 0 ? `BW × ${r}` : `${w}kg`;

        const weightRaw = s.weightKg?.trim() || '';
        const repsRaw = s.reps?.trim() || '';
        const rpeVal = s.rpe?.trim() || '';
        const rirVal = s.rir?.trim() || '';
        const effortParts: string[] = [];
        if (rpeVal) effortParts.push(`RPE ${rpeVal}`);
        if (rirVal) effortParts.push(`RIR ${rirVal}`);

        return {
          loadReps,
          effort: effortParts.length > 0 ? effortParts.join(' / ') : null,
          weightKg: weightRaw,
          reps: repsRaw,
          rpe: rpeVal,
          rir: rirVal,
        };
      });
    }
  }

  return [];
}

export function buildActiveSessionFromRoutine(
  routine: WorkoutRoutine,
  scheduleLink?: { scheduledWorkoutId: string; scheduledDate: string }
): ActiveWorkoutSession {
  const now = new Date().toISOString();
  return {
    id: `live_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: routine.name,
    sourceRoutineId: routine.id,
    startedAt: now,
    effortMetric: 'rpe',
    ...(scheduleLink
      ? {
          scheduledWorkoutId: scheduleLink.scheduledWorkoutId,
          scheduledDate: scheduleLink.scheduledDate,
        }
      : {}),
    exercises: routine.exercises.map((ex) => {
      const cat = normalizeTrainingCategory(ex.category);
      const circuitCfg =
        cat === 'circuit'
          ? {
              ...(ex.circuitConfig ?? createDefaultCircuitConfig()),
              stations: [...(ex.circuitConfig?.stations ?? createDefaultCircuitConfig().stations)],
            }
          : undefined;
      const runningCfg =
        cat === 'corsa'
          ? {
              ...(ex.runningConfig ?? createDefaultRunningConfig()),
              prescription: getRunningPrescriptionText(ex.runningConfig),
            }
          : undefined;
      const mobilityCfg =
        cat === 'mobilita'
          ? { ...(ex.mobilityConfig ?? createDefaultMobilityConfig()) }
          : undefined;

      // Determine live tracking sets based on category
      let sets: WorkoutSetLog[];
      if (cat === 'circuit' && circuitCfg) {
        const count = Math.max(1, circuitCfg.rounds || 1);
        sets = Array.from({ length: count }, (_, idx) => ({
          id: `lset_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          type: 'working' as SetType,
          weightKg: '',
          reps: '',
          rpe: '',
          rir: '',
          completed: false,
        }));
      } else if (cat === 'corsa') {
        sets = [
          {
            id: `lset_${Date.now()}_run_${Math.random().toString(36).slice(2, 6)}`,
            type: 'working',
            weightKg: '',
            reps: '',
            rpe: '',
            rir: '',
            completed: false,
          },
        ];
      } else {
        sets = ex.sets.map((s) => ({
          id: `lset_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          type: s.type,
          weightKg: '',
          reps: '',
          rpe: '',
          rir: '',
          completed: false,
        }));
      }

      return {
        id: `lex_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: ex.name,
        muscleGroup: ex.muscleGroup,
        category: cat,
        tut: ex.tut,
        restSeconds: ex.restSeconds,
        notes: ex.notes,
        sets,
        ...(ex.targetReps ? { targetReps: ex.targetReps } : {}),
        ...(ex.targetLoad ? { targetLoad: ex.targetLoad } : {}),
        ...(ex.targetRpe ? { targetRpe: ex.targetRpe } : {}),
        ...(ex.isBodyweight ? { isBodyweight: true } : {}),
        ...(circuitCfg ? { circuitConfig: circuitCfg } : {}),
        ...(runningCfg ? { runningConfig: runningCfg } : {}),
        ...(mobilityCfg ? { mobilityConfig: mobilityCfg } : {}),
      };
    }),
  };
}

export function buildEmptyLiveSession(): ActiveWorkoutSession {
  return {
    id: `live_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: 'Allenamento Libero',
    sourceRoutineId: null,
    startedAt: new Date().toISOString(),
    effortMetric: 'rpe',
    exercises: [],
  };
}

export function convertLiveExercisesToRoutineExercises(
  exercises: WorkoutExerciseLog[]
): RoutineExercise[] {
  return exercises.map((ex) => {
    const cat = normalizeTrainingCategory(ex.category);
    return {
      id: `rex_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: ex.name,
      muscleGroup: ex.muscleGroup,
      category: cat,
      tut: ex.tut,
      restSeconds: ex.restSeconds,
      notes: ex.notes,
      sets: ex.sets.map((s) => ({
        id: `rset_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        type: s.type,
      })),
      ...(ex.targetReps ? { targetReps: ex.targetReps } : {}),
      ...(ex.targetLoad ? { targetLoad: ex.targetLoad } : {}),
      ...(ex.targetRpe ? { targetRpe: ex.targetRpe } : {}),
      ...(ex.isBodyweight ? { isBodyweight: true } : {}),
      ...(ex.circuitConfig
        ? {
            circuitConfig: {
              ...ex.circuitConfig,
              stations: [...ex.circuitConfig.stations],
            },
          }
        : {}),
      ...(ex.runningConfig ? { runningConfig: { ...ex.runningConfig } } : {}),
      ...(ex.mobilityConfig ? { mobilityConfig: { ...ex.mobilityConfig } } : {}),
    };
  });
}

/**
 * Checks whether the live session structure (exercises, category, set counts/types,
 * TUT, rest seconds, or technical notes) diverged from its source routine.
 */
export function hasSessionDivergedFromRoutine(
  live: ActiveWorkoutSession,
  routine: WorkoutRoutine | undefined
): boolean {
  if (!routine) return false;
  if (live.exercises.length !== routine.exercises.length) return true;

  for (let i = 0; i < live.exercises.length; i++) {
    const lEx = live.exercises[i];
    const rEx = routine.exercises[i];
    const lCat = normalizeTrainingCategory(lEx.category);
    const rCat = normalizeTrainingCategory(rEx.category);
    if (
      lCat !== rCat ||
      lEx.name.trim() !== rEx.name.trim() ||
      lEx.muscleGroup !== rEx.muscleGroup ||
      lEx.tut.trim() !== rEx.tut.trim() ||
      lEx.restSeconds !== rEx.restSeconds ||
      lEx.notes.trim() !== rEx.notes.trim()
    ) {
      return true;
    }
    if (lCat === 'corsa') {
      if (
        getRunningPrescriptionText(lEx.runningConfig) !==
        getRunningPrescriptionText(rEx.runningConfig)
      ) {
        return true;
      }
    }
    if (lCat === 'forza' || lCat === 'potenza' || lCat === 'mobilita') {
      if (lEx.sets.length !== rEx.sets.length) return true;
      for (let j = 0; j < lEx.sets.length; j++) {
        if (lEx.sets[j].type !== rEx.sets[j].type) {
          return true;
        }
      }
    }
  }
  return false;
}

export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDurationHuman(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.round(safe / 60);
  if (mins < 60) return `${Math.max(1, mins)} min`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
}

export function triggerRestFinishedAlert(mode: RestTimerAlertMode): void {
  if (mode === 'vibrate' || mode === 'both') {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate([180, 90, 180]);
      }
    } catch {
      // Vibration API unsupported or blocked
    }
  }

  if (mode === 'sound' || mode === 'both') {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      const playTone = (startTime: number, freq: number, duration: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startTime);
        gain.gain.setValueAtTime(0.001, startTime);
        gain.gain.exponentialRampToValueAtTime(0.16, startTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + duration + 0.02);
      };

      playTone(now, 880, 0.16);
      playTone(now + 0.2, 1046.5, 0.22);

      setTimeout(() => {
        ctx.close().catch(() => {});
      }, 700);
    } catch {
      // Audio playback blocked by browser autoplay policy
    }
  }
}

export function createEmptySetLog(type: SetType = 'working'): WorkoutSetLog {
  return {
    id: `lset_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type,
    weightKg: '',
    reps: '',
    rpe: '',
    rir: '',
    completed: false,
  };
}
