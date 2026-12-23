import type { AppRole } from './anthropometry';

export interface ChatMessage {
  id: string;
  clientId: string;
  operatorId: string;
  senderRole: AppRole;
  senderName: string;
  text: string;
  /** Epoch milliseconds resolved from Firestore serverTimestamp (or local estimate while pending) */
  createdAtMs: number;
  read: boolean;
  /** True while the write is still pending server confirmation */
  pending?: boolean;
}

export interface SendChatMessageInput {
  clientId: string;
  operatorId: string;
  senderRole: AppRole;
  senderName: string;
  text: string;
}
