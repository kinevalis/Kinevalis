import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { AppRole } from '../types/anthropometry';
import type { ChatMessage } from '../types/chat';
import { db } from './firebase';

const CHAT_COLLECTION = 'chat_messages';
const CHAT_CACHE_PREFIX = 'kinevalis_chat_cache_v1_';
const MAX_CACHED_MESSAGES = 200;

function getCacheKey(clientId: string, operatorId: string): string {
  return `${CHAT_CACHE_PREFIX}${operatorId}__${clientId}`;
}

function sanitizeChatMessage(id: string, raw: Record<string, unknown>): ChatMessage | null {
  const clientId = typeof raw.clientId === 'string' ? raw.clientId.trim() : '';
  const operatorId = typeof raw.operatorId === 'string' ? raw.operatorId.trim() : '';
  const senderRole: AppRole | null =
    raw.senderRole === 'operator' || raw.senderRole === 'client' ? raw.senderRole : null;
  const text = typeof raw.text === 'string' ? raw.text : '';
  if (!clientId || !operatorId || !senderRole || !text.trim()) return null;

  let createdAtMs = Date.now();
  if (typeof raw.createdAtMs === 'number' && Number.isFinite(raw.createdAtMs)) {
    createdAtMs = raw.createdAtMs;
  } else if (
    raw.createdAt &&
    typeof (raw.createdAt as { toMillis?: unknown }).toMillis === 'function'
  ) {
    createdAtMs = (raw.createdAt as { toMillis: () => number }).toMillis();
  } else if (typeof raw.createdAt === 'string') {
    const parsed = Date.parse(raw.createdAt);
    if (Number.isFinite(parsed)) createdAtMs = parsed;
  }

  return {
    id,
    clientId,
    operatorId,
    senderRole,
    senderName: typeof raw.senderName === 'string' ? raw.senderName.trim() : '',
    text,
    createdAtMs,
    read: Boolean(raw.read),
  };
}

function saveCachedConversation(
  clientId: string,
  operatorId: string,
  messages: ChatMessage[]
): void {
  if (!clientId || !operatorId) return;
  try {
    const trimmed = messages.slice(-MAX_CACHED_MESSAGES);
    localStorage.setItem(getCacheKey(clientId, operatorId), JSON.stringify(trimmed));
  } catch {
    // Ignore localStorage quota errors
  }
}

class ChatService {
  getCachedConversation(clientId: string, operatorId: string): ChatMessage[] {
    if (!clientId || !operatorId) return [];
    try {
      const raw = localStorage.getItem(getCacheKey(clientId, operatorId));
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map((item) =>
          item && typeof item === 'object' && typeof (item as { id?: unknown }).id === 'string'
            ? sanitizeChatMessage(
                (item as { id: string }).id,
                item as Record<string, unknown>
              )
            : null
        )
        .filter((msg): msg is ChatMessage => msg !== null)
        .sort((a, b) => a.createdAtMs - b.createdAtMs);
    } catch {
      return [];
    }
  }

  subscribeConversation(
    clientId: string,
    operatorId: string,
    onMessages: (messages: ChatMessage[]) => void
  ): Unsubscribe {
    if (!clientId || !operatorId) {
      onMessages([]);
      return () => {};
    }

    const q = query(
      collection(db, CHAT_COLLECTION),
      where('clientId', '==', clientId),
      where('operatorId', '==', operatorId)
    );

    return onSnapshot(
      q,
      (snapshot) => {
        const list: ChatMessage[] = [];
        snapshot.forEach((docSnap) => {
          const msg = sanitizeChatMessage(
            docSnap.id,
            docSnap.data() as Record<string, unknown>
          );
          if (msg) list.push(msg);
        });
        list.sort((a, b) => a.createdAtMs - b.createdAtMs);
        saveCachedConversation(clientId, operatorId, list);
        onMessages(list);
      },
      (error) => {
        console.warn('[Kinevalis Chat] Conversation listener error:', error);
      }
    );
  }

  async sendMessage(params: {
    clientId: string;
    operatorId: string;
    senderRole: AppRole;
    senderName: string;
    text: string;
  }): Promise<{ ok: boolean; error?: string }> {
    const text = params.text.trim();
    if (!params.clientId || !params.operatorId || !text) {
      return { ok: false, error: 'Messaggio non valido.' };
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return {
        ok: false,
        error: 'Connessione assente. Riprova quando torni online.',
      };
    }

    try {
      const nowMs = Date.now();
      await addDoc(collection(db, CHAT_COLLECTION), {
        clientId: params.clientId,
        operatorId: params.operatorId,
        senderRole: params.senderRole,
        senderName: params.senderName.trim(),
        text,
        createdAtMs: nowMs,
        createdAt: new Date(nowMs).toISOString(),
        read: false,
      });
      return { ok: true };
    } catch (error) {
      console.warn('[Kinevalis Chat] Send message failed:', error);
      return {
        ok: false,
        error: 'Impossibile inviare il messaggio. Controlla la connessione e riprova.',
      };
    }
  }

  async markMessagesAsRead(
    messages: ChatMessage[],
    readerRole: AppRole
  ): Promise<void> {
    const unreadIncoming = messages.filter(
      (msg) => msg.senderRole !== readerRole && !msg.read && msg.id
    );
    if (unreadIncoming.length === 0) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    try {
      const batch = writeBatch(db);
      for (const msg of unreadIncoming.slice(0, 100)) {
        batch.update(doc(db, CHAT_COLLECTION, msg.id), { read: true });
      }
      await batch.commit();
    } catch (error) {
      console.warn('[Kinevalis Chat] Mark read failed:', error);
    }
  }

  subscribeClientUnreadCount(
    clientId: string,
    operatorId: string,
    onCount: (count: number) => void
  ): Unsubscribe {
    if (!clientId || !operatorId) {
      onCount(0);
      return () => {};
    }

    const q = query(
      collection(db, CHAT_COLLECTION),
      where('clientId', '==', clientId),
      where('operatorId', '==', operatorId)
    );

    return onSnapshot(
      q,
      (snapshot) => {
        let unread = 0;
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Record<string, unknown>;
          if (data.senderRole === 'operator' && !data.read) {
            unread += 1;
          }
        });
        onCount(unread);
      },
      (error) => {
        console.warn('[Kinevalis Chat] Client unread listener error:', error);
      }
    );
  }

  subscribeOperatorUnreadMap(
    operatorId: string,
    onUnreadMap: (unreadByClientId: Record<string, number>) => void
  ): Unsubscribe {
    if (!operatorId) {
      onUnreadMap({});
      return () => {};
    }

    const q = query(
      collection(db, CHAT_COLLECTION),
      where('operatorId', '==', operatorId)
    );

    return onSnapshot(
      q,
      (snapshot) => {
        const counts: Record<string, number> = {};
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Record<string, unknown>;
          if (
            data.senderRole === 'client' &&
            !data.read &&
            typeof data.clientId === 'string' &&
            data.clientId
          ) {
            counts[data.clientId] = (counts[data.clientId] ?? 0) + 1;
          }
        });
        onUnreadMap(counts);
      },
      (error) => {
        console.warn('[Kinevalis Chat] Operator unread listener error:', error);
      }
    );
  }
}

export const chatService = new ChatService();
