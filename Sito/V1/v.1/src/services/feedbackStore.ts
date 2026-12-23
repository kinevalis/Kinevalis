import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
} from '../lib/firebase';

export const FEEDBACK_STORAGE_KEY = 'kinevalis_site_feedback';
export const FEEDBACK_COLLECTION = 'community_feedback';

export const FEEDBACK_CATEGORIES = [
  'Proposta Funzionalità',
  'Segnalazione Bug',
  'Nuovo Esercizio',
  'Feedback Generale',
] as const;

export const FEEDBACK_STATUSES = [
  'Nuovo',
  'In valutazione',
  'In sviluppo',
  'Risolto',
] as const;

export const FEEDBACK_ROLES = ['Operatore', 'Cliente', 'Visitatore'] as const;

export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];
export type FeedbackRole = (typeof FEEDBACK_ROLES)[number];

export interface CommunityFeedbackItem {
  id: string;
  category: FeedbackCategory;
  status: FeedbackStatus;
  role: FeedbackRole;
  title: string;
  description: string;
  contact: string;
  platform: string;
  section: string;
  exerciseName: string;
  muscleGroup: string;
  equipment: string;
  internalNote: string;
  createdAt: string;
  updatedAt: string;
  source: 'firestore' | 'local';
}

export interface NewFeedbackInput {
  category: FeedbackCategory;
  role: FeedbackRole;
  title: string;
  description: string;
  contact?: string;
  platform?: string;
  section?: string;
  exerciseName?: string;
  muscleGroup?: string;
  equipment?: string;
}

// Strict max lengths synchronized with firebase-blueprint.json & firestore.rules
export const FEEDBACK_LIMITS = {
  titleMin: 3,
  titleMax: 140,
  descriptionMax: 2000,
  contactMax: 120,
  platformMax: 60,
  sectionMax: 80,
  exerciseNameMax: 120,
  muscleGroupMax: 60,
  equipmentMax: 60,
  internalNoteMax: 1000,
} as const;

function clampString(value: string | undefined, max: number): string {
  return (value ?? '').trim().slice(0, max);
}

function generateFeedbackId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `fb_${Date.now()}_${rand}`;
}

function sortNewestFirst(items: CommunityFeedbackItem[]): CommunityFeedbackItem[] {
  return [...items].sort((a, b) => {
    const timeA = Date.parse(a.createdAt) || 0;
    const timeB = Date.parse(b.createdAt) || 0;
    return timeB - timeA;
  });
}

function coerceCategory(value: unknown): FeedbackCategory {
  if (
    typeof value === 'string' &&
    (FEEDBACK_CATEGORIES as readonly string[]).includes(value)
  ) {
    return value as FeedbackCategory;
  }
  return 'Feedback Generale';
}

function coerceStatus(value: unknown): FeedbackStatus {
  if (
    typeof value === 'string' &&
    (FEEDBACK_STATUSES as readonly string[]).includes(value)
  ) {
    return value as FeedbackStatus;
  }
  return 'Nuovo';
}

function coerceRole(value: unknown): FeedbackRole {
  if (
    typeof value === 'string' &&
    (FEEDBACK_ROLES as readonly string[]).includes(value)
  ) {
    return value as FeedbackRole;
  }
  return 'Visitatore';
}

function toIsoTimestamp(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (
    value &&
    typeof value === 'object' &&
    'seconds' in value &&
    typeof (value as { seconds: unknown }).seconds === 'number'
  ) {
    return new Date((value as { seconds: number }).seconds * 1000).toISOString();
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return new Date(value).toISOString();
  }
  if (typeof value === 'string' && !Number.isNaN(Date.parse(value))) {
    return value;
  }
  return new Date().toISOString();
}

export function readLocalFeedback(): CommunityFeedbackItem[] {
  try {
    const raw = window.localStorage.getItem(FEEDBACK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const normalized: CommunityFeedbackItem[] = parsed
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => ({
        id: typeof item.id === 'string' ? item.id : generateFeedbackId(),
        category: coerceCategory(item.category),
        status: coerceStatus(item.status),
        role: coerceRole(item.role),
        title: clampString(typeof item.title === 'string' ? item.title : 'Segnalazione', FEEDBACK_LIMITS.titleMax),
        description: clampString(typeof item.description === 'string' ? item.description : '', FEEDBACK_LIMITS.descriptionMax),
        contact: clampString(typeof item.contact === 'string' ? item.contact : '', FEEDBACK_LIMITS.contactMax),
        platform: clampString(typeof item.platform === 'string' ? item.platform : '', FEEDBACK_LIMITS.platformMax),
        section: clampString(typeof item.section === 'string' ? item.section : '', FEEDBACK_LIMITS.sectionMax),
        exerciseName: clampString(typeof item.exerciseName === 'string' ? item.exerciseName : '', FEEDBACK_LIMITS.exerciseNameMax),
        muscleGroup: clampString(typeof item.muscleGroup === 'string' ? item.muscleGroup : '', FEEDBACK_LIMITS.muscleGroupMax),
        equipment: clampString(typeof item.equipment === 'string' ? item.equipment : '', FEEDBACK_LIMITS.equipmentMax),
        internalNote: clampString(typeof item.internalNote === 'string' ? item.internalNote : '', FEEDBACK_LIMITS.internalNoteMax),
        createdAt: toIsoTimestamp(item.createdAt),
        updatedAt: toIsoTimestamp(item.updatedAt ?? item.createdAt),
        source: item.source === 'firestore' ? 'firestore' : 'local',
      }));
    return sortNewestFirst(normalized);
  } catch {
    return [];
  }
}

export function writeLocalFeedback(items: CommunityFeedbackItem[]): void {
  try {
    window.localStorage.setItem(
      FEEDBACK_STORAGE_KEY,
      JSON.stringify(sortNewestFirst(items))
    );
  } catch {
    // Ignore storage quota issues
  }
}

export async function createFeedbackSubmission(
  input: NewFeedbackInput
): Promise<{ item: CommunityFeedbackItem; syncedToCloud: boolean }> {
  const id = generateFeedbackId();
  const nowIso = new Date().toISOString();

  const title = clampString(input.title, FEEDBACK_LIMITS.titleMax);
  const rawDescription = clampString(input.description, FEEDBACK_LIMITS.descriptionMax);
  const description = rawDescription.length > 0 ? rawDescription : title;

  const basePayload = {
    category: input.category,
    status: 'Nuovo' as FeedbackStatus,
    role: input.role,
    title,
    description,
    contact: clampString(input.contact, FEEDBACK_LIMITS.contactMax),
    platform: clampString(input.platform, FEEDBACK_LIMITS.platformMax),
    section: clampString(input.section, FEEDBACK_LIMITS.sectionMax),
    exerciseName: clampString(input.exerciseName, FEEDBACK_LIMITS.exerciseNameMax),
    muscleGroup: clampString(input.muscleGroup, FEEDBACK_LIMITS.muscleGroupMax),
    equipment: clampString(input.equipment, FEEDBACK_LIMITS.equipmentMax),
    internalNote: '',
  };

  let syncedToCloud = false;

  if (isFirebaseConfigured) {
    try {
      await setDoc(doc(db, FEEDBACK_COLLECTION, id), {
        ...basePayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      syncedToCloud = true;
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.CREATE, `${FEEDBACK_COLLECTION}/${id}`);
      } catch {
        // Firestore unreachable or offline: fallback to localStorage below
      }
    }
  }

  const item: CommunityFeedbackItem = {
    id,
    ...basePayload,
    createdAt: nowIso,
    updatedAt: nowIso,
    source: syncedToCloud ? 'firestore' : 'local',
  };

  // Persist to localStorage as offline fallback / immediate cache
  const existingItems = readLocalFeedback();
  writeLocalFeedback([item, ...existingItems.filter((entry) => entry.id !== id)]);

  return { item, syncedToCloud };
}

export function subscribeAdminFeedback(
  onUpdate: (items: CommunityFeedbackItem[]) => void,
  onError: (code: string, message: string) => void
): Unsubscribe {
  const liveQuery = query(
    collection(db, FEEDBACK_COLLECTION),
    orderBy('createdAt', 'desc'),
    limit(100)
  );

  return onSnapshot(
    liveQuery,
    (snapshot) => {
      const cloudItems: CommunityFeedbackItem[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          category: coerceCategory(data.category),
          status: coerceStatus(data.status),
          role: coerceRole(data.role),
          title: clampString(typeof data.title === 'string' ? data.title : 'Segnalazione', FEEDBACK_LIMITS.titleMax),
          description: clampString(typeof data.description === 'string' ? data.description : '', FEEDBACK_LIMITS.descriptionMax),
          contact: clampString(typeof data.contact === 'string' ? data.contact : '', FEEDBACK_LIMITS.contactMax),
          platform: clampString(typeof data.platform === 'string' ? data.platform : '', FEEDBACK_LIMITS.platformMax),
          section: clampString(typeof data.section === 'string' ? data.section : '', FEEDBACK_LIMITS.sectionMax),
          exerciseName: clampString(typeof data.exerciseName === 'string' ? data.exerciseName : '', FEEDBACK_LIMITS.exerciseNameMax),
          muscleGroup: clampString(typeof data.muscleGroup === 'string' ? data.muscleGroup : '', FEEDBACK_LIMITS.muscleGroupMax),
          equipment: clampString(typeof data.equipment === 'string' ? data.equipment : '', FEEDBACK_LIMITS.equipmentMax),
          internalNote: clampString(typeof data.internalNote === 'string' ? data.internalNote : '', FEEDBACK_LIMITS.internalNoteMax),
          createdAt: toIsoTimestamp(data.createdAt),
          updatedAt: toIsoTimestamp(data.updatedAt ?? data.createdAt),
          source: 'firestore',
        };
      });

      const cloudIds = new Set(cloudItems.map((item) => item.id));
      const offlineOnlyItems = readLocalFeedback().filter(
        (item) => item.source === 'local' && !cloudIds.has(item.id)
      );

      const merged = sortNewestFirst([...cloudItems, ...offlineOnlyItems]);
      writeLocalFeedback(merged);
      onUpdate(merged);
    },
    (error) => {
      const code =
        error && typeof error === 'object' && 'code' in error
          ? String((error as { code?: unknown }).code ?? 'unknown')
          : 'unknown';
      try {
        handleFirestoreError(error, OperationType.LIST, FEEDBACK_COLLECTION);
      } catch (wrappedError) {
        const msg =
          wrappedError instanceof Error
            ? wrappedError.message
            : 'Impossibile leggere community_feedback su Firestore.';
        onError(code, msg);
      }
    }
  );
}

export async function updateFeedbackEntry(
  id: string,
  updates: { status?: FeedbackStatus; internalNote?: string },
  currentItems?: CommunityFeedbackItem[]
): Promise<CommunityFeedbackItem[]> {
  const nowIso = new Date().toISOString();
  const baseList = currentItems ?? readLocalFeedback();
  const target = baseList.find((item) => item.id === id);

  const nextStatus = updates.status ?? target?.status ?? 'Nuovo';
  const nextNote = clampString(
    updates.internalNote !== undefined ? updates.internalNote : target?.internalNote,
    FEEDBACK_LIMITS.internalNoteMax
  );

  const updatedList = sortNewestFirst(
    baseList.map((item) =>
      item.id === id
        ? {
            ...item,
            status: nextStatus,
            internalNote: nextNote,
            updatedAt: nowIso,
          }
        : item
    )
  );

  writeLocalFeedback(updatedList);

  if (isFirebaseConfigured && (!target || target.source === 'firestore')) {
    try {
      await updateDoc(doc(db, FEEDBACK_COLLECTION, id), {
        status: nextStatus,
        internalNote: nextNote,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${FEEDBACK_COLLECTION}/${id}`);
    }
  }

  return updatedList;
}

export async function deleteFeedbackEntry(
  id: string,
  currentItems?: CommunityFeedbackItem[]
): Promise<CommunityFeedbackItem[]> {
  const baseList = currentItems ?? readLocalFeedback();
  const target = baseList.find((item) => item.id === id);

  const filtered = baseList.filter((item) => item.id !== id);
  writeLocalFeedback(filtered);

  if (isFirebaseConfigured && (!target || target.source === 'firestore')) {
    try {
      await deleteDoc(doc(db, FEEDBACK_COLLECTION, id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${FEEDBACK_COLLECTION}/${id}`);
    }
  }

  return filtered;
}
