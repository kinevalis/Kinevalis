import {
  collection,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import type { DailyFoodLog, NutritionPlan } from '../types/nutrition';

const CLIENTS_COLLECTION = 'clients';
const NUTRITION_PLANS_SUBCOLLECTION = 'nutrition_plans';
const FOOD_LOGS_SUBCOLLECTION = 'food_logs';

const LOCAL_PLAN_CACHE_PREFIX = 'kinevalis_nutrition_plan_v2_';
const LOCAL_LOGS_CACHE_PREFIX = 'kinevalis_food_logs_v2_';

export type DailyFoodLogWithDate = DailyFoodLog & { date: string };

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        out[key] = stripUndefinedDeep(val);
      }
    }
    return out as T;
  }
  return value;
}

function generatePlanId(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6);
  return `plan_${y}_${m}_${d}_${rand}`;
}

function saveLocalPlanCache(kvcId: string, plan: NutritionPlan): void {
  try {
    localStorage.setItem(`${LOCAL_PLAN_CACHE_PREFIX}${kvcId}`, JSON.stringify(plan));
  } catch {
    // Ignore localStorage quota/privacy errors
  }
}

function loadLocalPlanCache(kvcId: string): NutritionPlan | null {
  try {
    const raw = localStorage.getItem(`${LOCAL_PLAN_CACHE_PREFIX}${kvcId}`);
    if (!raw) return null;
    return JSON.parse(raw) as NutritionPlan;
  } catch {
    return null;
  }
}

function loadLocalLogsMap(kvcId: string): Record<string, DailyFoodLog> {
  try {
    const raw = localStorage.getItem(`${LOCAL_LOGS_CACHE_PREFIX}${kvcId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, DailyFoodLog>) : {};
  } catch {
    return {};
  }
}

function saveLocalLogEntry(kvcId: string, dateIso: string, log: DailyFoodLog): void {
  try {
    const current = loadLocalLogsMap(kvcId);
    current[dateIso] = log;
    localStorage.setItem(`${LOCAL_LOGS_CACHE_PREFIX}${kvcId}`, JSON.stringify(current));
  } catch {
    // Ignore localStorage quota/privacy errors
  }
}

function saveLocalLogsBatch(kvcId: string, entries: DailyFoodLogWithDate[]): void {
  try {
    const current = loadLocalLogsMap(kvcId);
    for (const item of entries) {
      const { date, ...logOnly } = item;
      current[date] = logOnly;
    }
    localStorage.setItem(`${LOCAL_LOGS_CACHE_PREFIX}${kvcId}`, JSON.stringify(current));
  } catch {
    // Ignore localStorage quota/privacy errors
  }
}

/**
 * Salva un piano nutrizionale in `clients/{kvcId}/nutrition_plans/{planId}`.
 * Disattiva eventuali piani precedentemente attivi in modo atomico (writeBatch)
 * e imposta il nuovo piano come attivo.
 */
export async function salvaPianoNutrizionale(
  kvcId: string,
  plan: Omit<NutritionPlan, 'id'> & { id?: string }
): Promise<NutritionPlan> {
  const cleanClientId = kvcId.trim();
  if (!cleanClientId) {
    throw new Error('ID cliente non valido per il salvataggio del piano nutrizionale.');
  }

  const planId = plan.id && plan.id.trim() ? plan.id.trim() : generatePlanId();
  const payloadWithoutId: Omit<NutritionPlan, 'id'> = stripUndefinedDeep({
    isActive: true,
    createdAt: plan.createdAt || new Date().toISOString(),
    mode: plan.mode,
    metabolicProfile: plan.metabolicProfile,
    targets: plan.targets,
    mealsTemplate: plan.mealsTemplate,
  });

  const savedPlan: NutritionPlan = {
    id: planId,
    ...payloadWithoutId,
  };

  // Persist immediately in local cache for offline resilience
  saveLocalPlanCache(cleanClientId, savedPlan);

  const plansCol = collection(db, CLIENTS_COLLECTION, cleanClientId, NUTRITION_PLANS_SUBCOLLECTION);
  const targetDocRef = doc(plansCol, planId);

  try {
    const activeSnap = await getDocs(
      query(plansCol, where('isActive', '==', true), limit(10))
    );
    const batch = writeBatch(db);
    activeSnap.forEach((docSnap) => {
      if (docSnap.id !== planId) {
        batch.set(docSnap.ref, { isActive: false }, { merge: true });
      }
    });
    batch.set(targetDocRef, payloadWithoutId, { merge: false });
    await batch.commit();
  } catch (error) {
    console.warn('[Kinevalis NutritionFirestore] Batch save fallback to direct setDoc:', error);
    await setDoc(targetDocRef, payloadWithoutId, { merge: false });
  }

  return savedPlan;
}

/**
 * Recupera il piano nutrizionale attivo da `clients/{kvcId}/nutrition_plans`.
 */
export async function getPianoNutrizionaleAttivo(
  kvcId: string
): Promise<NutritionPlan | null> {
  const cleanClientId = kvcId.trim();
  if (!cleanClientId) return null;

  const plansCol = collection(db, CLIENTS_COLLECTION, cleanClientId, NUTRITION_PLANS_SUBCOLLECTION);

  try {
    const activeSnap = await getDocs(
      query(plansCol, where('isActive', '==', true), limit(5))
    );

    if (!activeSnap.empty) {
      const candidates = activeSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<NutritionPlan, 'id'>),
      }));
      candidates.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      const latest = candidates[0];
      saveLocalPlanCache(cleanClientId, latest);
      return latest;
    }

    // Fallback: latest plan document if none explicitly marked isActive
    const fallbackSnap = await getDocs(query(plansCol, limit(5)));
    if (!fallbackSnap.empty) {
      const candidates = fallbackSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<NutritionPlan, 'id'>),
      }));
      candidates.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      const latest = candidates[0];
      saveLocalPlanCache(cleanClientId, latest);
      return latest;
    }

    return loadLocalPlanCache(cleanClientId);
  } catch (error) {
    console.warn('[Kinevalis NutritionFirestore] getPianoNutrizionaleAttivo fallback:', error);
    return loadLocalPlanCache(cleanClientId);
  }
}

/**
 * Salva il diario giornaliero in `clients/{kvcId}/food_logs/{YYYY-MM-DD}`.
 */
export async function salvaDiarioGiornaliero(
  kvcId: string,
  dateIso: string,
  log: DailyFoodLog
): Promise<DailyFoodLog> {
  const cleanClientId = kvcId.trim();
  const cleanDate = dateIso.trim();
  if (!cleanClientId || !/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    throw new Error('Parametri non validi per il salvataggio del diario alimentare.');
  }

  const cleanLog = stripUndefinedDeep<DailyFoodLog>({
    planId: log.planId,
    dayType: log.dayType,
    ...(log.morningCheckIn ? { morningCheckIn: log.morningCheckIn } : {}),
    waterMl: Math.max(0, Math.round(log.waterMl)),
    mealsLog: log.mealsLog,
    totalsConsumed: log.totalsConsumed,
    adherenceScore: Math.max(0, Math.min(100, Math.round(log.adherenceScore))),
  });

  saveLocalLogEntry(cleanClientId, cleanDate, cleanLog);

  const logDocRef = doc(
    db,
    CLIENTS_COLLECTION,
    cleanClientId,
    FOOD_LOGS_SUBCOLLECTION,
    cleanDate
  );

  await setDoc(logDocRef, cleanLog, { merge: false });
  return cleanLog;
}

/**
 * Legge un singolo diario giornaliero (`clients/{kvcId}/food_logs/{YYYY-MM-DD}`).
 */
export async function getDiarioGiornaliero(
  kvcId: string,
  dateIso: string
): Promise<DailyFoodLog | null> {
  const cleanClientId = kvcId.trim();
  const cleanDate = dateIso.trim();
  if (!cleanClientId || !/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) return null;

  const logDocRef = doc(
    db,
    CLIENTS_COLLECTION,
    cleanClientId,
    FOOD_LOGS_SUBCOLLECTION,
    cleanDate
  );

  try {
    const snap = await getDoc(logDocRef);
    if (snap.exists()) {
      const data = snap.data() as DailyFoodLog;
      saveLocalLogEntry(cleanClientId, cleanDate, data);
      return data;
    }
    const localMap = loadLocalLogsMap(cleanClientId);
    return localMap[cleanDate] ?? null;
  } catch (error) {
    console.warn('[Kinevalis NutritionFirestore] getDiarioGiornaliero fallback:', error);
    const localMap = loadLocalLogsMap(cleanClientId);
    return localMap[cleanDate] ?? null;
  }
}

/**
 * Recupera lo storico dei diari giornalieri da `clients/{kvcId}/food_logs`
 * ordinati dal più recente (doc ID YYYY-MM-DD desc) con limite di quota.
 */
export async function getStoricoDiario(
  kvcId: string,
  maxDays = 30
): Promise<DailyFoodLogWithDate[]> {
  const cleanClientId = kvcId.trim();
  if (!cleanClientId) return [];

  const boundedLimit = Math.max(1, Math.min(60, Math.round(maxDays)));
  const logsCol = collection(db, CLIENTS_COLLECTION, cleanClientId, FOOD_LOGS_SUBCOLLECTION);

  try {
    const snap = await getDocs(
      query(logsCol, orderBy(documentId(), 'desc'), limit(boundedLimit))
    );

    const results: DailyFoodLogWithDate[] = snap.docs
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.id))
      .map((d) => ({
        date: d.id,
        ...(d.data() as DailyFoodLog),
      }));

    if (results.length > 0) {
      saveLocalLogsBatch(cleanClientId, results);
      return results;
    }

    // Fallback to local cache if cloud empty
    const localMap = loadLocalLogsMap(cleanClientId);
    return Object.entries(localMap)
      .filter(([date]) => /^\d{4}-\d{2}-\d{2}$/.test(date))
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, boundedLimit)
      .map(([date, log]) => ({ date, ...log }));
  } catch (error) {
    console.warn('[Kinevalis NutritionFirestore] getStoricoDiario fallback:', error);
    const localMap = loadLocalLogsMap(cleanClientId);
    return Object.entries(localMap)
      .filter(([date]) => /^\d{4}-\d{2}-\d{2}$/.test(date))
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, boundedLimit)
      .map(([date, log]) => ({ date, ...log }));
  }
}

export interface SharedCatalogFood {
  id: string;
  name: string;
  aliases?: string[];
  category?: string;
  kcal: number; // per 100g
  p: number; // per 100g
  c: number; // per 100g
  f: number; // per 100g
  fiber: number; // per 100g
  source: 'shared_catalog' | 'custom' | 'builtin';
}

const SHARED_CATALOG_COLLECTION = 'shared_catalog';
const LOCAL_SHARED_FOODS_CACHE_KEY = 'kinevalis_shared_catalog_foods_v1';

function toPositiveNumber(val: unknown, fallback = 0): number {
  const num = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(num) && num >= 0 ? num : fallback;
}

function normalizeRawFoodDoc(id: string, raw: Record<string, unknown>): SharedCatalogFood | null {
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  if (!name) return null;

  const p = toPositiveNumber(raw.protein ?? raw.p, -1);
  const c = toPositiveNumber(raw.carbs ?? raw.c, -1);
  const f = toPositiveNumber(raw.fat ?? raw.f, -1);
  const fiber = toPositiveNumber(raw.fiber ?? raw.fibre ?? raw.fibers, 0);
  const rawKcal = toPositiveNumber(raw.kcal ?? raw.calories, -1);

  if (p < 0 && c < 0 && f < 0 && rawKcal < 0) return null;

  const safeP = Math.max(0, p);
  const safeC = Math.max(0, c);
  const safeF = Math.max(0, f);
  const kcal = rawKcal >= 0 ? Math.round(rawKcal) : Math.round(safeP * 4 + safeC * 4 + safeF * 9);

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : id,
    name,
    aliases: Array.isArray(raw.aliases)
      ? raw.aliases.filter((a): a is string => typeof a === 'string')
      : undefined,
    category: typeof raw.category === 'string' ? raw.category : undefined,
    kcal,
    p: safeP,
    c: safeC,
    f: safeF,
    fiber,
    source: 'shared_catalog',
  };
}

/**
 * Legge gli alimenti condivisi dalla raccolta Firestore `shared_catalog`
 * (supporta sia un documento contenitore es. `shared_catalog/foods` con array `foods`/`items`/`customFoods`
 * sia documenti alimento singoli nella raccolta, ignorando `exercises`).
 */
export async function getSharedCatalogFoods(): Promise<SharedCatalogFood[]> {
  try {
    const catalogCol = collection(db, SHARED_CATALOG_COLLECTION);
    const snap = await getDocs(query(catalogCol, limit(100)));
    const found: SharedCatalogFood[] = [];

    snap.forEach((docSnap) => {
      if (docSnap.id === 'exercises') return;
      const data = docSnap.data() as Record<string, unknown>;
      if (!data || typeof data !== 'object') return;

      const arrayCandidates = [data.foods, data.items, data.customFoods];
      let extractedFromArray = false;
      for (const candidate of arrayCandidates) {
        if (Array.isArray(candidate)) {
          extractedFromArray = true;
          candidate.forEach((entry, idx) => {
            if (entry && typeof entry === 'object') {
              const norm = normalizeRawFoodDoc(
                `${docSnap.id}_${idx}`,
                entry as Record<string, unknown>
              );
              if (norm) found.push(norm);
            }
          });
        }
      }

      if (!extractedFromArray) {
        const norm = normalizeRawFoodDoc(docSnap.id, data);
        if (norm) found.push(norm);
      }
    });

    if (found.length > 0) {
      try {
        localStorage.setItem(LOCAL_SHARED_FOODS_CACHE_KEY, JSON.stringify(found));
      } catch {
        // Ignore storage errors
      }
      return found;
    }

    return [];
  } catch (error) {
    console.warn('[Kinevalis NutritionFirestore] getSharedCatalogFoods fallback:', error);
    try {
      const cached = localStorage.getItem(LOCAL_SHARED_FOODS_CACHE_KEY);
      if (cached) return JSON.parse(cached) as SharedCatalogFood[];
    } catch {
      // Ignore parse errors
    }
    return [];
  }
}

