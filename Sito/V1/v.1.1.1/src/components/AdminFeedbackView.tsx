import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  Cloud,
  CloudOff,
  Copy,
  Lock,
  LogOut,
  Moon,
  Save,
  Search,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import {
  clearAdminSession,
  isAdminSessionUnlocked,
  markAdminSessionUnlocked,
  verifyAdminPasscode,
} from '../lib/adminAuth';
import {
  auth,
  FIREBASE_PROJECT_ID,
  googleProvider,
  isFirebaseConfigured,
} from '../lib/firebase';
import {
  deleteFeedbackEntry,
  FEEDBACK_CATEGORIES,
  FEEDBACK_STATUSES,
  readLocalFeedback,
  subscribeAdminFeedback,
  updateFeedbackEntry,
  type CommunityFeedbackItem,
  type FeedbackCategory,
  type FeedbackStatus,
} from '../services/feedbackStore';

interface AdminFeedbackViewProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onExitToSite: () => void;
}

type CategoryFilter = 'Tutte' | FeedbackCategory;
type StatusFilter = 'Tutti' | FeedbackStatus;

const CATEGORY_BADGE_STYLES: Record<FeedbackCategory, string> = {
  'Proposta Funzionalità':
    'border-[#2563EB]/30 bg-[#2563EB]/10 text-[#1D4ED8] dark:border-[#3B82F6]/35 dark:bg-[#3B82F6]/15 dark:text-[#93C5FD]',
  'Segnalazione Bug':
    'border-red-500/30 bg-red-500/10 text-red-700 dark:border-red-400/35 dark:bg-red-500/15 dark:text-red-300',
  'Nuovo Esercizio':
    'border-[#059669]/30 bg-[#059669]/10 text-[#047857] dark:border-[#10B981]/35 dark:bg-[#10B981]/15 dark:text-[#6EE7B7]',
  'Feedback Generale':
    'border-neutral-300 bg-neutral-100 text-neutral-700 dark:border-neutral-700 dark:bg-neutral-800/70 dark:text-neutral-300',
};

const STATUS_BADGE_STYLES: Record<FeedbackStatus, string> = {
  Nuovo:
    'border-[#2563EB]/35 bg-[#2563EB]/10 text-[#1D4ED8] dark:border-[#3B82F6]/40 dark:bg-[#3B82F6]/15 dark:text-[#93C5FD]',
  'In valutazione':
    'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-300',
  'In sviluppo':
    'border-neutral-400/50 bg-neutral-200/70 text-[#111113] dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-200',
  Risolto:
    'border-[#059669]/35 bg-[#059669]/10 text-[#047857] dark:border-[#10B981]/40 dark:bg-[#10B981]/15 dark:text-[#6EE7B7]',
};

const ROLE_TEXT_STYLES: Record<string, string> = {
  Operatore: 'text-[#1D4ED8] dark:text-[#60A5FA]',
  Cliente: 'text-[#047857] dark:text-[#34D399]',
  Visitatore: 'text-neutral-600 dark:text-neutral-400',
};

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const day = date.toLocaleDateString('it-IT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const time = date.toLocaleTimeString('it-IT', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${day} · ${time}`;
}

export function AdminFeedbackView({
  theme,
  onToggleTheme,
  onExitToSite,
}: AdminFeedbackViewProps) {
  const [unlocked, setUnlocked] = useState<boolean>(() => isAdminSessionUnlocked());
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [cloudLive, setCloudLive] = useState(false);
  const [cloudPermissionError, setCloudPermissionError] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [connectingCloud, setConnectingCloud] = useState(false);

  const [items, setItems] = useState<CommunityFeedbackItem[]>(() => readLocalFeedback());
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('Tutte');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('Tutti');
  const [searchQuery, setSearchQuery] = useState('');

  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savedNoteId, setSavedNoteId] = useState<string | null>(null);
  const [copiedContactId, setCopiedContactId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Observe Firebase Auth state (optional re-subscription if project rules require Auth)
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
    });
    return unsub;
  }, []);

  // Load local fallback immediately and attach real-time Firestore onSnapshot as soon as Admin is unlocked
  useEffect(() => {
    if (!unlocked) return;
    setItems(readLocalFeedback());

    if (!isFirebaseConfigured) {
      setCloudLive(false);
      return;
    }

    setCloudError(null);
    setCloudPermissionError(false);

    const unsubscribe = subscribeAdminFeedback(
      (mergedItems) => {
        setItems(mergedItems);
        setCloudLive(true);
        setCloudPermissionError(false);
        setCloudError(null);
      },
      (code) => {
        setCloudLive(false);
        if (code === 'permission-denied') {
          setCloudPermissionError(true);
          setCloudError(
            'Le regole Firestore del progetto kinevalis richiedono autorizzazione per leggere community_feedback. Puoi accedere con Google o verificare le regole della collezione.'
          );
        } else {
          setCloudError(
            'Connessione Firestore temporaneamente non disponibile. Visualizzazione dati da localStorage.'
          );
        }
      }
    );

    return () => {
      unsubscribe();
    };
  }, [unlocked, firebaseUser?.uid]);

  const handleUnlock = async (e: FormEvent) => {
    e.preventDefault();
    setVerifying(true);
    setAuthError(null);

    try {
      const ok = await verifyAdminPasscode(passcode);
      if (!ok) {
        setAuthError('Password amministratore non corretta.');
        return;
      }
      markAdminSessionUnlocked();
      setUnlocked(true);
      setPasscode('');
      setItems(readLocalFeedback());
    } finally {
      setVerifying(false);
    }
  };

  const handleLogoutAdmin = async () => {
    clearAdminSession();
    setUnlocked(false);
    setCloudLive(false);
    setCloudError(null);
    setConfirmDeleteId(null);
    if (isFirebaseConfigured && auth.currentUser) {
      try {
        await signOut(auth);
      } catch {
        // Ignore signOut error
      }
    }
  };

  const handleConnectCloud = async () => {
    if (!isFirebaseConfigured) return;
    setConnectingCloud(true);
    setCloudError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch {
      setCloudError(
        'Accesso Google non completato. Puoi continuare a gestire i feedback in locale.'
      );
    } finally {
      setConnectingCloud(false);
    }
  };

  const handleStatusChange = async (id: string, nextStatus: FeedbackStatus) => {
    setActionError(null);
    try {
      const updated = await updateFeedbackEntry(id, { status: nextStatus }, items);
      setItems(updated);
    } catch {
      setActionError(
        'Aggiornamento stato salvato in localStorage; sincronizzazione Firestore non riuscita.'
      );
      setItems(readLocalFeedback());
    }
  };

  const handleSaveInternalNote = async (item: CommunityFeedbackItem) => {
    setActionError(null);
    const draftValue =
      noteDrafts[item.id] !== undefined ? noteDrafts[item.id] : item.internalNote;
    try {
      const updated = await updateFeedbackEntry(
        item.id,
        { internalNote: draftValue },
        items
      );
      setItems(updated);
      setSavedNoteId(item.id);
      window.setTimeout(() => {
        setSavedNoteId((prev) => (prev === item.id ? null : prev));
      }, 2000);
    } catch {
      setActionError(
        'Nota salvata in localStorage; sincronizzazione Firestore non riuscita.'
      );
      setItems(readLocalFeedback());
    }
  };

  const handleDelete = async (id: string) => {
    setActionError(null);
    try {
      const updated = await deleteFeedbackEntry(id, items);
      setItems(updated);
      setConfirmDeleteId(null);
    } catch {
      setActionError(
        'Elemento rimosso da localStorage; eliminazione Firestore non riuscita.'
      );
      setItems(readLocalFeedback());
      setConfirmDeleteId(null);
    }
  };

  const handleCopyContact = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedContactId(id);
      window.setTimeout(() => {
        setCopiedContactId((prev) => (prev === id ? null : prev));
      }, 2000);
    } catch {
      setCopiedContactId(null);
    }
  };

  const counters = useMemo(() => {
    const total = items.length;
    const nuovi = items.filter((item) => item.status === 'Nuovo').length;
    const inLavorazione = items.filter(
      (item) => item.status === 'In valutazione' || item.status === 'In sviluppo'
    ).length;
    const risolti = items.filter((item) => item.status === 'Risolto').length;
    return { total, nuovi, inLavorazione, risolti };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'Tutte' && item.category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== 'Tutti' && item.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        item.title,
        item.description,
        item.category,
        item.status,
        item.role,
        item.contact,
        item.platform,
        item.section,
        item.exerciseName,
        item.muscleGroup,
        item.equipment,
        item.internalNote,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [items, categoryFilter, statusFilter, searchQuery]);

  const resetFilters = () => {
    setCategoryFilter('Tutte');
    setStatusFilter('Tutti');
    setSearchQuery('');
  };

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#111113] dark:bg-[#000000] dark:text-[#F5F5F7]">
      {/* Essential Admin Header (keeps KINEVALIS identity + always-visible Torna al sito) */}
      <header className="sticky top-0 z-40 h-16 bg-[#F5F5F7]/90 dark:bg-[#000000]/90 backdrop-blur-md border-b border-neutral-200 dark:border-[#202024]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onExitToSite}
              className="flex items-center gap-2.5 font-semibold tracking-[0.14em] text-sm text-[#111113] dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="shrink-0"
              >
                <rect
                  x="2"
                  y="2"
                  width="20"
                  height="20"
                  rx="4"
                  className="stroke-[#111113] dark:stroke-white"
                  strokeWidth="1.75"
                />
                <path
                  d="M8.5 7V17M8.5 12L14.5 7M10.8 10.2L15.5 17"
                  className="stroke-[#2563EB] dark:stroke-[#3B82F6]"
                  strokeWidth="1.9"
                  strokeLinecap="square"
                />
              </svg>
              <span>KINEVALIS</span>
            </button>
            <span aria-hidden="true" className="text-neutral-300 dark:text-neutral-700">
              /
            </span>
            <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400 truncate">
              Gestione Feedback (Admin)
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
              className="h-10 w-10 inline-flex items-center justify-center rounded-lg border border-neutral-200 dark:border-[#26262B] bg-white dark:bg-[#111113] text-neutral-700 dark:text-neutral-300 hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onExitToSite}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg text-xs sm:text-sm font-medium border border-neutral-200 dark:border-[#26262B] bg-white dark:bg-[#111113] text-[#111113] dark:text-neutral-200 hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Torna al sito</span>
            </button>

            {unlocked && (
              <button
                type="button"
                onClick={handleLogoutAdmin}
                className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg text-xs sm:text-sm font-medium bg-[#111113] dark:bg-white text-white dark:text-[#000000] hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Esci dall’area Admin</span>
                <span className="sm:hidden">Esci</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        {!unlocked ? (
          /* Protected Unlock Screen */
          <div className="max-w-md mx-auto mt-6 sm:mt-14">
            <div className="rounded-xl border border-neutral-200 dark:border-[#242428] bg-white dark:bg-[#111113] p-6 sm:p-8">
              <div className="pb-5 border-b border-neutral-200 dark:border-[#222226]">
                <div className="inline-flex items-center gap-2 font-mono text-xs text-[#1D4ED8] dark:text-[#60A5FA] mb-2">
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Accesso riservato</span>
                </div>
                <h1 className="text-xl font-semibold tracking-tight text-[#111113] dark:text-white">
                  Gestione Feedback Kinevalis
                </h1>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1.5 leading-relaxed">
                  Inserisci la password amministratore per consultare, filtrare e aggiornare le
                  segnalazioni ricevute dalla Community.
                </p>
              </div>

              <form onSubmit={handleUnlock} className="mt-6 space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="admin-passcode"
                    className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                  >
                    Password amministratore
                  </label>
                  <input
                    id="admin-passcode"
                    type="password"
                    autoComplete="current-password"
                    autoFocus
                    value={passcode}
                    onChange={(e) => {
                      setPasscode(e.target.value);
                      if (authError) setAuthError(null);
                    }}
                    placeholder="Inserisci codice di sblocco"
                    className="w-full h-11 px-3.5 rounded-lg border border-neutral-200 dark:border-[#26262B] bg-[#F5F5F7] dark:bg-[#08080A] font-mono tabular-nums text-sm text-[#111113] dark:text-white focus:outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6]"
                  />
                </div>

                {authError && (
                  <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={verifying}
                  className="w-full h-11 rounded-lg text-sm font-medium bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white transition-colors cursor-pointer"
                >
                  {verifying ? 'Verifica in corso...' : 'Sblocca pannello Admin'}
                </button>
              </form>

              <p className="mt-5 pt-4 border-t border-neutral-200 dark:border-[#222226] text-xs text-neutral-500 dark:text-neutral-400">
                La sessione rimane attiva in <span className="font-mono">sessionStorage</span> fino
                al clic su <span className="text-[#111113] dark:text-neutral-200">Esci dall’area Admin</span>.
              </p>
            </div>
          </div>
        ) : (
          /* Unlocked Admin Feedback Console */
          <div className="space-y-8">
            {/* Title & Storage / Firestore Sync Bar */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <p className="font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400 mb-1.5">
                  Area Admin ·{' '}
                  {cloudLive
                    ? `Firestore onSnapshot attivo (${FIREBASE_PROJECT_ID} / community_feedback)`
                    : 'Fallback locale (localStorage kinevalis_site_feedback)'}
                </p>
                <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#111113] dark:text-white">
                  Gestione Feedback Community
                </h1>
              </div>

              {isFirebaseConfigured && (
                <div className="flex flex-wrap items-center gap-2.5">
                  {cloudLive ? (
                    <span className="inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-[#059669]/30 bg-[#059669]/10 text-xs font-medium text-[#047857] dark:text-[#34D399]">
                      <Cloud className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span className="font-mono">
                        Firestore live · {FIREBASE_PROJECT_ID}
                      </span>
                    </span>
                  ) : cloudPermissionError ? (
                    <button
                      type="button"
                      onClick={handleConnectCloud}
                      disabled={connectingCloud}
                      className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-neutral-300 dark:border-[#2A2A30] bg-white dark:bg-[#111113] text-xs font-medium text-[#111113] dark:text-neutral-200 hover:border-[#2563EB] dark:hover:border-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <CloudOff className="w-3.5 h-3.5 text-neutral-500" aria-hidden="true" />
                      <span>
                        {connectingCloud
                          ? 'Accesso Google...'
                          : 'Accedi con Google per Firestore'}
                      </span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-neutral-200 dark:border-[#26262B] bg-white dark:bg-[#111113] text-xs font-mono text-neutral-500 dark:text-neutral-400">
                      <CloudOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Modalità fallback locale</span>
                    </span>
                  )}
                </div>
              )}
            </div>

            {cloudError && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-300">
                {cloudError}
              </div>
            )}

            {actionError && (
              <div
                role="alert"
                className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-700 dark:text-red-300"
              >
                {actionError}
              </div>
            )}

            {/* 4 Synthetic Counters in tabular-nums */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl border border-neutral-200 dark:border-[#242428] bg-white dark:bg-[#111113] p-5">
                <p className="text-xs text-neutral-500 dark:text-neutral-400">Totali</p>
                <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#111113] dark:text-white mt-1.5">
                  {counters.total}
                </p>
              </div>
              <div className="rounded-xl border border-neutral-200 dark:border-[#242428] bg-white dark:bg-[#111113] p-5">
                <p className="text-xs text-[#1D4ED8] dark:text-[#60A5FA]">Nuovi</p>
                <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#111113] dark:text-white mt-1.5">
                  {counters.nuovi}
                </p>
              </div>
              <div className="rounded-xl border border-neutral-200 dark:border-[#242428] bg-white dark:bg-[#111113] p-5">
                <p className="text-xs text-amber-700 dark:text-amber-300">In lavorazione</p>
                <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#111113] dark:text-white mt-1.5">
                  {counters.inLavorazione}
                </p>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1">
                  In valutazione + In sviluppo
                </p>
              </div>
              <div className="rounded-xl border border-neutral-200 dark:border-[#242428] bg-white dark:bg-[#111113] p-5">
                <p className="text-xs text-[#047857] dark:text-[#34D399]">Risolti</p>
                <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#111113] dark:text-white mt-1.5">
                  {counters.risolti}
                </p>
              </div>
            </div>

            {/* Search & Quick Filters Panel */}
            <div className="rounded-xl border border-neutral-200 dark:border-[#242428] bg-white dark:bg-[#111113] p-5 space-y-4">
              {/* Text Search */}
              <div className="relative">
                <Search
                  className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <label htmlFor="admin-feedback-search" className="sr-only">
                  Cerca tra le segnalazioni
                </label>
                <input
                  id="admin-feedback-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cerca per titolo, descrizione, esercizio, piattaforma o codice KVO/KVC..."
                  className="w-full h-11 pl-10 pr-10 rounded-lg border border-neutral-200 dark:border-[#26262B] bg-[#F5F5F7] dark:bg-[#08080A] text-sm text-[#111113] dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Cancella ricerca"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 h-7 w-7 inline-flex items-center justify-center rounded-md text-neutral-400 hover:text-[#111113] dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Category Filter Row */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
                <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400 w-20 shrink-0">
                  Categoria
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(['Tutte', ...FEEDBACK_CATEGORIES] as CategoryFilter[]).map((cat) => {
                    const active = categoryFilter === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter(cat)}
                        className={`h-8 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[#111113] dark:bg-white text-white dark:text-[#000000]'
                            : 'border border-neutral-200 dark:border-[#26262B] text-neutral-600 dark:text-neutral-400 hover:text-[#111113] dark:hover:text-white'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Status Filter Row */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 pt-2 border-t border-neutral-200/80 dark:border-[#222226]">
                <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400 w-20 shrink-0">
                  Stato
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(['Tutti', ...FEEDBACK_STATUSES] as StatusFilter[]).map((status) => {
                    const active = statusFilter === status;
                    return (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setStatusFilter(status)}
                        className={`h-8 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[#2563EB] dark:bg-[#3B82F6] text-white'
                            : 'border border-neutral-200 dark:border-[#26262B] text-neutral-600 dark:text-neutral-400 hover:text-[#111113] dark:hover:text-white'
                        }`}
                      >
                        {status}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Results Count Header */}
            <div className="flex items-center justify-between gap-4 text-xs text-neutral-500 dark:text-neutral-400">
              <span className="font-mono tabular-nums">
                {filteredItems.length} di {items.length}{' '}
                {items.length === 1 ? 'segnalazione' : 'segnalazioni'} (ordine più recente)
              </span>
              {(categoryFilter !== 'Tutte' || statusFilter !== 'Tutti' || searchQuery) && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline cursor-pointer"
                >
                  Reimposta filtri
                </button>
              )}
            </div>

            {/* Feedback Cards List */}
            {filteredItems.length === 0 ? (
              <div className="rounded-xl border border-neutral-200 dark:border-[#242428] bg-white dark:bg-[#111113] p-10 text-center">
                <p className="text-sm font-medium text-[#111113] dark:text-white">
                  {items.length === 0
                    ? 'Nessuna segnalazione o proposta ricevuta al momento.'
                    : 'Nessuna segnalazione corrisponde ai filtri selezionati.'}
                </p>
                <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1.5">
                  {items.length === 0
                    ? 'Le segnalazioni inviate dai moduli Community compariranno qui in ordine cronologico.'
                    : 'Modifica la ricerca o ripristina i filtri per visualizzare tutte le voci.'}
                </p>
                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-4 h-9 px-4 rounded-lg text-xs font-medium border border-neutral-300 dark:border-[#2A2A30] text-[#111113] dark:text-neutral-200 cursor-pointer"
                  >
                    Mostra tutto
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {filteredItems.map((item) => {
                  const hasBugMeta = Boolean(item.platform || item.section);
                  const hasExerciseMeta = Boolean(
                    item.exerciseName || item.muscleGroup || item.equipment
                  );
                  const noteValue =
                    noteDrafts[item.id] !== undefined
                      ? noteDrafts[item.id]
                      : item.internalNote;
                  const noteDirty = noteValue !== item.internalNote;

                  return (
                    <article
                      key={item.id}
                      className="rounded-xl border border-neutral-200 dark:border-[#242428] bg-white dark:bg-[#111113] p-5 sm:p-6 space-y-4"
                    >
                      {/* Top Header Row: Category Badge, Status Badge, Role, Date/Time */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-neutral-200/80 dark:border-[#222226]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-xs font-medium ${CATEGORY_BADGE_STYLES[item.category]}`}
                          >
                            {item.category}
                          </span>
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-xs font-medium ${STATUS_BADGE_STYLES[item.status]}`}
                          >
                            {item.status}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                          <span className={`font-medium ${ROLE_TEXT_STYLES[item.role] ?? ''}`}>
                            {item.role}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formatDateTime(item.createdAt)}</span>
                        </div>
                      </div>

                      {/* Title & Full Description */}
                      <div className="space-y-1.5">
                        <h2 className="text-base sm:text-lg font-semibold text-[#111113] dark:text-white leading-snug">
                          {item.title}
                        </h2>
                        <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed whitespace-pre-wrap">
                          {item.description}
                        </p>
                      </div>

                      {/* Technical Details & Optional Contact / KVO / KVC */}
                      {(hasBugMeta || hasExerciseMeta || item.contact) && (
                        <div className="pt-3 border-t border-neutral-200/80 dark:border-[#222226] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                          {item.platform && (
                            <div>
                              <span className="block text-neutral-500 dark:text-neutral-400">
                                Piattaforma
                              </span>
                              <span className="font-mono text-[#111113] dark:text-neutral-100 mt-0.5 block">
                                {item.platform}
                              </span>
                            </div>
                          )}

                          {item.section && (
                            <div>
                              <span className="block text-neutral-500 dark:text-neutral-400">
                                Sezione
                              </span>
                              <span className="font-medium text-[#111113] dark:text-neutral-100 mt-0.5 block">
                                {item.section}
                              </span>
                            </div>
                          )}

                          {item.exerciseName && (
                            <div>
                              <span className="block text-neutral-500 dark:text-neutral-400">
                                Nome esercizio
                              </span>
                              <span className="font-medium text-[#111113] dark:text-neutral-100 mt-0.5 block">
                                {item.exerciseName}
                              </span>
                            </div>
                          )}

                          {item.muscleGroup && (
                            <div>
                              <span className="block text-neutral-500 dark:text-neutral-400">
                                Gruppo muscolare
                              </span>
                              <span className="font-medium text-[#111113] dark:text-neutral-100 mt-0.5 block">
                                {item.muscleGroup}
                              </span>
                            </div>
                          )}

                          {item.equipment && (
                            <div>
                              <span className="block text-neutral-500 dark:text-neutral-400">
                                Attrezzo
                              </span>
                              <span className="font-medium text-[#111113] dark:text-neutral-100 mt-0.5 block">
                                {item.equipment}
                              </span>
                            </div>
                          )}

                          {item.contact && (
                            <div className="sm:col-span-2 lg:col-span-1">
                              <span className="block text-neutral-500 dark:text-neutral-400">
                                Contatto / Codice KVO o KVC
                              </span>
                              <div className="mt-0.5 flex items-center gap-2">
                                <span className="font-mono tabular-nums text-[#111113] dark:text-neutral-100 truncate">
                                  {item.contact}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopyContact(item.id, item.contact)}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-neutral-200 dark:border-[#2A2A30] text-[11px] font-medium text-neutral-600 dark:text-neutral-300 hover:text-[#111113] dark:hover:text-white cursor-pointer shrink-0"
                                >
                                  {copiedContactId === item.id ? (
                                    <>
                                      <Check className="w-3 h-3 text-[#059669]" />
                                      <span>Copiato</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" />
                                      <span>Copia</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Management Controls: Status Selector, Internal Note, Delete with Confirmation */}
                      <div className="pt-4 border-t border-neutral-200/80 dark:border-[#222226] grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
                        {/* Status Selector */}
                        <div className="lg:col-span-3">
                          <label
                            htmlFor={`status-${item.id}`}
                            className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1"
                          >
                            Stato gestione
                          </label>
                          <select
                            id={`status-${item.id}`}
                            value={item.status}
                            onChange={(e) =>
                              handleStatusChange(item.id, e.target.value as FeedbackStatus)
                            }
                            className="w-full h-10 px-3 rounded-lg border border-neutral-200 dark:border-[#26262B] bg-[#F5F5F7] dark:bg-[#08080A] text-xs font-medium text-[#111113] dark:text-white focus:outline-none focus:border-[#2563EB]"
                          >
                            {FEEDBACK_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Internal Note Input + Save */}
                        <div className="lg:col-span-6">
                          <label
                            htmlFor={`note-${item.id}`}
                            className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1"
                          >
                            Nota interna (visibile solo in Admin)
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              id={`note-${item.id}`}
                              type="text"
                              value={noteValue}
                              onChange={(e) =>
                                setNoteDrafts((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              placeholder="Aggiungi una breve nota operativa..."
                              className="flex-1 h-10 px-3 rounded-lg border border-neutral-200 dark:border-[#26262B] bg-[#F5F5F7] dark:bg-[#08080A] text-xs text-[#111113] dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-[#2563EB]"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveInternalNote(item)}
                              disabled={!noteDirty && savedNoteId !== item.id}
                              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg text-xs font-medium border border-neutral-300 dark:border-[#2A2A30] text-[#111113] dark:text-neutral-200 hover:border-neutral-400 dark:hover:border-neutral-600 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              {savedNoteId === item.id ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-[#059669]" />
                                  <span>Salvata</span>
                                </>
                              ) : (
                                <>
                                  <Save className="w-3.5 h-3.5" />
                                  <span>Salva nota</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Delete Button with Inline Confirmation */}
                        <div className="lg:col-span-3 flex items-center lg:justify-end gap-2">
                          {confirmDeleteId === item.id ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleDelete(item.id)}
                                className="h-10 px-3 rounded-lg text-xs font-medium bg-red-600 hover:bg-red-700 text-white transition-colors whitespace-nowrap cursor-pointer"
                              >
                                Conferma
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="h-10 px-3 rounded-lg text-xs font-medium border border-neutral-200 dark:border-[#26262B] text-neutral-600 dark:text-neutral-300 hover:text-[#111113] dark:hover:text-white whitespace-nowrap cursor-pointer"
                              >
                                Annulla
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg text-xs font-medium border border-neutral-200 dark:border-[#26262B] text-neutral-600 dark:text-neutral-400 hover:border-red-500/40 hover:text-red-600 dark:hover:text-red-400 transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Elimina</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
