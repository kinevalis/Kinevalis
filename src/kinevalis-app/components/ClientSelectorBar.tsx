import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Briefcase, Check, ChevronDown, Lock, Search, Trash2, User, UserPlus, X } from 'lucide-react';
import type { ClientProfile, OperatorProfile } from '../types/anthropometry';
import { resolveClientAge } from '../utils/birthDate';
import { formatItalianDate } from '../utils/calculations';
import { getClientFullName, isOperatorPersonalClient } from '../utils/storage';
import { ClientAvatar } from './ui/ClientAvatar';

interface ClientSelectorBarProps {
  clients: ClientProfile[];
  activeClient: ClientProfile;
  operator: OperatorProfile;
  isProfileOpen: boolean;
  unreadByClientId?: Record<string, number>;
  onSelectClient: (clientId: string) => void;
  onOpenProfile: () => void;
  onStartNewClientOnboarding: () => void;
  onDeleteClient: (clientId: string) => void;
  onOpenOperatorProfile: () => void;
}

export function ClientSelectorBar({
  clients,
  activeClient,
  operator,
  isProfileOpen,
  unreadByClientId,
  onSelectClient,
  onOpenProfile,
  onStartNewClientOnboarding,
  onDeleteClient,
  onOpenOperatorProfile,
}: ClientSelectorBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingDeleteClient, setPendingDeleteClient] = useState<ClientProfile | null>(null);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 640px)').matches : false
  );

  const personalClient = useMemo(
    () => clients.find((c) => isOperatorPersonalClient(c, operator)) ?? null,
    [clients, operator]
  );

  const externalClients = useMemo(
    () => clients.filter((c) => !isOperatorPersonalClient(c, operator)),
    [clients, operator]
  );

  const isActivePersonal = isOperatorPersonalClient(activeClient, operator);
  const canDeleteAnyExternal = clients.length > 1;
  const showSearchInput = clients.length >= 4;

  const otherClientsUnreadCount = useMemo(() => {
    if (!unreadByClientId) return 0;
    return externalClients.reduce((sum, c) => {
      if (c.id === activeClient.id) return sum;
      return sum + (unreadByClientId[c.id] ?? 0);
    }, 0);
  }, [externalClients, activeClient.id, unreadByClientId]);

  const { filteredPersonalClient, filteredExternalClients } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return {
        filteredPersonalClient: personalClient,
        filteredExternalClients: externalClients,
      };
    }

    const matchesPersonal =
      personalClient &&
      (getClientFullName(personalClient).toLowerCase().includes(q) ||
        'profilo personale'.includes(q) ||
        'il mio profilo'.includes(q));

    return {
      filteredPersonalClient: matchesPersonal ? personalClient : null,
      filteredExternalClients: externalClients.filter((c) =>
        getClientFullName(c).toLowerCase().includes(q)
      ),
    };
  }, [personalClient, externalClients, searchQuery]);

  // Sync mobile viewport breakpoint (max-width: 640px)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)');
    const handleChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  // Reset confirmation and search whenever menu closes or pending client no longer exists
  useEffect(() => {
    if (!menuOpen) {
      setPendingDeleteClient(null);
      setSearchQuery('');
      return;
    }
    if (pendingDeleteClient && !clients.some((c) => c.id === pendingDeleteClient.id)) {
      setPendingDeleteClient(null);
    }
  }, [menuOpen, clients, pendingDeleteClient]);

  // Lock background scroll while mobile modal is open
  useEffect(() => {
    if (!menuOpen || !isMobile) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [menuOpen, isMobile]);

  // Close confirmation first, then menu, on Escape
  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pendingDeleteClient) {
          setPendingDeleteClient(null);
        } else {
          setMenuOpen(false);
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen, pendingDeleteClient]);

  const closeMenu = () => {
    setPendingDeleteClient(null);
    setSearchQuery('');
    setMenuOpen(false);
  };

  const handleConfirmDelete = () => {
    if (
      !pendingDeleteClient ||
      !canDeleteAnyExternal ||
      isOperatorPersonalClient(pendingDeleteClient, operator)
    ) {
      return;
    }
    const targetId = pendingDeleteClient.id;
    setPendingDeleteClient(null);
    setMenuOpen(false);
    onDeleteClient(targetId);
  };

  const fullName = getClientFullName(activeClient);

  const renderClientRow = (client: ClientProfile, isPersonalRow: boolean) => {
    const isSelected = client.id === activeClient.id;
    const clientLabel = getClientFullName(client);
    const clientUnreadCount = !isPersonalRow
      ? unreadByClientId?.[client.id] ?? 0
      : 0;
    const resolvedAge = resolveClientAge(client);
    const birthDateLabel = client.birthDate ? formatItalianDate(client.birthDate) : null;
    const identityMeta =
      birthDateLabel && resolvedAge !== null
        ? `${birthDateLabel} (${resolvedAge} anni)`
        : birthDateLabel
        ? birthDateLabel
        : resolvedAge !== null
        ? `${resolvedAge} anni`
        : null;

    return (
      <div
        key={client.id}
        className={`flex items-center justify-between gap-1.5 transition-colors ${
          isPersonalRow
            ? 'bg-slate-100/75 dark:bg-[#161618] hover:bg-slate-200/80/70 dark:hover:bg-[#1C1C1E]'
            : 'hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E]'
        }`}
      >
        <button
          type="button"
          role="option"
          aria-selected={isSelected}
          onClick={() => {
            onSelectClient(client.id);
            closeMenu();
          }}
          className="flex-1 min-w-0 pl-3.5 pr-2 py-3 sm:py-2.5 flex items-center justify-between gap-2.5 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <ClientAvatar client={client} size="md" selected={isSelected} />

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`text-[14px] sm:text-[13px] truncate ${
                    isSelected
                      ? 'font-semibold text-slate-800 dark:text-white'
                      : 'font-medium text-slate-800 dark:text-white/90'
                  }`}
                >
                  {clientLabel}
                </span>
                {isPersonalRow && (
                  <span className="px-1.5 py-0.5 rounded-[5px] border border-[#2563EB]/30 dark:border-[#3B82F6]/35 bg-[#2563EB]/[0.07] dark:bg-[#3B82F6]/[0.12] text-[10px] font-semibold tracking-tight text-blue-700 dark:text-[#60A5FA] whitespace-nowrap shrink-0">
                    Profilo Personale
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-[#8E8E93] tabular-nums mt-0.5 truncate">
                {identityMeta && <>{identityMeta} · </>}
                {client.measurements.length}{' '}
                {client.measurements.length === 1 ? 'rilevazione' : 'rilevazioni'} ·{' '}
                {client.workoutSessions.length}{' '}
                {client.workoutSessions.length === 1 ? 'seduta' : 'sedute'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {clientUnreadCount > 0 && (
              <span
                aria-label={`${clientUnreadCount} ${
                  clientUnreadCount === 1
                    ? 'messaggio non letto'
                    : 'messaggi non letti'
                }`}
                title={`${clientUnreadCount} ${
                  clientUnreadCount === 1
                    ? 'messaggio non letto'
                    : 'messaggi non letti'
                }`}
                className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#DC2626] dark:bg-[#EF4444] text-white text-[10px] font-bold leading-none tabular-nums inline-flex items-center justify-center shrink-0"
              >
                {clientUnreadCount > 99 ? '99+' : clientUnreadCount}
              </span>
            )}
            {isSelected && (
              <Check
                strokeWidth={1.75}
                className="w-4 h-4 text-slate-800 dark:text-white shrink-0"
              />
            )}
          </div>
        </button>

        {isPersonalRow ? (
          <span
            title="Profilo Personale protetto dall'eliminazione"
            aria-label="Profilo Personale protetto dall'eliminazione"
            className="mr-2 sm:mr-1.5 h-9 w-9 min-h-[36px] min-w-[36px] rounded-[8px] flex items-center justify-center shrink-0 text-slate-500"
          >
            <Lock strokeWidth={1.75} className="w-[14px] h-[14px]" />
          </span>
        ) : (
          <button
            type="button"
            disabled={!canDeleteAnyExternal}
            onClick={(e) => {
              e.stopPropagation();
              if (!canDeleteAnyExternal) return;
              setPendingDeleteClient(client);
            }}
            aria-label={
              canDeleteAnyExternal
                ? `Elimina cliente ${clientLabel}`
                : 'Impossibile eliminare l’ultimo profilo attivo'
            }
            title={
              canDeleteAnyExternal
                ? `Elimina ${clientLabel}`
                : 'Aggiungi un altro cliente prima di eliminare questo profilo'
            }
            className={`mr-2 sm:mr-1.5 h-9 w-9 min-h-[36px] min-w-[36px] rounded-[8px] flex items-center justify-center shrink-0 transition-colors ${
              canDeleteAnyExternal
                ? 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-[#111113]/[0.06] dark:hover:bg-white/[0.08] cursor-pointer'
                : 'text-slate-500 opacity-35 cursor-not-allowed'
            }`}
          >
            <Trash2 strokeWidth={1.75} className="w-[15px] h-[15px]" />
          </button>
        )}
      </div>
    );
  };

  const deleteConfirmationContent = pendingDeleteClient ? (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="delete-client-confirm-title"
      aria-describedby="delete-client-confirm-desc"
      className="p-4 space-y-3.5 bg-white dark:bg-[#111113]"
    >
      <div className="space-y-1.5">
        <h3
          id="delete-client-confirm-title"
          className="text-[14px] sm:text-[15px] font-semibold tracking-tight text-slate-800 dark:text-white leading-snug"
        >
          Eliminare {getClientFullName(pendingDeleteClient)}?
        </h3>
        <p
          id="delete-client-confirm-desc"
          className="text-[12px] leading-relaxed text-slate-600 dark:text-[#8E8E93]"
        >
          Questa azione è irreversibile e rimuoverà definitivamente tutti i dati collegati:
          rilevazioni antropometriche e pre-test, allenamenti, diario alimentare, target
          calorici, fase energetica, idratazione, questionari Daily Wellness e storico.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-0.5">
        <button
          type="button"
          onClick={() => setPendingDeleteClient(null)}
          className="h-10 px-3 rounded-[10px] bg-slate-100/90 hover:bg-slate-200/80 dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] text-[13px] font-medium text-slate-800 dark:text-white transition-colors cursor-pointer"
        >
          Annulla
        </button>
        <button
          type="button"
          onClick={handleConfirmDelete}
          className="h-10 px-3 rounded-[10px] bg-[#EF4444] hover:bg-[#DC2626] text-[13px] font-semibold text-white transition-colors cursor-pointer"
        >
          Elimina cliente
        </button>
      </div>
    </div>
  ) : null;

  const hasAnyVisibleRow =
    Boolean(filteredPersonalClient) || filteredExternalClients.length > 0;

  const clientListContent = (
    <>
      {showSearchInput && (
        <div className="px-3 py-2 border-b border-slate-200/90 dark:border-[#222225] shrink-0">
          <div className="relative flex items-center">
            <Search
              strokeWidth={1.75}
              className="pointer-events-none absolute left-2.5 w-3.5 h-3.5 text-slate-600 dark:text-[#8E8E93]"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cerca profilo o cliente..."
              aria-label="Cerca profilo o cliente"
              className="w-full h-9 pl-8 pr-7 rounded-[8px] bg-slate-100/90 dark:bg-[#1C1C1E] text-[13px] text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/60 focus:outline-none focus:ring-1 focus:ring-[#2563EB] dark:focus:ring-[#3B82F6]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Cancella ricerca"
                className="absolute right-2 text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X strokeWidth={1.75} className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      <div
        className={`overflow-y-auto ${
          isMobile ? 'flex-1 min-h-0' : 'max-h-72'
        }`}
      >
        {!hasAnyVisibleRow ? (
          <div className="px-4 py-5 text-center text-[12px] text-slate-600 dark:text-[#8E8E93]">
            Nessun profilo corrisponde alla ricerca.
          </div>
        ) : (
          <>
            {/* Pinned Operator Personal Profile at top */}
            {filteredPersonalClient && (
              <div className="border-b border-slate-200/90 dark:border-[#222225]">
                {renderClientRow(filteredPersonalClient, true)}
              </div>
            )}

            {/* External Clients Section */}
            {externalClients.length > 0 ? (
              <>
                <div className="px-3.5 py-1.5 bg-slate-100/75 dark:bg-[#0D0D0F] border-b border-slate-200/90 dark:border-[#222225] flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-[#8E8E93]">
                  <span>Clienti ({externalClients.length})</span>
                </div>
                {filteredExternalClients.length > 0 ? (
                  <div className="divide-y divide-slate-200/80 dark:divide-[#222225]">
                    {filteredExternalClients.map((client) => renderClientRow(client, false))}
                  </div>
                ) : (
                  <div className="px-4 py-3.5 text-center text-[12px] text-slate-600 dark:text-[#8E8E93]">
                    Nessun cliente esterno trovato.
                  </div>
                )}
              </>
            ) : (
              <div className="px-3.5 py-2.5 text-[11px] leading-snug text-slate-600 dark:text-[#8E8E93]">
                Nessun cliente esterno aggiunto. Usa <strong className="font-semibold text-slate-800 dark:text-white">Nuovo cliente</strong> o collega un codice KVC per iniziare.
              </div>
            )}
          </>
        )}
      </div>

      <div className="border-t border-slate-200/90 dark:border-[#222225] p-2 sm:p-1.5 space-y-1 shrink-0">
        <button
          type="button"
          onClick={() => {
            closeMenu();
            onStartNewClientOnboarding();
          }}
          className="w-full h-10 px-2.5 rounded-[10px] text-[13px] sm:text-xs font-semibold text-slate-800 dark:text-white hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E] flex items-center gap-2 transition-colors cursor-pointer"
        >
          <UserPlus strokeWidth={1.75} className="w-4 h-4 text-slate-600 dark:text-[#8E8E93]" />
          <span>Nuovo cliente</span>
        </button>

        <button
          type="button"
          onClick={() => {
            closeMenu();
            onOpenOperatorProfile();
          }}
          className="w-full h-9 px-2.5 rounded-[8px] text-[12px] sm:text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E] flex items-center justify-between gap-2 transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 min-w-0 truncate">
            <Briefcase strokeWidth={1.75} className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Profilo Operatore & Collega cliente</span>
          </span>
          <span className="text-[10px] font-semibold tracking-wider tabular-nums shrink-0">
            {operator.operatorCode}
          </span>
        </button>
      </div>
    </>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        aria-expanded={menuOpen}
        aria-haspopup={isMobile ? 'dialog' : 'listbox'}
        aria-label={
          isActivePersonal
            ? `Profilo Personale attivo: ${fullName}. Tocca per gestire profilo o cambiare cliente`
            : `Cliente attivo: ${fullName}. Tocca per gestire profilo o cambiare cliente`
        }
        title={isActivePersonal ? `${fullName} · Profilo Personale` : fullName}
        className="inline-flex items-center gap-1.5 sm:gap-2 h-8 sm:h-9 px-1.5 sm:px-2 rounded-[10px] border border-slate-200/90 dark:border-[#222225] sm:border-transparent bg-[#F5F7FA] dark:bg-[#111113] sm:bg-transparent sm:dark:bg-transparent hover:bg-slate-200/80 dark:hover:bg-[#1C1C1E] sm:hover:bg-slate-200/60 sm:dark:hover:bg-white/[0.07] min-w-0 flex-1 max-w-[145px] sm:max-w-[260px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/40 dark:focus-visible:ring-white/30"
      >
        {/* Circular avatar photo or 2-letter initials */}
        <ClientAvatar client={activeClient} size="xs" />

        <span className="min-w-0 flex-1 truncate text-left text-[12px] sm:text-[13px] font-semibold text-slate-800 dark:text-white">
          {fullName}
        </span>

        {isActivePersonal && (
          <span className="hidden md:inline-flex items-center px-1.5 py-0.5 rounded-[5px] border border-[#2563EB]/30 dark:border-[#3B82F6]/35 bg-[#2563EB]/[0.06] dark:bg-[#3B82F6]/[0.12] text-[10px] font-semibold tracking-tight text-blue-700 dark:text-[#60A5FA] shrink-0">
            Personale
          </span>
        )}

        {otherClientsUnreadCount > 0 && (
          <span
            aria-label={`${otherClientsUnreadCount} messaggi non letti da altri clienti`}
            title={`${otherClientsUnreadCount} messaggi non letti da altri clienti`}
            className="min-w-[16px] h-[16px] px-1 rounded-full bg-[#DC2626] dark:bg-[#EF4444] text-white text-[9px] font-bold leading-none tabular-nums inline-flex items-center justify-center shrink-0"
          >
            {otherClientsUnreadCount > 99 ? '99+' : otherClientsUnreadCount}
          </span>
        )}

        <ChevronDown
          strokeWidth={2}
          aria-hidden="true"
          className={`w-3.5 h-3.5 text-slate-600 dark:text-[#8E8E93] shrink-0 transition-transform duration-150 ${
            menuOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Desktop Portal Dropdown (Escapes header overflow-hidden cleanly) */}
      {menuOpen &&
        !isMobile &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                closeMenu();
              }
            }}
          >
            <div
              className="max-w-5xl mx-auto px-3.5 sm:px-6 pt-[58px]"
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  closeMenu();
                }
              }}
            >
              <div
                role={pendingDeleteClient ? undefined : 'listbox'}
                aria-label={pendingDeleteClient ? undefined : 'Seleziona cliente'}
                className="sm:ml-[156px] w-80 max-w-[calc(100vw-3rem)] rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-lg overflow-hidden"
              >
                {pendingDeleteClient ? (
                  deleteConfirmationContent
                ) : (
                  <>
                    <div className="px-3.5 py-2.5 border-b border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
                        Profili ({clients.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          closeMenu();
                          onOpenProfile();
                        }}
                        className={`text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                          isProfileOpen
                            ? 'text-slate-800 dark:text-white underline underline-offset-2'
                            : 'text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <User strokeWidth={1.75} className="w-3.5 h-3.5" />
                        <span>Profilo & Fit Check</span>
                      </button>
                    </div>

                    {clientListContent}
                  </>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Mobile Centered Modal via Portal */}
      {menuOpen &&
        isMobile &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            aria-label={pendingDeleteClient ? 'Conferma eliminazione cliente' : 'Seleziona cliente'}
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                closeMenu();
              }
            }}
          >
            <div
              role={pendingDeleteClient ? undefined : 'listbox'}
              aria-label={pendingDeleteClient ? undefined : 'Elenco clienti'}
              className="w-full max-w-[calc(100vw-2rem)] max-h-[80vh] flex flex-col rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden"
            >
              {pendingDeleteClient ? (
                deleteConfirmationContent
              ) : (
                <>
                  <div className="px-4 py-3 border-b border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[14px] font-semibold tracking-tight text-slate-800 dark:text-white truncate">
                        Profili
                      </span>
                      <span className="text-[12px] tabular-nums text-slate-600 dark:text-[#8E8E93]">
                        ({clients.length})
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          closeMenu();
                          onOpenProfile();
                        }}
                        className={`text-[12px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
                          isProfileOpen
                            ? 'text-slate-800 dark:text-white underline underline-offset-2'
                            : 'text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <User strokeWidth={1.75} className="w-3.5 h-3.5" />
                        <span>Profilo & Fit Check</span>
                      </button>
                      <button
                        type="button"
                        onClick={closeMenu}
                        aria-label="Chiudi selettore clienti"
                        className="h-8 w-8 -mr-1.5 rounded-lg text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white flex items-center justify-center cursor-pointer"
                      >
                        <X strokeWidth={1.75} className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {clientListContent}
                </>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
