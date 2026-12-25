import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  ActiveAuthSession,
  ClientProfile,
  FitCheckData,
  MeasurementRecord,
  OperatorProfile,
  PerfTrackAppState,
  ProfileDefaults,
  SavedDeviceAccess,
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
  isValidOperatorPin,
  markClientPinUnlockedForSession,
  normalizeClientCode,
  normalizeOperatorCode,
  sanitizeOperatorPin,
  sanitizeOperatorPinInput,
} from './utils/authCodes';
import { getTodayIsoDate } from './utils/calculations';
import {
  exceedsNumericLimit,
  HEIGHT_MAX_ERROR,
  MAX_BODY_WEIGHT_KG,
  MAX_HEIGHT_CM,
  WEIGHT_MAX_ERROR,
} from './utils/numericInput';
import {
  loadExerciseImageMap,
  normalizeExerciseImageKey,
  saveExerciseImageMap,
} from './utils/exerciseImages';
import {
  ACTIVE_SESSION_STORAGE_KEY,
  clearActiveSession,
  clearSavedDeviceAccess,
  createClientProfile,
  createFitCheckHistoryEntry,
  createOperatorProfile,
  getClientFullName,
  getOperatorFullName,
  getOperatorPersonalClientId,
  INITIAL_FIT_CHECK,
  isOperatorPersonalClient,
  loadActiveSession,
  loadAppState,
  loadOperators,
  loadPendingSessionCodeForRehydration,
  loadSavedDeviceAccess,
  loadSharedCustomExercises,
  loadTheme,
  normalizeFullNameForMatch,
  purgeClientScopedLocalStorageKeys,
  SAVED_ACCESS_STORAGE_KEY,
  sanitizePrivatePassword,
  saveActiveSession,
  saveAppState,
  saveOperators,
  saveSavedDeviceAccess,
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
  type NamePasswordAuthResult,
  type OperatorAuthResult,
  type OperatorRegistrationPayload,
} from './components/AccessScreen';
import { ClientPinLockScreen } from './components/ClientPinLockScreen';
import type { LinkClientByCodeResult } from './components/OperatorProfileModal';
import type { LinkOperatorResult } from './components/ui/ClientAvatar';
import { OperatorShell } from './components/OperatorShell';
import { ClientShell } from './components/ClientShell';
import { KvoThemeProvider } from './context/KvoThemeContext';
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

export interface KinevalisAppProps {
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
  const [savedDeviceAccess, setSavedDeviceAccess] = useState<SavedDeviceAccess | null>(
    () => loadSavedDeviceAccess()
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
  const pendingRehydrationAttemptedRef = useRef(false);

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
  const ensuredPersonalForOpRef = useRef<Set<string>>(new Set());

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
          reconciled.qualification !== localOp.qualification ||
          reconciled.pin !== localOp.pin ||
          reconciled.privatePassword !== localOp.privatePassword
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

  // Keep session & saved device access consistent if changed in another browser tab
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === ACTIVE_SESSION_STORAGE_KEY) {
        setAuthSession(loadActiveSession(clientsRef.current, operatorsRef.current));
      } else if (e.key === SAVED_ACCESS_STORAGE_KEY) {
        setSavedDeviceAccess(loadSavedDeviceAccess());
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

  const showToast = (message: string, durationMs = 2200) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, durationMs);
  };

  const persistDeviceAccess = (access: SavedDeviceAccess) => {
    saveSavedDeviceAccess(access);
    setSavedDeviceAccess(loadSavedDeviceAccess() ?? access);
  };

  const handleForgetSavedAccess = () => {
    clearSavedDeviceAccess();
    setSavedDeviceAccess(null);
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
      const isKvo = root.dataset.kvoTheme === 'active';
      metaTheme.setAttribute(
        'content',
        isKvo
          ? theme === 'dark'
            ? '#0B192C'
            : '#E4DFD7'
          : theme === 'dark'
          ? '#000000'
          : '#F5F7FA'
      );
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
  // with the Operator's Personal Profile always pinned at the very top of the list.
  const operatorScopedState = useMemo<PerfTrackAppState>(() => {
    if (!activeOperator) {
      return { activeClientId: '', clients: [] };
    }
    const ownClients = appState.clients.filter(
      (c) => c.operatorId === activeOperator.id
    );
    const pinnedOwnClients = [...ownClients].sort((a, b) => {
      const aPersonal = isOperatorPersonalClient(a, activeOperator) ? 0 : 1;
      const bPersonal = isOperatorPersonalClient(b, activeOperator) ? 0 : 1;
      return aPersonal - bPersonal;
    });
    const activeValid = pinnedOwnClients.some((c) => c.id === appState.activeClientId);
    return {
      activeClientId: activeValid
        ? appState.activeClientId
        : pinnedOwnClients[0]?.id ?? '',
      clients: pinnedOwnClients,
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

  // 5. CLIENT VIEW ONLY: Subscribe to linked Operator profile so Chat header shows their live name
  useEffect(() => {
    if (authSession?.role !== 'client') return undefined;
    const linkedOperatorId = activeClient?.operatorId;
    if (!linkedOperatorId) return undefined;

    const unsubscribe = cloudSyncService.subscribeSingleOperator(
      linkedOperatorId,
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
      }
    );

    return () => unsubscribe();
  }, [authSession?.role, activeClient?.operatorId]);

  const linkedOperatorForClient = useMemo<OperatorProfile | null>(() => {
    if (authSession?.role !== 'client' || !activeClient?.operatorId) return null;
    return operators.find((op) => op.id === activeClient.operatorId) ?? null;
  }, [authSession?.role, activeClient?.operatorId, operators]);

  // Backfill saved device access automatically for any already-authenticated session
  useEffect(() => {
    if (authSession?.role === 'operator' && activeOperator) {
      const expectedName = getOperatorFullName(activeOperator);
      if (
        !savedDeviceAccess ||
        savedDeviceAccess.role !== 'operator' ||
        savedDeviceAccess.code !== activeOperator.operatorCode ||
        savedDeviceAccess.fullName !== expectedName
      ) {
        persistDeviceAccess({
          code: activeOperator.operatorCode,
          role: 'operator',
          fullName: expectedName,
        });
      }
    } else if (authSession?.role === 'client' && activeClient) {
      const expectedName = getClientFullName(activeClient);
      if (
        !savedDeviceAccess ||
        savedDeviceAccess.role !== 'client' ||
        savedDeviceAccess.code !== activeClient.inviteCode ||
        savedDeviceAccess.fullName !== expectedName
      ) {
        persistDeviceAccess({
          code: activeClient.inviteCode,
          role: 'client',
          fullName: expectedName,
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    authSession?.role,
    activeOperator?.id,
    activeOperator?.operatorCode,
    activeOperator?.firstName,
    activeOperator?.lastName,
    activeClient?.id,
    activeClient?.inviteCode,
    activeClient?.firstName,
    activeClient?.lastName,
  ]);

  // Auto-rehydrate from Firestore if local active session still holds a KVO/KVC code
  // while the browser's local profile cache was cleared
  useEffect(() => {
    if (authSession || pendingRehydrationAttemptedRef.current) return;
    const pending = loadPendingSessionCodeForRehydration();
    if (!pending) return;
    pendingRehydrationAttemptedRef.current = true;

    void (async () => {
      if (pending.role === 'operator') {
        const res = await handleOperatorLoginByCode(pending.code, undefined, {
          skipPinCheck: true,
        });
        if (res.status === 'error') {
          clearActiveSession();
        }
      } else {
        const res = await handleClientLoginByCode(pending.code);
        if (res.status === 'error') {
          clearActiveSession();
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authSession]);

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

  /**
   * Ensures an Operator always has an active Personal Profile inside `clients`
   * (`isOperatorPersonalProfile: true`, `operatorId: operator.id`) linked via `operator.personalClientId`,
   * without altering any existing external clients.
   */
  const ensureOperatorPersonalProfile = async (
    operator: OperatorProfile,
    options?: { selectIfEmpty?: boolean; forceSelect?: boolean }
  ): Promise<{ operator: OperatorProfile; personalClient: ClientProfile }> => {
    const expectedPersonalId =
      operator.personalClientId || getOperatorPersonalClientId(operator.id);

    const existingLocal =
      clientsRef.current.find(
        (c) =>
          c.id === expectedPersonalId ||
          (c.operatorId === operator.id && c.isOperatorPersonalProfile === true)
      ) ?? null;

    let resolvedPersonal = existingLocal;
    let shouldSyncPersonalToCloud = false;

    if (resolvedPersonal) {
      if (
        resolvedPersonal.operatorId !== operator.id ||
        resolvedPersonal.isOperatorPersonalProfile !== true
      ) {
        const { client: stamped } = stampClientDiff(resolvedPersonal, {
          ...resolvedPersonal,
          operatorId: operator.id,
          isOperatorPersonalProfile: true,
          onboardingCompleted: true,
        });
        resolvedPersonal = stamped;
        shouldSyncPersonalToCloud = true;
      }
    } else {
      // Check Firestore first so logging in on a new device recovers the existing Personal Profile
      const cloudFetch = await cloudSyncService.getClientByIdFromCloud(expectedPersonalId);
      if (cloudFetch.client) {
        resolvedPersonal = cloudFetch.client;
        if (
          resolvedPersonal.operatorId !== operator.id ||
          resolvedPersonal.isOperatorPersonalProfile !== true
        ) {
          const { client: stamped } = stampClientDiff(resolvedPersonal, {
            ...resolvedPersonal,
            operatorId: operator.id,
            isOperatorPersonalProfile: true,
            onboardingCompleted: true,
          });
          resolvedPersonal = stamped;
          shouldSyncPersonalToCloud = true;
        }
      } else {
        const inviteCode = await cloudSyncService.generateUniqueCloudInviteCode(
          clientsRef.current.map((c) => c.inviteCode)
        );
        resolvedPersonal = createClientProfile(operator.firstName, operator.lastName, {
          id: expectedPersonalId,
          operatorId: operator.id,
          isOperatorPersonalProfile: true,
          inviteCode,
          pinPromptCompleted: true,
          onboardingCompleted: true,
          defaults: { sex: 'M', age: '', heightCm: '' },
          fitCheck: { ...INITIAL_FIT_CHECK },
          fitCheckHistory: [],
          measurements: [],
        });
        shouldSyncPersonalToCloud = true;
      }
    }

    const personalClient = resolvedPersonal;
    const existsInState = clientsRef.current.some((c) => c.id === personalClient.id);
    const nextClients = existsInState
      ? clientsRef.current.map((c) => (c.id === personalClient.id ? personalClient : c))
      : [personalClient, ...clientsRef.current];
    clientsRef.current = nextClients;

    setAppState((prev) => {
      const ownExistingValid = nextClients.some(
        (c) => c.operatorId === operator.id && c.id === prev.activeClientId
      );
      const nextActiveId = options?.forceSelect
        ? personalClient.id
        : ownExistingValid
        ? prev.activeClientId
        : options?.selectIfEmpty !== false
        ? personalClient.id
        : prev.activeClientId;
      const nextState: PerfTrackAppState = {
        activeClientId: nextActiveId,
        clients: nextClients,
      };
      saveAppState(nextState);
      return nextState;
    });

    let updatedOperator = operator;
    if (operator.personalClientId !== personalClient.id) {
      updatedOperator = {
        ...operator,
        personalClientId: personalClient.id,
        updatedAt: new Date().toISOString(),
      };
      upsertOperatorLocal(updatedOperator);
      void cloudSyncService.saveOperatorImmediate(updatedOperator);
    }

    if (shouldSyncPersonalToCloud) {
      void cloudSyncService.syncClientImmediate(personalClient, ['identity']);
    }

    return { operator: updatedOperator, personalClient };
  };

  // Automatic backfill for existing logged-in Operators who don't yet have a Personal Profile
  useEffect(() => {
    if (authSession?.role !== 'operator' || !activeOperator) return;
    const hasPersonalInCache = clientsRef.current.some(
      (c) =>
        c.operatorId === activeOperator.id &&
        isOperatorPersonalClient(c, activeOperator)
    );
    if (activeOperator.personalClientId && hasPersonalInCache) {
      ensuredPersonalForOpRef.current.add(activeOperator.id);
      return;
    }
    if (ensuredPersonalForOpRef.current.has(activeOperator.id)) return;
    ensuredPersonalForOpRef.current.add(activeOperator.id);

    void ensureOperatorPersonalProfile(activeOperator, { selectIfEmpty: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authSession?.role, activeOperator?.id, activeOperator?.personalClientId]);

  // ============================================================================
  // Operator Authentication & Registration (KVO-XXXXXX)
  // ============================================================================

  const handleOperatorLoginByCode = async (
    rawCode: string,
    rawPin?: string,
    options?: { skipPinCheck?: boolean }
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
          message: 'Codice Operatore o PIN non validi',
        };
      }
    }

    if (!options?.skipPinCheck) {
      // Backward compatibility: legacy Operator in Firestore without a saved PIN yet
      if (!matchedOperator.pin) {
        upsertOperatorLocal(matchedOperator);
        return {
          status: 'needs_pin_setup',
          operator: matchedOperator,
        };
      }

      const cleanPin = sanitizeOperatorPinInput(rawPin ?? '');
      if (!isValidOperatorPin(cleanPin) || cleanPin !== matchedOperator.pin) {
        return {
          status: 'error',
          message: 'Codice Operatore o PIN non validi',
        };
      }
    }

    upsertOperatorLocal(matchedOperator);
    const { operator: syncedOperator } = await ensureOperatorPersonalProfile(
      matchedOperator,
      { selectIfEmpty: true }
    );
    ensuredPersonalForOpRef.current.add(syncedOperator.id);

    const session: ActiveAuthSession = {
      role: 'operator',
      operatorId: syncedOperator.id,
      code: syncedOperator.operatorCode,
    };
    saveActiveSession(session);
    persistDeviceAccess({
      code: syncedOperator.operatorCode,
      role: 'operator',
      fullName: getOperatorFullName(syncedOperator),
    });
    setAuthSession(session);
    scrollToTopInstant();
    showToast(`Bentornato, ${syncedOperator.firstName}`);
    return { status: 'ok', operator: syncedOperator };
  };

  const handleSetupLegacyOperatorPin = async (
    operator: OperatorProfile,
    rawPin: string
  ): Promise<OperatorAuthResult> => {
    const cleanPin = sanitizeOperatorPin(rawPin);
    if (!cleanPin) {
      return {
        status: 'error',
        message: 'Inserisci un PIN Operatore numerico da 4 a 8 cifre.',
      };
    }

    const updatedOperator: OperatorProfile = {
      ...operator,
      pin: cleanPin,
      updatedAt: new Date().toISOString(),
    };

    upsertOperatorLocal(updatedOperator);
    await cloudSyncService.saveOperatorImmediate(updatedOperator);

    const { operator: syncedOperator } = await ensureOperatorPersonalProfile(
      updatedOperator,
      { selectIfEmpty: true }
    );
    ensuredPersonalForOpRef.current.add(syncedOperator.id);

    const session: ActiveAuthSession = {
      role: 'operator',
      operatorId: syncedOperator.id,
      code: syncedOperator.operatorCode,
    };
    saveActiveSession(session);
    persistDeviceAccess({
      code: syncedOperator.operatorCode,
      role: 'operator',
      fullName: getOperatorFullName(syncedOperator),
    });
    setAuthSession(session);
    scrollToTopInstant();
    showToast('PIN Operatore salvato');
    return { status: 'ok', operator: syncedOperator };
  };

  const handleOperatorRegister = async (
    payload: OperatorRegistrationPayload
  ): Promise<OperatorAuthResult> => {
    const cleanPin = sanitizeOperatorPin(payload.pin);
    if (!cleanPin) {
      return {
        status: 'error',
        message: 'Inserisci un PIN Operatore numerico da 4 a 8 cifre.',
      };
    }

    const operatorCode = await cloudSyncService.generateUniqueCloudOperatorCode(
      operatorsRef.current.map((op) => op.operatorCode)
    );

    const baseOperator = createOperatorProfile(payload.firstName, payload.lastName, {
      operatorCode,
      privatePassword: payload.privatePassword,
      pin: cleanPin,
      qualification: payload.qualification,
    });
    const personalClientId = getOperatorPersonalClientId(baseOperator.id);
    const newOperator: OperatorProfile = {
      ...baseOperator,
      personalClientId,
    };

    const personalInviteCode = await cloudSyncService.generateUniqueCloudInviteCode(
      clientsRef.current.map((c) => c.inviteCode)
    );
    const personalClient = createClientProfile(
      newOperator.firstName,
      newOperator.lastName,
      {
        id: personalClientId,
        operatorId: newOperator.id,
        isOperatorPersonalProfile: true,
        inviteCode: personalInviteCode,
        pinPromptCompleted: true,
        onboardingCompleted: true,
        defaults: { sex: 'M', age: '', heightCm: '' },
        fitCheck: { ...INITIAL_FIT_CHECK },
        fitCheckHistory: [],
        measurements: [],
      }
    );

    upsertOperatorLocal(newOperator);
    void cloudSyncService.saveOperatorImmediate(newOperator);
    persistDeviceAccess({
      code: newOperator.operatorCode,
      role: 'operator',
      fullName: getOperatorFullName(newOperator),
    });

    // Backward-compatible migration: attach any pre-existing local clients lacking operatorId
    // to the first Operator profile created on this device so zero existing data is ever lost.
    let migratedClientsCount = 0;
    const upgradedClients: ClientProfile[] = [];
    const existingAfterMigration = clientsRef.current.map((c) => {
      if (c.operatorId) return c;
      const { client: stamped } = stampClientDiff(c, {
        ...c,
        operatorId: newOperator.id,
      });
      upgradedClients.push(stamped);
      return stamped;
    });
    migratedClientsCount = upgradedClients.length;

    const nextClients = [personalClient, ...existingAfterMigration];
    clientsRef.current = nextClients;
    setAppState(() => {
      const nextState: PerfTrackAppState = {
        activeClientId: personalClient.id,
        clients: nextClients,
      };
      saveAppState(nextState);
      return nextState;
    });

    ensuredPersonalForOpRef.current.add(newOperator.id);
    void cloudSyncService.syncClientImmediate(personalClient, ['identity']);
    for (const client of upgradedClients) {
      void cloudSyncService.syncClientImmediate(client, ['identity']);
    }

    return {
      status: 'ok',
      operator: newOperator,
      migratedClientsCount,
    };
  };

  const handleEnterOperatorHome = (operator: OperatorProfile) => {
    upsertOperatorLocal(operator);
    if (operator.personalClientId) {
      setAppState((prev) => {
        if (!prev.clients.some((c) => c.id === operator.personalClientId)) return prev;
        const nextState: PerfTrackAppState = {
          ...prev,
          activeClientId: operator.personalClientId!,
        };
        saveAppState(nextState);
        return nextState;
      });
    }
    const session: ActiveAuthSession = {
      role: 'operator',
      operatorId: operator.id,
      code: operator.operatorCode,
    };
    saveActiveSession(session);
    persistDeviceAccess({
      code: operator.operatorCode,
      role: 'operator',
      fullName: getOperatorFullName(operator),
    });
    setAuthSession(session);
    scrollToTopInstant();
    showToast('Profilo Personale Operatore pronto');
  };

  const handleUpdateOperatorPassword = async (newPassword: string): Promise<void> => {
    if (!activeOperator) return;
    const clean = sanitizePrivatePassword(newPassword);
    if (!clean) return;
    const updatedOperator: OperatorProfile = {
      ...activeOperator,
      privatePassword: clean,
      updatedAt: new Date().toISOString(),
    };
    upsertOperatorLocal(updatedOperator);
    await cloudSyncService.saveOperatorImmediate(updatedOperator);
    showToast('Password privata Operatore aggiornata');
  };

  const handleUpdateOperatorPin = async (newPin: string): Promise<void> => {
    if (!activeOperator) return;
    const cleanPin = sanitizeOperatorPin(newPin);
    if (!cleanPin) return;
    const updatedOperator: OperatorProfile = {
      ...activeOperator,
      pin: cleanPin,
      updatedAt: new Date().toISOString(),
    };
    upsertOperatorLocal(updatedOperator);
    await cloudSyncService.saveOperatorImmediate(updatedOperator);
    showToast('PIN Operatore aggiornato');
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
    const session: ActiveAuthSession = {
      role: 'client',
      clientId: mergedClient.id,
      code: mergedClient.inviteCode,
    };
    saveActiveSession(session);
    persistDeviceAccess({
      code: mergedClient.inviteCode,
      role: 'client',
      fullName: getClientFullName(mergedClient),
    });
    setAuthSession(session);
    scrollToTopInstant();
    showToast(`Bentornato, ${mergedClient.firstName}`);
    return { status: 'entered' };
  };

  const handleClientSelfRegister = async (
    payload: ClientSelfRegistrationPayload
  ): Promise<ClientRegistrationResult> => {
    if (exceedsNumericLimit(payload.heightCm, MAX_HEIGHT_CM)) {
      return { status: 'error', message: HEIGHT_MAX_ERROR };
    }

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
      upsertOperatorLocal(matchedOp);
    }

    const inviteCode = await cloudSyncService.generateUniqueCloudInviteCode(
      clientsRef.current.map((c) => c.inviteCode)
    );

    const newClient = createClientProfile(payload.firstName, payload.lastName, {
      ...(resolvedOperatorId ? { operatorId: resolvedOperatorId } : {}),
      inviteCode,
      privatePassword: payload.privatePassword,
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

    persistDeviceAccess({
      code: newClient.inviteCode,
      role: 'client',
      fullName: getClientFullName(newClient),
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

    const session: ActiveAuthSession = {
      role: 'client',
      clientId: updated.id,
      code: updated.inviteCode,
    };
    saveActiveSession(session);
    persistDeviceAccess({
      code: updated.inviteCode,
      role: 'client',
      fullName: getClientFullName(updated),
    });
    setAuthSession(session);
    scrollToTopInstant();
    showToast(pin ? 'PIN privacy attivato' : 'Accesso diretto attivo');
  };

  // Alternative recovery login: Name + Private Password across `operators` & `clients`
  const handleLoginByNameAndPassword = async (
    rawFullName: string,
    rawPassword: string
  ): Promise<NamePasswordAuthResult> => {
    const targetName = normalizeFullNameForMatch(rawFullName);
    const cleanPassword = rawPassword.trim();

    let lookup = await cloudSyncService.findProfileByNameAndPassword(
      rawFullName,
      cleanPassword
    );

    // Offline fallback against locally cached operators and clients
    if (lookup.kind === 'none' && lookup.offline) {
      const localOp =
        operatorsRef.current.find(
          (op) =>
            op.privatePassword === cleanPassword &&
            normalizeFullNameForMatch(getOperatorFullName(op)) === targetName
        ) ?? null;
      if (localOp) {
        lookup = { kind: 'operator', operator: localOp, offline: false };
      } else {
        const localClient =
          clientsRef.current.find(
            (c) =>
              !c.isOperatorPersonalProfile &&
              c.privatePassword === cleanPassword &&
              normalizeFullNameForMatch(getClientFullName(c)) === targetName
          ) ??
          clientsRef.current.find(
            (c) =>
              c.privatePassword === cleanPassword &&
              normalizeFullNameForMatch(getClientFullName(c)) === targetName
          ) ??
          null;
        if (localClient) {
          lookup = { kind: 'client', client: localClient, offline: false };
        }
      }
    }

    if (lookup.kind === 'none') {
      return {
        status: 'error',
        message: lookup.offline
          ? 'Connessione internet assente. Torna online per accedere con Nome e Password.'
          : 'Nome e cognome o password privata non corretti',
      };
    }

    if (lookup.kind === 'operator') {
      upsertOperatorLocal(lookup.operator);
      const { operator: syncedOperator } = await ensureOperatorPersonalProfile(
        lookup.operator,
        { selectIfEmpty: true }
      );
      ensuredPersonalForOpRef.current.add(syncedOperator.id);

      const session: ActiveAuthSession = {
        role: 'operator',
        operatorId: syncedOperator.id,
        code: syncedOperator.operatorCode,
      };
      saveActiveSession(session);
      persistDeviceAccess({
        code: syncedOperator.operatorCode,
        role: 'operator',
        fullName: getOperatorFullName(syncedOperator),
      });
      setAuthSession(session);
      scrollToTopInstant();
      showToast(
        `Accesso riuscito · Codice recuperato: ${syncedOperator.operatorCode}`,
        4500
      );
      return {
        status: 'ok',
        code: syncedOperator.operatorCode,
        role: 'operator',
      };
    }

    const matchedClient = lookup.client;
    const existing = clientsRef.current.find((c) => c.id === matchedClient.id);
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

    clearInviteCodeFromUrl();
    setInitialClientCode(undefined);
    markClientPinUnlockedForSession(mergedClient.id);
    setUnlockedClientId(mergedClient.id);

    const session: ActiveAuthSession = {
      role: 'client',
      clientId: mergedClient.id,
      code: mergedClient.inviteCode,
    };
    saveActiveSession(session);
    persistDeviceAccess({
      code: mergedClient.inviteCode,
      role: 'client',
      fullName: getClientFullName(mergedClient),
    });
    setAuthSession(session);
    scrollToTopInstant();
    showToast(
      `Accesso riuscito · Codice recuperato: ${mergedClient.inviteCode}`,
      4500
    );
    return {
      status: 'ok',
      code: mergedClient.inviteCode,
      role: 'client',
    };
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

  const handleUpdateActiveClientPassword = async (newPassword: string): Promise<void> => {
    if (!activeClient) return;
    const clean = sanitizePrivatePassword(newPassword);
    if (!clean) return;
    const current =
      clientsRef.current.find((c) => c.id === activeClient.id) ?? activeClient;

    const { client: stamped, changedSections } = stampClientDiff(current, {
      ...current,
      privatePassword: clean,
    });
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
    showToast('Password privata salvata');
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

    upsertOperatorLocal(matchedOp);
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
    if (authSession?.role !== 'client' || !activeClient) return;
    const targetId = activeClient.id;
    const current = clientsRef.current.find((c) => c.id === targetId);
    if (!current) return;

    const nextRaw = (() => {
      if (nextAvatarUrl) {
        return { ...current, avatarUrl: nextAvatarUrl };
      }
      const copy = { ...current };
      delete copy.avatarUrl;
      return copy;
    })();

    const { client: stamped, changedSections } = stampClientDiff(current, nextRaw);
    const nextClients = clientsRef.current.map((c) => (c.id === targetId ? stamped : c));
    clientsRef.current = nextClients;
    setAppState((prev) => ({
      ...prev,
      clients: prev.clients.map((c) => (c.id === targetId ? stamped : c)),
    }));
    if (changedSections.length > 0) {
      void cloudSyncService.syncClientImmediate(stamped, changedSections);
    }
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
    if (exceedsNumericLimit(payload.heightCm, MAX_HEIGHT_CM)) {
      showToast(HEIGHT_MAX_ERROR);
      return;
    }
    const inviteCode = await cloudSyncService.generateUniqueCloudInviteCode(
      clientsRef.current.map((c) => c.inviteCode)
    );
    const newClient = createClientProfile(payload.firstName, payload.lastName, {
      operatorId: activeOperator.id,
      inviteCode,
      ...(payload.privatePassword ? { privatePassword: payload.privatePassword } : {}),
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
    privatePassword?: string;
    birthDate?: string;
    defaults: ProfileDefaults;
  }) => {
    if (exceedsNumericLimit(payload.defaults.heightCm, MAX_HEIGHT_CM)) {
      showToast(HEIGHT_MAX_ERROR);
      return;
    }
    const cleanPassword = sanitizePrivatePassword(payload.privatePassword);
    updateActiveClient((client) => {
      const next: ClientProfile = {
        ...client,
        firstName: payload.firstName,
        lastName: payload.lastName,
        defaults: payload.defaults,
      };
      if (cleanPassword) {
        next.privatePassword = cleanPassword;
      }
      if (payload.birthDate) {
        next.birthDate = payload.birthDate;
      } else {
        delete next.birthDate;
      }
      return next;
    });

    // If editing the Operator's own Personal Profile and a password was provided, keep Operator doc in sync
    if (
      activeOperator &&
      activeClient &&
      isOperatorPersonalClient(activeClient, activeOperator) &&
      cleanPassword
    ) {
      const updatedOp: OperatorProfile = {
        ...activeOperator,
        privatePassword: cleanPassword,
        updatedAt: new Date().toISOString(),
      };
      upsertOperatorLocal(updatedOp);
      void cloudSyncService.saveOperatorImmediate(updatedOp);
    }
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
    const targetClient = operatorScopedState.clients.find((c) => c.id === clientId);
    if (!targetClient) return;
    // Operator's Personal Profile is strictly protected from accidental deletion
    if (isOperatorPersonalClient(targetClient, activeOperator)) return;

    const wasActive = appState.activeClientId === clientId;

    setAppState((prev) => {
      const remainingOwn = prev.clients.filter(
        (c) => c.operatorId === activeOperator.id && c.id !== clientId
      );
      if (remainingOwn.length === 0) return prev;
      const personalFallback = remainingOwn.find((c) =>
        isOperatorPersonalClient(c, activeOperator)
      );
      const remainingAll = prev.clients.filter((c) => c.id !== clientId);
      const nextState: PerfTrackAppState = {
        clients: remainingAll,
        activeClientId:
          prev.activeClientId === clientId
            ? personalFallback?.id ?? remainingOwn[0].id
            : prev.activeClientId,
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
    if (record.heightCm > MAX_HEIGHT_CM) {
      showToast(HEIGHT_MAX_ERROR);
      return;
    }
    if (record.weightKg !== null && record.weightKg > MAX_BODY_WEIGHT_KG) {
      showToast(WEIGHT_MAX_ERROR);
      return;
    }
    updateActiveClient((client) => ({
      ...client,
      measurements: [record, ...client.measurements],
    }));
  };

  const handleUpdateMeasurement = (updatedRecord: MeasurementRecord) => {
    if (authSession?.role !== 'operator') return;
    if (updatedRecord.heightCm > MAX_HEIGHT_CM) {
      showToast(HEIGHT_MAX_ERROR);
      return;
    }
    if (
      updatedRecord.weightKg !== null &&
      updatedRecord.weightKg > MAX_BODY_WEIGHT_KG
    ) {
      showToast(WEIGHT_MAX_ERROR);
      return;
    }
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
    if (exceedsNumericLimit(defaults.heightCm, MAX_HEIGHT_CM)) {
      showToast(HEIGHT_MAX_ERROR);
      return;
    }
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
      // Preserve the Operator's Personal Profile if the imported backup doesn't include it
      const existingPersonal = clientsRef.current.find(
        (c) =>
          c.operatorId === activeOperator.id &&
          isOperatorPersonalClient(c, activeOperator)
      );
      const backupIncludesPersonal = scopedImported.some((c) =>
        isOperatorPersonalClient(c, activeOperator)
      );
      const ownCombined =
        existingPersonal && !backupIncludesPersonal
          ? [existingPersonal, ...scopedImported]
          : scopedImported;
      const otherOperatorClients = clientsRef.current.filter(
        (c) => c.operatorId && c.operatorId !== activeOperator.id
      );
      const nextAll = [...ownCombined, ...otherOperatorClients];
      clientsRef.current = nextAll;
      setAppState({
        activeClientId: parsed.activeClientId || ownCombined[0]?.id || '',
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

  const toastBanner = toastMessage ? (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[70px] sm:bottom-20 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] px-3.5 py-2 rounded-lg bg-slate-800 dark:bg-white text-white dark:text-[#111113] border border-[#222225] dark:border-[#E5E5EA] text-[12px] font-medium text-center leading-snug pointer-events-none shadow-lg"
    >
      {toastMessage}
    </div>
  ) : null;

  if (!authSession) {
    return (
      <>
        <AccessScreen
          theme={theme}
          initialClientCode={initialClientCode}
          savedDeviceAccess={savedDeviceAccess}
          onReturnToSite={onReturnToSite}
          onToggleTheme={handleToggleTheme}
          onForgetSavedAccess={handleForgetSavedAccess}
          onOperatorLoginByCode={handleOperatorLoginByCode}
          onOperatorSetupLegacyPin={handleSetupLegacyOperatorPin}
          onOperatorRegister={handleOperatorRegister}
          onEnterOperatorHome={handleEnterOperatorHome}
          onClientLoginByCode={handleClientLoginByCode}
          onClientSelfRegister={handleClientSelfRegister}
          onClientCompletePinChoice={handleClientCompletePinChoice}
          onLoginByNameAndPassword={handleLoginByNameAndPassword}
        />
        <PwaInstallBanner />
        {toastBanner}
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
      <KvoThemeProvider
        enabled={activeClient.isOperatorPersonalProfile !== true}
        activeSection="home"
        theme={theme}
      >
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
        {toastBanner}
      </KvoThemeProvider>
    );
  }

  return (
    <>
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
          onUpdateOperatorPassword={handleUpdateOperatorPassword}
          onUpdateOperatorPin={handleUpdateOperatorPin}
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
          linkedOperatorName={
            linkedOperatorForClient
              ? getOperatorFullName(linkedOperatorForClient)
              : undefined
          }
          exerciseImages={exerciseImages}
          sharedCustomExercises={sharedCustomExercises}
          restAlertMode={restAlertMode}
          onToggleTheme={handleToggleTheme}
          onChangeRestAlertMode={setRestAlertMode}
          onUpdateClient={updateActiveClient}
          onUpdateClientNutrition={updateActiveClientNutrition}
          onUpdateClientAvatar={handleUpdateActiveClientAvatar}
          onUpdateClientPin={handleUpdateActiveClientPin}
          onUpdateClientPassword={handleUpdateActiveClientPassword}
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
          savedDeviceAccess={savedDeviceAccess}
          onReturnToSite={onReturnToSite}
          onToggleTheme={handleToggleTheme}
          onForgetSavedAccess={handleForgetSavedAccess}
          onOperatorLoginByCode={handleOperatorLoginByCode}
          onOperatorSetupLegacyPin={handleSetupLegacyOperatorPin}
          onOperatorRegister={handleOperatorRegister}
          onEnterOperatorHome={handleEnterOperatorHome}
          onClientLoginByCode={handleClientLoginByCode}
          onClientSelfRegister={handleClientSelfRegister}
          onClientCompletePinChoice={handleClientCompletePinChoice}
          onLoginByNameAndPassword={handleLoginByNameAndPassword}
        />
      )}

      <PwaInstallBanner />

      {/* Minimalist Confirmation Toast */}
      {toastBanner}
    </>
  );
}
