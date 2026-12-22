import type {
  ActiveAuthSession,
  ClientProfile,
  ClientSyncDeletedIds,
  ClientSyncMeta,
  FitCheckData,
  FitCheckHistoryEntry,
  MeasurementRecord,
  MeasurementSource,
  OperatorProfile,
  PerfTrackAppState,
  PerfTrackBackupV2,
  ProfileDefaults,
  RoleSessionState,
  SyncSectionKey,
  ThemeMode,
} from '../types/anthropometry';
import type {
  ActiveWorkoutSession,
  ExerciseCatalogItem,
  ExerciseImageMap,
  WorkoutRoutine,
  WorkoutSessionRecord,
} from '../types/training';
import { sanitizeMeasurementProtocolFields } from './anthropometryProtocol';
import {
  generateClientCode,
  generateOperatorCode,
  isValidClientCode,
  isValidFourDigitPin,
  isValidOperatorCode,
  normalizeClientCode,
  normalizeOperatorCode,
} from './authCodes';
import { isValidBirthDateIso } from './birthDate';
import { calculateMetrics, getTodayIsoDate } from './calculations';
import {
  EXERCISE_IMAGES_STORAGE_KEY,
  sanitizeExerciseImageMap,
  sanitizeExerciseImageUrl,
} from './exerciseImages';
import { EXERCISE_PHOTO_CACHE_KEY } from './exercisePhotoDb';
import { createInitialClientNutrition, sanitizeClientNutrition } from './nutrition';
import {
  calculateSessionSummary,
  isElasticBandExercise,
  normalizeEquipmentType,
} from './training';

export const ACTIVE_SESSION_STORAGE_KEY = 'kinevalis_active_session';
export const SHARED_CUSTOM_EXERCISES_STORAGE_KEY = 'kinevalis_shared_custom_exercises_v1';
export const OPERATORS_STORAGE_KEY = 'kinevalis_operators_v1';

const STORAGE_KEYS = {
  APP_STATE_V2: 'perftrack_anthropometry_state_v2',
  THEME: 'perftrack_anthropometry_theme_v1',
  ROLE_STATE: 'kinevalis_role_state_v1',
  ACTIVE_SESSION: ACTIVE_SESSION_STORAGE_KEY,
  OPERATORS: OPERATORS_STORAGE_KEY,
  SHARED_CUSTOM_EXERCISES: SHARED_CUSTOM_EXERCISES_STORAGE_KEY,
  LEGACY_MEASUREMENTS: 'perftrack_anthropometry_measurements_v1',
  LEGACY_FIT_CHECK: 'perftrack_anthropometry_fitcheck_v1',
  LEGACY_DEFAULTS: 'perftrack_anthropometry_defaults_v1',
} as const;

export const INITIAL_FIT_CHECK: FitCheckData = {
  heavyPhysicalJob: null,
  activeLeisure: null,
  structuredTraining: null,
  trainingType: null,
  trainingIntensity: null,
  weightAffectingConditionsOrMeds: null,
  stableWeightLastYear: null,
  weightChangeDirection: null,
};

export const INITIAL_DEFAULTS: ProfileDefaults = {
  sex: 'M',
  age: '',
  heightCm: '',
};

export function hasAnyFitCheckAnswer(data: FitCheckData): boolean {
  return (
    data.heavyPhysicalJob !== null ||
    data.activeLeisure !== null ||
    data.structuredTraining !== null ||
    data.weightAffectingConditionsOrMeds !== null ||
    data.stableWeightLastYear !== null
  );
}

export function createFitCheckHistoryEntry(data: FitCheckData): FitCheckHistoryEntry {
  const now = new Date().toISOString();
  return {
    id: `fc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    savedAt: now,
    data: { ...data, updatedAt: now },
  };
}

export function getClientFullName(client: ClientProfile): string {
  const full = `${client.firstName} ${client.lastName}`.trim();
  return full || 'Profilo Senza Nome';
}

export function getClientInitials(
  client: Pick<ClientProfile, 'firstName' | 'lastName'>
): string {
  const firstLetters = Array.from(client.firstName.trim().replace(/[^\p{L}\p{N}]/gu, ''));
  const lastLetters = Array.from(client.lastName.trim().replace(/[^\p{L}\p{N}]/gu, ''));

  if (firstLetters.length > 0 && lastLetters.length > 0) {
    return `${firstLetters[0]}${lastLetters[0]}`.toLocaleUpperCase('it-IT');
  }

  const single = firstLetters.length > 0 ? firstLetters : lastLetters;
  if (single.length >= 2) {
    return `${single[0]}${single[1]}`.toLocaleUpperCase('it-IT');
  }
  if (single.length === 1) {
    return single[0].toLocaleUpperCase('it-IT');
  }
  return 'KV';
}

const MAX_AVATAR_DATA_URL_LENGTH = 150_000;

export function sanitizeAvatarUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_AVATAR_DATA_URL_LENGTH) return undefined;
  if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

export function isValidInviteCode(code: string): boolean {
  return isValidClientCode(code);
}

export function normalizeInviteCode(raw: string): string {
  return normalizeClientCode(raw);
}

export function generateInviteCode(existingCodes?: Iterable<string>): string {
  return generateClientCode(existingCodes);
}

export function getOperatorFullName(
  operator: Pick<OperatorProfile, 'firstName' | 'lastName'>
): string {
  const full = `${operator.firstName} ${operator.lastName}`.trim();
  return full || 'Operatore';
}

export function createOperatorProfile(
  firstName: string,
  lastName: string,
  overrides?: Partial<Pick<OperatorProfile, 'id' | 'operatorCode' | 'qualification'>>
): OperatorProfile {
  const now = new Date().toISOString();
  const normalizedCode =
    typeof overrides?.operatorCode === 'string' && isValidOperatorCode(overrides.operatorCode)
      ? normalizeOperatorCode(overrides.operatorCode)
      : generateOperatorCode();
  const qualification =
    typeof overrides?.qualification === 'string' && overrides.qualification.trim()
      ? overrides.qualification.trim()
      : undefined;

  return {
    id:
      typeof overrides?.id === 'string' && overrides.id.trim()
        ? overrides.id.trim()
        : `op_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    operatorCode: normalizedCode,
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    ...(qualification ? { qualification } : {}),
    createdAt: now,
    updatedAt: now,
  };
}

export function sanitizeOperator(raw: unknown): OperatorProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<OperatorProfile>;
  if (typeof o.id !== 'string' || !o.id.trim()) return null;
  if (typeof o.operatorCode !== 'string' || !isValidOperatorCode(o.operatorCode)) {
    return null;
  }
  const firstName = typeof o.firstName === 'string' ? o.firstName.trim() : '';
  const lastName = typeof o.lastName === 'string' ? o.lastName.trim() : '';
  const qualification =
    typeof o.qualification === 'string' && o.qualification.trim()
      ? o.qualification.trim()
      : undefined;

  return {
    id: o.id.trim(),
    operatorCode: normalizeOperatorCode(o.operatorCode),
    firstName: firstName || 'Operatore',
    lastName,
    ...(qualification ? { qualification } : {}),
    createdAt: typeof o.createdAt === 'string' ? o.createdAt : new Date().toISOString(),
    ...(typeof o.updatedAt === 'string' ? { updatedAt: o.updatedAt } : {}),
  };
}

export function loadOperators(): OperatorProfile[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.OPERATORS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(sanitizeOperator)
      .filter((op): op is OperatorProfile => op !== null);
  } catch {
    return [];
  }
}

export function saveOperators(operators: OperatorProfile[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.OPERATORS, JSON.stringify(operators));
  } catch {
    // Ignore storage write error
  }
}

export function createClientProfile(
  firstName: string,
  lastName: string,
  overrides?: Partial<
    Pick<
      ClientProfile,
      | 'operatorId'
      | 'inviteCode'
      | 'pinHash'
      | 'pinSalt'
      | 'pinPromptCompleted'
      | 'avatarUrl'
      | 'birthDate'
      | 'onboardingCompleted'
      | 'defaults'
      | 'fitCheck'
      | 'fitCheckHistory'
      | 'measurements'
      | 'routines'
      | 'workoutSessions'
      | 'customExercises'
      | 'activeWorkout'
      | 'nutrition'
      | 'syncMeta'
    >
  >
): ClientProfile {
  const now = new Date().toISOString();
  const fitCheck = overrides?.fitCheck ?? { ...INITIAL_FIT_CHECK };
  const history =
    overrides?.fitCheckHistory ??
    (hasAnyFitCheckAnswer(fitCheck) ? [createFitCheckHistoryEntry(fitCheck)] : []);
  const validBirthDate =
    typeof overrides?.birthDate === 'string' && isValidBirthDateIso(overrides.birthDate)
      ? overrides.birthDate
      : undefined;
  const validAvatarUrl = sanitizeAvatarUrl(overrides?.avatarUrl);
  const validOperatorId =
    typeof overrides?.operatorId === 'string' && overrides.operatorId.trim()
      ? overrides.operatorId.trim()
      : undefined;
  const hasValidPinHash =
    typeof overrides?.pinHash === 'string' &&
    /^[a-f0-9]{64}$/i.test(overrides.pinHash) &&
    typeof overrides?.pinSalt === 'string' &&
    overrides.pinSalt.trim().length >= 8;
  const normalizedInvite =
    typeof overrides?.inviteCode === 'string' && isValidClientCode(overrides.inviteCode)
      ? normalizeClientCode(overrides.inviteCode)
      : generateClientCode();

  return {
    id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    ...(validOperatorId ? { operatorId: validOperatorId } : {}),
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    inviteCode: normalizedInvite,
    ...(hasValidPinHash
      ? {
          pinHash: overrides!.pinHash!.toLowerCase(),
          pinSalt: overrides!.pinSalt!.trim(),
        }
      : {}),
    ...(typeof overrides?.pinPromptCompleted === 'boolean'
      ? { pinPromptCompleted: overrides.pinPromptCompleted }
      : {}),
    ...(validAvatarUrl ? { avatarUrl: validAvatarUrl } : {}),
    ...(validBirthDate ? { birthDate: validBirthDate } : {}),
    createdAt: now,
    onboardingCompleted: overrides?.onboardingCompleted ?? true,
    defaults: overrides?.defaults ?? { ...INITIAL_DEFAULTS },
    fitCheck,
    fitCheckHistory: history,
    measurements: overrides?.measurements ?? [],
    routines: overrides?.routines ?? [],
    workoutSessions: overrides?.workoutSessions ?? [],
    customExercises: overrides?.customExercises ?? [],
    activeWorkout: overrides?.activeWorkout ?? null,
    nutrition: overrides?.nutrition ?? createInitialClientNutrition(),
    syncMeta: overrides?.syncMeta ?? {
      updatedAt: now,
      sections: {
        identity: now,
        ...(validAvatarUrl ? { avatar: now } : {}),
        ...(history.length > 0 ? { fitCheck: now } : {}),
      },
    },
  };
}

export function loadTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.THEME);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage read error
  }
  return 'dark';
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
  } catch {
    // Ignore storage write error
  }
}

export function isValidPin(pin: string): boolean {
  return isValidFourDigitPin(pin);
}

export function loadActiveSession(
  clients: ClientProfile[],
  operators: OperatorProfile[]
): ActiveAuthSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ACTIVE_SESSION);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveAuthSession> | null;
    if (!parsed || typeof parsed !== 'object') {
      clearActiveSession();
      return null;
    }
    if (
      parsed.role === 'operator' &&
      typeof parsed.operatorId === 'string' &&
      parsed.operatorId.trim() !== ''
    ) {
      const exists = operators.some((op) => op.id === parsed.operatorId);
      if (exists) {
        return { role: 'operator', operatorId: parsed.operatorId };
      }
      clearActiveSession();
      return null;
    }
    if (
      parsed.role === 'client' &&
      typeof parsed.clientId === 'string' &&
      parsed.clientId.trim() !== ''
    ) {
      const exists = clients.some((c) => c.id === parsed.clientId);
      if (exists) {
        return { role: 'client', clientId: parsed.clientId };
      }
      // Stored client no longer exists -> clear stale session so AccessScreen appears cleanly
      clearActiveSession();
      return null;
    }
    clearActiveSession();
    return null;
  } catch {
    return null;
  }
}

export function saveActiveSession(session: ActiveAuthSession): void {
  try {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_SESSION, JSON.stringify(session));
  } catch {
    // Ignore storage write error
  }
}

export function sanitizeCustomExerciseList(rawList: unknown): ExerciseCatalogItem[] {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .filter(
      (ex): ex is ExerciseCatalogItem =>
        Boolean(ex) &&
        typeof ex === 'object' &&
        typeof ex.name === 'string' &&
        Boolean(ex.name.trim()) &&
        !isElasticBandExercise(ex.name, ex.equipment)
    )
    .map((ex) => {
      const validCustomImg = sanitizeExerciseImageUrl(ex.customImageUrl);
      const normalizedEquipment = normalizeEquipmentType(ex.equipment);
      return {
        ...ex,
        id:
          typeof ex.id === 'string' && ex.id.trim()
            ? ex.id
            : `ex_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: ex.name.trim(),
        ...(normalizedEquipment ? { equipment: normalizedEquipment } : {}),
        ...(validCustomImg ? { customImageUrl: validCustomImg } : {}),
      };
    });
}

export function loadSharedCustomExercises(): ExerciseCatalogItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SHARED_CUSTOM_EXERCISES);
    if (!raw) return [];
    return sanitizeCustomExerciseList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveSharedCustomExercises(items: ExerciseCatalogItem[]): void {
  try {
    localStorage.setItem(
      STORAGE_KEYS.SHARED_CUSTOM_EXERCISES,
      JSON.stringify(sanitizeCustomExerciseList(items))
    );
  } catch {
    // Ignore storage write error
  }
}

export function clearActiveSession(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_SESSION);
  } catch {
    // Ignore storage remove error
  }
}

export function loadRoleState(): RoleSessionState {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ROLE_STATE);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RoleSessionState>;
      if (parsed && parsed.role === 'client') {
        return {
          role: 'client',
          clientId: typeof parsed.clientId === 'string' ? parsed.clientId : undefined,
        };
      }
    }
  } catch {
    // Ignore storage read error
  }
  return { role: 'operator' };
}

export function saveRoleState(state: RoleSessionState): void {
  try {
    localStorage.setItem(STORAGE_KEYS.ROLE_STATE, JSON.stringify(state));
  } catch {
    // Ignore storage write error
  }
}

function sanitizeMeasurementList(rawList: unknown): MeasurementRecord[] {
  if (!Array.isArray(rawList)) return [];
  const sanitized: MeasurementRecord[] = [];

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<MeasurementRecord>;
    const weightKg =
      rec.weightKg === null || rec.weightKg === undefined
        ? null
        : typeof rec.weightKg === 'number' && Number.isFinite(rec.weightKg) && rec.weightKg > 0
        ? rec.weightKg
        : null;

    if (
      typeof rec.date !== 'string' ||
      (rec.sex !== 'M' && rec.sex !== 'F') ||
      typeof rec.age !== 'number' ||
      !Number.isFinite(rec.age) ||
      rec.age < 0 ||
      typeof rec.heightCm !== 'number' ||
      !Number.isFinite(rec.heightCm) ||
      rec.heightCm <= 0
    ) {
      continue;
    }

    const sf = rec.skinfolds ?? {
      tricipite: null,
      bicipite: null,
      sottoscapolare: null,
      crestaIliaca: null,
      spinaleIliaca: null,
      addome: null,
      cosciaAnteriore: null,
      polpaccioMediale: null,
      petto: null,
    };

    const normalizedSf = {
      tricipite: typeof sf.tricipite === 'number' ? sf.tricipite : null,
      bicipite: typeof sf.bicipite === 'number' ? sf.bicipite : null,
      sottoscapolare: typeof sf.sottoscapolare === 'number' ? sf.sottoscapolare : null,
      crestaIliaca: typeof sf.crestaIliaca === 'number' ? sf.crestaIliaca : null,
      spinaleIliaca: typeof sf.spinaleIliaca === 'number' ? sf.spinaleIliaca : null,
      addome: typeof sf.addome === 'number' ? sf.addome : null,
      cosciaAnteriore: typeof sf.cosciaAnteriore === 'number' ? sf.cosciaAnteriore : null,
      polpaccioMediale: typeof sf.polpaccioMediale === 'number' ? sf.polpaccioMediale : null,
      petto: typeof sf.petto === 'number' ? sf.petto : null,
    };

    const waistCm = typeof rec.waistCm === 'number' ? rec.waistCm : null;
    const hipCm = typeof rec.hipCm === 'number' ? rec.hipCm : null;

    const recalculated = calculateMetrics({
      sex: rec.sex,
      age: rec.age,
      weightKg,
      heightCm: rec.heightCm,
      waistCm,
      hipCm,
      skinfolds: normalizedSf,
    });

    const protocolFields = sanitizeMeasurementProtocolFields(rec);
    const source: MeasurementSource | undefined =
      rec.source === 'client_weight' || rec.source === 'operator_full'
        ? rec.source
        : undefined;

    sanitized.push({
      id:
        typeof rec.id === 'string' && rec.id.trim()
          ? rec.id
          : `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      date: rec.date,
      createdAt: typeof rec.createdAt === 'string' ? rec.createdAt : new Date().toISOString(),
      updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : undefined,
      ...(source ? { source } : {}),
      sex: rec.sex,
      age: rec.age,
      weightKg,
      heightCm: rec.heightCm,
      waistCm,
      hipCm,
      skinfolds: normalizedSf,
      calculated: recalculated,
      ...protocolFields,
    });
  }

  return sanitized;
}

function sanitizeFitCheckHistory(
  rawHistory: unknown,
  fallbackFitCheck: FitCheckData
): FitCheckHistoryEntry[] {
  if (Array.isArray(rawHistory) && rawHistory.length > 0) {
    const valid: FitCheckHistoryEntry[] = [];
    for (const item of rawHistory) {
      if (!item || typeof item !== 'object') continue;
      const entry = item as Partial<FitCheckHistoryEntry>;
      if (!entry.data || typeof entry.data !== 'object') continue;
      valid.push({
        id:
          typeof entry.id === 'string' && entry.id.trim()
            ? entry.id
            : `fc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        savedAt:
          typeof entry.savedAt === 'string'
            ? entry.savedAt
            : entry.data.updatedAt ?? new Date().toISOString(),
        data: { ...INITIAL_FIT_CHECK, ...entry.data },
      });
    }
    if (valid.length > 0) return valid;
  }

  if (hasAnyFitCheckAnswer(fallbackFitCheck)) {
    return [
      {
        id: `fc_migrated_${Date.now()}`,
        savedAt: fallbackFitCheck.updatedAt ?? new Date().toISOString(),
        data: { ...fallbackFitCheck },
      },
    ];
  }

  return [];
}

const VALID_SYNC_SECTIONS = new Set<SyncSectionKey>([
  'identity',
  'avatar',
  'fitCheck',
  'measurements',
  'routines',
  'workoutSessions',
  'activeWorkout',
  'customExercises',
  'nutritionTargets',
  'dailyLogs',
  'wellnessHistory',
  'sweatChecks',
]);

function sanitizeSyncMeta(raw: unknown): ClientSyncMeta | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<ClientSyncMeta>;
  const updatedAt =
    typeof obj.updatedAt === 'string' && obj.updatedAt.trim()
      ? obj.updatedAt
      : new Date().toISOString();

  const sections: Partial<Record<SyncSectionKey, string>> = {};
  if (obj.sections && typeof obj.sections === 'object') {
    for (const [key, val] of Object.entries(obj.sections)) {
      if (VALID_SYNC_SECTIONS.has(key as SyncSectionKey) && typeof val === 'string') {
        sections[key as SyncSectionKey] = val;
      }
    }
  }

  let deletedIds: ClientSyncDeletedIds | undefined;
  if (obj.deletedIds && typeof obj.deletedIds === 'object') {
    const d = obj.deletedIds as Record<string, unknown>;
    const cleanArr = (val: unknown): string[] | undefined => {
      if (!Array.isArray(val)) return undefined;
      const filtered = val.filter((x): x is string => typeof x === 'string' && x.trim() !== '');
      return filtered.length > 0 ? filtered.slice(-200) : undefined;
    };
    const nextDeleted: ClientSyncDeletedIds = {
      ...(cleanArr(d.measurements) ? { measurements: cleanArr(d.measurements) } : {}),
      ...(cleanArr(d.fitCheckHistory) ? { fitCheckHistory: cleanArr(d.fitCheckHistory) } : {}),
      ...(cleanArr(d.workoutSessions) ? { workoutSessions: cleanArr(d.workoutSessions) } : {}),
      ...(cleanArr(d.wellnessHistory) ? { wellnessHistory: cleanArr(d.wellnessHistory) } : {}),
      ...(cleanArr(d.sweatChecks) ? { sweatChecks: cleanArr(d.sweatChecks) } : {}),
      ...(cleanArr(d.foodEntries) ? { foodEntries: cleanArr(d.foodEntries) } : {}),
      ...(cleanArr(d.waterEntries) ? { waterEntries: cleanArr(d.waterEntries) } : {}),
    };
    if (Object.keys(nextDeleted).length > 0) {
      deletedIds = nextDeleted;
    }
  }

  return {
    updatedAt,
    ...(Object.keys(sections).length > 0 ? { sections } : {}),
    ...(deletedIds ? { deletedIds } : {}),
  };
}

export function sanitizeClient(raw: unknown): ClientProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Partial<ClientProfile>;
  const firstName = typeof c.firstName === 'string' ? c.firstName.trim() : '';
  const lastName = typeof c.lastName === 'string' ? c.lastName.trim() : '';

  const defaults: ProfileDefaults = {
    sex: c.defaults?.sex === 'F' ? 'F' : 'M',
    age: typeof c.defaults?.age === 'string' ? c.defaults.age : '',
    heightCm: typeof c.defaults?.heightCm === 'string' ? c.defaults.heightCm : '',
  };

  const fitCheck: FitCheckData = {
    ...INITIAL_FIT_CHECK,
    ...(c.fitCheck && typeof c.fitCheck === 'object' ? c.fitCheck : {}),
  };

  const measurements = sanitizeMeasurementList(c.measurements);
  const fitCheckHistory = sanitizeFitCheckHistory(c.fitCheckHistory, fitCheck);

  const routines: WorkoutRoutine[] = Array.isArray(c.routines) ? c.routines : [];
  const rawSessions: WorkoutSessionRecord[] = Array.isArray(c.workoutSessions)
    ? c.workoutSessions
    : [];
  const workoutSessions: WorkoutSessionRecord[] = rawSessions.map((sess) => ({
    ...sess,
    summary: calculateSessionSummary(sess.exercises ?? [], true),
  }));
  const customExercises: ExerciseCatalogItem[] = sanitizeCustomExerciseList(c.customExercises);
  const activeWorkout: ActiveWorkoutSession | null =
    c.activeWorkout && typeof c.activeWorkout === 'object' ? c.activeWorkout : null;
  const nutrition = sanitizeClientNutrition(c.nutrition);

  const birthDate =
    typeof c.birthDate === 'string' && isValidBirthDateIso(c.birthDate)
      ? c.birthDate
      : undefined;
  const avatarUrl = sanitizeAvatarUrl(c.avatarUrl);
  const operatorId =
    typeof c.operatorId === 'string' && c.operatorId.trim()
      ? c.operatorId.trim()
      : undefined;
  const hasValidPinHash =
    typeof c.pinHash === 'string' &&
    /^[a-f0-9]{64}$/i.test(c.pinHash) &&
    typeof c.pinSalt === 'string' &&
    c.pinSalt.trim().length >= 8;
  const pinPromptCompleted =
    typeof c.pinPromptCompleted === 'boolean'
      ? c.pinPromptCompleted
      : hasValidPinHash
      ? true
      : undefined;
  const syncMeta = sanitizeSyncMeta(c.syncMeta);

  // If upgrading from older v2 state without onboardingCompleted flag:
  // keep as completed if user already customized name, entered data, or saved measurements.
  const isUntouchedPlaceholder =
    firstName === 'Profilo' &&
    lastName === 'Personale' &&
    measurements.length === 0 &&
    routines.length === 0 &&
    workoutSessions.length === 0 &&
    Object.keys(nutrition.dailyLogs).length === 0 &&
    !hasAnyFitCheckAnswer(fitCheck) &&
    !birthDate &&
    !defaults.age &&
    !defaults.heightCm;

  const onboardingCompleted =
    typeof c.onboardingCompleted === 'boolean'
      ? c.onboardingCompleted
      : !isUntouchedPlaceholder;

  const clientId =
    typeof c.id === 'string' && c.id.trim()
      ? c.id
      : `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  // Automatic upgrade of any legacy KV-XXXX or missing inviteCode to high-entropy KVC-XXXXXX
  const rawInvite = typeof c.inviteCode === 'string' ? c.inviteCode : '';
  const hasUpgradedCode = !isValidClientCode(rawInvite);
  const inviteCode = hasUpgradedCode
    ? generateClientCode()
    : normalizeClientCode(rawInvite);

  const nowIso = new Date().toISOString();
  const nextSyncMeta: ClientSyncMeta | undefined = hasUpgradedCode
    ? {
        updatedAt: nowIso,
        sections: {
          ...(syncMeta?.sections ?? {}),
          identity: nowIso,
        },
        ...(syncMeta?.deletedIds ? { deletedIds: syncMeta.deletedIds } : {}),
      }
    : syncMeta;

  return {
    id: clientId,
    ...(operatorId ? { operatorId } : {}),
    firstName: firstName || 'Profilo',
    lastName: lastName || (firstName ? '' : 'Personale'),
    inviteCode,
    ...(hasValidPinHash
      ? {
          pinHash: c.pinHash!.toLowerCase(),
          pinSalt: c.pinSalt!.trim(),
        }
      : {}),
    ...(typeof pinPromptCompleted === 'boolean' ? { pinPromptCompleted } : {}),
    ...(avatarUrl ? { avatarUrl } : {}),
    ...(birthDate ? { birthDate } : {}),
    createdAt: typeof c.createdAt === 'string' ? c.createdAt : nowIso,
    onboardingCompleted,
    defaults,
    fitCheck,
    fitCheckHistory,
    measurements,
    routines,
    workoutSessions,
    customExercises,
    activeWorkout,
    nutrition,
    ...(nextSyncMeta ? { syncMeta: nextSyncMeta } : {}),
  };
}

export function loadAppState(): PerfTrackAppState {
  try {
    const rawV2 = localStorage.getItem(STORAGE_KEYS.APP_STATE_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<PerfTrackAppState>;
      if (Array.isArray(parsed.clients)) {
        const validClients = parsed.clients
          .map(sanitizeClient)
          .filter((c): c is ClientProfile => c !== null);

        // If the only client was an untouched legacy placeholder, treat as fresh onboarding
        const completedClients = validClients.filter((c) => c.onboardingCompleted);
        if (completedClients.length > 0) {
          const activeExists = completedClients.some((c) => c.id === parsed.activeClientId);
          return {
            activeClientId: activeExists
              ? (parsed.activeClientId as string)
              : completedClients[0].id,
            clients: completedClients,
          };
        }
        return { activeClientId: '', clients: [] };
      }
    }

    // Attempt seamless migration from v1 single-user localStorage keys if non-empty
    const legacyMeasurementsRaw = localStorage.getItem(STORAGE_KEYS.LEGACY_MEASUREMENTS);
    const legacyFitCheckRaw = localStorage.getItem(STORAGE_KEYS.LEGACY_FIT_CHECK);
    const legacyDefaultsRaw = localStorage.getItem(STORAGE_KEYS.LEGACY_DEFAULTS);

    const legacyMeasurements = legacyMeasurementsRaw
      ? sanitizeMeasurementList(JSON.parse(legacyMeasurementsRaw))
      : [];
    const legacyFitCheck: FitCheckData = legacyFitCheckRaw
      ? { ...INITIAL_FIT_CHECK, ...JSON.parse(legacyFitCheckRaw) }
      : { ...INITIAL_FIT_CHECK };
    const legacyDefaultsParsed = legacyDefaultsRaw ? JSON.parse(legacyDefaultsRaw) : null;
    const legacyDefaults: ProfileDefaults = {
      sex: legacyDefaultsParsed?.sex === 'F' ? 'F' : 'M',
      age: typeof legacyDefaultsParsed?.age === 'string' ? legacyDefaultsParsed.age : '',
      heightCm:
        typeof legacyDefaultsParsed?.heightCm === 'string' ? legacyDefaultsParsed.heightCm : '',
    };

    const hasLegacyData =
      legacyMeasurements.length > 0 ||
      hasAnyFitCheckAnswer(legacyFitCheck) ||
      Boolean(legacyDefaults.age) ||
      Boolean(legacyDefaults.heightCm);

    if (hasLegacyData) {
      const migratedClient = createClientProfile('Profilo', 'Personale', {
        onboardingCompleted: true,
        defaults: legacyDefaults,
        fitCheck: legacyFitCheck,
        measurements: legacyMeasurements,
      });

      return {
        activeClientId: migratedClient.id,
        clients: [migratedClient],
      };
    }

    // Fresh start -> trigger Onboarding screen automatically
    return {
      activeClientId: '',
      clients: [],
    };
  } catch {
    return {
      activeClientId: '',
      clients: [],
    };
  }
}

export function saveAppState(state: PerfTrackAppState): void {
  try {
    localStorage.setItem(STORAGE_KEYS.APP_STATE_V2, JSON.stringify(state));
  } catch {
    // Storage quota exceeded or unavailable
  }
}

/**
 * Defensively purges any client-scoped localStorage keys referencing the deleted clientId
 * while keeping global app preferences (theme, rest alert) and main state key intact.
 */
export function purgeClientScopedLocalStorageKeys(clientId: string): void {
  if (!clientId) return;
  try {
    const protectedKeys = new Set<string>([
      STORAGE_KEYS.APP_STATE_V2,
      STORAGE_KEYS.THEME,
      STORAGE_KEYS.ROLE_STATE,
      STORAGE_KEYS.ACTIVE_SESSION,
      STORAGE_KEYS.OPERATORS,
      STORAGE_KEYS.SHARED_CUSTOM_EXERCISES,
      EXERCISE_IMAGES_STORAGE_KEY,
      EXERCISE_PHOTO_CACHE_KEY,
      'perftrack_training_rest_alert_v1',
    ]);
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && !protectedKeys.has(key) && key.includes(clientId)) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors
  }
}

export function downloadBackupJson(
  state: PerfTrackAppState,
  exerciseImages?: ExerciseImageMap
): string {
  const sanitizedImages = exerciseImages
    ? sanitizeExerciseImageMap(exerciseImages)
    : undefined;
  const hasImages = sanitizedImages && Object.keys(sanitizedImages).length > 0;
  const payload: PerfTrackBackupV2 = {
    app: 'Kinevalis - Modulo Antropometria',
    version: 2,
    exportedAt: new Date().toISOString(),
    activeClientId: state.activeClientId,
    clients: state.clients,
    ...(hasImages ? { exerciseImages: sanitizedImages } : {}),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const filename = `kinevalis-backup-${getTodayIsoDate()}.json`;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return filename;
}

export type ParsedBackupResult =
  | {
      kind: 'v2';
      clients: ClientProfile[];
      activeClientId: string;
      totalMeasurements: number;
      exerciseImages?: ExerciseImageMap;
    }
  | {
      kind: 'v1';
      fitCheck: FitCheckData;
      measurements: MeasurementRecord[];
      totalMeasurements: number;
    };

export function parseBackupJson(rawText: string): ParsedBackupResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Il file selezionato non è un JSON valido.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Struttura del backup non riconosciuta.');
  }

  const obj = parsed as Record<string, unknown>;

  if (Array.isArray(obj.clients)) {
    const clients = obj.clients
      .map(sanitizeClient)
      .filter((c): c is ClientProfile => c !== null)
      .map((c) => ({ ...c, onboardingCompleted: true }));

    if (clients.length === 0) {
      throw new Error('Il file backup non contiene profili cliente validi.');
    }

    const totalMeasurements = clients.reduce((acc, c) => acc + c.measurements.length, 0);
    const activeClientId =
      typeof obj.activeClientId === 'string' &&
      clients.some((c) => c.id === obj.activeClientId)
        ? obj.activeClientId
        : clients[0].id;

    const exerciseImages = sanitizeExerciseImageMap(obj.exerciseImages);

    return {
      kind: 'v2',
      clients,
      activeClientId,
      totalMeasurements,
      ...(Object.keys(exerciseImages).length > 0 ? { exerciseImages } : {}),
    };
  }

  if (Array.isArray(obj.measurements)) {
    const measurements = sanitizeMeasurementList(obj.measurements);
    const fitCheck: FitCheckData = {
      ...INITIAL_FIT_CHECK,
      ...(obj.fitCheck && typeof obj.fitCheck === 'object'
        ? (obj.fitCheck as Partial<FitCheckData>)
        : {}),
    };

    return {
      kind: 'v1',
      fitCheck,
      measurements,
      totalMeasurements: measurements.length,
    };
  }

  throw new Error('Il file backup non contiene dati Kinevalis validi.');
}
