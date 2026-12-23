import type {
  ActiveWorkoutSession,
  CircuitConfig,
  EffortMetric,
  EquipmentType,
  ExerciseCatalogItem,
  ExerciseSessionMetrics,
  MobilityConfig,
  MuscleGroup,
  RestTimerAlertMode,
  RoutineExercise,
  RoutineSetTemplate,
  RunningConfig,
  SetType,
  TrainingCategory,
  WorkoutExerciseLog,
  WorkoutRoutine,
  WorkoutSessionRecord,
  WorkoutSessionSummary,
  WorkoutSetLog,
} from '../types/training';

import { EXERCISES_DATABASE } from '../data/exercisesDatabase';

// ============================================================================
// Training Categories (4 distinct active categories + legacy mobilita fallback)
// ============================================================================

export interface TrainingCategoryMeta {
  id: TrainingCategory;
  label: string;
  shortLabel: string;
  hex: string;
  dotClass: string;
  badgeClass: string;
  cardClass: string;
  buttonClass: string;
  borderLeftClass: string;
  accentTextClass: string;
  calendarCompletedClass: string;
}

const TRAINING_CATEGORY_META_MAP: Record<TrainingCategory, TrainingCategoryMeta> = {
  forza: {
    id: 'forza',
    label: 'Forza / Ipertrofia',
    shortLabel: 'Forza',
    hex: '#EA580C',
    dotClass: 'bg-orange-600 dark:bg-orange-500',
    badgeClass:
      'bg-orange-100 text-orange-800 border border-orange-300 dark:bg-[#F97316]/18 dark:text-[#FB923C] dark:border-[#F97316]/30',
    cardClass:
      'bg-orange-50/80 border border-orange-300 shadow-sm dark:shadow-none dark:bg-[#F97316]/[0.07] dark:border-[#F97316]/25',
    buttonClass:
      'bg-orange-600 hover:bg-orange-700 dark:bg-[#F97316] dark:hover:bg-[#EA580C] text-white',
    borderLeftClass: 'border-l-[3px] border-l-orange-600 dark:border-l-[#F97316]',
    accentTextClass: 'text-orange-800 dark:text-[#FB923C]',
    calendarCompletedClass:
      'bg-orange-600 dark:bg-[#F97316] border-orange-600 dark:border-[#F97316] text-white',
  },
  potenza: {
    id: 'potenza',
    label: 'Potenza / Pliometria',
    shortLabel: 'Potenza',
    hex: '#9333EA',
    dotClass: 'bg-purple-600 dark:bg-purple-500',
    badgeClass:
      'bg-purple-100 text-purple-800 border border-purple-300 dark:bg-[#A855F7]/18 dark:text-[#C084FC] dark:border-[#A855F7]/30',
    cardClass:
      'bg-purple-50/80 border border-purple-300 shadow-sm dark:shadow-none dark:bg-[#A855F7]/[0.07] dark:border-[#A855F7]/25',
    buttonClass:
      'bg-purple-600 hover:bg-purple-700 dark:bg-[#A855F7] dark:hover:bg-[#9333EA] text-white',
    borderLeftClass: 'border-l-[3px] border-l-purple-600 dark:border-l-[#A855F7]',
    accentTextClass: 'text-purple-800 dark:text-[#C084FC]',
    calendarCompletedClass:
      'bg-purple-600 dark:bg-[#A855F7] border-purple-600 dark:border-[#A855F7] text-white',
  },
  circuit: {
    id: 'circuit',
    label: 'Circuit Training',
    shortLabel: 'Circuit',
    hex: '#059669',
    dotClass: 'bg-emerald-600 dark:bg-emerald-500',
    badgeClass:
      'bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-[#10B981]/18 dark:text-[#34D399] dark:border-[#10B981]/30',
    cardClass:
      'bg-emerald-50/80 border border-emerald-300 shadow-sm dark:shadow-none dark:bg-[#10B981]/[0.07] dark:border-[#10B981]/25',
    buttonClass:
      'bg-emerald-600 hover:bg-emerald-700 dark:bg-[#10B981] dark:hover:bg-[#059669] text-white',
    borderLeftClass: 'border-l-[3px] border-l-emerald-600 dark:border-l-[#10B981]',
    accentTextClass: 'text-emerald-800 dark:text-[#34D399]',
    calendarCompletedClass:
      'bg-emerald-600 dark:bg-[#10B981] border-emerald-600 dark:border-[#10B981] text-white dark:text-[#000000]',
  },
  corsa: {
    id: 'corsa',
    label: 'Corsa',
    shortLabel: 'Corsa',
    hex: '#2563EB',
    dotClass: 'bg-blue-600 dark:bg-blue-500',
    badgeClass:
      'bg-blue-100 text-blue-800 border border-blue-300 dark:bg-[#3B82F6]/18 dark:text-[#60A5FA] dark:border-[#3B82F6]/30',
    cardClass:
      'bg-blue-50/80 border border-blue-300 shadow-sm dark:shadow-none dark:bg-[#3B82F6]/[0.07] dark:border-[#3B82F6]/25',
    buttonClass:
      'bg-blue-600 hover:bg-blue-700 dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white',
    borderLeftClass: 'border-l-[3px] border-l-blue-600 dark:border-l-[#3B82F6]',
    accentTextClass: 'text-blue-800 dark:text-[#60A5FA]',
    calendarCompletedClass:
      'bg-blue-600 dark:bg-[#3B82F6] border-blue-600 dark:border-[#3B82F6] text-white',
  },
  mobilita: {
    id: 'mobilita',
    label: 'Mobilità & Core',
    shortLabel: 'Mobilità',
    hex: '#0D9488',
    dotClass: 'bg-teal-600 dark:bg-teal-500',
    badgeClass:
      'bg-teal-100 text-teal-800 border border-teal-300 dark:bg-[#14B8A6]/18 dark:text-[#2DD4BF] dark:border-[#14B8A6]/30',
    cardClass:
      'bg-teal-50/80 border border-teal-300 shadow-sm dark:shadow-none dark:bg-[#14B8A6]/[0.07] dark:border-[#14B8A6]/25',
    buttonClass:
      'bg-teal-600 hover:bg-teal-700 dark:bg-[#14B8A6] dark:hover:bg-[#0D9488] text-white',
    borderLeftClass: 'border-l-[3px] border-l-teal-600 dark:border-l-[#14B8A6]',
    accentTextClass: 'text-teal-800 dark:text-[#2DD4BF]',
    calendarCompletedClass:
      'bg-teal-600 dark:bg-[#14B8A6] border-teal-600 dark:border-[#14B8A6] text-white dark:text-[#000000]',
  },
};

/**
 * The 4 active training categories shown in routine creation, calendar legend, and filters.
 */
export const TRAINING_CATEGORIES: TrainingCategoryMeta[] = [
  TRAINING_CATEGORY_META_MAP.forza,
  TRAINING_CATEGORY_META_MAP.potenza,
  TRAINING_CATEGORY_META_MAP.circuit,
  TRAINING_CATEGORY_META_MAP.corsa,
];

/**
 * Categories supported inside the Exercise Library picker (Forza / Ipertrofia & Potenza / Pliometria).
 */
export const LIBRARY_TRAINING_CATEGORIES: TrainingCategoryMeta[] = [
  TRAINING_CATEGORY_META_MAP.forza,
  TRAINING_CATEGORY_META_MAP.potenza,
];

export function normalizeTrainingCategory(raw?: unknown): TrainingCategory {
  if (
    raw === 'forza' ||
    raw === 'potenza' ||
    raw === 'circuit' ||
    raw === 'corsa' ||
    raw === 'mobilita'
  ) {
    return raw;
  }
  return 'forza';
}

export function getTrainingCategoryMeta(raw?: unknown): TrainingCategoryMeta {
  const normalized = normalizeTrainingCategory(raw);
  return TRAINING_CATEGORY_META_MAP[normalized];
}

export function getRoutineCategories(routine: {
  exercises: Array<{ category?: TrainingCategory }>;
}): TrainingCategory[] {
  const seen = new Set<TrainingCategory>();
  const ordered: TrainingCategory[] = [];
  for (const ex of routine.exercises ?? []) {
    const cat = normalizeTrainingCategory(ex.category);
    if (!seen.has(cat)) {
      seen.add(cat);
      ordered.push(cat);
    }
  }
  if (ordered.length === 0) return ['forza'];
  return ordered;
}

export function getRoutinePrimaryCategory(routine: {
  exercises: Array<{ category?: TrainingCategory }>;
}): TrainingCategory {
  const exercises = routine.exercises ?? [];
  if (exercises.length === 0) return 'forza';
  const counts = new Map<TrainingCategory, number>();
  for (const ex of exercises) {
    const cat = normalizeTrainingCategory(ex.category);
    counts.set(cat, (counts.get(cat) ?? 0) + 1);
  }
  let best: TrainingCategory = normalizeTrainingCategory(exercises[0].category);
  let bestCount = counts.get(best) ?? 0;
  for (const [cat, count] of counts.entries()) {
    if (count > bestCount) {
      best = cat;
      bestCount = count;
    }
  }
  return best;
}

export function getSessionCategories(session: {
  exercises: Array<{ category?: TrainingCategory }>;
}): TrainingCategory[] {
  return getRoutineCategories(session);
}

export function createDefaultCircuitConfig(): CircuitConfig {
  return {
    rounds: 4,
    workSeconds: 40,
    restSeconds: 20,
    roundRestSeconds: 90,
    stations: ['Stazione 1', 'Stazione 2', 'Stazione 3', 'Stazione 4'],
  };
}

export function createDefaultRunningConfig(): RunningConfig {
  return {
    prescription: '',
  };
}

export function createDefaultMobilityConfig(): MobilityConfig {
  return {
    holdSeconds: '45',
    reps: '',
  };
}

export function getRunningPrescriptionText(config?: RunningConfig): string {
  if (!config) return '';
  if (typeof config.prescription === 'string' && config.prescription.trim()) {
    return config.prescription.trim();
  }
  const parts: string[] = [];
  if (config.mode) parts.push(config.mode);
  if (config.distanceValue) {
    parts.push(`${config.distanceValue} ${config.distanceUnit ?? 'km'}`);
  }
  if (config.durationMinutes) {
    parts.push(`${config.durationMinutes} min`);
  }
  if (config.pace) {
    parts.push(`Ritmo ${config.pace}/km`);
  }
  if (config.hrZoneOrRpe) {
    parts.push(config.hrZoneOrRpe);
  }
  if (config.intervalsCount && (config.intervalWork || config.intervalRest)) {
    parts.push(
      `${config.intervalsCount}× (${config.intervalWork || '—'} / rec. ${config.intervalRest || '—'})`
    );
  }
  return parts.join(' · ');
}

export function formatExerciseDisciplineSummary(
  ex: Pick<
    RoutineExercise,
    | 'category'
    | 'sets'
    | 'targetReps'
    | 'targetLoad'
    | 'targetEffortMetric'
    | 'targetRpe'
    | 'targetRir'
    | 'isBodyweight'
    | 'circuitConfig'
    | 'runningConfig'
    | 'mobilityConfig'
  >
): string {
  const cat = normalizeTrainingCategory(ex.category);

  if (cat === 'circuit') {
    const cfg = ex.circuitConfig ?? createDefaultCircuitConfig();
    const validStations = cfg.stations.filter((s) => s.trim().length > 0).length;
    const parts = [`${cfg.rounds} giri`, `${cfg.workSeconds}s / ${cfg.restSeconds}s`];
    if (validStations > 0) {
      parts.push(`${validStations} stazioni`);
    }
    return parts.join(' · ');
  }

  if (cat === 'corsa') {
    const txt = getRunningPrescriptionText(ex.runningConfig);
    if (!txt) return 'Sessione di corsa';
    return txt.length > 70 ? `${txt.slice(0, 67)}...` : txt;
  }

  if (cat === 'mobilita') {
    const cfg = ex.mobilityConfig ?? createDefaultMobilityConfig();
    const parts: string[] = [];
    if (ex.sets.length > 0) parts.push(`${ex.sets.length} serie`);
    if (cfg.holdSeconds) parts.push(`${cfg.holdSeconds}s tenuta`);
    if (cfg.reps) parts.push(`${cfg.reps} rip`);
    return parts.join(' · ') || 'Mobilità & Core';
  }

  const parts: string[] = [];
  if (ex.sets.length > 0) {
    parts.push(
      ex.targetReps?.trim()
        ? `${ex.sets.length}×${ex.targetReps.trim()}`
        : `${ex.sets.length} serie`
    );
  }
  if (ex.isBodyweight) {
    parts.push('Corpo libero');
  } else if (ex.targetLoad?.trim()) {
    const rawLoad = ex.targetLoad.trim();
    parts.push(/kg$/i.test(rawLoad) ? rawLoad : `${rawLoad} kg`);
  }
  if (ex.targetEffortMetric === 'rir' && ex.targetRir?.trim()) {
    parts.push(`RIR ${ex.targetRir.trim()}`);
  } else if (ex.targetRpe?.trim()) {
    parts.push(`RPE ${ex.targetRpe.trim()}`);
  } else if (ex.targetRir?.trim()) {
    parts.push(`RIR ${ex.targetRir.trim()}`);
  }
  return parts.join(' · ');
}

export function formatSetTargetSummary(
  setItem: Pick<
    RoutineSetTemplate,
    'targetLoad' | 'targetReps' | 'targetEffortMetric' | 'targetRpe' | 'targetRir'
  >,
  fallback?: Pick<
    RoutineExercise,
    'targetLoad' | 'targetReps' | 'targetEffortMetric' | 'targetRpe' | 'targetRir'
  >
): string {
  const load = setItem.targetLoad?.trim() || fallback?.targetLoad?.trim() || '';
  const reps = setItem.targetReps?.trim() || fallback?.targetReps?.trim() || '';
  const hasOwnIntensity = Boolean(setItem.targetRpe?.trim() || setItem.targetRir?.trim());
  const metric: EffortMetric = hasOwnIntensity
    ? setItem.targetEffortMetric ??
      (setItem.targetRir?.trim() && !setItem.targetRpe?.trim() ? 'rir' : 'rpe')
    : fallback?.targetEffortMetric ??
      (fallback?.targetRir?.trim() && !fallback?.targetRpe?.trim() ? 'rir' : 'rpe');
  const rpe = hasOwnIntensity
    ? setItem.targetRpe?.trim() || ''
    : fallback?.targetRpe?.trim() || '';
  const rir = hasOwnIntensity
    ? setItem.targetRir?.trim() || ''
    : fallback?.targetRir?.trim() || '';

  const parts: string[] = [];
  if (load && reps) {
    const formattedLoad = /kg$/i.test(load) ? load : `${load} kg`;
    parts.push(`${formattedLoad} × ${reps}`);
  } else if (load) {
    parts.push(/kg$/i.test(load) ? load : `${load} kg`);
  } else if (reps) {
    parts.push(`${reps} rip`);
  }

  if (metric === 'rir' && rir) {
    parts.push(`RIR ${rir}`);
  } else if (rpe) {
    parts.push(`RPE ${rpe}`);
  } else if (rir) {
    parts.push(`RIR ${rir}`);
  }

  return parts.join(' · ');
}

export function hasAnyExplicitSetTargets(sets: RoutineSetTemplate[]): boolean {
  return sets.some(
    (s) =>
      Boolean(s.targetLoad?.trim()) ||
      Boolean(s.targetReps?.trim()) ||
      Boolean(s.targetRpe?.trim()) ||
      Boolean(s.targetRir?.trim())
  );
}

// ============================================================================
// Muscle Groups & Equipment
// ============================================================================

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

const VALID_EQUIPMENT_SET = new Set<string>(EQUIPMENT_TYPES);
const ELASTIC_BAND_NAME_REGEX =
  /\b(elastic[oia]|miniband|mini[\s-]*band|band[ae]?|theraband|clamshell|monster\s+walk)\b/i;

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

export function normalizeEquipmentType(raw: unknown): EquipmentType | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (VALID_EQUIPMENT_SET.has(trimmed)) {
    return trimmed as EquipmentType;
  }
  return undefined;
}

export function compareExerciseNamesIt(a: string, b: string): number {
  return a.localeCompare(b, 'it', { sensitivity: 'base' });
}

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
    merged.push({
      ...item,
      ...(normalizedEq ? { equipment: normalizedEq } : {}),
      category: normalizeTrainingCategory(item.category),
    });
  }

  for (const item of baseExercises) {
    if (isElasticBandExercise(item.name, item.equipment)) continue;
    const exactKey = normalizeExerciseCatalogName(item.name);
    const canonical = getCanonicalBaseName(item.name);
    if (!exactKey || seenExact.has(exactKey)) continue;
    if (canonical && seenCanonical.has(canonical)) continue;
    seenExact.add(exactKey);
    merged.push({
      ...item,
      category: normalizeTrainingCategory(item.category),
    });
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

export function getSetBadgeLabel(
  sets: Array<{ type: SetType | 'warmup' | 'working' }>,
  index: number
): string {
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

export function calculateSessionSummary(
  exercises: WorkoutExerciseLog[],
  requireCompleted = true
): WorkoutSessionSummary {
  let totalTonnageKg = 0;
  let totalWorkingSets = 0;
  const workingSetsByMuscle: Partial<Record<MuscleGroup, number>> = {};
  const exerciseMetrics: ExerciseSessionMetrics[] = [];

  for (const ex of exercises) {
    let exWorkingSets = 0;
    let exVolume = 0;
    let best1RM: number | null = null;

    for (const s of ex.sets) {
      if (requireCompleted && !s.completed) continue;
      if (s.type === 'warmup') continue;

      const weight = parseTrainingNumber(s.weightKg);
      const reps = parseTrainingNumber(s.reps);

      if (reps > 0 || weight > 0) {
        exWorkingSets++;
        totalWorkingSets++;
        workingSetsByMuscle[ex.muscleGroup] =
          (workingSetsByMuscle[ex.muscleGroup] ?? 0) + 1;
      }

      if (weight > 0 && reps > 0) {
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
  options?: {
    scheduledWorkoutId?: string;
    scheduledDate?: string;
  }
): ActiveWorkoutSession {
  const now = new Date().toISOString();
  const hasAnyRir = routine.exercises.some(
    (ex) =>
      ex.targetEffortMetric === 'rir' ||
      Boolean(ex.targetRir?.trim()) ||
      ex.sets.some((s) => s.targetEffortMetric === 'rir' || Boolean(s.targetRir?.trim()))
  );
  const hasAnyRpe = routine.exercises.some(
    (ex) =>
      Boolean(ex.targetRpe?.trim()) ||
      ex.sets.some((s) => Boolean(s.targetRpe?.trim()))
  );
  const initialEffortMetric: EffortMetric = hasAnyRir && !hasAnyRpe ? 'rir' : 'rpe';

  return {
    id: `live_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: routine.name,
    sourceRoutineId: routine.id,
    ...(options?.scheduledWorkoutId
      ? { scheduledWorkoutId: options.scheduledWorkoutId }
      : {}),
    ...(options?.scheduledDate ? { scheduledDate: options.scheduledDate } : {}),
    startedAt: now,
    effortMetric: initialEffortMetric,
    exercises: routine.exercises.map((ex) => {
      const category = normalizeTrainingCategory(ex.category);
      const setsCount =
        category === 'circuit'
          ? Math.max(1, ex.circuitConfig?.rounds ?? ex.sets.length ?? 4)
          : category === 'corsa'
          ? Math.max(1, ex.sets.length)
          : ex.sets.length;

      const baseSets =
        category === 'circuit'
          ? Array.from({ length: setsCount }, () => ({
              id: `lset_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
              type: 'working' as SetType,
              weightKg: '',
              reps: '',
              rpe: '',
              rir: '',
              completed: false,
            }))
          : ex.sets.length > 0
          ? ex.sets.map((s) => ({
              id: `lset_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
              type: s.type,
              weightKg: '',
              reps: '',
              rpe: '',
              rir: '',
              completed: false,
              ...(s.targetLoad?.trim() ? { targetLoad: s.targetLoad.trim() } : {}),
              ...(s.targetReps?.trim() ? { targetReps: s.targetReps.trim() } : {}),
              ...(s.targetEffortMetric ? { targetEffortMetric: s.targetEffortMetric } : {}),
              ...(s.targetRpe?.trim() ? { targetRpe: s.targetRpe.trim() } : {}),
              ...(s.targetRir?.trim() ? { targetRir: s.targetRir.trim() } : {}),
            }))
          : [createEmptySetLog('working')];

      return {
        id: `lex_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: ex.name,
        muscleGroup: ex.muscleGroup,
        category,
        tut: ex.tut,
        restSeconds: ex.restSeconds,
        notes: ex.notes,
        ...(ex.targetReps ? { targetReps: ex.targetReps } : {}),
        ...(ex.targetLoad ? { targetLoad: ex.targetLoad } : {}),
        ...(ex.targetEffortMetric ? { targetEffortMetric: ex.targetEffortMetric } : {}),
        ...(ex.targetRpe ? { targetRpe: ex.targetRpe } : {}),
        ...(ex.targetRir ? { targetRir: ex.targetRir } : {}),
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
        sets: baseSets,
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
  return exercises.map((ex) => ({
    id: `rex_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: ex.name,
    muscleGroup: ex.muscleGroup,
    category: normalizeTrainingCategory(ex.category),
    tut: ex.tut,
    restSeconds: ex.restSeconds,
    notes: ex.notes,
    ...(ex.targetReps ? { targetReps: ex.targetReps } : {}),
    ...(ex.targetLoad ? { targetLoad: ex.targetLoad } : {}),
    ...(ex.targetEffortMetric ? { targetEffortMetric: ex.targetEffortMetric } : {}),
    ...(ex.targetRpe ? { targetRpe: ex.targetRpe } : {}),
    ...(ex.targetRir ? { targetRir: ex.targetRir } : {}),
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
    sets: ex.sets.map((s) => ({
      id: `rset_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type: s.type,
      ...(s.targetLoad?.trim() ? { targetLoad: s.targetLoad.trim() } : {}),
      ...(s.targetReps?.trim() ? { targetReps: s.targetReps.trim() } : {}),
      ...(s.targetEffortMetric ? { targetEffortMetric: s.targetEffortMetric } : {}),
      ...(s.targetRpe?.trim() ? { targetRpe: s.targetRpe.trim() } : {}),
      ...(s.targetRir?.trim() ? { targetRir: s.targetRir.trim() } : {}),
    })),
  }));
}

export function hasSessionDivergedFromRoutine(
  live: ActiveWorkoutSession,
  routine: WorkoutRoutine | undefined
): boolean {
  if (!routine) return false;
  if (live.exercises.length !== routine.exercises.length) return true;

  for (let i = 0; i < live.exercises.length; i++) {
    const lEx = live.exercises[i];
    const rEx = routine.exercises[i];
    if (
      lEx.name.trim() !== rEx.name.trim() ||
      lEx.muscleGroup !== rEx.muscleGroup ||
      normalizeTrainingCategory(lEx.category) !== normalizeTrainingCategory(rEx.category) ||
      lEx.tut.trim() !== rEx.tut.trim() ||
      lEx.restSeconds !== rEx.restSeconds ||
      lEx.notes.trim() !== rEx.notes.trim() ||
      lEx.sets.length !== rEx.sets.length
    ) {
      return true;
    }
    for (let j = 0; j < lEx.sets.length; j++) {
      if (lEx.sets[j].type !== rEx.sets[j].type) {
        return true;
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
