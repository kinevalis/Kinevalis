import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  ActiveAuthSession,
  ClientProfile,
  FitCheckData,
  MeasurementRecord,
  OperatorProfile,
  PerfTrackAppState,
  ProfileDefaults,
  SyncStatus,
  ThemeMode,
} from './types/anthropometry';
import type { ClientNutritionState } from './types/nutrition';
import type {
  ExerciseCatalogItem,
  ExerciseImageMap,
  RestTimerAlertMode,
} from './types/training';
import {
  clearClientPinUnlockedForSession,
  createClientPinCredentials,
  isClientPinUnlockedForSession,
  isValidClientCode,
  markClientPinUnlockedForSession,
  normalizeClientCode,
  normalizeOperatorCode,
} from './utils/authCodes';
import { getTodayIsoDate } from './utils/calculations';
import {
  loadExerciseImageMap,
  normalizeExerciseImageKey,
  saveExerciseImageMap,
} from './utils/exerciseImages';
import {
  ACTIVE_SESSION_STORAGE_KEY,
  clearActiveSession,
  createClientProfile,
  createFitCheckHistoryEntry,
  createOperatorProfile,
  getClientFullName,
  getOperatorFullName,
  INITIAL_FIT_CHECK,
  loadActiveSession,
  loadAppState,
  loadOperators,
  loadSharedCustomExercises,
  loadTheme,
  purgeClientScopedLocalStorageKeys,
  saveActiveSession,
  saveAppState,
  saveOperators,
  saveSharedCustomExercises,
  saveTheme,
  type ParsedBackupResult,
} from './utils/storage';
import {
  deduplicateExerciseCatalog,
  loadRestTimerAlertMode,
  saveRestTimerAlertMode,
} from './utils/training';
import { scrollToTopInstant } from './utils/scroll';
import {
  cloudSyncService,
  hasClientDataDiff,
  mergeClientProfiles,
  stampClientDiff,
} from './services/cloudSyncService';
import type { OnboardingSubmission } from './components/OnboardingScreen';
import {
  AccessScreen,
  type ClientCodeAuthResult,
  type ClientRegistrationResult,
  type ClientSelfRegistrationPayload,
  type OperatorAuthResult,
  type OperatorRegistrationPayload,
} from './components/AccessScreen';
import { ClientPinLockScreen } from './components/ClientPinLockScreen';
import type { LinkClientByCodeResult } from './components/OperatorProfileModal';
import type { LinkOperatorResult } from './components/ui/ClientAvatar';
import { OperatorShell } from './components/OperatorShell';
import { ClientShell } from './components/ClientShell';
import { PwaInstallBanner } from './components/pwa/PwaInstallBanner';

function readInitialClientCodeFromUrl(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('code');
    if (!raw) return undefined;
    const normalized = normalizeClientCode(raw);
    return isValidClientCode(normalized) ? normalized : undefined;
  } catch {
    return undefined;
  }
}

function clearInviteCodeFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('code')) return;
    url.searchParams.delete('code');
    const nextUrl = `${url.pathname}${url.search}${url.hash}`;
    window.history.replaceState({}, '', nextUrl);
  } catch {
    // Ignore history replace errors
  }
}

interface KinevalisAppProps {
  onReturnToSite?: () => void;
}

export default function App({ onReturnToSite }: KinevalisAppProps = {}) {
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [restAlertMode, setRestAlertMode] = useState<RestTimerAlertMode>(() =>
    loadRestTimerAlertMode()
  );
  const [operators, setOperators] = useState<OperatorProfile[]>(() => loadOperators());
  const [appState, setAppState] = useState<PerfTrackAppState>(() => loadAppState());
  const [exerciseImages, setExerciseImages] = useState<ExerciseImageMap>(() =>
    loadExerciseImageMap()
  );
  const [sharedCustomExercises, setSharedCustomExercises] = useState<ExerciseCatalogItem[]>(
    () => loadSharedCustomExercises()
  );
  // Synchronously read and validate kinevalis_active_session BEFORE first render (zero AccessScreen flash)
  const [authSession, setAuthSession] = useState<ActiveAuthSession | null>(() =>
    loadActiveSession(appState.clients, operators)
  );
  const [unlockedClientId, setUnlockedClientId] = useState<string | null>(() => {
    if (
      authSession?.role === 'client' &&
      isClientPinUnlockedForSession(authSession.clientId)
    ) {
      return authSession.clientId;
    }
    return null;
  });
  const [initialClientCode, setInitialClientCode] = useState<string | undefined>(() =>
    readInitialClientCodeFromUrl()
  );
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() =>
    cloudSyncService.getStatus()
  );
  const [todayIso, setTodayIso] = useState<string>(() => getTodayIsoDate());
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const clientsRef = useRef<ClientProfile[]>(appState.clients);
  clientsRef.current = appState.clients;

  const operatorsRef = useRef<OperatorProfile[]>(operators);
  operatorsRef.current = operators;

  const exerciseImagesRef = useRef<ExerciseImageMap>(exerciseImages);
  exerciseImagesRef.current = exerciseImages;

  const sharedCustomExercisesRef = useRef<ExerciseCatalogItem[]>(sharedCustomExercises);
  sharedCustomExercisesRef.current = sharedCustomExercises;

  const operatorMigratedRef = useRef(false);
  const clientMigratedRef = useRef(false);
  const catalogMigratedRef = useRef(false);
  const bootstrapOperatorsSyncedRef = useRef(false);

  // Subscribe to centralized cloudSyncService status ('synced' | 'syncing' | 'offline')
  useEffect(() => {
    return cloudSyncService.subscribeSyncStatus(setSyncStatus);
  }, []);

  // First-load bootstrap: sync any pre-existing local Operator profiles to Firestore
  // without overwriting newer cloud profiles
  useEffect(() => {
    if (bootstrapOperatorsSyncedRef.current) return;
    if (operatorsRef.current.length === 0) return;
    bootstrapOperatorsSyncedRef.current = true;

    let cancelled = false;
    void (async () => {
      for (const localOp of operatorsRef.current) {
        if (cancelled) return;
        const reconciled = await cloudSyncService.reconcileLocalOperatorWithCloud(localOp);
        if (cancelled) return;
        if (
          reconciled.firstName !== localOp.firstName ||
          reconciled.lastName !== localOp.lastName ||
          reconciled.qualification !== localOp.qualification
        ) {
          setOperators((prev) => {
            const next = prev.map((op) => (op.id === reconciled.id ? reconciled : op));
            operatorsRef.current = next;
            saveOperators(next);
            return next;
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Track live local calendar day (YYYY-MM-DD) via visibilitychange, focus, and exact 00:00 timer
  useEffect(() => {
    let midnightTimer: number | null = null;

    const syncLocalDate = () => {
      const live = getTodayIsoDate();
      setTodayIso((prev) => (prev === live ? prev : live));
    };

    const scheduleNextMidnight = () => {
      if (midnightTimer !== null) {
        window.clearTimeout(midnightTimer);
      }
      const now = new Date();
      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        0,
        250
      );
      const msUntilMidnight = Math.max(1000, nextMidnight.getTime() - now.getTime());
      midnightTimer = window.setTimeout(() => {
        syncLocalDate();
        scheduleNextMidnight();
      }, msUntilMidnight);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncLocalDate();
        scheduleNextMidnight();
      }
    };

    const handleFocus = () => {
      syncLocalDate();
    };

    scheduleNextMidnight();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);

    return () => {
      if (midnightTimer !== null) {
        window.clearTimeout(midnightTimer);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  // Keep session consistent if explicitly logged out or changed in another browser tab
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === ACTIVE_SESSION_STORAGE_KEY) {
        setAuthSession(loadActiveSession(clientsRef.current, operatorsRef.current));
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2200);
  };

  // Sync theme with <html class="dark">, meta theme-color, and localStorage
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#000000' : '#F5F5F7');
    }
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveRestTimerAlertMode(restAlertMode);
  }, [restAlertMode]);

  // Auto-save multi-client cache & operator cache to localStorage instantaneously
  useEffect(() => {
    saveAppState(appState);
  }, [appState]);

  useEffect(() => {
    saveOperators(operators);
  }, [operators]);

  useEffect(() => {
    saveSharedCustomExercises(sharedCustomExercises);
  }, [sharedCustomExercises]);

  const activeOperator = useMemo<OperatorProfile | null>(() => {
    if (authSession?.role !== 'operator') return null;
    return operators.find((op) => op.id === authSession.operatorId) ?? null;
  }, [authSession, operators]);

  // Multi-operator isolation: Operator View strictly displays ONLY clients belonging to activeOperator
  const operatorScopedState = useMemo<PerfTrackAppState>(() => {
    if (!activeOperator) {
      return { activeClientId: '', clients: [] };
    }
    const ownClients = appState.clients.filter(
      (c) => c.operatorId === activeOperator.id
    );
    const activeValid = ownClients.some((c) => c.id === appState.activeClientId);
    return {
      activeClientId: activeValid
        ? appState.activeClientId
        : ownClients[0]?.id ?? '',
      clients: ownClients,
    };
  }, [activeOperator, appState]);

  // ============================================================================
  // Role-Isolated Real-Time Firestore Subscriptions (onSnapshot)
  // ============================================================================

  // 1. Shared Exercise Catalog (custom exercises + 240x240 photos): Operator & Client
  useEffect(() => {
    if (!authSession) return undefined;

    catalogMigratedRef.current = false;

    const unsubscribe = cloudSyncService.subscribeSharedCatalog(
      (remoteCatalog, fromCache) => {
        if (remoteCatalog) {
          const mergedCustom = deduplicateExerciseCatalog([
            ...remoteCatalog.customExercises,
            ...sharedCustomExercisesRef.current,
          ]);
          setSharedCustomExercises(mergedCustom);
          saveSharedCustomExercises(mergedCustom);

          const mergedImages: ExerciseImageMap = {
            ...exerciseImagesRef.current,
            ...remoteCatalog.exerciseImages,
          };
          const saved = saveExerciseImageMap(mergedImages);
          if (saved.ok) {
            setExerciseImages(mergedImages);
          } else {
            setExerciseImages(remoteCatalog.exerciseImages);
          }

          if (!fromCache && !catalogMigratedRef.current) {
            catalogMigratedRef.current = true;
            const localClientCustom = clientsRef.current.flatMap((c) => c.customExercises);
            const allLocalCustom = deduplicateExerciseCatalog([
              ...mergedCustom,
              ...localClientCustom,
            ]);
            const hasLocalOnlyImage = Object.keys(exerciseImagesRef.current).some(
              (k) => !remoteCatalog.exerciseImages[k]
            );
            if (
              allLocalCustom.length > remoteCatalog.customExercises.length ||
              hasLocalOnlyImage
            ) {
              setSharedCustomExercises(allLocalCustom);
              saveSharedCustomExercises(allLocalCustom);
              void cloudSyncService.syncSharedCatalogImmediate({
                customExercises: allLocalCustom,
                exerciseImages: mergedImages,
              });
            }
          }
        } else if (!fromCache && !catalogMigratedRef.current) {
          catalogMigratedRef.current = true;
          const localClientCustom = clientsRef.current.flatMap((c) => c.customExercises);
          const allLocalCustom = deduplicateExerciseCatalog([
            ...sharedCustomExercisesRef.current,
            ...localClientCustom,
          ]);
          if (
            allLocalCustom.length > 0 ||
            Object.keys(exerciseImagesRef.current).length > 0
          ) {
            setSharedCustomExercises(allLocalCustom);
            saveSharedCustomExercises(allLocalCustom);
            void cloudSyncService.syncSharedCatalogImmediate({
              customExercises: allLocalCustom,
              exerciseImages: exerciseImagesRef.current,
            });
          }
        }
      }
    );

    return () => unsubscribe();
  }, [authSession?.role]);

  // 2. OPERATOR PROFILE SYNC: Keep active Operator profile synchronized with `operators/{operatorId}`
  useEffect(() => {
    if (authSession?.role !== 'operator') return undefined;
    const operatorId = authSession.operatorId;

    const unsubscribe = cloudSyncService.subscribeSingleOperator(
      operatorId,
      (remoteOp) => {
        setOperators((prev) => {
          const exists = prev.some((op) => op.id === remoteOp.id);
          const next = exists
            ? prev.map((op) => (op.id === remoteOp.id ? remoteOp : op))
            : [...prev, remoteOp];
          operatorsRef.current = next;
          saveOperators(next);
          return next;
        });
      },
      () => {
        const localOp = operatorsRef.current.find((op) => op.id === operatorId);
        if (localOp) {
          void cloudSyncService.saveOperatorImmediate(localOp);
        }
      }
    );

    return () => unsubscribe();
  }, [authSession?.role, authSession?.role === 'operator' ? authSession.operatorId : null]);

  // 3. OPERATOR VIEW ONLY: onSnapshot STRICTLY filtered by `where('operatorId', '==', operatorId)`
  useEffect(() => {
    if (authSession?.role !== 'operator') return undefined;
    const operatorId = authSession.operatorId;

    operatorMigratedRef.current = false;

    const unsubscribe = cloudSyncService.subscribeOperatorClients(
      operatorId,
      (remoteClients, remoteIds, fromCache) => {
        const migratingIds = new Set<string>();

        // First server-confirmed snapshot: reconcile pre-existing localStorage clients & routines
        // without overwriting any newer cloud data
        if (!fromCache && !operatorMigratedRef.current) {
          operatorMigratedRef.current = true;
          const localSnapshot = [...clientsRef.current];
          const remoteById = new Map<string, ClientProfile>(
            remoteClients.map((c) => [c.id, c])
          );

          const localOwnMissingInCloud = localSnapshot.filter(
            (c) => c.operatorId === operatorId && !remoteIds.has(c.id)
          );
          for (const missing of localOwnMissingInCloud) {
            migratingIds.add(missing.id);
          }
          if (localOwnMissingInCloud.length > 0) {
            void cloudSyncService.migrateLocalClientsToCloud(
              localOwnMissingInCloud,
              remoteIds
            );
          }

          // Reconcile local clients that ALSO exist in Firestore (e.g. routines/schede or
          // assessments created locally before cloud sync) without overwriting newer cloud sections
          for (const local of localSnapshot) {
            if (local.operatorId !== operatorId) continue;
            const remote = remoteById.get(local.id);
            if (!remote) continue;
            const merged = mergeClientProfiles(
              local,
              remote,
              cloudSyncService.getDirtySections(local.id)
            );
            if (hasClientDataDiff(remote, merged)) {
              void cloudSyncService.syncClientImmediate(merged);
            }
          }

          // Safely attach and sync legacy pre-cloud local clients lacking operatorId
          const legacyUnassigned = localSnapshot.filter((c) => !c.operatorId);
          if (legacyUnassigned.length > 0) {
            void (async () => {
              const claimedList: ClientProfile[] = [];
              for (const legacyClient of legacyUnassigned) {
                const claimed = await cloudSyncService.claimUnassignedLocalClientIfFree(
                  legacyClient,
                  operatorId
                );
                if (claimed) {
                  claimedList.push(claimed);
                }
              }
              if (claimedList.length > 0) {
                const claimedMap = new Map(claimedList.map((c) => [c.id, c]));
                setAppState((prev) => {
                  const nextClients = prev.clients.map(
                    (c) => claimedMap.get(c.id) ?? c
                  );
                  clientsRef.current = nextClients;
                  const nextState: PerfTrackAppState = {
                    activeClientId: prev.activeClientId || claimedList[0].id,
                    clients: nextClients,
                  };
                  saveAppState(nextState);
                  return nextState;
                });
              }
            })();
          }
        }

        setAppState((prev) => {
          const prevById = new Map<string, ClientProfile>(
            prev.clients.map((c) => [c.id, c])
          );

          // Keep non-matching cached clients untouched in localStorage (e.g. if another role used this browser)
          const otherClients = prev.clients.filter(
            (c) => c.operatorId !== operatorId && !remoteIds.has(c.id)
          );

          const mergedOwn: ClientProfile[] = [];
          for (const remote of remoteClients) {
            const local = prevById.get(remote.id);
            if (local) {
              mergedOwn.push(
                mergeClientProfiles(
                  local,
                  remote,
                  cloudSyncService.getDirtySections(remote.id)
                )
              );
            } else {
              mergedOwn.push(remote);
            }
          }

          // Preserve local clients of this operator awaiting initial cloud upload / offline retry
          for (const local of prev.clients) {
            if (
              local.operatorId === operatorId &&
              !remoteIds.has(local.id) &&
              (fromCache ||
                migratingIds.has(local.id) ||
                Boolean(cloudSyncService.getPendingClient(local.id)) ||
                remoteClients.length === 0)
            ) {
              mergedOwn.push(local);
            }
          }

          const allNextClients = [...mergedOwn, ...otherClients];
          const activeStillInOwn = mergedOwn.some((c) => c.id === prev.activeClientId);

          return {
            activeClientId: activeStillInOwn
              ? prev.activeClientId
              : mergedOwn[0]?.id ?? '',
            clients: allNextClients,
          };
        });
      }
    );

    return () => unsubscribe();
  }, [authSession?.role, authSession?.role === 'operator' ? authSession.operatorId : null]);

  // 4. CLIENT VIEW ONLY: onSnapshot STRICTLY scoped to `clients/{loggedInClientId}`
  useEffect(() => {
    if (authSession?.role !== 'client') return undefined;
    const targetClientId = authSession.clientId;

    clientMigratedRef.current = false;

    const unsubscribe = cloudSyncService.subscribeSingleClient(
      targetClientId,
      (remoteClient, fromCache) => {
        const localBeforeMerge = clientsRef.current.find(
          (c) => c.id === remoteClient.id
        );
        const mergedForSync = localBeforeMerge
          ? mergeClientProfiles(
              localBeforeMerge,
              remoteClient,
              cloudSyncService.getDirtySections(remoteClient.id)
            )
          : remoteClient;

        // First server-confirmed snapshot: push any pre-cloud/offline local client logs
        // without overwriting newer Operator sections
        if (!fromCache && !clientMigratedRef.current) {
          clientMigratedRef.current = true;
          if (localBeforeMerge && hasClientDataDiff(remoteClient, mergedForSync)) {
            void cloudSyncService.syncClientImmediate(mergedForSync);
          }
        }

        setAppState((prev) => {
          const existing = prev.clients.find((c) => c.id === remoteClient.id);
          const nextClient = existing
            ? mergeClientProfiles(
                existing,
                remoteClient,
                cloudSyncService.getDirtySections(remoteClient.id)
              )
            : remoteClient;

          const hasClient = Boolean(existing);
          const nextClients = hasClient
            ? prev.clients.map((c) => (c.id === remoteClient.id ? nextClient : c))
            : [...prev.clients, nextClient];

          return {
            activeClientId: prev.activeClientId || remoteClient.id,
            clients: nextClients,
          };
        });
      },
      () => {
        const localProfile = clientsRef.current.find((c) => c.id === targetClientId);
        if (localProfile) {
          void cloudSyncService.syncClientImmediate(localProfile);
        }
      }
    );

    return () => unsubscribe();
  }, [authSession?.role, authSession?.role === 'client' ? authSession.clientId : null]);

  const activeClient = useMemo<ClientProfile | null>(() => {
    if (!authSession) return null;
    if (authSession.role === 'client') {
      return appState.clients.find((c) => c.id === authSession.clientId) ?? null;
    }
    if (operatorScopedState.clients.length === 0) return null;
    return (
      operatorScopedState.clients.find(
        (c) => c.id === operatorScopedState.activeClientId
      ) ?? operatorScopedState.clients[0]
    );
  }, [authSession, appState.clients, operatorScopedState]);

  // Safety fallback if a logged-in Operator or Client profile is missing from cache
  useEffect(() => {
    if (authSession?.role === 'client' && !activeClient) {
      clearActiveSession();
      clearClientPinUnlockedForSession();
      setUnlockedClientId(null);
      setAuthSession(null);
    } else if (authSession?.role === 'operator' && !activeOperator) {
      clearActiveSession();
      setAuthSession(null);
    }
  }, [authSession, activeClient, activeOperator]);

  // Scroll to top when switching between AccessScreen, ClientPinLockScreen, OperatorShell, and ClientShell
  useEffect(() => {
    scrollToTopInstant();
  }, [
    authSession?.role ?? 'none',
    authSession?.role === 'client' ? authSession.clientId : null,
    authSession?.role === 'operator' ? authSession.operatorId : null,
    unlockedClientId,
  ]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const upsertOperatorLocal = (op: OperatorProfile) => {
    const exists = operatorsRef.current.some((item) => item.id === op.id);
    const next = exists
      ? operatorsRef.current.map((item) => (item.id === op.id ? op : item))
      : [...operatorsRef.current, op];
    operatorsRef.current = next;
    setOperators(next);
    saveOperators(next);
  };

  // ============================================================================
  // Operator Authentication & Registration (KVO-XXXXXX)
  // ============================================================================

  const handleOperatorLoginByCode = async (
    rawCode: string
  ): Promise<OperatorAuthResult> => {
    const normalized = normalizeOperatorCode(rawCode);
    const cloudLookup = await cloudSyncService.findOperatorByCode(normalized);
    let matchedOperator = cloudLookup.operator;

    if (!matchedOperator) {
      const localMatch =
        operatorsRef.current.find(
          (op) => normalizeOperatorCode(op.operatorCode) === normalized
        ) ?? null;
      if (localMatch) {
        matchedOperator = localMatch;
      } else if (cloudLookup.offline) {
        return {
          status: 'error',
          message:
            'Connessione internet assente. Torna online per accedere con il tuo Codice Operatore su questo dispositivo.',
        };
      } else {
        return {
          status: 'error',
          message:
            'Codice Operatore non trovato. Controlla il codice KVO-XXXXXX o crea un nuovo profilo Operatore.',
        };
      }
    }

    upsertOperatorLocal(matchedOperator);
    const session: ActiveAuthSession = {
      role: 'operator',
      operatorId: matchedOperator.id,
    };
    saveActiveSession(session);
    setAuthSession(session);
    scrollToTopInstant();
    showToast(`Bentornato, ${matchedOperator.firstName}`);
    return { status: 'ok', operator: matchedOperator };
  };

  const handleOperatorRegister = async (
    payload: OperatorRegistrationPayload
  ): Promise<OperatorAuthResult> => {
    const operatorCode = await cloudSyncService.generateUniqueCloudOperatorCode(
      operatorsRef.current.map((op) => op.operatorCode)
    );

    const newOperator = createOperatorProfile(payload.firstName, payload.lastName, {
      operatorCode,
      qualification: payload.qualification,
    });

    upsertOperatorLocal(newOperator);
    void cloudSyncService.saveOperatorImmediate(newOperator);

    // Backward-compatible migration: attach any pre-existing local clients lacking operatorId
    // to the first Operator profile created on this device so zero existing data is ever lost.
    let migratedClientsCount = 0;
    const unassignedClients = clientsRef.current.filter((c) => !c.operatorId);
    if (unassignedClients.length > 0) {
      const upgradedClients: ClientProfile[] = [];
      const nextClients = clientsRef.current.map((c) => {
        if (c.operatorId) return c;
        const { client: stamped } = stampClientDiff(c, {
          ...c,
          operatorId: newOperator.id,
        });
        upgradedClients.push(stamped);
        return stamped;
      });
      migratedClientsCount = upgradedClients.length;
      clientsRef.current = nextClients;
      setAppState((prev) => {
        const nextState: PerfTrackAppState = {
          activeClientId: prev.activeClientId || upgradedClients[0]?.id || '',
          clients: nextClients,
        };
        saveAppState(nextState);
        return nextState;
      });
      for (const client of upgradedClients) {
        void cloudSyncService.syncClientImmediate(client, ['identity']);
      }
    }

    return {
      status: 'ok',
      operator: newOperator,
      migratedClientsCount,
    };
  };

  const handleEnterOperatorHome = (operator: OperatorProfile) => {
    upsertOperatorLocal(operator);
    const session: ActiveAuthSession = {
      role: 'operator',
      operatorId: operator.id,
    };
    saveActiveSession(session);
    setAuthSession(session);
    scrollToTopInstant();
    showToast('Vista Operatore attiva');
  };

  // Operator links an existing self-registered client via KVC-XXXXXX
  const handleLinkClientByCode = async (
    rawClientCode: string
  ): Promise<LinkClientByCodeResult> => {
    if (!activeOperator) {
      return { status: 'error', message: 'Sessione Operatore non attiva.' };
    }

    const normalized = normalizeClientCode(rawClientCode);
    const cloudLookup = await cloudSyncService.findClientByInviteCode(normalized);
    let targetClient = cloudLookup.client;

    if (!targetClient) {
      const localMatch =
        clientsRef.current.find(
          (c) => normalizeClientCode(c.inviteCode) === normalized
        ) ?? null;
      if (localMatch) {
        targetClient = localMatch;
      } else if (cloudLookup.offline) {
        return {
          status: 'error',
          message:
            'Connessione assente. Torna online per cercare e collegare il cliente.',
        };
      } else {
        return {
          status: 'error',
          message:
            'Nessun cliente trovato con questo codice KVC-XXXXXX. Verifica i caratteri.',
        };
      }
    }

    if (targetClient.operatorId && targetClient.operatorId !== activeOperator.id) {
      return {
        status: 'error',
        message: 'Questo profilo cliente è già associato a un altro Operatore.',
      };
    }

    if (targetClient.operatorId === activeOperator.id) {
      return {
        status: 'linked',
        clientName: getClientFullName(targetClient),
      };
    }

    const { client: linkedClient, changedSections } = stampClientDiff(targetClient, {
      ...targetClient,
      operatorId: activeOperator.id,
    });

    const existsLocally = clientsRef.current.some((c) => c.id === linkedClient.id);
    const nextClients = existsLocally
      ? clientsRef.current.map((c) =>
          c.id === linkedClient.id ? linkedClient : c
        )
      : [...clientsRef.current, linkedClient];
    clientsRef.current = nextClients;

    setAppState({
      activeClientId: linkedClient.id,
      clients: nextClients,
    });

    await cloudSyncService.syncClientImmediate(linkedClient, changedSections);
    showToast(`${getClientFullName(linkedClient)} collegato`);
    return {
      status: 'linked',
      clientName: getClientFullName(linkedClient),
    };
  };

  // ============================================================================
  // Client Authentication, Self-Registration & Optional PIN Choice (KVC-XXXXXX)
  // ============================================================================

  const handleClientLoginByCode = async (
    rawCode: string
  ): Promise<ClientCodeAuthResult> => {
    const normalized = normalizeClientCode(rawCode);

    // 1. Privacy-scoped single-document lookup by inviteCode (limit 1)
    const cloudLookup = await cloudSyncService.findClientByInviteCode(normalized);
    let matchedClient = cloudLookup.client;

    // 2. Offline fallback on local cache
    if (!matchedClient) {
      const localMatch =
        clientsRef.current.find(
          (c) => normalizeClientCode(c.inviteCode) === normalized
        ) ?? null;
      if (localMatch) {
        matchedClient = localMatch;
      } else if (cloudLookup.offline) {
        return {
          status: 'error',
          message:
            'Connessione internet assente. Torna online per accedere con il tuo Codice Cliente.',
        };
      } else {
        return {
          status: 'error',
          message:
            'Codice Cliente non trovato. Controlla il codice KVC-XXXXXX fornito dal tuo Operatore.',
        };
      }
    }

    // Cache ONLY this single client locally
    const existing = clientsRef.current.find((c) => c.id === matchedClient!.id);
    const mergedClient = existing
      ? mergeClientProfiles(existing, matchedClient)
      : matchedClient;
    const nextClients = existing
      ? clientsRef.current.map((c) => (c.id === mergedClient.id ? mergedClient : c))
      : [...clientsRef.current, mergedClient];
    clientsRef.current = nextClients;

    setAppState((prev) => {
      const nextState: PerfTrackAppState = {
        activeClientId: prev.activeClientId || mergedClient.id,
        clients: nextClients,
      };
      saveAppState(nextState);
      return nextState;
    });

    const hasConfiguredPin = Boolean(mergedClient.pinHash && mergedClient.pinSalt);
    if (!mergedClient.pinPromptCompleted && !hasConfiguredPin) {
      return { status: 'prompt_pin', client: mergedClient };
    }

    // Already completed PIN setup or skipped -> enter Client Home immediately
    clearInviteCodeFromUrl();
    setInitialClientCode(undefined);
    markClientPinUnlockedForSession(mergedClient.id);
    setUnlockedClientId(mergedClient.id);
    const session: ActiveAuthSession = { role: 'client', clientId: mergedClient.id };
    saveActiveSession(session);
    setAuthSession(session);
    scrollToTopInstant();
    showToast(`Bentornato, ${mergedClient.firstName}`);
    return { status: 'entered' };
  };

  const handleClientSelfRegister = async (
    payload: ClientSelfRegistrationPayload
  ): Promise<ClientRegistrationResult> => {
    let resolvedOperatorId: string | undefined;
    let linkedOperatorName: string | undefined;

    if (payload.operatorCode) {
      const normalizedOp = normalizeOperatorCode(payload.operatorCode);
      const opLookup = await cloudSyncService.findOperatorByCode(normalizedOp);
      let matchedOp = opLookup.operator;
      if (!matchedOp) {
        matchedOp =
          operatorsRef.current.find(
            (op) => normalizeOperatorCode(op.operatorCode) === normalizedOp
          ) ?? null;
      }
      if (!matchedOp) {
        return {
          status: 'error',
          message: opLookup.offline
            ? 'Sei offline: lascia vuoto il Codice Operatore ora e collegalo più tardi dal tuo profilo.'
            : 'Codice Operatore non trovato. Controlla il codice KVO-XXXXXX oppure lascia il campo vuoto.',
        };
      }
      resolvedOperatorId = matchedOp.id;
      linkedOperatorName = getOperatorFullName(matchedOp);
    }

    const inviteCode = await cloudSyncService.generateUniqueCloudInviteCode(
      clientsRef.current.map((c) => c.inviteCode)
    );

    const newClient = createClientProfile(payload.firstName, payload.lastName, {
      ...(resolvedOperatorId ? { operatorId: resolvedOperatorId } : {}),
      inviteCode,
      pinPromptCompleted: false,
      avatarUrl: payload.avatarUrl,
      birthDate: payload.birthDate,
      onboardingCompleted: true,
      defaults: {
        sex: payload.sex,
        age: payload.age,
        heightCm: payload.heightCm,
      },
      fitCheck: { ...INITIAL_FIT_CHECK },
      fitCheckHistory: [],
      measurements: [],
    });

    const nextClients = [...clientsRef.current, newClient];
    clientsRef.current = nextClients;
    setAppState((prev) => {
      const nextState: PerfTrackAppState = {
        activeClientId: prev.activeClientId || newClient.id,
        clients: nextClients,
      };
      saveAppState(nextState);
      return nextState;
    });

    void cloudSyncService.syncClientImmediate(newClient, ['identity', 'avatar']);

    return {
      status: 'created',
      client: newClient,
      linkedOperatorName,
    };
  };

  const handleClientCompletePinChoice = async (
    client: ClientProfile,
    pin: string | null
  ): Promise<void> => {
    const baseClient = clientsRef.current.find((c) => c.id === client.id) ?? client;
    let nextRaw: ClientProfile;

    if (pin) {
      const { pinHash, pinSalt } = await createClientPinCredentials(pin);
      nextRaw = {
        ...baseClient,
        pinHash,
        pinSalt,
        pinPromptCompleted: true,
      };
    } else {
      const cleaned: ClientProfile = {
        ...baseClient,
        pinPromptCompleted: true,
      };
      delete cleaned.pinHash;
      delete cleaned.pinSalt;
      nextRaw = cleaned;
    }

    const { client: updated, changedSections } = stampClientDiff(baseClient, nextRaw);

    const exists = clientsRef.current.some((c) => c.id === updated.id);
    const nextClients = exists
      ? clientsRef.current.map((c) => (c.id === updated.id ? updated : c))
      : [...clientsRef.current, updated];
    clientsRef.current = nextClients;

    setAppState((prev) => {
      const nextState: PerfTrackAppState = {
        activeClientId: prev.activeClientId || updated.id,
        clients: nextClients,
      };
      saveAppState(nextState);
      return nextState;
    });

    void cloudSyncService.syncClientImmediate(updated, changedSections);
    clearInviteCodeFromUrl();
    setInitialClientCode(undefined);
    markClientPinUnlockedForSession(updated.id);
    setUnlockedClientId(updated.id);

    const session: ActiveAuthSession = { role: 'client', clientId: updated.id };
    saveActiveSession(session);
    setAuthSession(session);
    scrollToTopInstant();
    showToast(pin ? 'PIN privacy attivato' : 'Accesso diretto attivo');
  };

  // Used from ClientAvatarModal (enable/change/disable) and ClientPinLockScreen (recovery)
  const handleUpdateActiveClientPin = async (newPin: string | null): Promise<void> => {
    if (!activeClient) return;
    const current =
      clientsRef.current.find((c) => c.id === activeClient.id) ?? activeClient;

    let nextRaw: ClientProfile;
    if (newPin) {
      const { pinHash, pinSalt } = await createClientPinCredentials(newPin);
      nextRaw = {
        ...current,
        pinHash,
        pinSalt,
        pinPromptCompleted: true,
      };
    } else {
      const cleaned: ClientProfile = {
        ...current,
        pinPromptCompleted: true,
      };
      delete cleaned.pinHash;
      delete cleaned.pinSalt;
      nextRaw = cleaned;
    }

    const { client: stamped, changedSections } = stampClientDiff(current, nextRaw);
    const nextClients = clientsRef.current.map((c) =>
      c.id === stamped.id ? stamped : c
    );
    clientsRef.current = nextClients;

    setAppState((prev) => ({
      ...prev,
      clients: prev.clients.map((c) => (c.id === stamped.id ? stamped : c)),
    }));

    if (changedSections.length > 0) {
      await cloudSyncService.syncClientImmediate(stamped, changedSections);
    }

    markClientPinUnlockedForSession(stamped.id);
    setUnlockedClientId(stamped.id);
    showToast(newPin ? 'PIN a 4 cifre salvato' : 'PIN a 4 cifre disattivato');
  };

  // Used from ClientAvatarModal so self-registered Clients can link an Operator later
  const handleClientLinkOperatorByCode = async (
    rawOperatorCode: string
  ): Promise<LinkOperatorResult> => {
    if (!activeClient) {
      return { status: 'error', message: 'Profilo cliente non attivo.' };
    }

    const normalizedOp = normalizeOperatorCode(rawOperatorCode);
    const lookup = await cloudSyncService.findOperatorByCode(normalizedOp);
    let matchedOp = lookup.operator;

    if (!matchedOp) {
      matchedOp =
        operatorsRef.current.find(
          (op) => normalizeOperatorCode(op.operatorCode) === normalizedOp
        ) ?? null;
    }

    if (!matchedOp) {
      return {
        status: 'error',
        message: lookup.offline
          ? 'Connessione assente. Riprova quando sei online.'
          : 'Codice Operatore non trovato. Verifica il codice KVO-XXXXXX.',
      };
    }

    updateActiveClient((client) => ({
      ...client,
      operatorId: matchedOp!.id,
    }));

    const operatorName = getOperatorFullName(matchedOp);
    showToast(`Collegato a ${operatorName}`);
    return { status: 'linked', operatorName };
  };

  // Explicit logout ONLY: clears kinevalis_active_session and returns to AccessScreen
  const handleConfirmLogout = () => {
    clearActiveSession();
    clearClientPinUnlockedForSession();
    setUnlockedClientId(null);
    setAuthSession(null);
    scrollToTopInstant();
  };

  // ============================================================================
  // Centralized Client Mutation + Debounced 500ms Cloud Sync
  // ============================================================================

  const updateActiveClient = (updater: (client: ClientProfile) => ClientProfile) => {
    if (!activeClient) return;
    const targetId = activeClient.id;
    const current = clientsRef.current.find((c) => c.id === targetId);
    if (!current) return;

    const nextRaw = updater(current);
    const { client: stamped, changedSections } = stampClientDiff(current, nextRaw);

    const nextClients = clientsRef.current.map((c) =>
      c.id === targetId ? stamped : c
    );
    clientsRef.current = nextClients;

    setAppState((prev) => ({
      ...prev,
      clients: prev.clients.map((c) => (c.id === targetId ? stamped : c)),
    }));

    if (changedSections.length > 0) {
      cloudSyncService.scheduleClientSync(stamped, changedSections);

      if (
        authSession?.role === 'operator' &&
        changedSections.includes('customExercises')
      ) {
        const mergedShared = deduplicateExerciseCatalog([
          ...sharedCustomExercisesRef.current,
          ...stamped.customExercises,
        ]);
        sharedCustomExercisesRef.current = mergedShared;
        setSharedCustomExercises(mergedShared);
        saveSharedCustomExercises(mergedShared);
        cloudSyncService.scheduleSharedCatalogSync({
          customExercises: mergedShared,
          exerciseImages: exerciseImagesRef.current,
        });
      }
    }
  };

  const updateActiveClientNutrition = (
    updater: (prev: ClientNutritionState) => ClientNutritionState
  ) => {
    updateActiveClient((client) => ({
      ...client,
      nutrition: updater(client.nutrition),
    }));
  };

  const handleUpdateActiveClientAvatar = (nextAvatarUrl: string | undefined) => {
    updateActiveClient((client) => {
      if (nextAvatarUrl) {
        return { ...client, avatarUrl: nextAvatarUrl };
      }
      const nextClient = { ...client };
      delete nextClient.avatarUrl;
      return nextClient;
    });
    showToast(nextAvatarUrl ? 'Foto profilo aggiornata' : 'Foto profilo rimossa');
  };

  const handleSetExerciseImage = (
    exerciseName: string,
    dataUrl: string | undefined
  ): { ok: boolean; error?: string } => {
    const key = normalizeExerciseImageKey(exerciseName);
    if (!key) return { ok: false, error: 'Nome esercizio non valido.' };

    const nextMap: ExerciseImageMap = { ...exerciseImages };
    if (dataUrl) {
      nextMap[key] = dataUrl;
    } else {
      delete nextMap[key];
    }

    const persistResult = saveExerciseImageMap(nextMap);
    if (!persistResult.ok) {
      return persistResult;
    }

    setExerciseImages(nextMap);

    cloudSyncService.scheduleSharedCatalogSync({
      customExercises: sharedCustomExercisesRef.current,
      exerciseImages: nextMap,
    });

    setAppState((prev) => {
      let changed = false;
      const nextClients = prev.clients.map((c) => {
        if (!c.customExercises.some((ex) => normalizeExerciseImageKey(ex.name) === key)) {
          return c;
        }
        changed = true;
        return {
          ...c,
          customExercises: c.customExercises.map((ex) => {
            if (normalizeExerciseImageKey(ex.name) !== key) return ex;
            if (dataUrl) {
              return { ...ex, customImageUrl: dataUrl };
            }
            const cleaned = { ...ex };
            delete cleaned.customImageUrl;
            return cleaned;
          }),
        };
      });
      return changed ? { ...prev, clients: nextClients } : prev;
    });

    showToast(dataUrl ? 'Foto esercizio salvata' : 'Foto esercizio rimossa');
    return { ok: true };
  };

  // Operator Onboarding completion (attaches activeOperator.id + generates unique KVC-XXXXXX)
  const handleCompleteOnboarding = async (payload: OnboardingSubmission) => {
    if (!activeOperator) return;
    const inviteCode = await cloudSyncService.generateUniqueCloudInviteCode(
      clientsRef.current.map((c) => c.inviteCode)
    );
    const newClient = createClientProfile(payload.firstName, payload.lastName, {
      operatorId: activeOperator.id,
      inviteCode,
      pinPromptCompleted: false,
      birthDate: payload.birthDate,
      onboardingCompleted: true,
      defaults: {
        sex: payload.sex,
        age: payload.age,
        heightCm: payload.heightCm,
      },
      fitCheck: payload.fitCheck,
      fitCheckHistory: [createFitCheckHistoryEntry(payload.fitCheck)],
      measurements: [],
    });

    const nextClients = [...clientsRef.current, newClient];
    clientsRef.current = nextClients;
    setAppState({
      activeClientId: newClient.id,
      clients: nextClients,
    });

    void cloudSyncService.syncClientImmediate(newClient, ['identity', 'fitCheck']);
    showToast(`Cliente creato · Codice ${newClient.inviteCode}`);
  };

  // Client switching & profile updates (Operator Only)
  const handleSelectClient = (clientId: string) => {
    if (authSession?.role !== 'operator') return;
    if (clientId === appState.activeClientId) return;
    setAppState((prev) => ({ ...prev, activeClientId: clientId }));
  };

  const handleSaveProfileInfo = (payload: {
    firstName: string;
    lastName: string;
    birthDate?: string;
    defaults: ProfileDefaults;
  }) => {
    updateActiveClient((client) => {
      const next: ClientProfile = {
        ...client,
        firstName: payload.firstName,
        lastName: payload.lastName,
        defaults: payload.defaults,
      };
      if (payload.birthDate) {
        next.birthDate = payload.birthDate;
      } else {
        delete next.birthDate;
      }
      return next;
    });
  };

  const handleSaveFitCheckUpdate = (nextFitCheck: FitCheckData) => {
    const historyEntry = createFitCheckHistoryEntry(nextFitCheck);
    updateActiveClient((client) => ({
      ...client,
      fitCheck: nextFitCheck,
      fitCheckHistory: [historyEntry, ...client.fitCheckHistory],
    }));
  };

  const handleDeleteFitCheckEntry = (entryId: string) => {
    updateActiveClient((client) => {
      const remaining = client.fitCheckHistory.filter((item) => item.id !== entryId);
      const nextCurrentFitCheck =
        remaining.length > 0 ? { ...remaining[0].data } : { ...INITIAL_FIT_CHECK };
      return {
        ...client,
        fitCheck: nextCurrentFitCheck,
        fitCheckHistory: remaining,
      };
    });
  };

  const handleDeleteClient = (clientId: string) => {
    if (authSession?.role !== 'operator' || !activeOperator) return;
    if (operatorScopedState.clients.length <= 1) return;
    const targetExists = operatorScopedState.clients.some((c) => c.id === clientId);
    if (!targetExists) return;

    const wasActive = appState.activeClientId === clientId;

    setAppState((prev) => {
      const remainingOwn = prev.clients.filter(
        (c) => c.operatorId === activeOperator.id && c.id !== clientId
      );
      if (remainingOwn.length === 0) return prev;
      const remainingAll = prev.clients.filter((c) => c.id !== clientId);
      const nextState: PerfTrackAppState = {
        clients: remainingAll,
        activeClientId:
          prev.activeClientId === clientId ? remainingOwn[0].id : prev.activeClientId,
      };
      clientsRef.current = remainingAll;
      saveAppState(nextState);
      return nextState;
    });

    purgeClientScopedLocalStorageKeys(clientId);
    void cloudSyncService.deleteClientFromCloud(clientId);
    if (wasActive) {
      scrollToTopInstant();
    }
    showToast('Cliente eliminato');
  };

  // Measurement CRUD handlers scoped to active client
  const handleSaveMeasurement = (record: MeasurementRecord) => {
    updateActiveClient((client) => ({
      ...client,
      measurements: [record, ...client.measurements],
    }));
  };

  const handleUpdateMeasurement = (updatedRecord: MeasurementRecord) => {
    if (authSession?.role !== 'operator') return;
    updateActiveClient((client) => ({
      ...client,
      measurements: client.measurements.map((m) =>
        m.id === updatedRecord.id ? updatedRecord : m
      ),
    }));
  };

  const handleDeleteMeasurement = (id: string) => {
    const isClient = authSession?.role === 'client';
    updateActiveClient((client) => ({
      ...client,
      measurements: client.measurements.filter((m) => {
        if (m.id !== id) return true;
        if (isClient && m.source !== 'client_weight') return true;
        return false;
      }),
    }));
  };

  const handleUpdateDefaults = (defaults: ProfileDefaults) => {
    updateActiveClient((client) => ({
      ...client,
      defaults,
    }));
  };

  // Backup import handlers (Operator Only, scopes imported clients to activeOperator.id)
  const handleImportReplace = (parsed: ParsedBackupResult) => {
    if (!activeOperator) return;
    if (parsed.kind === 'v2') {
      const scopedImported = parsed.clients.map((c) => ({
        ...c,
        operatorId: activeOperator.id,
      }));
      const otherOperatorClients = clientsRef.current.filter(
        (c) => c.operatorId && c.operatorId !== activeOperator.id
      );
      const nextAll = [...scopedImported, ...otherOperatorClients];
      clientsRef.current = nextAll;
      setAppState({
        activeClientId: parsed.activeClientId,
        clients: nextAll,
      });
      for (const client of scopedImported) {
        void cloudSyncService.syncClientImmediate(client);
      }
      if (parsed.exerciseImages) {
        const saved = saveExerciseImageMap(parsed.exerciseImages);
        if (saved.ok) {
          setExerciseImages(parsed.exerciseImages);
          cloudSyncService.scheduleSharedCatalogSync({
            customExercises: sharedCustomExercisesRef.current,
            exerciseImages: parsed.exerciseImages,
          });
        }
      }
    } else if (activeClient) {
      updateActiveClient((client) => ({
        ...client,
        fitCheck: parsed.fitCheck,
        fitCheckHistory: [
          createFitCheckHistoryEntry(parsed.fitCheck),
          ...client.fitCheckHistory,
        ],
        measurements: parsed.measurements,
      }));
    } else {
      const imported = createClientProfile('Profilo', 'Importato', {
        operatorId: activeOperator.id,
        onboardingCompleted: true,
        fitCheck: parsed.fitCheck,
        measurements: parsed.measurements,
      });
      const nextAll = [...clientsRef.current, imported];
      clientsRef.current = nextAll;
      setAppState({
        activeClientId: imported.id,
        clients: nextAll,
      });
      void cloudSyncService.syncClientImmediate(imported);
    }
  };

  const handleImportMerge = (parsed: ParsedBackupResult) => {
    if (!activeOperator) return;
    if (parsed.kind === 'v2') {
      const mergedClients = [...clientsRef.current];
      for (const incomingRaw of parsed.clients) {
        const incomingClient: ClientProfile = {
          ...incomingRaw,
          operatorId: activeOperator.id,
        };
        const existingIdx = mergedClients.findIndex((c) => c.id === incomingClient.id);
        if (existingIdx >= 0) {
          mergedClients[existingIdx] = mergeClientProfiles(
            mergedClients[existingIdx],
            incomingClient
          );
        } else {
          mergedClients.push(incomingClient);
        }
      }
      clientsRef.current = mergedClients;
      const ownFirst = mergedClients.find((c) => c.operatorId === activeOperator.id);
      setAppState((prev) => ({
        activeClientId: prev.activeClientId || ownFirst?.id || '',
        clients: mergedClients,
      }));
      for (const client of mergedClients.filter(
        (c) => c.operatorId === activeOperator.id
      )) {
        void cloudSyncService.syncClientImmediate(client);
      }
      if (parsed.exerciseImages) {
        const mergedImages: ExerciseImageMap = {
          ...parsed.exerciseImages,
          ...exerciseImages,
        };
        const saved = saveExerciseImageMap(mergedImages);
        if (saved.ok) {
          setExerciseImages(mergedImages);
          cloudSyncService.scheduleSharedCatalogSync({
            customExercises: sharedCustomExercisesRef.current,
            exerciseImages: mergedImages,
          });
        }
      }
    } else if (activeClient) {
      updateActiveClient((client) => {
        const existingIds = new Set(client.measurements.map((m) => m.id));
        const uniqueIncoming = parsed.measurements.filter((m) => !existingIds.has(m.id));
        return {
          ...client,
          fitCheck: { ...client.fitCheck, ...parsed.fitCheck },
          measurements: [...uniqueIncoming, ...client.measurements],
        };
      });
    } else {
      const imported = createClientProfile('Profilo', 'Importato', {
        operatorId: activeOperator.id,
        onboardingCompleted: true,
        fitCheck: parsed.fitCheck,
        measurements: parsed.measurements,
      });
      const nextAll = [...clientsRef.current, imported];
      clientsRef.current = nextAll;
      setAppState({
        activeClientId: imported.id,
        clients: nextAll,
      });
      void cloudSyncService.syncClientImmediate(imported);
    }
  };

  // ============================================================================
  // Root-Level Routing: AccessScreen | ClientPinLockScreen | OperatorShell | ClientShell
  // ============================================================================

  if (!authSession) {
    return (
      <>
        <PwaInstallBanner />
        <AccessScreen
          theme={theme}
          initialClientCode={initialClientCode}
          onToggleTheme={handleToggleTheme}
          onOperatorLoginByCode={handleOperatorLoginByCode}
          onOperatorRegister={handleOperatorRegister}
          onEnterOperatorHome={handleEnterOperatorHome}
          onClientLoginByCode={handleClientLoginByCode}
          onClientSelfRegister={handleClientSelfRegister}
          onClientCompletePinChoice={handleClientCompletePinChoice}
          onReturnToSite={onReturnToSite}
        />
      </>
    );
  }

  // Client with active 4-digit PIN re-opening the app -> minimalist "Bentornato, [Nome]" PIN screen
  const clientHasActivePin = Boolean(
    authSession.role === 'client' &&
      activeClient &&
      activeClient.pinHash &&
      activeClient.pinSalt
  );
  const clientNeedsPinUnlock =
    clientHasActivePin && activeClient && unlockedClientId !== activeClient.id;

  if (clientNeedsPinUnlock && activeClient) {
    return (
      <>
        <PwaInstallBanner />
        <ClientPinLockScreen
          theme={theme}
          client={activeClient}
          onToggleTheme={handleToggleTheme}
          onUnlocked={() => {
            markClientPinUnlockedForSession(activeClient.id);
            setUnlockedClientId(activeClient.id);
          }}
          onResetPinWithCode={handleUpdateActiveClientPin}
          onLogout={handleConfirmLogout}
        />
      </>
    );
  }

  return (
    <>
      <PwaInstallBanner />
      {authSession.role === 'operator' && activeOperator ? (
        <OperatorShell
          theme={theme}
          syncStatus={syncStatus}
          todayIso={todayIso}
          operator={activeOperator}
          appState={operatorScopedState}
          activeClient={activeClient}
          exerciseImages={exerciseImages}
          sharedCustomExercises={sharedCustomExercises}
          restAlertMode={restAlertMode}
          onToggleTheme={handleToggleTheme}
          onChangeRestAlertMode={setRestAlertMode}
          onLinkClientByCode={handleLinkClientByCode}
          onSelectClient={handleSelectClient}
          onCompleteOnboarding={handleCompleteOnboarding}
          onSaveProfileInfo={handleSaveProfileInfo}
          onSaveFitCheckUpdate={handleSaveFitCheckUpdate}
          onDeleteFitCheckEntry={handleDeleteFitCheckEntry}
          onDeleteClient={handleDeleteClient}
          onUpdateActiveClient={updateActiveClient}
          onSaveMeasurement={handleSaveMeasurement}
          onUpdateMeasurement={handleUpdateMeasurement}
          onDeleteMeasurement={handleDeleteMeasurement}
          onUpdateDefaults={handleUpdateDefaults}
          onSetExerciseImage={handleSetExerciseImage}
          onImportReplace={handleImportReplace}
          onImportMerge={handleImportMerge}
          onConfirmLogout={handleConfirmLogout}
        />
      ) : activeClient ? (
        <ClientShell
          theme={theme}
          syncStatus={syncStatus}
          todayIso={todayIso}
          client={activeClient}
          exerciseImages={exerciseImages}
          sharedCustomExercises={sharedCustomExercises}
          restAlertMode={restAlertMode}
          onToggleTheme={handleToggleTheme}
          onChangeRestAlertMode={setRestAlertMode}
          onUpdateClient={updateActiveClient}
          onUpdateClientNutrition={updateActiveClientNutrition}
          onUpdateClientAvatar={handleUpdateActiveClientAvatar}
          onUpdateClientPin={handleUpdateActiveClientPin}
          onLinkOperatorByCode={handleClientLinkOperatorByCode}
          onSaveMeasurement={handleSaveMeasurement}
          onDeleteMeasurement={handleDeleteMeasurement}
          onUpdateDefaults={handleUpdateDefaults}
          onSetExerciseImage={handleSetExerciseImage}
          onConfirmLogout={handleConfirmLogout}
        />
      ) : (
        <AccessScreen
          theme={theme}
          initialClientCode={initialClientCode}
          onToggleTheme={handleToggleTheme}
          onOperatorLoginByCode={handleOperatorLoginByCode}
          onOperatorRegister={handleOperatorRegister}
          onEnterOperatorHome={handleEnterOperatorHome}
          onClientLoginByCode={handleClientLoginByCode}
          onClientSelfRegister={handleClientSelfRegister}
          onClientCompletePinChoice={handleClientCompletePinChoice}
          onReturnToSite={onReturnToSite}
        />
      )}

      {/* Minimalist Confirmation Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[70px] sm:bottom-20 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-lg bg-[#111113] dark:bg-white text-white dark:text-[#111113] border border-[#222225] dark:border-[#E5E5EA] text-[12px] font-medium whitespace-nowrap pointer-events-none"
        >
          {toastMessage}
        </div>
      )}
    </>
  );
}
