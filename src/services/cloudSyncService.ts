import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  ClientProfile,
  ClientSyncDeletedIds,
  ClientSyncMeta,
  FitCheckHistoryEntry,
  MeasurementRecord,
  OperatorProfile,
  SharedCatalogDocument,
  SyncSectionKey,
  SyncStatus,
} from '../types/anthropometry';
import type {
  ClientNutritionState,
  DailyNutritionLog,
  WeeklyWellnessEntry,
} from '../types/nutrition';
import type {
  ExerciseCatalogItem,
  ExerciseImageMap,
  ScheduledWorkout,
  WorkoutSessionRecord,
} from '../types/training';
import {
  generateClientCode,
  generateOperatorCode,
  isValidClientCode,
  isValidOperatorCode,
  normalizeClientCode,
  normalizeOperatorCode,
} from '../utils/authCodes';
import { sanitizeExerciseImageMap } from '../utils/exerciseImages';
import {
  getClientFullName,
  getOperatorFullName,
  MIN_PRIVATE_PASSWORD_LENGTH,
  normalizeFullNameForMatch,
  sanitizeClient,
  sanitizeCustomExerciseList,
  sanitizeOperator,
} from '../utils/storage';
import { deduplicateExerciseCatalog } from '../utils/training';
import { db } from './firebase';

const OPERATORS_COLLECTION = 'operators';
const CLIENTS_COLLECTION = 'clients';
const SHARED_CATALOG_COLLECTION = 'shared_catalog';
const SHARED_EXERCISES_DOC = 'exercises';
const SYNC_DEBOUNCE_MS = 500;
const MAX_TOMBSTONES = 200;

/**
 * Recursively strips `undefined` properties so Firestore `setDoc` never rejects payloads.
 */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

function getSectionTime(client: ClientProfile, section: SyncSectionKey): string {
  return client.syncMeta?.sections?.[section] ?? client.syncMeta?.updatedAt ?? client.createdAt ?? '';
}

function compareIso(a: string, b: string): number {
  if (a === b) return 0;
  return a > b ? 1 : -1;
}

function mergeTombstoneList(a?: string[], b?: string[]): string[] | undefined {
  if ((!a || a.length === 0) && (!b || b.length === 0)) return undefined;
  const set = new Set<string>([...(a ?? []), ...(b ?? [])]);
  const arr = Array.from(set);
  return arr.length > 0 ? arr.slice(-MAX_TOMBSTONES) : undefined;
}

function mergeDeletedIds(
  a?: ClientSyncDeletedIds,
  b?: ClientSyncDeletedIds
): ClientSyncDeletedIds | undefined {
  const next: ClientSyncDeletedIds = {
    ...(mergeTombstoneList(a?.measurements, b?.measurements)
      ? { measurements: mergeTombstoneList(a?.measurements, b?.measurements) }
      : {}),
    ...(mergeTombstoneList(a?.fitCheckHistory, b?.fitCheckHistory)
      ? { fitCheckHistory: mergeTombstoneList(a?.fitCheckHistory, b?.fitCheckHistory) }
      : {}),
    ...(mergeTombstoneList(a?.workoutSessions, b?.workoutSessions)
      ? { workoutSessions: mergeTombstoneList(a?.workoutSessions, b?.workoutSessions) }
      : {}),
    ...(mergeTombstoneList(a?.scheduledWorkouts, b?.scheduledWorkouts)
      ? { scheduledWorkouts: mergeTombstoneList(a?.scheduledWorkouts, b?.scheduledWorkouts) }
      : {}),
    ...(mergeTombstoneList(a?.wellnessHistory, b?.wellnessHistory)
      ? { wellnessHistory: mergeTombstoneList(a?.wellnessHistory, b?.wellnessHistory) }
      : {}),
    ...(mergeTombstoneList(a?.sweatChecks, b?.sweatChecks)
      ? { sweatChecks: mergeTombstoneList(a?.sweatChecks, b?.sweatChecks) }
      : {}),
    ...(mergeTombstoneList(a?.foodEntries, b?.foodEntries)
      ? { foodEntries: mergeTombstoneList(a?.foodEntries, b?.foodEntries) }
      : {}),
    ...(mergeTombstoneList(a?.waterEntries, b?.waterEntries)
      ? { waterEntries: mergeTombstoneList(a?.waterEntries, b?.waterEntries) }
      : {}),
  };
  return Object.keys(next).length > 0 ? next : undefined;
}

function collectRemovedIds(prevIds: string[], nextIds: string[]): string[] {
  const nextSet = new Set(nextIds);
  return prevIds.filter((id) => !nextSet.has(id));
}

function collectDailyEntryIds(
  logs: Record<string, DailyNutritionLog>,
  field: 'entries' | 'waterEntries'
): string[] {
  const ids: string[] = [];
  for (const log of Object.values(logs)) {
    for (const item of log[field] ?? []) {
      if (item?.id) ids.push(item.id);
    }
  }
  return ids;
}

function pickNutritionTargetsSlice(client: ClientProfile) {
  return {
    targetConfig: client.nutrition.targetConfig,
    mealPlanGuides: client.nutrition.mealPlanGuides,
    energyExpenditureCompleted: client.nutrition.energyExpenditureCompleted,
    energyExpenditureUpdatedAt: client.nutrition.energyExpenditureUpdatedAt,
    energySafetyConfig: client.nutrition.energySafety.config,
    tdeeHistory: client.nutrition.energySafety.tdeeHistory,
    sportSessions: client.nutrition.sportSessions,
    customFoods: client.nutrition.customFoods,
  };
}

function pickIdentitySlice(client: ClientProfile) {
  return {
    operatorId: client.operatorId ?? null,
    isOperatorPersonalProfile: Boolean(client.isOperatorPersonalProfile),
    firstName: client.firstName,
    lastName: client.lastName,
    inviteCode: client.inviteCode,
    privatePassword: client.privatePassword ?? null,
    pinHash: client.pinHash ?? null,
    pinSalt: client.pinSalt ?? null,
    pinPromptCompleted: client.pinPromptCompleted ?? false,
    birthDate: client.birthDate ?? null,
    defaults: client.defaults,
    onboardingCompleted: client.onboardingCompleted,
  };
}

/**
 * Compares previous and next client states, stamps ONLY the modified sections in `syncMeta`,
 * and records deleted record IDs as tombstones so concurrent section merges never lose edits
 * or resurrect deleted records.
 */
export function stampClientDiff(
  prev: ClientProfile,
  next: ClientProfile
): { client: ClientProfile; changedSections: SyncSectionKey[] } {
  const now = new Date().toISOString();
  const changedSections: SyncSectionKey[] = [];
  const nextSections: Partial<Record<SyncSectionKey, string>> = {
    ...(prev.syncMeta?.sections ?? {}),
    ...(next.syncMeta?.sections ?? {}),
  };

  const check = (key: SyncSectionKey, a: unknown, b: unknown) => {
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      changedSections.push(key);
      nextSections[key] = now;
    }
  };

  check('identity', pickIdentitySlice(prev), pickIdentitySlice(next));
  check('avatar', prev.avatarUrl ?? null, next.avatarUrl ?? null);
  check(
    'fitCheck',
    { fitCheck: prev.fitCheck, history: prev.fitCheckHistory },
    { fitCheck: next.fitCheck, history: next.fitCheckHistory }
  );
  check('measurements', prev.measurements, next.measurements);
  check('routines', prev.routines, next.routines);
  check('workoutSessions', prev.workoutSessions, next.workoutSessions);
  check('scheduledWorkouts', prev.scheduledWorkouts, next.scheduledWorkouts);
  check('activeWorkout', prev.activeWorkout, next.activeWorkout);
  check('customExercises', prev.customExercises, next.customExercises);
  check(
    'nutritionTargets',
    pickNutritionTargetsSlice(prev),
    pickNutritionTargetsSlice(next)
  );
  check('dailyLogs', prev.nutrition.dailyLogs, next.nutrition.dailyLogs);
  check(
    'wellnessHistory',
    prev.nutrition.energySafety.wellnessHistory,
    next.nutrition.energySafety.wellnessHistory
  );
  check('sweatChecks', prev.nutrition.sweatChecks, next.nutrition.sweatChecks);

  const prevDeleted = prev.syncMeta?.deletedIds;
  const nextDeleted: ClientSyncDeletedIds = {
    ...(prevDeleted ?? {}),
  };

  const appendDeleted = (
    key: keyof ClientSyncDeletedIds,
    removed: string[],
    activeIds: string[]
  ) => {
    if (removed.length === 0 && !nextDeleted[key]) return;
    const activeSet = new Set(activeIds);
    const merged = Array.from(
      new Set([...(nextDeleted[key] ?? []), ...removed])
    ).filter((id) => !activeSet.has(id));
    if (merged.length > 0) {
      nextDeleted[key] = merged.slice(-MAX_TOMBSTONES);
    } else {
      delete nextDeleted[key];
    }
  };

  appendDeleted(
    'measurements',
    collectRemovedIds(
      prev.measurements.map((m) => m.id),
      next.measurements.map((m) => m.id)
    ),
    next.measurements.map((m) => m.id)
  );
  appendDeleted(
    'fitCheckHistory',
    collectRemovedIds(
      prev.fitCheckHistory.map((f) => f.id),
      next.fitCheckHistory.map((f) => f.id)
    ),
    next.fitCheckHistory.map((f) => f.id)
  );
  appendDeleted(
    'workoutSessions',
    collectRemovedIds(
      prev.workoutSessions.map((s) => s.id),
      next.workoutSessions.map((s) => s.id)
    ),
    next.workoutSessions.map((s) => s.id)
  );
  appendDeleted(
    'scheduledWorkouts',
    collectRemovedIds(
      prev.scheduledWorkouts.map((sw) => sw.id),
      next.scheduledWorkouts.map((sw) => sw.id)
    ),
    next.scheduledWorkouts.map((sw) => sw.id)
  );
  appendDeleted(
    'wellnessHistory',
    collectRemovedIds(
      prev.nutrition.energySafety.wellnessHistory.map((w) => w.id),
      next.nutrition.energySafety.wellnessHistory.map((w) => w.id)
    ),
    next.nutrition.energySafety.wellnessHistory.map((w) => w.id)
  );
  appendDeleted(
    'sweatChecks',
    collectRemovedIds(
      prev.nutrition.sweatChecks.map((s) => s.id),
      next.nutrition.sweatChecks.map((s) => s.id)
    ),
    next.nutrition.sweatChecks.map((s) => s.id)
  );
  appendDeleted(
    'foodEntries',
    collectRemovedIds(
      collectDailyEntryIds(prev.nutrition.dailyLogs, 'entries'),
      collectDailyEntryIds(next.nutrition.dailyLogs, 'entries')
    ),
    collectDailyEntryIds(next.nutrition.dailyLogs, 'entries')
  );
  appendDeleted(
    'waterEntries',
    collectRemovedIds(
      collectDailyEntryIds(prev.nutrition.dailyLogs, 'waterEntries'),
      collectDailyEntryIds(next.nutrition.dailyLogs, 'waterEntries')
    ),
    collectDailyEntryIds(next.nutrition.dailyLogs, 'waterEntries')
  );

  if (changedSections.length === 0) {
    return { client: next, changedSections: [] };
  }

  const syncMeta: ClientSyncMeta = {
    updatedAt: now,
    sections: nextSections,
    ...(Object.keys(nextDeleted).length > 0 ? { deletedIds: nextDeleted } : {}),
  };

  return {
    client: {
      ...next,
      syncMeta,
    },
    changedSections,
  };
}

/**
 * Intelligent per-section merge between a local ClientProfile and a remote Firestore ClientProfile.
 * Preserves concurrent Operator (PC) and Client (Smartphone) edits with zero cross-section overwrites.
 */
export function mergeClientProfiles(
  local: ClientProfile,
  remote: ClientProfile,
  dirtyLocalSections?: ReadonlySet<SyncSectionKey>
): ClientProfile {
  const pickLocal = (section: SyncSectionKey): boolean => {
    if (dirtyLocalSections?.has(section)) return true;
    const localTime = getSectionTime(local, section);
    const remoteTime = getSectionTime(remote, section);
    return compareIso(localTime, remoteTime) >= 0;
  };

  const deletedIds = mergeDeletedIds(local.syncMeta?.deletedIds, remote.syncMeta?.deletedIds);
  const deletedMeasurements = new Set(deletedIds?.measurements ?? []);
  const deletedFitCheck = new Set(deletedIds?.fitCheckHistory ?? []);
  const deletedSessions = new Set(deletedIds?.workoutSessions ?? []);
  const deletedScheduledWorkouts = new Set(deletedIds?.scheduledWorkouts ?? []);
  const deletedWellness = new Set(deletedIds?.wellnessHistory ?? []);
  const deletedSweat = new Set(deletedIds?.sweatChecks ?? []);
  const deletedFood = new Set(deletedIds?.foodEntries ?? []);
  const deletedWater = new Set(deletedIds?.waterEntries ?? []);

  // 1. Identity & Avatar
  const identitySource = pickLocal('identity') ? local : remote;
  const identityFallback = identitySource === local ? remote : local;
  const avatarSource = pickLocal('avatar') ? local : remote;

  // 2. FitCheck History (union by ID minus tombstones)
  const fcMap = new Map<string, FitCheckHistoryEntry>();
  for (const item of [...remote.fitCheckHistory, ...local.fitCheckHistory]) {
    if (!item?.id || deletedFitCheck.has(item.id)) continue;
    const existing = fcMap.get(item.id);
    if (!existing || compareIso(item.savedAt, existing.savedAt) > 0) {
      fcMap.set(item.id, item);
    }
  }
  const mergedFitCheckHistory = Array.from(fcMap.values()).sort((a, b) =>
    compareIso(b.savedAt, a.savedAt)
  );
  const fitCheckSource = pickLocal('fitCheck') ? local : remote;

  // 3. Measurements (union by ID minus tombstones -> preserves BOTH Operator assessments & Client weigh-ins)
  const measMap = new Map<string, MeasurementRecord>();
  for (const item of [...remote.measurements, ...local.measurements]) {
    if (!item?.id || deletedMeasurements.has(item.id)) continue;
    const existing = measMap.get(item.id);
    if (!existing) {
      measMap.set(item.id, item);
    } else {
      const itemTs = item.updatedAt ?? item.createdAt ?? '';
      const existingTs = existing.updatedAt ?? existing.createdAt ?? '';
      if (compareIso(itemTs, existingTs) >= 0) {
        measMap.set(item.id, item);
      }
    }
  }
  const mergedMeasurements = Array.from(measMap.values()).sort((a, b) => {
    const byDate = compareIso(b.date, a.date);
    if (byDate !== 0) return byDate;
    return compareIso(b.createdAt, a.createdAt);
  });

  // 4. Training: routines (Operator-led), workoutSessions (union), activeWorkout (Client-led)
  const routines = pickLocal('routines') ? local.routines : remote.routines;
  const sessionMap = new Map<string, WorkoutSessionRecord>();
  for (const item of [...remote.workoutSessions, ...local.workoutSessions]) {
    if (!item?.id || deletedSessions.has(item.id)) continue;
    if (!sessionMap.has(item.id)) {
      sessionMap.set(item.id, item);
    }
  }
  const mergedWorkoutSessions = Array.from(sessionMap.values()).sort((a, b) =>
    compareIso(b.finishedAt, a.finishedAt)
  );
  const preferLocalSchedule = pickLocal('scheduledWorkouts');
  const scheduleOrder = preferLocalSchedule
    ? [...remote.scheduledWorkouts, ...local.scheduledWorkouts]
    : [...local.scheduledWorkouts, ...remote.scheduledWorkouts];
  const scheduledMap = new Map<string, ScheduledWorkout>();
  for (const item of scheduleOrder) {
    if (!item?.id || deletedScheduledWorkouts.has(item.id)) continue;
    const existing = scheduledMap.get(item.id);
    if (!existing) {
      scheduledMap.set(item.id, item);
    } else if (item.completed && !existing.completed) {
      scheduledMap.set(item.id, item);
    } else if (
      item.completed === existing.completed &&
      compareIso(item.completedAt ?? '', existing.completedAt ?? '') >= 0
    ) {
      scheduledMap.set(item.id, item);
    }
  }
  const mergedScheduledWorkouts = Array.from(scheduledMap.values()).sort((a, b) =>
    compareIso(a.date, b.date)
  );
  const activeWorkout = pickLocal('activeWorkout')
    ? local.activeWorkout
    : remote.activeWorkout;

  const mergedCustomExercises = deduplicateExerciseCatalog([
    ...remote.customExercises,
    ...local.customExercises,
  ]);

  // 5. Nutrition Targets & Guides (Operator-led section)
  const targetsSource = pickLocal('nutritionTargets') ? local : remote;

  // 6. Daily Logs (union by date & entry/water ID minus tombstones -> zero diary loss)
  const allLogDates = new Set<string>([
    ...Object.keys(remote.nutrition.dailyLogs),
    ...Object.keys(local.nutrition.dailyLogs),
  ]);
  const mergedDailyLogs: Record<string, DailyNutritionLog> = {};
  for (const dateKey of allLogDates) {
    const rLog = remote.nutrition.dailyLogs[dateKey];
    const lLog = local.nutrition.dailyLogs[dateKey];
    const entryMap = new Map<string, DailyNutritionLog['entries'][number]>();
    for (const e of [...(rLog?.entries ?? []), ...(lLog?.entries ?? [])]) {
      if (!e?.id || deletedFood.has(e.id)) continue;
      entryMap.set(e.id, e);
    }
    const waterMap = new Map<string, DailyNutritionLog['waterEntries'][number]>();
    for (const w of [...(rLog?.waterEntries ?? []), ...(lLog?.waterEntries ?? [])]) {
      if (!w?.id || deletedWater.has(w.id)) continue;
      waterMap.set(w.id, w);
    }
    const entries = Array.from(entryMap.values());
    const waterEntries = Array.from(waterMap.values());
    if (entries.length > 0 || waterEntries.length > 0) {
      mergedDailyLogs[dateKey] = {
        date: dateKey,
        entries,
        waterEntries,
      };
    }
  }

  // 7. Daily Wellness History (union by date, latest createdAt per date wins, minus tombstones)
  const wellnessByDate = new Map<string, WeeklyWellnessEntry>();
  for (const w of [
    ...remote.nutrition.energySafety.wellnessHistory,
    ...local.nutrition.energySafety.wellnessHistory,
  ]) {
    if (!w?.id || deletedWellness.has(w.id)) continue;
    const existing = wellnessByDate.get(w.date);
    if (!existing || compareIso(w.createdAt, existing.createdAt) >= 0) {
      wellnessByDate.set(w.date, w);
    }
  }
  const mergedWellnessHistory = Array.from(wellnessByDate.values()).sort((a, b) =>
    compareIso(b.date, a.date)
  );

  // 8. Sweat Checks (union by ID minus tombstones)
  const sweatMap = new Map<string, ClientNutritionState['sweatChecks'][number]>();
  for (const s of [...remote.nutrition.sweatChecks, ...local.nutrition.sweatChecks]) {
    if (!s?.id || deletedSweat.has(s.id)) continue;
    sweatMap.set(s.id, s);
  }
  const mergedSweatChecks = Array.from(sweatMap.values()).sort((a, b) =>
    compareIso(b.date, a.date)
  );

  // Combine section timestamps (keep max timestamp per section)
  const allSectionKeys: SyncSectionKey[] = [
    'identity',
    'avatar',
    'fitCheck',
    'measurements',
    'routines',
    'workoutSessions',
    'scheduledWorkouts',
    'activeWorkout',
    'customExercises',
    'nutritionTargets',
    'dailyLogs',
    'wellnessHistory',
    'sweatChecks',
  ];
  const mergedSections: Partial<Record<SyncSectionKey, string>> = {};
  let maxUpdatedAt = local.syncMeta?.updatedAt ?? remote.syncMeta?.updatedAt ?? new Date().toISOString();
  for (const key of allSectionKeys) {
    const lt = local.syncMeta?.sections?.[key];
    const rt = remote.syncMeta?.sections?.[key];
    const best = lt && rt ? (compareIso(lt, rt) >= 0 ? lt : rt) : lt ?? rt;
    if (best) {
      mergedSections[key] = best;
      if (compareIso(best, maxUpdatedAt) > 0) maxUpdatedAt = best;
    }
  }

  const resolvedInviteCode = isValidClientCode(identitySource.inviteCode)
    ? normalizeClientCode(identitySource.inviteCode)
    : isValidClientCode(identityFallback.inviteCode)
    ? normalizeClientCode(identityFallback.inviteCode)
    : generateClientCode();

  const resolvedOperatorId =
    identitySource.operatorId ?? identityFallback.operatorId;
  const resolvedIsPersonalProfile = Boolean(
    identitySource.isOperatorPersonalProfile || identityFallback.isOperatorPersonalProfile
  );
  const resolvedPinPromptCompleted =
    identitySource.pinPromptCompleted ?? identityFallback.pinPromptCompleted;
  const resolvedPrivatePassword =
    identitySource.privatePassword ?? identityFallback.privatePassword;

  return {
    id: local.id,
    ...(resolvedOperatorId ? { operatorId: resolvedOperatorId } : {}),
    ...(resolvedIsPersonalProfile ? { isOperatorPersonalProfile: true } : {}),
    firstName: identitySource.firstName,
    lastName: identitySource.lastName,
    inviteCode: resolvedInviteCode,
    ...(resolvedPrivatePassword ? { privatePassword: resolvedPrivatePassword } : {}),
    ...(identitySource.pinHash && identitySource.pinSalt
      ? {
          pinHash: identitySource.pinHash,
          pinSalt: identitySource.pinSalt,
        }
      : {}),
    ...(typeof resolvedPinPromptCompleted === 'boolean'
      ? { pinPromptCompleted: resolvedPinPromptCompleted }
      : {}),
    ...(avatarSource.avatarUrl ? { avatarUrl: avatarSource.avatarUrl } : {}),
    ...(identitySource.birthDate ? { birthDate: identitySource.birthDate } : {}),
    createdAt:
      compareIso(local.createdAt, remote.createdAt) <= 0
        ? local.createdAt
        : remote.createdAt,
    onboardingCompleted:
      identitySource.onboardingCompleted || identityFallback.onboardingCompleted,
    defaults: identitySource.defaults,
    fitCheck: fitCheckSource.fitCheck,
    fitCheckHistory: mergedFitCheckHistory,
    measurements: mergedMeasurements,
    routines,
    workoutSessions: mergedWorkoutSessions,
    scheduledWorkouts: mergedScheduledWorkouts,
    customExercises: mergedCustomExercises,
    activeWorkout,
    nutrition: {
      targetConfig: targetsSource.nutrition.targetConfig,
      customFoods: targetsSource.nutrition.customFoods,
      dailyLogs: mergedDailyLogs,
      sweatChecks: mergedSweatChecks,
      energySafety: {
        config: targetsSource.nutrition.energySafety.config,
        tdeeHistory: targetsSource.nutrition.energySafety.tdeeHistory,
        wellnessHistory: mergedWellnessHistory,
      },
      mealPlanGuides: targetsSource.nutrition.mealPlanGuides,
      energyExpenditureCompleted: targetsSource.nutrition.energyExpenditureCompleted,
      energyExpenditureUpdatedAt: targetsSource.nutrition.energyExpenditureUpdatedAt,
      sportSessions: targetsSource.nutrition.sportSessions,
    },
    syncMeta: {
      updatedAt: maxUpdatedAt,
      ...(Object.keys(mergedSections).length > 0 ? { sections: mergedSections } : {}),
      ...(deletedIds ? { deletedIds } : {}),
    },
  };
}

/**
 * Returns true if `candidate` differs from `base` in any persisted domain section
 * or tombstone set (ignoring purely incidental `syncMeta.updatedAt` differences).
 */
export function hasClientDataDiff(
  base: ClientProfile,
  candidate: ClientProfile
): boolean {
  const serializeDomain = (c: ClientProfile) =>
    JSON.stringify(
      stripUndefined({
        identity: pickIdentitySlice(c),
        avatar: c.avatarUrl ?? null,
        fitCheck: c.fitCheck,
        fitCheckHistory: c.fitCheckHistory,
        measurements: c.measurements,
        routines: c.routines,
        workoutSessions: c.workoutSessions,
        scheduledWorkouts: c.scheduledWorkouts,
        activeWorkout: c.activeWorkout,
        customExercises: c.customExercises,
        nutritionTargets: pickNutritionTargetsSlice(c),
        dailyLogs: c.nutrition.dailyLogs,
        wellnessHistory: c.nutrition.energySafety.wellnessHistory,
        sweatChecks: c.nutrition.sweatChecks,
        deletedIds: c.syncMeta?.deletedIds ?? null,
      })
    );
  return serializeDomain(base) !== serializeDomain(candidate);
}

// ============================================================================
// Centralized Cloud Sync Engine (Debounced ~500ms + Offline Queue + onSnapshot)
// ============================================================================

type StatusListener = (status: SyncStatus) => void;

class CloudSyncService {
  private status: SyncStatus =
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'syncing';
  private statusListeners = new Set<StatusListener>();

  private remoteClientCache = new Map<string, ClientProfile>();
  private dirtySectionsByClient = new Map<string, Set<SyncSectionKey>>();
  private pendingClientWrites = new Map<string, ClientProfile>();
  private clientTimers = new Map<string, number>();
  private retryClientWrites = new Map<string, ClientProfile>();
  private reconcilingClients = new Map<string, ClientProfile>();
  private retryOperatorWrites = new Map<string, OperatorProfile>();
  private inFlightWrites = 0;

  private pendingCatalogWrite: SharedCatalogDocument | null = null;
  private retryCatalogWrite: SharedCatalogDocument | null = null;
  private catalogTimer: number | null = null;
  private hasNetworkError = false;
  private hasConfirmedCloudConnection = false;
  private isFlushingRetries = false;

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        this.hasNetworkError = false;
        this.updateStatus();
        void this.flushRetryQueue();
      });
      window.addEventListener('offline', () => {
        this.hasConfirmedCloudConnection = false;
        this.updateStatus();
      });
    }
  }

  getStatus(): SyncStatus {
    return this.status;
  }

  subscribeSyncStatus(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    listener(this.status);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  private setStatus(next: SyncStatus) {
    if (this.status === next) return;
    this.status = next;
    for (const listener of this.statusListeners) {
      listener(next);
    }
  }

  private markCloudConnected() {
    this.hasConfirmedCloudConnection = true;
    this.hasNetworkError = false;
    this.updateStatus();
    const hasRetries =
      this.retryOperatorWrites.size > 0 ||
      this.retryClientWrites.size > 0 ||
      this.retryCatalogWrite !== null;
    if (hasRetries && !this.isFlushingRetries) {
      void this.flushRetryQueue();
    }
  }

  private updateStatus() {
    const isBrowserOffline = typeof navigator !== 'undefined' && !navigator.onLine;
    if (isBrowserOffline || this.hasNetworkError) {
      this.setStatus('offline');
      return;
    }
    const hasPending =
      !this.hasConfirmedCloudConnection ||
      this.inFlightWrites > 0 ||
      this.pendingClientWrites.size > 0 ||
      this.pendingCatalogWrite !== null;
    this.setStatus(hasPending ? 'syncing' : 'synced');
  }

  private markDirtySections(clientId: string, sections: SyncSectionKey[]) {
    if (sections.length === 0) return;
    let set = this.dirtySectionsByClient.get(clientId);
    if (!set) {
      set = new Set<SyncSectionKey>();
      this.dirtySectionsByClient.set(clientId, set);
    }
    for (const s of sections) set.add(s);
  }

  getDirtySections(clientId: string): ReadonlySet<SyncSectionKey> | undefined {
    return this.dirtySectionsByClient.get(clientId);
  }

  getPendingClient(clientId: string): ClientProfile | undefined {
    return (
      this.pendingClientWrites.get(clientId) ??
      this.retryClientWrites.get(clientId) ??
      this.reconcilingClients.get(clientId)
    );
  }

  /**
   * Schedules a debounced (~500 ms) Firestore write for a client profile.
   * LocalStorage is already updated instantaneously by caller.
   */
  scheduleClientSync(client: ClientProfile, changedSections: SyncSectionKey[] = []) {
    this.markDirtySections(client.id, changedSections);
    this.pendingClientWrites.set(client.id, client);

    const existingTimer = this.clientTimers.get(client.id);
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
    }

    this.updateStatus();

    const timer = window.setTimeout(() => {
      this.clientTimers.delete(client.id);
      const latest = this.pendingClientWrites.get(client.id);
      if (latest) {
        this.pendingClientWrites.delete(client.id);
        void this.writeClientToFirestore(latest);
      }
    }, SYNC_DEBOUNCE_MS);

    this.clientTimers.set(client.id, timer);
  }

  /**
   * Immediately writes a client profile to Firestore (used for registration, pairing, onboarding, migration).
   */
  async syncClientImmediate(
    client: ClientProfile,
    changedSections: SyncSectionKey[] = []
  ): Promise<boolean> {
    this.markDirtySections(client.id, changedSections);
    const existingTimer = this.clientTimers.get(client.id);
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
      this.clientTimers.delete(client.id);
    }
    this.pendingClientWrites.delete(client.id);
    return this.writeClientToFirestore(client);
  }

  private async writeClientToFirestore(client: ClientProfile): Promise<boolean> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.retryClientWrites.set(client.id, client);
      this.updateStatus();
      return false;
    }

    const remoteCached = this.remoteClientCache.get(client.id);
    const dirty = this.dirtySectionsByClient.get(client.id);
    const mergedPayload = remoteCached
      ? mergeClientProfiles(client, remoteCached, dirty)
      : client;

    this.inFlightWrites += 1;
    this.hasNetworkError = false;
    this.updateStatus();

    try {
      await setDoc(
        doc(db, CLIENTS_COLLECTION, client.id),
        stripUndefined({
          ...mergedPayload,
          fullName: getClientFullName(mergedPayload),
        })
      );
      this.remoteClientCache.set(client.id, mergedPayload);
      this.retryClientWrites.delete(client.id);
      // Clear dirty sections only if no newer local write was queued while this one was in flight
      if (!this.pendingClientWrites.has(client.id)) {
        this.dirtySectionsByClient.delete(client.id);
      }
      this.markCloudConnected();
      return true;
    } catch (error) {
      console.warn('[Kinevalis CloudSync] Client write deferred to local cache:', error);
      this.retryClientWrites.set(client.id, client);
      this.hasNetworkError = true;
      return false;
    } finally {
      this.inFlightWrites = Math.max(0, this.inFlightWrites - 1);
      this.updateStatus();
    }
  }

  async deleteClientFromCloud(clientId: string): Promise<void> {
    const existingTimer = this.clientTimers.get(clientId);
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
      this.clientTimers.delete(clientId);
    }
    this.pendingClientWrites.delete(clientId);
    this.retryClientWrites.delete(clientId);
    this.dirtySectionsByClient.delete(clientId);
    this.remoteClientCache.delete(clientId);

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.updateStatus();
      return;
    }

    this.inFlightWrites += 1;
    this.updateStatus();
    try {
      await deleteDoc(doc(db, CLIENTS_COLLECTION, clientId));
      this.markCloudConnected();
    } catch (error) {
      console.warn('[Kinevalis CloudSync] Client delete failed:', error);
      this.hasNetworkError = true;
    } finally {
      this.inFlightWrites = Math.max(0, this.inFlightWrites - 1);
      this.updateStatus();
    }
  }

  /**
   * Schedules a debounced (~500 ms) sync of shared_catalog/exercises.
   */
  scheduleSharedCatalogSync(catalog: {
    customExercises: ExerciseCatalogItem[];
    exerciseImages: ExerciseImageMap;
  }) {
    const payload: SharedCatalogDocument = {
      customExercises: deduplicateExerciseCatalog(
        sanitizeCustomExerciseList(catalog.customExercises)
      ),
      exerciseImages: sanitizeExerciseImageMap(catalog.exerciseImages),
      updatedAt: new Date().toISOString(),
    };
    this.pendingCatalogWrite = payload;

    if (this.catalogTimer !== null) {
      window.clearTimeout(this.catalogTimer);
    }

    this.updateStatus();

    this.catalogTimer = window.setTimeout(() => {
      this.catalogTimer = null;
      const latest = this.pendingCatalogWrite;
      if (latest) {
        this.pendingCatalogWrite = null;
        void this.writeSharedCatalogToFirestore(latest);
      }
    }, SYNC_DEBOUNCE_MS);
  }

  /**
   * Immediately merges local shared catalog entries with Firestore `shared_catalog/exercises`
   * without overwriting any existing remote exercises or exercise photos.
   */
  async syncSharedCatalogImmediate(catalog: {
    customExercises: ExerciseCatalogItem[];
    exerciseImages: ExerciseImageMap;
  }): Promise<boolean> {
    const localCustom = deduplicateExerciseCatalog(
      sanitizeCustomExerciseList(catalog.customExercises)
    );
    const localImages = sanitizeExerciseImageMap(catalog.exerciseImages);

    if (this.catalogTimer !== null) {
      window.clearTimeout(this.catalogTimer);
      this.catalogTimer = null;
    }
    this.pendingCatalogWrite = null;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.retryCatalogWrite = {
        customExercises: localCustom,
        exerciseImages: localImages,
        updatedAt: new Date().toISOString(),
      };
      this.updateStatus();
      return false;
    }

    try {
      const docRef = doc(db, SHARED_CATALOG_COLLECTION, SHARED_EXERCISES_DOC);
      const snap = await getDoc(docRef);
      this.markCloudConnected();

      if (!snap.exists()) {
        if (localCustom.length === 0 && Object.keys(localImages).length === 0) {
          return true;
        }
        return this.writeSharedCatalogToFirestore({
          customExercises: localCustom,
          exerciseImages: localImages,
          updatedAt: new Date().toISOString(),
        });
      }

      const remoteData = snap.data() as Partial<SharedCatalogDocument>;
      const remoteCustom = deduplicateExerciseCatalog(
        sanitizeCustomExerciseList(remoteData.customExercises)
      );
      const remoteImages = sanitizeExerciseImageMap(remoteData.exerciseImages);

      const mergedCustom = deduplicateExerciseCatalog([...remoteCustom, ...localCustom]);
      // Keep remote images authoritative on key collisions, adding local-only images
      const mergedImages: ExerciseImageMap = {
        ...localImages,
        ...remoteImages,
      };

      const hasNewCustom = mergedCustom.length > remoteCustom.length;
      const hasNewImage = Object.keys(mergedImages).length > Object.keys(remoteImages).length;
      if (!hasNewCustom && !hasNewImage) {
        return true;
      }

      return this.writeSharedCatalogToFirestore({
        customExercises: mergedCustom,
        exerciseImages: mergedImages,
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.warn('[Kinevalis CloudSync] Shared catalog reconcile failed:', error);
      this.retryCatalogWrite = {
        customExercises: localCustom,
        exerciseImages: localImages,
        updatedAt: new Date().toISOString(),
      };
      this.hasNetworkError = true;
      this.updateStatus();
      return false;
    }
  }

  private async writeSharedCatalogToFirestore(
    catalog: SharedCatalogDocument
  ): Promise<boolean> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.retryCatalogWrite = catalog;
      this.updateStatus();
      return false;
    }

    this.inFlightWrites += 1;
    this.hasNetworkError = false;
    this.updateStatus();

    try {
      await setDoc(
        doc(db, SHARED_CATALOG_COLLECTION, SHARED_EXERCISES_DOC),
        stripUndefined(catalog),
        { merge: true }
      );
      this.retryCatalogWrite = null;
      this.markCloudConnected();
      return true;
    } catch (error) {
      console.warn('[Kinevalis CloudSync] Shared catalog write deferred:', error);
      this.retryCatalogWrite = catalog;
      this.hasNetworkError = true;
      return false;
    } finally {
      this.inFlightWrites = Math.max(0, this.inFlightWrites - 1);
      this.updateStatus();
    }
  }

  private async flushRetryQueue(): Promise<void> {
    if (this.isFlushingRetries) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    this.isFlushingRetries = true;
    try {
      const operatorsToRetry = Array.from(this.retryOperatorWrites.values());
      for (const operator of operatorsToRetry) {
        await this.saveOperatorImmediate(operator);
      }
      const clientsToRetry = Array.from(this.retryClientWrites.values());
      for (const client of clientsToRetry) {
        await this.writeClientToFirestore(client);
      }
      if (this.retryCatalogWrite) {
        const catalog = this.retryCatalogWrite;
        await this.writeSharedCatalogToFirestore(catalog);
      }
    } finally {
      this.isFlushingRetries = false;
    }
  }

  // ============================================================================
  // Operator Profiles (`operators/{operatorId}` + `KVO-XXXXXX` lookup)
  // ============================================================================

  async saveOperatorImmediate(operator: OperatorProfile): Promise<boolean> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.retryOperatorWrites.set(operator.id, operator);
      this.updateStatus();
      return false;
    }

    this.inFlightWrites += 1;
    this.hasNetworkError = false;
    this.updateStatus();

    try {
      await setDoc(
        doc(db, OPERATORS_COLLECTION, operator.id),
        stripUndefined({
          ...operator,
          fullName: getOperatorFullName(operator),
        }),
        { merge: true }
      );
      this.retryOperatorWrites.delete(operator.id);
      this.markCloudConnected();
      return true;
    } catch (error) {
      console.warn('[Kinevalis CloudSync] Operator write deferred:', error);
      this.retryOperatorWrites.set(operator.id, operator);
      this.hasNetworkError = true;
      return false;
    } finally {
      this.inFlightWrites = Math.max(0, this.inFlightWrites - 1);
      this.updateStatus();
    }
  }

  /**
   * Reconciles a pre-existing local Operator profile with `operators/{operatorId}` on first load.
   * Uploads if absent in Firestore; preserves remote cloud profile if already present.
   */
  async reconcileLocalOperatorWithCloud(
    localOperator: OperatorProfile
  ): Promise<OperatorProfile> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.retryOperatorWrites.set(localOperator.id, localOperator);
      this.updateStatus();
      return localOperator;
    }
    try {
      const snap = await getDoc(doc(db, OPERATORS_COLLECTION, localOperator.id));
      this.markCloudConnected();
      if (!snap.exists()) {
        await this.saveOperatorImmediate(localOperator);
        return localOperator;
      }
      const remoteOp = sanitizeOperator({
        id: snap.id,
        ...(snap.data() as Record<string, unknown>),
      });
      if (!remoteOp) {
        await this.saveOperatorImmediate(localOperator);
        return localOperator;
      }
      const mergedQualification = remoteOp.qualification ?? localOperator.qualification;
      const mergedPersonalClientId =
        remoteOp.personalClientId ?? localOperator.personalClientId;
      const mergedPrivatePassword =
        remoteOp.privatePassword ?? localOperator.privatePassword;
      const needsCloudUpdate =
        mergedQualification !== remoteOp.qualification ||
        mergedPersonalClientId !== remoteOp.personalClientId ||
        mergedPrivatePassword !== remoteOp.privatePassword;

      if (needsCloudUpdate) {
        const merged: OperatorProfile = {
          ...remoteOp,
          ...(mergedPrivatePassword ? { privatePassword: mergedPrivatePassword } : {}),
          ...(mergedQualification ? { qualification: mergedQualification } : {}),
          ...(mergedPersonalClientId ? { personalClientId: mergedPersonalClientId } : {}),
          updatedAt: new Date().toISOString(),
        };
        await this.saveOperatorImmediate(merged);
        return merged;
      }
      return remoteOp;
    } catch (error) {
      console.warn('[Kinevalis CloudSync] Operator reconcile failed:', error);
      this.hasNetworkError = true;
      this.updateStatus();
      return localOperator;
    }
  }

  async findOperatorByCode(rawCode: string): Promise<{
    operator: OperatorProfile | null;
    offline: boolean;
  }> {
    const normalized = normalizeOperatorCode(rawCode);
    if (!isValidOperatorCode(normalized)) {
      return { operator: null, offline: false };
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { operator: null, offline: true };
    }
    try {
      const q = query(
        collection(db, OPERATORS_COLLECTION),
        where('operatorCode', '==', normalized),
        limit(1)
      );
      const snap = await getDocs(q);
      this.markCloudConnected();
      if (snap.empty) {
        return { operator: null, offline: false };
      }
      const docSnap = snap.docs[0];
      const sanitized = sanitizeOperator({
        id: docSnap.id,
        ...(docSnap.data() as Record<string, unknown>),
      });
      return { operator: sanitized, offline: false };
    } catch (error) {
      console.warn('[Kinevalis CloudSync] Operator lookup failed:', error);
      this.hasNetworkError = true;
      this.updateStatus();
      return { operator: null, offline: true };
    }
  }

  async generateUniqueCloudOperatorCode(localCodes: Iterable<string>): Promise<string> {
    const used = new Set<string>();
    for (const code of localCodes) {
      if (code) used.add(normalizeOperatorCode(code));
    }

    for (let attempt = 0; attempt < 8; attempt++) {
      const candidate = generateOperatorCode(used);
      used.add(candidate);
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return candidate;
      }
      const lookup = await this.findOperatorByCode(candidate);
      if (lookup.offline || !lookup.operator) {
        return candidate;
      }
    }

    return generateOperatorCode(used);
  }

  subscribeSingleOperator(
    operatorId: string,
    onOperatorSnapshot: (operator: OperatorProfile, fromCache: boolean) => void,
    onDocumentMissing?: () => void
  ): Unsubscribe {
    const docRef = doc(db, OPERATORS_COLLECTION, operatorId);
    return onSnapshot(
      docRef,
      { includeMetadataChanges: true },
      (docSnap) => {
        const fromCache = docSnap.metadata.fromCache;
        if (!fromCache) {
          this.markCloudConnected();
        }
        if (!docSnap.exists()) {
          if (!fromCache) {
            onDocumentMissing?.();
          }
          return;
        }
        const sanitized = sanitizeOperator({
          id: docSnap.id,
          ...(docSnap.data() as Record<string, unknown>),
        });
        if (sanitized) {
          onOperatorSnapshot(sanitized, fromCache);
        }
      },
      (error) => {
        console.warn('[Kinevalis CloudSync] Operator listener error:', error);
        this.hasNetworkError = true;
        this.updateStatus();
      }
    );
  }

  // ============================================================================
  // Role-Isolated Client Subscriptions (Multi-Operator + Single-Client)
  // ============================================================================

  /**
   * OPERATOR VIEW ONLY: Real-time onSnapshot listener STRICTLY filtered by `operatorId`.
   * Each Operator sees and manages exclusively their own clients.
   */
  subscribeOperatorClients(
    operatorId: string,
    onClientsSnapshot: (
      clients: ClientProfile[],
      remoteIds: Set<string>,
      fromCache: boolean
    ) => void
  ): Unsubscribe {
    const q = query(
      collection(db, CLIENTS_COLLECTION),
      where('operatorId', '==', operatorId)
    );
    return onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snapshot) => {
        const fromCache = snapshot.metadata.fromCache;
        if (!fromCache) {
          this.markCloudConnected();
        }
        const remoteList: ClientProfile[] = [];
        const remoteIds = new Set<string>();

        snapshot.forEach((docSnap) => {
          const rawData = docSnap.data() as Record<string, unknown>;
          const rawInvite = typeof rawData.inviteCode === 'string' ? rawData.inviteCode : '';
          const needsCodeUpgrade = !isValidClientCode(rawInvite);
          const sanitized = sanitizeClient({
            id: docSnap.id,
            ...rawData,
          });
          if (sanitized) {
            this.remoteClientCache.set(sanitized.id, sanitized);
            remoteIds.add(sanitized.id);

            if (needsCodeUpgrade && !fromCache) {
              // Persist upgraded KVC-XXXXXX code back to Firestore automatically
              void this.syncClientImmediate(sanitized, ['identity']);
            }

            const pending = this.getPendingClient(sanitized.id);
            const dirty = this.getDirtySections(sanitized.id);
            remoteList.push(
              pending ? mergeClientProfiles(pending, sanitized, dirty) : sanitized
            );
          }
        });

        onClientsSnapshot(remoteList, remoteIds, fromCache);
      },
      (error) => {
        console.warn('[Kinevalis CloudSync] Operator clients listener error:', error);
        this.hasNetworkError = true;
        this.updateStatus();
      }
    );
  }

  /**
   * CLIENT VIEW ONLY: Real-time onSnapshot listener strictly scoped to a SINGLE client document.
   * Never reads or lists other clients in the database.
   */
  subscribeSingleClient(
    clientId: string,
    onClientSnapshot: (client: ClientProfile, fromCache: boolean) => void,
    onDocumentMissing?: () => void
  ): Unsubscribe {
    const docRef = doc(db, CLIENTS_COLLECTION, clientId);
    return onSnapshot(
      docRef,
      { includeMetadataChanges: true },
      (docSnap) => {
        const fromCache = docSnap.metadata.fromCache;
        if (!fromCache) {
          this.markCloudConnected();
        }
        if (!docSnap.exists()) {
          if (!fromCache) {
            onDocumentMissing?.();
          }
          return;
        }
        const rawData = docSnap.data() as Record<string, unknown>;
        const rawInvite = typeof rawData.inviteCode === 'string' ? rawData.inviteCode : '';
        const needsCodeUpgrade = !isValidClientCode(rawInvite);
        const sanitized = sanitizeClient({
          id: docSnap.id,
          ...rawData,
        });
        if (sanitized) {
          this.remoteClientCache.set(sanitized.id, sanitized);
          if (needsCodeUpgrade && !fromCache) {
            void this.syncClientImmediate(sanitized, ['identity']);
          }
          const pending = this.getPendingClient(sanitized.id);
          const dirty = this.getDirtySections(sanitized.id);
          const merged = pending
            ? mergeClientProfiles(pending, sanitized, dirty)
            : sanitized;
          onClientSnapshot(merged, fromCache);
        }
      },
      (error) => {
        console.warn('[Kinevalis CloudSync] Single client listener error:', error);
        this.hasNetworkError = true;
        this.updateStatus();
      }
    );
  }

  /**
   * Real-time onSnapshot listener on `shared_catalog/exercises` (custom exercises + 240x240 photos).
   * Shared between Operator View and Client View.
   */
  subscribeSharedCatalog(
    onCatalogSnapshot: (
      catalog: SharedCatalogDocument | null,
      fromCache: boolean
    ) => void
  ): Unsubscribe {
    const docRef = doc(db, SHARED_CATALOG_COLLECTION, SHARED_EXERCISES_DOC);
    return onSnapshot(
      docRef,
      { includeMetadataChanges: true },
      (docSnap) => {
        const fromCache = docSnap.metadata.fromCache;
        if (!fromCache) {
          this.markCloudConnected();
        }
        if (!docSnap.exists()) {
          onCatalogSnapshot(null, fromCache);
          return;
        }
        const data = docSnap.data() as Partial<SharedCatalogDocument>;
        const sanitized: SharedCatalogDocument = {
          customExercises: deduplicateExerciseCatalog(
            sanitizeCustomExerciseList(data.customExercises)
          ),
          exerciseImages: sanitizeExerciseImageMap(data.exerciseImages),
          updatedAt:
            typeof data.updatedAt === 'string'
              ? data.updatedAt
              : new Date().toISOString(),
        };
        onCatalogSnapshot(sanitized, fromCache);
      },
      (error) => {
        console.warn('[Kinevalis CloudSync] Shared catalog listener error:', error);
        this.hasNetworkError = true;
        this.updateStatus();
      }
    );
  }

  /**
   * Privacy-preserving single-profile lookup by unique inviteCode (`KVC-XXXXXX`).
   * Queries ONLY `where('inviteCode', '==', normalizedCode)` with `limit(1)` so a new Smartphone
   * never fetches or exposes any other client profiles.
   */
  async findClientByInviteCode(rawCode: string): Promise<{
    client: ClientProfile | null;
    offline: boolean;
  }> {
    const normalized = normalizeClientCode(rawCode);
    if (!isValidClientCode(normalized)) {
      return { client: null, offline: false };
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { client: null, offline: true };
    }
    try {
      const q = query(
        collection(db, CLIENTS_COLLECTION),
        where('inviteCode', '==', normalized),
        limit(1)
      );
      const snap = await getDocs(q);
      this.markCloudConnected();
      if (snap.empty) {
        return { client: null, offline: false };
      }
      const docSnap = snap.docs[0];
      const sanitized = sanitizeClient({
        id: docSnap.id,
        ...(docSnap.data() as Record<string, unknown>),
      });
      if (sanitized) {
        this.remoteClientCache.set(sanitized.id, sanitized);
      }
      return { client: sanitized, offline: false };
    } catch (error) {
      console.warn('[Kinevalis CloudSync] Client lookup failed:', error);
      this.hasNetworkError = true;
      this.updateStatus();
      return { client: null, offline: true };
    }
  }

  /**
   * Alternative recovery login: searches both `operators` and `clients` collections in Firestore
   * by matching `privatePassword` and case-insensitive `fullName` (trim().toLowerCase()).
   */
  async findProfileByNameAndPassword(
    rawFullName: string,
    rawPassword: string
  ): Promise<
    | { kind: 'operator'; operator: OperatorProfile; offline: false }
    | { kind: 'client'; client: ClientProfile; offline: false }
    | { kind: 'none'; offline: boolean }
  > {
    const targetName = normalizeFullNameForMatch(rawFullName);
    const cleanPassword = rawPassword.trim();
    if (!targetName || cleanPassword.length < MIN_PRIVATE_PASSWORD_LENGTH) {
      return { kind: 'none', offline: false };
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { kind: 'none', offline: true };
    }

    const matchesName = (
      rawData: Record<string, unknown>,
      firstName: string,
      lastName: string
    ): boolean => {
      const combined = normalizeFullNameForMatch(`${firstName} ${lastName}`);
      if (combined === targetName) return true;
      if (typeof rawData.fullName === 'string') {
        if (normalizeFullNameForMatch(rawData.fullName) === targetName) {
          return true;
        }
      }
      return false;
    };

    try {
      const [opSnap, clientSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, OPERATORS_COLLECTION),
            where('privatePassword', '==', cleanPassword),
            limit(25)
          )
        ),
        getDocs(
          query(
            collection(db, CLIENTS_COLLECTION),
            where('privatePassword', '==', cleanPassword),
            limit(25)
          )
        ),
      ]);
      this.markCloudConnected();

      // 1. Prioritize Operator profiles (KVO-XXXXXX)
      for (const docSnap of opSnap.docs) {
        const rawData = docSnap.data() as Record<string, unknown>;
        const sanitized = sanitizeOperator({ id: docSnap.id, ...rawData });
        if (
          sanitized &&
          sanitized.privatePassword === cleanPassword &&
          matchesName(rawData, sanitized.firstName, sanitized.lastName)
        ) {
          return { kind: 'operator', operator: sanitized, offline: false };
        }
      }

      // 2. Search Client profiles (KVC-XXXXXX), preferring standard clients over Operator Personal Profiles
      let personalFallback: ClientProfile | null = null;
      for (const docSnap of clientSnap.docs) {
        const rawData = docSnap.data() as Record<string, unknown>;
        const sanitized = sanitizeClient({ id: docSnap.id, ...rawData });
        if (
          sanitized &&
          sanitized.privatePassword === cleanPassword &&
          matchesName(rawData, sanitized.firstName, sanitized.lastName)
        ) {
          if (sanitized.isOperatorPersonalProfile) {
            if (!personalFallback) personalFallback = sanitized;
            continue;
          }
          this.remoteClientCache.set(sanitized.id, sanitized);
          return { kind: 'client', client: sanitized, offline: false };
        }
      }

      if (personalFallback) {
        this.remoteClientCache.set(personalFallback.id, personalFallback);
        return { kind: 'client', client: personalFallback, offline: false };
      }

      return { kind: 'none', offline: false };
    } catch (error) {
      console.warn('[Kinevalis CloudSync] Name + Password lookup failed:', error);
      this.hasNetworkError = true;
      this.updateStatus();
      return { kind: 'none', offline: true };
    }
  }

  /**
   * Direct single-document fetch for a known client ID (e.g. Operator Personal Profile).
   */
  async getClientByIdFromCloud(clientId: string): Promise<{
    client: ClientProfile | null;
    offline: boolean;
  }> {
    if (!clientId.trim()) return { client: null, offline: false };
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { client: null, offline: true };
    }
    try {
      const snap = await getDoc(doc(db, CLIENTS_COLLECTION, clientId));
      this.markCloudConnected();
      if (!snap.exists()) {
        return { client: null, offline: false };
      }
      const sanitized = sanitizeClient({
        id: snap.id,
        ...(snap.data() as Record<string, unknown>),
      });
      if (sanitized) {
        this.remoteClientCache.set(sanitized.id, sanitized);
      }
      return { client: sanitized, offline: false };
    } catch (error) {
      console.warn('[Kinevalis CloudSync] Client getById failed:', error);
      this.hasNetworkError = true;
      this.updateStatus();
      return { client: null, offline: true };
    }
  }

  /**
   * Generates a unique `KVC-XXXXXX` code verifying against both local codes and Firestore (limit 1).
   * Falls back seamlessly to local uniqueness when offline.
   */
  async generateUniqueCloudInviteCode(localCodes: Iterable<string>): Promise<string> {
    const used = new Set<string>();
    for (const code of localCodes) {
      if (code) used.add(normalizeClientCode(code));
    }

    for (let attempt = 0; attempt < 8; attempt++) {
      const candidate = generateClientCode(used);
      used.add(candidate);
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return candidate;
      }
      const lookup = await this.findClientByInviteCode(candidate);
      if (lookup.offline || !lookup.client) {
        return candidate;
      }
    }

    return generateClientCode(used);
  }

  /**
   * Non-destructive reconciliation for a single local ClientProfile against Firestore `clients/{id}`.
   * - If absent in Firestore: uploads the local client.
   * - If already present in Firestore: merges per-section timestamps so newer cloud data is NEVER
   *   overwritten, and uploads only if local data adds newer sections or missing routines/records.
   */
  async reconcileLocalClientWithCloud(
    localClient: ClientProfile
  ): Promise<ClientProfile> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.retryClientWrites.set(localClient.id, localClient);
      this.updateStatus();
      return localClient;
    }

    this.reconcilingClients.set(localClient.id, localClient);
    try {
      const snap = await getDoc(doc(db, CLIENTS_COLLECTION, localClient.id));
      this.markCloudConnected();

      if (!snap.exists()) {
        await this.syncClientImmediate(localClient);
        return localClient;
      }

      const remoteClient = sanitizeClient({
        id: snap.id,
        ...(snap.data() as Record<string, unknown>),
      });
      if (!remoteClient) {
        await this.syncClientImmediate(localClient);
        return localClient;
      }

      this.remoteClientCache.set(remoteClient.id, remoteClient);
      const merged = mergeClientProfiles(
        localClient,
        remoteClient,
        this.getDirtySections(localClient.id)
      );

      if (hasClientDataDiff(remoteClient, merged)) {
        await this.syncClientImmediate(merged);
      }

      return merged;
    } catch (error) {
      console.warn('[Kinevalis CloudSync] Client reconcile failed:', error);
      this.retryClientWrites.set(localClient.id, localClient);
      this.hasNetworkError = true;
      this.updateStatus();
      return localClient;
    } finally {
      this.reconcilingClients.delete(localClient.id);
    }
  }

  /**
   * Safely attaches a legacy local client (without `operatorId`) to `operatorId` and syncs it to
   * Firestore ONLY if the document does not already belong to a different Operator in the cloud.
   */
  async claimUnassignedLocalClientIfFree(
    localClient: ClientProfile,
    operatorId: string
  ): Promise<ClientProfile | null> {
    if (localClient.operatorId && localClient.operatorId !== operatorId) {
      return null;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const { client: stamped } = stampClientDiff(localClient, {
        ...localClient,
        operatorId,
      });
      this.retryClientWrites.set(stamped.id, stamped);
      this.updateStatus();
      return stamped;
    }

    try {
      const snap = await getDoc(doc(db, CLIENTS_COLLECTION, localClient.id));
      this.markCloudConnected();

      if (snap.exists()) {
        const remoteClient = sanitizeClient({
          id: snap.id,
          ...(snap.data() as Record<string, unknown>),
        });
        if (remoteClient?.operatorId && remoteClient.operatorId !== operatorId) {
          // Never hijack a client already assigned to another Operator in Firestore
          return null;
        }
        const { client: stampedLocal } = stampClientDiff(localClient, {
          ...localClient,
          operatorId,
        });
        const merged = remoteClient
          ? mergeClientProfiles(stampedLocal, remoteClient)
          : stampedLocal;
        const withOwner: ClientProfile = { ...merged, operatorId };
        if (!remoteClient || hasClientDataDiff(remoteClient, withOwner)) {
          await this.syncClientImmediate(withOwner, ['identity']);
        }
        return withOwner;
      }

      const { client: stamped } = stampClientDiff(localClient, {
        ...localClient,
        operatorId,
      });
      await this.syncClientImmediate(stamped, ['identity']);
      return stamped;
    } catch (error) {
      console.warn('[Kinevalis CloudSync] Unassigned client claim failed:', error);
      this.hasNetworkError = true;
      this.updateStatus();
      return null;
    }
  }

  /**
   * First-run automatic migration: reconciles any local Operator clients not yet in Firestore
   * without overwriting or losing any existing cloud or local records.
   */
  async migrateLocalClientsToCloud(
    localClients: ClientProfile[],
    remoteClientIds: ReadonlySet<string>
  ): Promise<number> {
    let migrated = 0;
    for (const client of localClients) {
      if (!remoteClientIds.has(client.id)) {
        await this.reconcileLocalClientWithCloud(client);
        migrated += 1;
      }
    }
    return migrated;
  }
}

export const cloudSyncService = new CloudSyncService();
