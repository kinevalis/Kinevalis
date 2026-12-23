import type { AppRole } from './anthropometry';

export interface ChatMessage {
  id: string;
  clientId: string;
  operatorId: string;
  senderRole: AppRole;
  senderName: string;
  text: string;
  createdAtMs: number;
  read: boolean;
}
