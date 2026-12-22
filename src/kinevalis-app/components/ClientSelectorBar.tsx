import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Briefcase, Check, ChevronDown, Search, Trash2, User, UserPlus, X } from 'lucide-react';
import type { ClientProfile, OperatorProfile } from '../types/anthropometry';
import { resolveClientAge } from '../utils/birthDate';
import { formatItalianDate } from '../utils/calculations';
import { getClientFullName } from '../utils/storage';
import { ClientAvatar } from './ui/ClientAvatar';

interface ClientSelectorBarProps {
  clients: ClientProfile[];
  activeClient: ClientProfile;
  operator: OperatorProfile;
  isProfileOpen: boolean;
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

  const canDeleteAnyClient = clients.length > 1;
  const showSearchInput = clients.length >= 4;

  const filteredClients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter((c) => getClientFullName(c).toLowerCase().includes(q));
  }, [clients, searchQuery]);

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
    if (!pendingDeleteClient || !canDeleteAnyClient) return;
    const targetId = pendingDeleteClient.id;
    setPendingDeleteClient(null);
    setMenuOpen(false);
    onDeleteClient(targetId);
  };

  const fullName = getClientFullName(activeClient);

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
          className="text-[14px] sm:text-[15px] font-semibold tracking-tight text-[#111113] dark:text-white leading-snug"
        >
          Eliminare {getClientFullName(pendingDeleteClient)}?
        </h3>
        <p
          id="delete-client-confirm-desc"
          className="text-[12px] leading-relaxed text-[#6E6E73] dark:text-[#8E8E93]"
        >
          Questa azione è irreversibile e rimuoverà definitivamente da questo dispositivo tutti
          i dati collegati: rilevazioni antropometriche e pre-test, allenamenti, diario
          alimentare, target calorici, fase energetica, idratazione, questionari Daily Wellness
          e storico.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-0.5">
        <button
          type="button"
          onClick={() => setPendingDeleteClient(null)}
          className="h-10 px-3 rounded-[10px] bg-[#F2F2F7] hover:bg-[#E5E5EA] dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] text-[13px] font-medium text-[#111113] dark:text-white transition-colors cursor-pointer"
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

  const clientListContent = (
    <>
      {showSearchInput && (
        <div className="px-3 py-2 border-b border-[#E5E5EA] dark:border-[#222225] shrink-0">
          <div className="relative flex items-center">
            <Search
              strokeWidth={1.75}
              className="pointer-events-none absolute left-2.5 w-3.5 h-3.5 text-[#6E6E73] dark:text-[#8E8E93]"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cerca cliente..."
              aria-label="Cerca cliente"
              className="w-full h-9 pl-8 pr-7 rounded-[8px] bg-[#F2F2F7] dark:bg-[#1C1C1E] text-[13px] text-[#111113] dark:text-white placeholder:text-[#6E6E73]/65 dark:placeholder:text-[#8E8E93]/60 focus:outline-none focus:ring-1 focus:ring-[#2563EB] dark:focus:ring-[#3B82F6]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Cancella ricerca"
                className="absolute right-2 text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-white cursor-pointer"
              >
                <X strokeWidth={1.75} className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      <div
        className={`overflow-y-auto divide-y divide-[#E5E5EA] dark:divide-[#222225] ${
          isMobile ? 'flex-1 min-h-0' : 'max-h-64'
        }`}
      >
        {filteredClients.length === 0 ? (
          <div className="px-4 py-5 text-center text-[12px] text-[#6E6E73] dark:text-[#8E8E93]">
            Nessun cliente corrisponde alla ricerca.
          </div>
        ) : (
          filteredClients.map((client) => {
            const isSelected = client.id === activeClient.id;
            const clientLabel = getClientFullName(client);
            const resolvedAge = resolveClientAge(client);
            const birthDateLabel = client.birthDate
              ? formatItalianDate(client.birthDate)
              : null;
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
                className="flex items-center justify-between gap-1.5 hover:bg-[#F5F5F7] dark:hover:bg-[#1C1C1E] transition-colors"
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
                      <div
                        className={`text-[14px] sm:text-[13px] truncate ${
                          isSelected
                            ? 'font-semibold text-[#111113] dark:text-white'
                            : 'font-medium text-[#111113] dark:text-white/90'
                        }`}
                      >
                        {clientLabel}
                      </div>
                      <div className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93] tabular-nums mt-0.5 truncate">
                        {identityMeta && <>{identityMeta} · </>}
                        {client.measurements.length}{' '}
                        {client.measurements.length === 1 ? 'rilevazione' : 'rilevazioni'} ·{' '}
                        {client.workoutSessions.length}{' '}
                        {client.workoutSessions.length === 1 ? 'seduta' : 'sedute'}
                      </div>
                    </div>
                  </div>
                  {isSelected && (
                    <Check
                      strokeWidth={1.75}
                      className="w-4 h-4 text-[#111113] dark:text-white shrink-0"
                    />
                  )}
                </button>

                <button
                  type="button"
                  disabled={!canDeleteAnyClient}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!canDeleteAnyClient) return;
                    setPendingDeleteClient(client);
                  }}
                  aria-label={
                    canDeleteAnyClient
                      ? `Elimina cliente ${clientLabel}`
                      : 'Impossibile eliminare l’ultimo profilo attivo'
                  }
                  title={
                    canDeleteAnyClient
                      ? `Elimina ${clientLabel}`
                      : 'Aggiungi un altro cliente prima di eliminare questo profilo'
                  }
                  className={`mr-2 sm:mr-1.5 h-9 w-9 min-h-[36px] min-w-[36px] rounded-[8px] flex items-center justify-center shrink-0 transition-colors ${
                    canDeleteAnyClient
                      ? 'text-[#8E8E93] hover:text-[#111113] dark:hover:text-white hover:bg-[#111113]/[0.06] dark:hover:bg-white/[0.08] cursor-pointer'
                      : 'text-[#8E8E93] opacity-35 cursor-not-allowed'
                  }`}
                >
                  <Trash2 strokeWidth={1.75} className="w-[15px] h-[15px]" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {!canDeleteAnyClient && (
        <div className="px-4 sm:px-3.5 py-2 border-t border-[#E5E5EA] dark:border-[#222225] text-[11px] leading-snug text-[#6E6E73] dark:text-[#8E8E93] shrink-0">
          Aggiungi almeno un altro cliente prima di eliminare l&apos;ultimo profilo attivo.
        </div>
      )}

      <div className="border-t border-[#E5E5EA] dark:border-[#222225] p-2 sm:p-1.5 space-y-1 shrink-0">
        <button
          type="button"
          onClick={() => {
            closeMenu();
            onStartNewClientOnboarding();
          }}
          className="w-full h-10 px-2.5 rounded-[10px] text-[13px] sm:text-xs font-semibold text-[#111113] dark:text-white hover:bg-[#F5F5F7] dark:hover:bg-[#1C1C1E] flex items-center gap-2 transition-colors cursor-pointer"
        >
          <UserPlus strokeWidth={1.75} className="w-4 h-4 text-[#6E6E73] dark:text-[#8E8E93]" />
          <span>Nuovo cliente</span>
        </button>

        <button
          type="button"
          onClick={() => {
            closeMenu();
            onOpenOperatorProfile();
          }}
          className="w-full h-9 px-2.5 rounded-[8px] text-[12px] sm:text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-white hover:bg-[#F5F5F7] dark:hover:bg-[#1C1C1E] flex items-center justify-between gap-2 transition-colors cursor-pointer"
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
        aria-label={`Cliente attivo: ${fullName}. Tocca per gestire profilo o cambiare cliente`}
        title={fullName}
        className="inline-flex items-center gap-1.5 sm:gap-2 h-8 sm:h-9 px-1.5 sm:px-2 rounded-[10px] border border-[#E5E5EA] dark:border-[#222225] sm:border-transparent bg-[#F5F5F7] dark:bg-[#111113] sm:bg-transparent sm:dark:bg-transparent hover:bg-[#EBEBF0] dark:hover:bg-[#1C1C1E] sm:hover:bg-[#111113]/[0.05] sm:dark:hover:bg-white/[0.07] shrink-0 sm:shrink min-w-0 sm:max-w-[260px] md:max-w-[340px] whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111113]/25 dark:focus-visible:ring-white/30"
      >
        {/* Mobile (< 640px) & Tablet/Desktop (>= 640px): circular avatar photo or 2-letter initials */}
        <ClientAvatar client={activeClient} size="xs" />

        <span className="hidden sm:inline truncate text-[13px] font-semibold text-[#111113] dark:text-white">
          {fullName}
        </span>

        <ChevronDown
          strokeWidth={2}
          aria-hidden="true"
          className={`w-3.5 h-3.5 text-[#6E6E73] dark:text-[#8E8E93] shrink-0 transition-transform duration-150 ${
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
              className="w-full max-w-[1600px] mx-auto px-3.5 sm:px-6 lg:px-10 pt-[58px]"
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  closeMenu();
                }
              }}
            >
              <div
                role={pendingDeleteClient ? undefined : 'listbox'}
                aria-label={pendingDeleteClient ? undefined : 'Seleziona cliente'}
                className="sm:ml-[156px] w-80 max-w-[calc(100vw-3rem)] rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] shadow-lg overflow-hidden"
              >
                {pendingDeleteClient ? (
                  deleteConfirmationContent
                ) : (
                  <>
                    <div className="px-3.5 py-2.5 border-b border-[#E5E5EA] dark:border-[#222225] flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">
                        Clienti ({clients.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          closeMenu();
                          onOpenProfile();
                        }}
                        className={`text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                          isProfileOpen
                            ? 'text-[#111113] dark:text-white underline underline-offset-2'
                            : 'text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-white'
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
              className="w-full max-w-[calc(100vw-2rem)] max-h-[80vh] flex flex-col rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] overflow-hidden"
            >
              {pendingDeleteClient ? (
                deleteConfirmationContent
              ) : (
                <>
                  <div className="px-4 py-3 border-b border-[#E5E5EA] dark:border-[#222225] flex items-center justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[14px] font-semibold tracking-tight text-[#111113] dark:text-white truncate">
                        Clienti
                      </span>
                      <span className="text-[12px] tabular-nums text-[#6E6E73] dark:text-[#8E8E93]">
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
                            ? 'text-[#111113] dark:text-white underline underline-offset-2'
                            : 'text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-white'
                        }`}
                      >
                        <User strokeWidth={1.75} className="w-3.5 h-3.5" />
                        <span>Profilo & Fit Check</span>
                      </button>
                      <button
                        type="button"
                        onClick={closeMenu}
                        aria-label="Chiudi selettore clienti"
                        className="h-8 w-8 -mr-1.5 rounded-lg text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-white flex items-center justify-center cursor-pointer"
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
