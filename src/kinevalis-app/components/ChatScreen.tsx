import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Link2,
  Lock,
  MessageCircle,
  Send,
} from 'lucide-react';
import type { AppRole, ClientProfile } from '../types/anthropometry';
import type { ChatMessage } from '../types/chat';
import { chatService } from '../services/chatService';
import { ClientAvatar } from './ui/ClientAvatar';

interface ChatScreenProps {
  open: boolean;
  role: AppRole;
  client: ClientProfile;
  operatorId?: string;
  senderName: string;
  peerName: string;
  onClose: () => void;
  onOpenLinkOperator?: () => void;
}

const TIME_FORMATTER = new Intl.DateTimeFormat('it-IT', {
  hour: '2-digit',
  minute: '2-digit',
});

const DAY_MONTH_FORMATTER = new Intl.DateTimeFormat('it-IT', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

const FULL_DATE_FORMATTER = new Intl.DateTimeFormat('it-IT', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

function toLocalDayKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDateSeparatorLabel(ms: number, now: Date): string {
  const target = new Date(ms);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetStart = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate()
  ).getTime();
  const diffDays = Math.round((todayStart - targetStart) / 86_400_000);

  if (diffDays === 0) return 'Oggi';
  if (diffDays === 1) return 'Ieri';

  const raw =
    target.getFullYear() === now.getFullYear()
      ? DAY_MONTH_FORMATTER.format(target)
      : FULL_DATE_FORMATTER.format(target);
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function getInitialsFromName(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'OP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function ChatScreen({
  open,
  role,
  client,
  operatorId,
  senderName,
  peerName,
  onClose,
  onOpenLinkOperator,
}: ChatScreenProps) {
  const resolvedOperatorId = operatorId ?? '';
  const hasLinkedConversation = Boolean(client.id && resolvedOperatorId);

  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    hasLinkedConversation
      ? chatService.getCachedConversation(client.id, resolvedOperatorId)
      : []
  );
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const hasScrolledInitiallyRef = useRef(false);
  const prevMessageCountRef = useRef(0);

  // Lock background body scroll and support Escape close while chat is open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  // Adapt smoothly to smartphone virtual keyboards via VisualViewport API
  useEffect(() => {
    if (!open || typeof window === 'undefined' || !window.visualViewport) {
      setViewportHeight(null);
      return;
    }

    const vv = window.visualViewport;
    const handleResize = () => {
      setViewportHeight(Math.round(vv.height));
      window.requestAnimationFrame(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
      });
    };

    handleResize();
    vv.addEventListener('resize', handleResize);
    return () => {
      vv.removeEventListener('resize', handleResize);
      setViewportHeight(null);
    };
  }, [open]);

  // Real-time Firestore subscription with instant localStorage cache hydration
  useEffect(() => {
    if (!open) return;
    hasScrolledInitiallyRef.current = false;
    prevMessageCountRef.current = 0;
    setSendError(null);

    if (!hasLinkedConversation) {
      setMessages([]);
      return;
    }

    const cached = chatService.getCachedConversation(client.id, resolvedOperatorId);
    setMessages(cached);

    const unsubscribe = chatService.subscribeConversation(
      client.id,
      resolvedOperatorId,
      (nextMessages) => {
        setMessages(nextMessages);
      }
    );

    return () => unsubscribe();
  }, [open, hasLinkedConversation, client.id, resolvedOperatorId]);

  // Automatically mark incoming unread messages as read while chat is open
  useEffect(() => {
    if (!open || !hasLinkedConversation || messages.length === 0) return;
    const hasUnreadIncoming = messages.some(
      (msg) => msg.senderRole !== role && !msg.read
    );
    if (!hasUnreadIncoming) return;
    void chatService.markMessagesAsRead(messages, role);
  }, [open, hasLinkedConversation, messages, role]);

  // Auto-scroll to latest message on open and whenever new messages arrive
  useEffect(() => {
    if (!open) return;
    const count = messages.length;
    if (!hasScrolledInitiallyRef.current) {
      hasScrolledInitiallyRef.current = true;
      prevMessageCountRef.current = count;
      window.requestAnimationFrame(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
      });
      return;
    }

    if (count > prevMessageCountRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
    prevMessageCountRef.current = count;
  }, [open, messages.length]);

  // Auto-expand textarea up to 120px height
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(el.scrollHeight, 120);
    el.style.height = `${Math.max(40, nextHeight)}px`;
  }, [draft, open]);

  // Group messages by local calendar day for WhatsApp-style date separators
  const groupedMessages = useMemo(() => {
    const now = new Date();
    const groups: Array<{
      dayKey: string;
      label: string;
      items: ChatMessage[];
    }> = [];

    for (const msg of messages) {
      const dayKey = toLocalDayKey(msg.createdAtMs);
      const lastGroup = groups[groups.length - 1];
      if (!lastGroup || lastGroup.dayKey !== dayKey) {
        groups.push({
          dayKey,
          label: formatDateSeparatorLabel(msg.createdAtMs, now),
          items: [msg],
        });
      } else {
        lastGroup.items.push(msg);
      }
    }

    return groups;
  }, [messages]);

  const handleSend = async () => {
    if (!hasLinkedConversation || isSending) return;
    const trimmed = draft.trim();
    if (!trimmed) return;

    setSendError(null);
    setIsSending(true);
    setDraft('');

    const result = await chatService.sendMessage({
      clientId: client.id,
      operatorId: resolvedOperatorId,
      senderRole: role,
      senderName,
      text: trimmed,
    });

    setIsSending(false);

    if (!result.ok) {
      setDraft(trimmed);
      setSendError(result.error ?? 'Impossibile inviare il messaggio.');
      return;
    }

    window.requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    });
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter') return;
    if (e.shiftKey || e.nativeEvent.isComposing) return;

    // On touch/mobile devices Enter inserts a newline; dedicated Send button submits
    const isTouchDevice =
      typeof window !== 'undefined' &&
      window.matchMedia('(pointer: coarse)').matches;
    if (isTouchDevice) return;

    e.preventDefault();
    void handleSend();
  };

  if (!open || typeof document === 'undefined') {
    return null;
  }

  const peerInitials = getInitialsFromName(peerName);
  const canSend = hasLinkedConversation && draft.trim().length > 0 && !isSending;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Chat con ${peerName}`}
      style={viewportHeight ? { height: `${viewportHeight}px` } : undefined}
      className="fixed inset-x-0 top-0 z-50 h-[100dvh] flex flex-col bg-[#F5F7FA] dark:bg-[#000000] text-slate-800 dark:text-white transition-colors"
    >
      {/* Fixed Top Chat Header */}
      <header className="shrink-0 bg-white/95 dark:bg-[#000000]/95 backdrop-blur-md border-b border-slate-200/90 dark:border-[#222225] shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
        <div className="max-w-3xl mx-auto h-[58px] px-3 sm:px-4 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi chat e torna indietro"
            title="Indietro"
            className="h-10 w-10 -ml-1.5 rounded-[10px] text-slate-500 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.07] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <ArrowLeft strokeWidth={2} className="w-5 h-5" />
          </button>

          {role === 'operator' ? (
            <ClientAvatar client={client} size="sm" />
          ) : (
            <div
              aria-hidden="true"
              className="w-9 h-9 rounded-full bg-slate-700 dark:bg-[#1C1C1E] border border-slate-300 dark:border-[#2C2C2E] text-white text-[12px] font-semibold tracking-tight flex items-center justify-center shrink-0 select-none"
            >
              {peerInitials}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-semibold tracking-tight text-slate-800 dark:text-white truncate leading-snug">
              {peerName}
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#8E8E93] truncate leading-tight mt-0.5 flex items-center gap-1">
              <Lock strokeWidth={1.8} className="w-2.5 h-2.5 shrink-0 opacity-75" />
              <span className="truncate">
                Chat privata Kinevalis · Nessun numero condiviso
              </span>
            </p>
          </div>
        </div>
      </header>

      {/* Central Scrollable Messages Canvas */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <div className="max-w-3xl mx-auto min-h-full px-3 sm:px-5 py-4 flex flex-col justify-end md:border-x md:border-slate-200/80 md:dark:border-[#222225]/70">
          {!hasLinkedConversation ? (
            <div className="my-auto mx-auto max-w-sm w-full rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none p-6 text-center space-y-3.5">
              <div className="w-11 h-11 mx-auto rounded-full bg-slate-100 dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] flex items-center justify-center text-slate-600 dark:text-[#8E8E93]">
                <Link2 strokeWidth={1.75} className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-[15px] font-semibold tracking-tight text-slate-800 dark:text-white">
                  Collega il tuo Operatore
                </h3>
                <p className="text-[12px] leading-relaxed text-slate-600 dark:text-[#8E8E93]">
                  Inserisci il codice Operatore (KVO-XXXXXX) dal tuo profilo per attivare
                  la chat privata diretta in tempo reale su Kinevalis.
                </p>
              </div>
              {onOpenLinkOperator && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLinkOperator();
                  }}
                  className="w-full h-10 px-4 rounded-[10px] bg-slate-800 hover:bg-slate-700 dark:bg-white dark:hover:bg-[#E5E5EA] text-white dark:text-[#111113] text-[13px] font-semibold transition-colors cursor-pointer"
                >
                  Collega Codice Operatore
                </button>
              )}
            </div>
          ) : messages.length === 0 ? (
            <div className="my-auto mx-auto max-w-sm w-full rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none p-6 text-center space-y-2.5">
              <div className="w-10 h-10 mx-auto rounded-full bg-slate-100 dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] flex items-center justify-center text-slate-600 dark:text-[#8E8E93]">
                <MessageCircle strokeWidth={1.75} className="w-[18px] h-[18px]" />
              </div>
              <div className="space-y-1">
                <h3 className="text-[14px] font-semibold tracking-tight text-slate-800 dark:text-white">
                  Inizia la conversazione con {peerName}
                </h3>
                <p className="text-[12px] leading-relaxed text-slate-600 dark:text-[#8E8E93]">
                  Tutti i messaggi sono sincronizzati in tempo reale tra i vostri profili
                  Kinevalis, senza condividere numeri di telefono.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {groupedMessages.map((group) => (
                <section
                  key={group.dayKey}
                  aria-label={group.label}
                  className="space-y-2"
                >
                  {/* Minimalist Date Separator */}
                  <div className="flex items-center gap-3 py-1.5">
                    <span
                      className="flex-1 h-px bg-slate-200 dark:bg-[#222225]"
                      aria-hidden="true"
                    />
                    <span className="text-[11px] font-medium tracking-tight text-slate-500 dark:text-[#8E8E93] whitespace-nowrap">
                      {group.label}
                    </span>
                    <span
                      className="flex-1 h-px bg-slate-200 dark:bg-[#222225]"
                      aria-hidden="true"
                    />
                  </div>

                  {/* Day Message Bubbles */}
                  <div className="space-y-1.5">
                    {group.items.map((msg) => {
                      const isSent = msg.senderRole === role;
                      const formattedTime = TIME_FORMATTER.format(
                        new Date(msg.createdAtMs)
                      );

                      return (
                        <div
                          key={msg.id}
                          className={`flex ${isSent ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[82%] sm:max-w-[70%] px-3.5 py-2 rounded-2xl ${
                              isSent
                                ? 'bg-blue-600 dark:bg-[#2563EB] text-white shadow-sm dark:shadow-none rounded-br-[5px]'
                                : 'bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none text-slate-800 dark:text-white rounded-bl-[5px]'
                            }`}
                          >
                            <p className="text-[14px] leading-[1.45] whitespace-pre-wrap break-words">
                              {msg.text}
                            </p>
                            <div
                              className={`mt-1 flex items-center justify-end gap-1 text-[10px] leading-none tabular-nums select-none ${
                                isSent
                                  ? 'text-white/80'
                                  : 'text-slate-500 dark:text-[#8E8E93]'
                              }`}
                            >
                              <span>{formattedTime}</span>
                              {isSent &&
                                (msg.read ? (
                                  <CheckCheck
                                    strokeWidth={2.2}
                                    aria-label="Visualizzato"
                                    className="w-3.5 h-3.5 text-emerald-200 dark:text-[#6EE7B7] shrink-0"
                                  />
                                ) : (
                                  <Check
                                    strokeWidth={2}
                                    aria-label="Inviato"
                                    className="w-3.5 h-3.5 text-white/75 shrink-0"
                                  />
                                ))}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}

          <div ref={messagesEndRef} className="h-1 shrink-0" />
        </div>
      </div>

      {/* Sticky Bottom Composer */}
      {hasLinkedConversation && (
        <div className="sticky bottom-0 shrink-0 bg-white/95 dark:bg-[#000000]/95 backdrop-blur-md border-t border-slate-200/90 dark:border-[#222225] pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
          <div className="max-w-3xl mx-auto px-3 sm:px-4 space-y-2">
            {sendError && (
              <div
                role="alert"
                className="px-3 py-1.5 rounded-[8px] bg-red-50 dark:bg-[#EF4444]/10 border border-red-200 dark:border-[#EF4444]/30 text-[12px] text-red-700 dark:text-[#F87171] flex items-center justify-between gap-2"
              >
                <span>{sendError}</span>
                <button
                  type="button"
                  onClick={() => setSendError(null)}
                  className="text-[11px] font-semibold underline cursor-pointer shrink-0"
                >
                  Chiudi
                </button>
              </div>
            )}

            <div className="flex items-end gap-2">
              <textarea
                ref={textareaRef}
                rows={1}
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  if (sendError) setSendError(null);
                }}
                onKeyDown={handleTextareaKeyDown}
                placeholder={`Scrivi un messaggio a ${peerName}...`}
                aria-label="Scrivi un messaggio"
                className="flex-1 min-w-0 min-h-[42px] max-h-[120px] resize-none rounded-[12px] bg-slate-100/90 focus:bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] px-3.5 py-2.5 text-[16px] sm:text-[14px] leading-[1.35] text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/70 focus:outline-none focus:border-blue-600 dark:focus:border-[#3B82F6] transition-colors"
              />

              <button
                type="button"
                disabled={!canSend}
                onClick={() => void handleSend()}
                aria-label="Invia messaggio"
                title="Invia"
                className="h-[42px] w-[42px] rounded-[12px] bg-blue-600 hover:bg-blue-700 dark:bg-[#2563EB] text-white flex items-center justify-center shrink-0 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <Send strokeWidth={2} className="w-[18px] h-[18px]" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}
