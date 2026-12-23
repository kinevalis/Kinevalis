import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import type { AppRole } from '../types/anthropometry';
import type { ChatMessage, SendChatMessageInput } from '../types/chat';
import { db } from './firebase';

const CHAT_MESSAGES_COLLECTION = 'chat_messages';
const CHAT_CACHE_PREFIX = 'kinevalis_chat_cache_v1_';
const MAX_CACHED_MESSAGES = 200;

function getCacheKey(clientId: string, operatorId: string): string {
  return `${CHAT_CACHE_PREFIX}${clientId}_${operatorId}`;
}

function loadCachedMessages(clientId: string, operatorId: string): ChatMessage[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(getCacheKey(clientId, operatorId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (m): m is ChatMessage =>
        Boolean(m) &&
        typeof m.id === 'string' &&
        typeof m.clientId === 'string' &&
        typeof m.operatorId === 'string' &&
        (m.senderRole === 'operator' || m.senderRole === 'client') &&
        typeof m.text === 'string' &&
        typeof m.createdAtMs === 'number'
    );
  } catch {
    return [];
  }
}

function saveCachedMessages(
  clientId: string,
  operatorId: string,
  messages: ChatMessage[]
): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = messages.slice(-MAX_CACHED_MESSAGES);
    window.localStorage.setItem(
      getCacheKey(clientId, operatorId),
      JSON.stringify(trimmed)
    );
  } catch {
    // Ignore storage quota errors
  }
}

function resolveTimestampMs(value: unknown, fallbackMs: number): number {
  if (value && typeof value === 'object') {
    const maybeTs = value as Partial<Timestamp>;
    if (typeof maybeTs.toMillis === 'function') {
      const ms = maybeTs.toMillis();
      if (Number.isFinite(ms) && ms > 0) return ms;
    }
    if (typeof maybeTs.seconds === 'number') {
      return maybeTs.seconds * 1000 + Math.floor((maybeTs.nanoseconds ?? 0) / 1e6);
    }
  }
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return value;
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallbackMs;
}

function mapDocToChatMessage(
  snap: QueryDocumentSnapshot<DocumentData>
): ChatMessage | null {
  const data = snap.data({ serverTimestamps: 'estimate' });
  if (!data || typeof data.text !== 'string') return null;

  const senderRole: AppRole = data.senderRole === 'operator' ? 'operator' : 'client';
  const clientId = typeof data.clientId === 'string' ? data.clientId : '';
  const operatorId = typeof data.operatorId === 'string' ? data.operatorId : '';
  if (!clientId || !operatorId) return null;

  const createdAtMs = resolveTimestampMs(data.createdAt, Date.now());

  return {
    id: snap.id,
    clientId,
    operatorId,
    senderRole,
    senderName: typeof data.senderName === 'string' ? data.senderName : '',
    text: data.text,
    createdAtMs,
    read: data.read === true,
    pending: snap.metadata.hasPendingWrites,
  };
}

function sortMessagesChronologically(messages: ChatMessage[]): ChatMessage[] {
  return [...messages].sort((a, b) => {
    if (a.createdAtMs !== b.createdAtMs) return a.createdAtMs - b.createdAtMs;
    return a.id.localeCompare(b.id);
  });
}

class ChatService {
  private readonly markingReadIds = new Set<string>();

  /**
   * Returns locally cached messages immediately for zero-flicker open before Firestore responds.
   */
  getCachedConversation(clientId: string, operatorId: string): ChatMessage[] {
    return sortMessagesChronologically(loadCachedMessages(clientId, operatorId));
  }

  /**
   * Real-time chronological subscription for a single Operator <-> Client conversation.
   * Uses a single-field Firestore query (`where('clientId', '==', clientId)`) and filters/sorts
   * client-side to avoid requiring manual Firestore composite indexes.
   */
  subscribeConversation(
    clientId: string,
    operatorId: string,
    onMessages: (messages: ChatMessage[], fromCache: boolean) => void,
    onError?: (error: Error) => void
  ): Unsubscribe {
    if (!clientId || !operatorId) {
      onMessages([], true);
      return () => {};
    }

    const q = query(
      collection(db, CHAT_MESSAGES_COLLECTION),
      where('clientId', '==', clientId)
    );

    return onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snapshot) => {
        const list: ChatMessage[] = [];
        snapshot.forEach((docSnap) => {
          const msg = mapDocToChatMessage(docSnap);
          if (msg && msg.operatorId === operatorId) {
            list.push(msg);
          }
        });

        const sorted = sortMessagesChronologically(list);
        saveCachedMessages(clientId, operatorId, sorted);
        onMessages(sorted, snapshot.metadata.fromCache);
      },
      (err) => {
        const cached = this.getCachedConversation(clientId, operatorId);
        onMessages(cached, true);
        onError?.(err);
      }
    );
  }

  /**
   * Real-time unread count map for an Operator across all their clients.
   * Counts messages sent by `'client'` with `read === false`.
   */
  subscribeOperatorUnreadCounts(
    operatorId: string,
    onCounts: (unreadByClientId: Record<string, number>) => void
  ): Unsubscribe {
    if (!operatorId) {
      onCounts({});
      return () => {};
    }

    const q = query(
      collection(db, CHAT_MESSAGES_COLLECTION),
      where('operatorId', '==', operatorId)
    );

    return onSnapshot(
      q,
      (snapshot) => {
        const counts: Record<string, number> = {};
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (
            data &&
            data.senderRole === 'client' &&
            data.read !== true &&
            typeof data.clientId === 'string' &&
            data.clientId
          ) {
            counts[data.clientId] = (counts[data.clientId] ?? 0) + 1;
          }
        });
        onCounts(counts);
      },
      () => {
        // Keep last known counts if offline
      }
    );
  }

  /**
   * Real-time unread count for a Client from their linked Operator.
   * Counts messages sent by `'operator'` with `read === false`.
   */
  subscribeClientUnreadCount(
    clientId: string,
    operatorId: string,
    onCount: (unreadCount: number) => void
  ): Unsubscribe {
    if (!clientId || !operatorId) {
      onCount(0);
      return () => {};
    }

    const q = query(
      collection(db, CHAT_MESSAGES_COLLECTION),
      where('clientId', '==', clientId)
    );

    return onSnapshot(
      q,
      (snapshot) => {
        let count = 0;
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (
            data &&
            data.operatorId === operatorId &&
            data.senderRole === 'operator' &&
            data.read !== true
          ) {
            count += 1;
          }
        });
        onCount(count);
      },
      () => {
        // Keep last known count if offline
      }
    );
  }

  /**
   * Sends a new message to `chat_messages` with Firestore `serverTimestamp()` and `read: false`.
   */
  async sendMessage(input: SendChatMessageInput): Promise<{ ok: boolean; error?: string }> {
    const trimmed = input.text.trim();
    if (!trimmed) return { ok: false, error: 'Messaggio vuoto.' };
    if (!input.clientId || !input.operatorId) {
      return { ok: false, error: 'Profilo chat non collegato.' };
    }

    try {
      await addDoc(collection(db, CHAT_MESSAGES_COLLECTION), {
        clientId: input.clientId,
        operatorId: input.operatorId,
        senderRole: input.senderRole,
        senderName: input.senderName.trim() || (input.senderRole === 'operator' ? 'Operatore' : 'Cliente'),
        text: trimmed,
        createdAt: serverTimestamp(),
        read: false,
      });
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'Invio non riuscito. Verifica la connessione e riprova.',
      };
    }
  }

  /**
   * Marks all unread messages from the opposite role as `read: true` in batched Firestore writes.
   */
  async markMessagesAsRead(
    messages: ChatMessage[],
    viewerRole: AppRole
  ): Promise<void> {
    const unreadIncoming = messages.filter(
      (m) =>
        m.senderRole !== viewerRole &&
        !m.read &&
        !this.markingReadIds.has(m.id)
    );
    if (unreadIncoming.length === 0) return;

    const batchTargets = unreadIncoming.slice(0, 400);
    for (const msg of batchTargets) {
      this.markingReadIds.add(msg.id);
    }

    try {
      const batch = writeBatch(db);
      for (const msg of batchTargets) {
        batch.update(doc(db, CHAT_MESSAGES_COLLECTION, msg.id), { read: true });
      }
      await batch.commit();
    } catch {
      // Allow retry on next snapshot / reopen
    } finally {
      for (const msg of batchTargets) {
        this.markingReadIds.delete(msg.id);
      }
    }
  }
}

export const chatService = new ChatService();
