import React, { useEffect, useMemo, useState } from 'react';
import {
  Apple,
  Briefcase,
  Database,
  Dumbbell,
  Home,
  LogOut,
  MessageCircle,
  Moon,
  Ruler,
  Sun,
} from 'lucide-react';
import type {
  ClientProfile,
  FitCheckData,
  MeasurementRecord,
  OperatorProfile,
  PerfTrackAppState,
  ProfileDefaults,
  SyncStatus,
  ThemeMode,
} from '../types/anthropometry';
import type {
  ExerciseCatalogItem,
  ExerciseImageMap,
  RestTimerAlertMode,
  WorkoutRoutine,
} from '../types/training';
import {
  getClientFullName,
  getOperatorFullName,
  isOperatorPersonalClient,
  type ParsedBackupResult,
} from '../utils/storage';
import { chatService } from '../services/chatService';
import {
  buildActiveSessionFromRoutine,
  deduplicateExerciseCatalog,
} from '../utils/training';
import { scrollToTopInstant } from '../utils/scroll';
import { ClientSelectorBar } from './ClientSelectorBar';
import { ClientProfilePanel } from './ClientProfilePanel';
import { KinevalisWordmark } from './ui/KinevalisLogo';
import { SyncStatusDot } from './ui/SyncStatusDot';
import { OnboardingScreen, type OnboardingSubmission } from './OnboardingScreen';
import { HomeDashboardTab } from './HomeDashboardTab';
import {
  AnthropometryModule,
  type AnthropometrySubTab,
} from './AnthropometryModule';
import { TrainingModule, type TrainingSubTab } from './training/TrainingModule';
import {
  NutritionModule,
  type NutritionSubTab,
} from './nutrition/NutritionModule';
import { BackupModal } from './BackupModal';
import {
  OperatorProfileModal,
  type LinkClientByCodeResult,
} from './OperatorProfileModal';
import { LogoutConfirmModal } from './LogoutConfirmModal';
import { ChatScreen } from './ChatScreen';

type OperatorTabKey = 'home' | 'anthropometry' | 'training' | 'nutrition';

interface OperatorShellProps {
  theme: ThemeMode;
  syncStatus: SyncStatus;
  todayIso: string;
  operator: OperatorProfile;
  appState: PerfTrackAppState;
  activeClient: ClientProfile | null;
  exerciseImages: ExerciseImageMap;
  sharedCustomExercises: ExerciseCatalogItem[];
  restAlertMode: RestTimerAlertMode;
  onToggleTheme: () => void;
  onChangeRestAlertMode: (mode: RestTimerAlertMode) => void;
  onLinkClientByCode: (clientCode: string) => Promise<LinkClientByCodeResult>;
  onUpdateOperatorPassword: (newPassword: string) => Promise<void>;
  onSelectClient: (clientId: string) => void;
  onCompleteOnboarding: (payload: OnboardingSubmission) => Promise<void> | void;
  onSaveProfileInfo: (payload: {
    firstName: string;
    lastName: string;
    privatePassword?: string;
    birthDate?: string;
    defaults: ProfileDefaults;
  }) => void;
  onSaveFitCheckUpdate: (nextFitCheck: FitCheckData) => void;
  onDeleteFitCheckEntry: (entryId: string) => void;
  onDeleteClient: (clientId: string) => void;
  onUpdateActiveClient: (updater: (client: ClientProfile) => ClientProfile) => void;
  onSaveMeasurement: (record: MeasurementRecord) => void;
  onUpdateMeasurement: (record: MeasurementRecord) => void;
  onDeleteMeasurement: (id: string) => void;
  onUpdateDefaults: (defaults: ProfileDefaults) => void;
  onSetExerciseImage: (
    exerciseName: string,
    dataUrl: string | undefined
  ) => { ok: boolean; error?: string };
  onImportReplace: (parsed: ParsedBackupResult) => void;
  onImportMerge: (parsed: ParsedBackupResult) => void;
  onConfirmLogout: () => void;
}

const OPERATOR_NAV_ITEMS: Array<{
  key: OperatorTabKey;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  activeClass: string;
}> = [
  {
    key: 'home',
    label: 'Home',
    icon: Home,
    activeClass: 'text-[#111113] dark:text-white',
  },
  {
    key: 'anthropometry',
    label: 'Valutazione',
    icon: Ruler,
    activeClass: 'text-[#2563EB] dark:text-[#3B82F6]',
  },
  {
    key: 'training',
    label: 'Allenamento',
    icon: Dumbbell,
    activeClass: 'text-[#EA580C] dark:text-[#F97316]',
  },
  {
    key: 'nutrition',
    label: 'Nutrizione',
    icon: Apple,
    activeClass: 'text-[#059669] dark:text-[#10B981]',
  },
];

export function OperatorShell({
  theme,
  syncStatus,
  todayIso,
  operator,
  appState,
  activeClient,
  exerciseImages,
  sharedCustomExercises,
  restAlertMode,
  onToggleTheme,
  onChangeRestAlertMode,
  onLinkClientByCode,
  onUpdateOperatorPassword,
  onSelectClient,
  onCompleteOnboarding,
  onSaveProfileInfo,
  onSaveFitCheckUpdate,
  onDeleteFitCheckEntry,
  onDeleteClient,
  onUpdateActiveClient,
  onSaveMeasurement,
  onUpdateMeasurement,
  onDeleteMeasurement,
  onUpdateDefaults,
  onSetExerciseImage,
  onImportReplace,
  onImportMerge,
  onConfirmLogout,
}: OperatorShellProps) {
  const [activeTab, setActiveTab] = useState<OperatorTabKey>('home');
  const [requestedAnthropometrySubTab, setRequestedAnthropometrySubTab] = useState<{
    tab: AnthropometrySubTab;
    nonce: number;
  } | null>(null);
  const [requestedTrainingSubTab, setRequestedTrainingSubTab] = useState<{
    tab: TrainingSubTab;
    nonce: number;
  } | null>(null);
  const [requestedNutritionSubTab, setRequestedNutritionSubTab] = useState<{
    tab: NutritionSubTab;
    nonce: number;
  } | null>(null);
  const [isCreatingClient, setIsCreatingClient] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<MeasurementRecord | null>(null);
  const [backupOpen, setBackupOpen] = useState(false);
  const [operatorProfileOpen, setOperatorProfileOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [unreadByClientId, setUnreadByClientId] = useState<Record<string, number>>({});

  // Operator first access opens directly on their Personal Profile (no forced external client wall)
  const showOnboarding = isCreatingClient;

  const isPersonalProfile = Boolean(
    activeClient && isOperatorPersonalClient(activeClient, operator)
  );

  // Real-time unread message counts across all clients linked to this Operator
  useEffect(() => {
    return chatService.subscribeOperatorUnreadCounts(
      operator.id,
      setUnreadByClientId
    );
  }, [operator.id]);

  // Ensure chat closes cleanly when viewing Personal Profile or onboarding a new client
  useEffect(() => {
    if (isPersonalProfile || showOnboarding || !activeClient) {
      setChatOpen(false);
    }
  }, [isPersonalProfile, showOnboarding, activeClient]);

  const activeClientUnreadCount =
    !isPersonalProfile && activeClient
      ? unreadByClientId[activeClient.id] ?? 0
      : 0;

  const activeClientForTraining = useMemo<ClientProfile | null>(() => {
    if (!activeClient) return null;
    if (sharedCustomExercises.length === 0) return activeClient;
    return {
      ...activeClient,
      customExercises: deduplicateExerciseCatalog([
        ...sharedCustomExercises,
        ...activeClient.customExercises,
      ]),
    };
  }, [activeClient, sharedCustomExercises]);

  // Global Instant Scroll-to-Top on every Operator navigation / client / sub-tab switch
  useEffect(() => {
    scrollToTopInstant();
  }, [
    activeTab,
    isProfileOpen,
    isCreatingClient,
    activeClient?.id,
    requestedAnthropometrySubTab?.nonce,
    requestedTrainingSubTab?.nonce,
    requestedNutritionSubTab?.nonce,
  ]);

  const navigateToAnthropometrySubTab = (tab: AnthropometrySubTab) => {
    setRequestedAnthropometrySubTab({ tab, nonce: Date.now() });
    setIsProfileOpen(false);
    setActiveTab('anthropometry');
    scrollToTopInstant();
  };

  const navigateToTrainingSubTab = (tab: TrainingSubTab) => {
    setRequestedTrainingSubTab({ tab, nonce: Date.now() });
    setIsProfileOpen(false);
    setActiveTab('training');
    scrollToTopInstant();
  };

  const navigateToNutritionSubTab = (tab: NutritionSubTab) => {
    setRequestedNutritionSubTab({ tab, nonce: Date.now() });
    setIsProfileOpen(false);
    setActiveTab('nutrition');
    scrollToTopInstant();
  };

  const handleCompleteOnboardingLocal = async (payload: OnboardingSubmission) => {
    await onCompleteOnboarding(payload);
    setIsCreatingClient(false);
    setIsProfileOpen(false);
    setEditingRecord(null);
    navigateToAnthropometrySubTab('new');
  };

  const handleStartPersonalRoutineFromHome = (routine: WorkoutRoutine) => {
    if (!isPersonalProfile) return;
    const live = buildActiveSessionFromRoutine(routine);
    onUpdateActiveClient((prev) => ({
      ...prev,
      activeWorkout: live,
    }));
    navigateToTrainingSubTab('live');
  };

  const handleSelectClientLocal = (clientId: string) => {
    if (clientId === appState.activeClientId) return;
    setActiveTab('home');
    setIsProfileOpen(false);
    setIsCreatingClient(false);
    setEditingRecord(null);
    setChatOpen(false);
    setBackupOpen(false);
    setOperatorProfileOpen(false);
    setLogoutConfirmOpen(false);
    setRequestedAnthropometrySubTab(null);
    setRequestedTrainingSubTab(null);
    setRequestedNutritionSubTab(null);
    onSelectClient(clientId);
    scrollToTopInstant();
  };

  const handleDeleteClientLocal = (clientId: string) => {
    if (appState.activeClientId === clientId) {
      setActiveTab('home');
      setEditingRecord(null);
      setIsProfileOpen(false);
      setChatOpen(false);
      setRequestedAnthropometrySubTab(null);
      setRequestedTrainingSubTab(null);
      setRequestedNutritionSubTab(null);
    }
    onDeleteClient(clientId);
  };

  const handleEditMeasurementLocal = (record: MeasurementRecord) => {
    setEditingRecord(record);
    navigateToAnthropometrySubTab('new');
  };

  const handleUpdateMeasurementLocal = (updated: MeasurementRecord) => {
    onUpdateMeasurement(updated);
    setEditingRecord(null);
  };

  const handleDeleteMeasurementLocal = (id: string) => {
    if (editingRecord?.id === id) {
      setEditingRecord(null);
    }
    onDeleteMeasurement(id);
  };

  const handleImportReplaceLocal = (parsed: ParsedBackupResult) => {
    setEditingRecord(null);
    setIsCreatingClient(false);
    setIsProfileOpen(false);
    onImportReplace(parsed);
  };

  const handleImportMergeLocal = (parsed: ParsedBackupResult) => {
    setEditingRecord(null);
    setIsCreatingClient(false);
    setIsProfileOpen(false);
    onImportMerge(parsed);
  };

  return (
    <div className="min-h-screen bg-[#F5F5F7] dark:bg-[#000000] text-[#111113] dark:text-white flex flex-col transition-colors duration-200">
      {/* Compact Sticky Operator Header */}
      <header className="sticky top-0 z-30 h-[52px] bg-white/85 dark:bg-[#000000]/85 backdrop-blur-md border-b border-[#E5E5EA] dark:border-[#222225] transition-colors">
        <div className="w-full max-w-5xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1 overflow-hidden">
            <button
              type="button"
              onClick={() => {
                if (!showOnboarding) {
                  setIsProfileOpen(false);
                  setActiveTab('home');
                  scrollToTopInstant();
                }
              }}
              aria-label="Kinevalis — Torna alla Home"
              className="inline-flex items-center py-1 rounded-md text-[#111113] dark:text-[#FFFFFF] hover:opacity-80 transition-opacity whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111113]/25 dark:focus-visible:ring-white/30"
            >
              <KinevalisWordmark compactOnNarrow />
            </button>

            {!showOnboarding && activeClient && (
              <>
                <span
                  className="h-4 w-px bg-[#E5E5EA] dark:bg-[#222225] shrink-0"
                  aria-hidden="true"
                />
                <ClientSelectorBar
                  clients={appState.clients}
                  activeClient={activeClient}
                  operator={operator}
                  isProfileOpen={isProfileOpen}
                  unreadByClientId={unreadByClientId}
                  onSelectClient={handleSelectClientLocal}
                  onOpenProfile={() => setIsProfileOpen((prev) => !prev)}
                  onStartNewClientOnboarding={() => {
                    setIsProfileOpen(false);
                    setIsCreatingClient(true);
                    scrollToTopInstant();
                  }}
                  onDeleteClient={handleDeleteClientLocal}
                  onOpenOperatorProfile={() => setOperatorProfileOpen(true)}
                />
              </>
            )}
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0 bg-transparent">
            <SyncStatusDot status={syncStatus} />

            {!showOnboarding && activeClient && !isPersonalProfile && (
              <button
                type="button"
                onClick={() => setChatOpen(true)}
                aria-label={
                  activeClientUnreadCount > 0
                    ? `Apri chat con ${getClientFullName(activeClient)} (${activeClientUnreadCount} non letti)`
                    : `Apri chat con ${getClientFullName(activeClient)}`
                }
                title={`Chat con ${getClientFullName(activeClient)}`}
                className="relative p-1.5 sm:p-2 rounded-[10px] text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-white hover:bg-[#111113]/[0.05] dark:hover:bg-white/[0.07] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <MessageCircle strokeWidth={1.75} className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
                {activeClientUnreadCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 -right-0.5 sm:top-0.5 sm:right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#DC2626] dark:bg-[#EF4444] text-white text-[9px] font-bold leading-none tabular-nums flex items-center justify-center ring-[1.5px] ring-white dark:ring-[#000000]"
                  >
                    {activeClientUnreadCount > 99 ? '99+' : activeClientUnreadCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setOperatorProfileOpen(true)}
              aria-label={`Profilo Operatore (${operator.operatorCode})`}
              title={`Profilo Operatore · ${operator.operatorCode}`}
              className="p-1.5 sm:p-2 rounded-[10px] text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-white hover:bg-[#111113]/[0.05] dark:hover:bg-white/[0.07] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Briefcase strokeWidth={1.75} className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => setBackupOpen(true)}
              aria-label="Apri Backup JSON"
              title="Backup JSON"
              className="p-1.5 sm:p-2 rounded-[10px] text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-white hover:bg-[#111113]/[0.05] dark:hover:bg-white/[0.07] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Database strokeWidth={1.75} className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                theme === 'dark' ? 'Passa al tema chiaro' : 'Passa al tema scuro'
              }
              title={theme === 'dark' ? 'Tema Chiaro' : 'Tema Scuro'}
              className="p-1.5 sm:p-2 rounded-[10px] text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-white hover:bg-[#111113]/[0.05] dark:hover:bg-white/[0.07] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              {theme === 'dark' ? (
                <Sun strokeWidth={1.75} className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
              ) : (
                <Moon strokeWidth={1.75} className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setLogoutConfirmOpen(true)}
              aria-label="Esci e torna alla schermata di accesso"
              title="Esci"
              className="p-1.5 sm:p-2 rounded-[10px] text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-white hover:bg-[#111113]/[0.05] dark:hover:bg-white/[0.07] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <LogOut strokeWidth={1.75} className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Scrollable Operator Content */}
      <main
        data-scroll-container
        className={`flex-1 w-full max-w-5xl mx-auto px-3.5 sm:px-6 pt-4 sm:pt-6 ${
          showOnboarding ? 'pb-10' : 'pb-24'
        }`}
      >
        {showOnboarding ? (
          <OnboardingScreen
            isFirstRun={false}
            onComplete={(payload) => void handleCompleteOnboardingLocal(payload)}
            onCancel={() => setIsCreatingClient(false)}
          />
        ) : activeClient ? (
          <>
            {isProfileOpen ? (
              <ClientProfilePanel
                client={activeClient}
                isPersonalProfile={isPersonalProfile}
                canDeleteClient={!isPersonalProfile && appState.clients.length > 1}
                onClose={() => setIsProfileOpen(false)}
                onSaveProfileInfo={onSaveProfileInfo}
                onSaveFitCheckUpdate={onSaveFitCheckUpdate}
                onDeleteFitCheckEntry={onDeleteFitCheckEntry}
                onDeleteClient={handleDeleteClientLocal}
              />
            ) : (
              <>
                {activeTab === 'home' && (
                  <HomeDashboardTab
                    role="operator"
                    isPersonalProfile={isPersonalProfile}
                    client={activeClient}
                    todayIso={todayIso}
                    onStartRoutine={handleStartPersonalRoutineFromHome}
                    onStartFreeWorkout={() => {}}
                    onResumeLiveWorkout={() => navigateToTrainingSubTab('live')}
                    onGoToRoutines={() => navigateToTrainingSubTab('routines')}
                    onGoToNewMeasurement={() => {
                      setEditingRecord(null);
                      navigateToAnthropometrySubTab('new');
                    }}
                    onGoToWeeklyWeight={() => {
                      setEditingRecord(null);
                      navigateToAnthropometrySubTab('weekly');
                    }}
                    onGoToAnthropometryHistory={() =>
                      navigateToAnthropometrySubTab('history')
                    }
                    onGoToTrainingHistory={() => navigateToTrainingSubTab('history')}
                    onGoToNutrition={() =>
                      navigateToNutritionSubTab(isPersonalProfile ? 'diary' : 'targets')
                    }
                    onGoToNutritionTargets={() => navigateToNutritionSubTab('targets')}
                    onOpenWellnessAnalysis={() => navigateToNutritionSubTab('wellness')}
                    onOpenPersonalProfile={() => {
                      setIsProfileOpen(true);
                      scrollToTopInstant();
                    }}
                    onUpdateClientNutrition={onUpdateActiveClient}
                  />
                )}

                {activeTab === 'anthropometry' && (
                  <AnthropometryModule
                    key={activeClient.id}
                    role="operator"
                    isPersonalProfile={isPersonalProfile}
                    theme={theme}
                    client={activeClient}
                    todayIso={todayIso}
                    editingRecord={editingRecord}
                    requestedSubTab={requestedAnthropometrySubTab}
                    onSaveMeasurement={onSaveMeasurement}
                    onUpdateMeasurement={handleUpdateMeasurementLocal}
                    onCancelEdit={() => setEditingRecord(null)}
                    onEditMeasurement={handleEditMeasurementLocal}
                    onDeleteMeasurement={handleDeleteMeasurementLocal}
                    onUpdateDefaults={onUpdateDefaults}
                  />
                )}

                {activeTab === 'training' && activeClientForTraining && (
                  <TrainingModule
                    key={activeClient.id}
                    role="operator"
                    isPersonalProfile={isPersonalProfile}
                    theme={theme}
                    client={activeClientForTraining}
                    exerciseImages={exerciseImages}
                    restAlertMode={restAlertMode}
                    requestedSubTab={requestedTrainingSubTab}
                    onChangeRestAlertMode={onChangeRestAlertMode}
                    onUpdateClientTraining={onUpdateActiveClient}
                    onSetExerciseImage={onSetExerciseImage}
                  />
                )}

                {activeTab === 'nutrition' && (
                  <NutritionModule
                    key={activeClient.id}
                    role="operator"
                    isPersonalProfile={isPersonalProfile}
                    theme={theme}
                    client={activeClient}
                    requestedSubTab={requestedNutritionSubTab}
                    onUpdateClientNutrition={onUpdateActiveClient}
                  />
                )}
              </>
            )}
          </>
        ) : (
          <div className="max-w-md mx-auto mt-10 rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] p-6 text-center space-y-2">
            <div className="text-[14px] font-semibold text-[#111113] dark:text-white">
              Preparazione Profilo Personale...
            </div>
            <p className="text-[12px] text-[#6E6E73] dark:text-[#8E8E93]">
              Sincronizzazione del tuo profilo Operatore in corso.
            </p>
          </div>
        )}
      </main>

      {/* Operator Bottom Navigation */}
      {!showOnboarding && (
        <nav
          aria-label="Navigazione Operatore"
          className="fixed bottom-0 left-0 right-0 z-40 bg-white/90 dark:bg-[#000000]/90 backdrop-blur-md border-t border-[#E5E5EA] dark:border-[#222225] pb-safe transition-colors"
        >
          <div className="max-w-2xl mx-auto grid grid-cols-4 min-h-[60px] sm:h-14">
            {OPERATOR_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = !isProfileOpen && activeTab === item.key;

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    if (item.key === 'anthropometry') {
                      setRequestedAnthropometrySubTab(null);
                      setEditingRecord(null);
                    }
                    setIsProfileOpen(false);
                    setActiveTab(item.key);
                    scrollToTopInstant();
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex flex-col items-center justify-center gap-0.5 min-w-0 min-h-[50px] py-1.5 px-1 transition-colors cursor-pointer ${
                    isActive
                      ? item.activeClass
                      : 'text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-white'
                  }`}
                >
                  <Icon
                    strokeWidth={1.75}
                    className="w-[19px] h-[19px] sm:w-[20px] sm:h-[20px] shrink-0"
                  />
                  <span className="text-[10px] sm:text-[11px] font-medium tracking-tight leading-[1.15] text-center max-w-full whitespace-normal break-words">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Operator-Only Modals */}
      <BackupModal
        open={backupOpen}
        onClose={() => setBackupOpen(false)}
        appState={appState}
        exerciseImages={exerciseImages}
        onImportReplace={handleImportReplaceLocal}
        onImportMerge={handleImportMergeLocal}
      />

      <OperatorProfileModal
        open={operatorProfileOpen}
        operator={operator}
        onClose={() => setOperatorProfileOpen(false)}
        onLinkClientByCode={onLinkClientByCode}
        onUpdateOperatorPassword={onUpdateOperatorPassword}
      />

      <LogoutConfirmModal
        open={logoutConfirmOpen}
        role="operator"
        onCancel={() => setLogoutConfirmOpen(false)}
        onConfirm={() => {
          setLogoutConfirmOpen(false);
          onConfirmLogout();
        }}
      />

      {/* Real-Time Internal Chat (strictly for external clients, hidden on Personal Profile) */}
      {activeClient && !isPersonalProfile && (
        <ChatScreen
          open={chatOpen}
          role="operator"
          client={activeClient}
          operatorId={operator.id}
          senderName={getOperatorFullName(operator)}
          peerName={getClientFullName(activeClient)}
          onClose={() => setChatOpen(false)}
        />
      )}
    </div>
  );
}
