import type {
  ActiveWorkoutSession,
  EquipmentType,
  ExerciseCatalogItem,
  ExerciseSessionMetrics,
  MuscleGroup,
  RestTimerAlertMode,
  RoutineExercise,
  SetType,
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
    let exWorkingSets = 0;
    let exVolume = 0;
    let best1RM: number | null = null;

    for (const s of ex.sets) {
      if (requireCompleted && !s.completed) continue;
      if (s.type === 'warmup') continue;

      const weight = parseTrainingNumber(s.weightKg);
      const reps = parseTrainingNumber(s.reps);

      // Count working set if marked completed (and has reps or weight)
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
  routine: WorkoutRoutine
): ActiveWorkoutSession {
  const now = new Date().toISOString();
  return {
    id: `live_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: routine.name,
    sourceRoutineId: routine.id,
    startedAt: now,
    effortMetric: 'rpe',
    exercises: routine.exercises.map((ex) => ({
      id: `lex_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: ex.name,
      muscleGroup: ex.muscleGroup,
      tut: ex.tut,
      restSeconds: ex.restSeconds,
      notes: ex.notes,
      sets: ex.sets.map((s) => ({
        id: `lset_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        type: s.type,
        weightKg: '',
        reps: '',
        rpe: '',
        rir: '',
        completed: false,
      })),
    })),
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
    tut: ex.tut,
    restSeconds: ex.restSeconds,
    notes: ex.notes,
    sets: ex.sets.map((s) => ({
      id: `rset_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type: s.type,
    })),
  }));
}

/**
 * Checks whether the live session structure (exercises, set counts/types,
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
    if (
      lEx.name.trim() !== rEx.name.trim() ||
      lEx.muscleGroup !== rEx.muscleGroup ||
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
