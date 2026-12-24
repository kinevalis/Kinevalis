import React, { useEffect, useMemo, useState } from 'react';
import {
  Apple,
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
  MeasurementRecord,
  ProfileDefaults,
  SyncStatus,
  ThemeMode,
} from '../types/anthropometry';
import type { ClientNutritionState } from '../types/nutrition';
import type {
  ExerciseCatalogItem,
  ExerciseImageMap,
  RestTimerAlertMode,
  WorkoutRoutine,
} from '../types/training';
import { getClientFullName } from '../utils/storage';
import {
  buildActiveSessionFromRoutine,
  deduplicateExerciseCatalog,
} from '../utils/training';
import { scrollToTopInstant } from '../utils/scroll';
import {
  ClientAvatar,
  ClientAvatarModal,
  type LinkOperatorResult,
} from './ui/ClientAvatar';
import { KinevalisWordmark } from './ui/KinevalisLogo';
import { SyncStatusDot } from './ui/SyncStatusDot';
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
import { DailyWellnessGateModal } from './DailyWellnessGateModal';
import { LogoutConfirmModal } from './LogoutConfirmModal';
import { ChatScreen } from './ChatScreen';
import { chatService } from '../services/chatService';
import { KvoThemeProvider, type KvoSection } from '../context/KvoThemeContext';

type ClientTabKey = 'home' | 'anthropometry' | 'training' | 'nutrition';

interface ClientShellProps {
  theme: ThemeMode;
  syncStatus: SyncStatus;
  todayIso: string;
  client: ClientProfile;
  linkedOperatorName?: string;
  exerciseImages: ExerciseImageMap;
  sharedCustomExercises: ExerciseCatalogItem[];
  restAlertMode: RestTimerAlertMode;
  onToggleTheme: () => void;
  onChangeRestAlertMode: (mode: RestTimerAlertMode) => void;
  onUpdateClient: (updater: (client: ClientProfile) => ClientProfile) => void;
  onUpdateClientNutrition: (
    updater: (prev: ClientNutritionState) => ClientNutritionState
  ) => void;
  onUpdateClientAvatar: (nextAvatarUrl: string | undefined) => void;
  onUpdateClientPin: (newPin: string | null) => Promise<void>;
  onUpdateClientPassword: (newPassword: string) => Promise<void>;
  onLinkOperatorByCode: (operatorCode: string) => Promise<LinkOperatorResult>;
  onSaveMeasurement: (record: MeasurementRecord) => void;
  onDeleteMeasurement: (id: string) => void;
  onUpdateDefaults: (defaults: ProfileDefaults) => void;
  onSetExerciseImage: (
    exerciseName: string,
    dataUrl: string | undefined
  ) => { ok: boolean; error?: string };
  onConfirmLogout: () => void;
}

const CLIENT_NAV_ITEMS: Array<{
  key: ClientTabKey;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  activeClass: string;
}> = [
  {
    key: 'home',
    label: 'Home',
    icon: Home,
    activeClass: 'text-slate-800 dark:text-white',
  },
  {
    key: 'anthropometry',
    label: 'I miei progressi',
    icon: Ruler,
    activeClass: 'text-blue-700 dark:text-[#3B82F6]',
  },
  {
    key: 'training',
    label: 'I miei allenamenti',
    icon: Dumbbell,
    activeClass: 'text-orange-800 dark:text-[#F97316]',
  },
  {
    key: 'nutrition',
    label: 'Diario alimentare',
    icon: Apple,
    activeClass: 'text-emerald-800 dark:text-[#10B981]',
  },
];

export function ClientShell({
  theme,
  syncStatus,
  todayIso,
  client,
  linkedOperatorName,
  exerciseImages,
  sharedCustomExercises,
  restAlertMode,
  onToggleTheme,
  onChangeRestAlertMode,
  onUpdateClient,
  onUpdateClientNutrition,
  onUpdateClientAvatar,
  onUpdateClientPin,
  onUpdateClientPassword,
  onLinkOperatorByCode,
  onSaveMeasurement,
  onDeleteMeasurement,
  onUpdateDefaults,
  onSetExerciseImage,
  onConfirmLogout,
}: ClientShellProps) {
  const [activeTab, setActiveTab] = useState<ClientTabKey>('home');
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
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);

  // Activate Navy / Sand-Taupe palette strictly based on profile type (KVC vs KVO personal profile)
  const isKvcThemeActive = client.isOperatorPersonalProfile !== true;
  const kvcSection: KvoSection =
    activeTab === 'anthropometry'
      ? 'valutazione'
      : activeTab === 'training'
      ? 'allenamento'
      : activeTab === 'nutrition'
      ? 'nutrizione'
      : 'home';

  // Real-time unread count of messages from linked Operator
  useEffect(() => {
    return chatService.subscribeClientUnreadCount(
      client.id,
      client.operatorId ?? '',
      setUnreadChatCount
    );
  }, [client.id, client.operatorId]);

  const clientForTraining = useMemo<ClientProfile>(() => {
    if (sharedCustomExercises.length === 0) return client;
    return {
      ...client,
      customExercises: deduplicateExerciseCatalog([
        ...sharedCustomExercises,
        ...client.customExercises,
      ]),
    };
  }, [client, sharedCustomExercises]);

  // Mandatory Daily Wellness gate strictly inside Client View (00:00 – 23:59 local)
  const needsDailyWellnessGate = useMemo(() => {
    return !client.nutrition.energySafety.wellnessHistory.some(
      (entry) => entry.date === todayIso
    );
  }, [client.nutrition.energySafety.wellnessHistory, todayIso]);

  // Global Instant Scroll-to-Top on every Client navigation / sub-tab switch
  useEffect(() => {
    scrollToTopInstant();
  }, [
    client.id,
    activeTab,
    requestedAnthropometrySubTab?.nonce,
    requestedTrainingSubTab?.nonce,
    requestedNutritionSubTab?.nonce,
  ]);

  const navigateToAnthropometrySubTab = (tab: AnthropometrySubTab) => {
    setRequestedAnthropometrySubTab({ tab, nonce: Date.now() });
    setActiveTab('anthropometry');
    scrollToTopInstant();
  };

  const navigateToTrainingSubTab = (tab: TrainingSubTab) => {
    setRequestedTrainingSubTab({ tab, nonce: Date.now() });
    setActiveTab('training');
    scrollToTopInstant();
  };

  const navigateToNutritionSubTab = (tab: NutritionSubTab) => {
    setRequestedNutritionSubTab({ tab, nonce: Date.now() });
    setActiveTab('nutrition');
    scrollToTopInstant();
  };

  const handleStartRoutineFromHome = (routine: WorkoutRoutine) => {
    const live = buildActiveSessionFromRoutine(routine);
    onUpdateClient((prev) => ({
      ...prev,
      activeWorkout: live,
    }));
    navigateToTrainingSubTab('live');
  };

  return (
    <KvoThemeProvider
      enabled={isKvcThemeActive}
      activeSection={kvcSection}
      theme={theme}
    >
      <div
        className={`min-h-screen bg-[#F5F7FA] dark:bg-[#000000] text-slate-800 dark:text-white flex flex-col transition-colors duration-200 ${
          isKvcThemeActive ? 'kvo-page-shell' : ''
        }`}
      >
        {/* Compact Sticky Client Header (Zero client switcher, zero operator controls) */}
        <header
          className={`sticky top-0 z-30 h-[52px] bg-white/85 dark:bg-[#000000]/85 backdrop-blur-md border-b border-slate-200/90 dark:border-[#222225] transition-colors ${
            isKvcThemeActive ? 'kvo-sticky-bar' : ''
          }`}
        >
        <div className="w-full max-w-[1600px] mx-auto h-full px-3 sm:px-6 lg:px-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1 overflow-hidden">
            <button
              type="button"
              onClick={() => {
                setActiveTab('home');
                scrollToTopInstant();
              }}
              aria-label="Kinevalis — Torna alla Home"
              className="inline-flex items-center py-1 rounded-md text-slate-800 dark:text-[#FFFFFF] hover:opacity-80 transition-opacity whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/40 dark:focus-visible:ring-white/30"
            >
              <KinevalisWordmark compactOnNarrow />
            </button>

            <span
              className="h-4 w-px bg-slate-200 dark:bg-[#222225] shrink-0"
              aria-hidden="true"
            />

            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 max-w-[145px] sm:max-w-[260px]">
              <button
                type="button"
                onClick={() => setAvatarModalOpen(true)}
                aria-label="Gestisci foto profilo"
                title="Foto profilo"
                className="rounded-full shrink-0 hover:opacity-90 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/40 dark:focus-visible:ring-white/30"
              >
                <ClientAvatar client={client} size="sm" showCameraBadge />
              </button>
              <span
                title={getClientFullName(client)}
                className="min-w-0 flex-1 truncate whitespace-nowrap text-left py-2 text-[12.5px] sm:text-sm font-semibold text-slate-800 dark:text-white select-none"
              >
                {getClientFullName(client)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0 bg-transparent">
            <SyncStatusDot status={syncStatus} />

            <button
              type="button"
              onClick={() => setChatOpen(true)}
              aria-label={
                unreadChatCount > 0
                  ? `Apri chat con ${linkedOperatorName || 'il tuo Operatore'} (${unreadChatCount} non letti)`
                  : `Apri chat con ${linkedOperatorName || 'il tuo Operatore'}`
              }
              title={`Chat con ${linkedOperatorName || 'il tuo Operatore'}`}
              className="relative p-1.5 sm:p-2 rounded-[10px] text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/[0.07] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <MessageCircle strokeWidth={1.75} className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
              {unreadChatCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -right-0.5 sm:top-0.5 sm:right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#DC2626] dark:bg-[#EF4444] text-white text-[9px] font-bold leading-none tabular-nums flex items-center justify-center ring-[1.5px] ring-white dark:ring-[#000000]"
                >
                  {unreadChatCount > 99 ? '99+' : unreadChatCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                theme === 'dark' ? 'Passa al tema chiaro' : 'Passa al tema scuro'
              }
              title={theme === 'dark' ? 'Tema Chiaro' : 'Tema Scuro'}
              className="p-1.5 sm:p-2 rounded-[10px] text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/[0.07] flex items-center justify-center transition-colors cursor-pointer shrink-0"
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
              className="p-1.5 sm:p-2 rounded-[10px] text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/[0.07] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <LogOut strokeWidth={1.75} className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Scrollable Client Content */}
      <main
        data-scroll-container
        className="flex-1 w-full max-w-[1600px] mx-auto px-3.5 sm:px-6 lg:px-10 pt-4 sm:pt-6 pb-24"
      >

        {activeTab === 'home' && (
          <HomeDashboardTab
            role="client"
            client={client}
            todayIso={todayIso}
            onStartRoutine={handleStartRoutineFromHome}
            onStartFreeWorkout={() => {}}
            onResumeLiveWorkout={() => navigateToTrainingSubTab('live')}
            onGoToRoutines={() => navigateToTrainingSubTab('routines')}
            onGoToNewMeasurement={() => navigateToAnthropometrySubTab('new')}
            onGoToAnthropometryHistory={() =>
              navigateToAnthropometrySubTab('history')
            }
            onGoToTrainingHistory={() => navigateToTrainingSubTab('history')}
            onGoToNutrition={() => navigateToNutritionSubTab('diary')}
            onUpdateClientNutrition={onUpdateClient}
          />
        )}

        {activeTab === 'anthropometry' && (
          <AnthropometryModule
            role="client"
            theme={theme}
            client={client}
            todayIso={todayIso}
            editingRecord={null}
            requestedSubTab={requestedAnthropometrySubTab}
            onSaveMeasurement={onSaveMeasurement}
            onUpdateMeasurement={() => {}}
            onCancelEdit={() => {}}
            onEditMeasurement={() => {}}
            onDeleteMeasurement={onDeleteMeasurement}
            onUpdateDefaults={onUpdateDefaults}
          />
        )}

        {activeTab === 'training' && (
          <TrainingModule
            role="client"
            theme={theme}
            client={clientForTraining}
            exerciseImages={exerciseImages}
            restAlertMode={restAlertMode}
            requestedSubTab={requestedTrainingSubTab}
            onChangeRestAlertMode={onChangeRestAlertMode}
            onUpdateClientTraining={onUpdateClient}
            onSetExerciseImage={onSetExerciseImage}
          />
        )}

        {activeTab === 'nutrition' && (
          <NutritionModule
            role="client"
            theme={theme}
            client={client}
            requestedSubTab={requestedNutritionSubTab}
            onUpdateClientNutrition={onUpdateClient}
          />
        )}
      </main>

      {/* Client Bottom Navigation */}
      <nav
        aria-label="Navigazione Cliente"
        className={`fixed bottom-0 left-0 right-0 z-40 bg-white/90 dark:bg-[#000000]/90 backdrop-blur-md border-t border-slate-200/90 dark:border-[#222225] pb-safe transition-colors ${
          isKvcThemeActive ? 'kvo-sticky-bar' : ''
        }`}
      >
        <div className="w-full max-w-2xl lg:max-w-4xl mx-auto grid grid-cols-4 min-h-[60px] sm:h-14">
          {CLIENT_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.key;

            const kvcActiveNavStyle: React.CSSProperties | undefined =
              isKvcThemeActive && isActive
                ? item.key === 'anthropometry'
                  ? { color: 'var(--kvo-accent-valutazione)' }
                  : item.key === 'training'
                  ? { color: 'var(--kvo-accent-allenamento)' }
                  : item.key === 'nutrition'
                  ? { color: 'var(--kvo-accent-nutrizione)' }
                  : { color: 'var(--kvo-text-primary)' }
                : undefined;

            const kvcActivePillStyle: React.CSSProperties | undefined =
              isKvcThemeActive && isActive
                ? item.key === 'anthropometry'
                  ? {
                      backgroundColor: 'var(--kvo-accent-valutazione-soft)',
                      borderColor: 'var(--kvo-accent-valutazione-border)',
                    }
                  : item.key === 'training'
                  ? {
                      backgroundColor: 'var(--kvo-accent-allenamento-soft)',
                      borderColor: 'var(--kvo-accent-allenamento-border)',
                    }
                  : item.key === 'nutrition'
                  ? {
                      backgroundColor: 'var(--kvo-accent-nutrizione-soft)',
                      borderColor: 'var(--kvo-accent-nutrizione-border)',
                    }
                  : {
                      backgroundColor: 'var(--kvo-bg-sub)',
                      borderColor: 'var(--kvo-border-sub)',
                    }
                : undefined;

            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  if (item.key === 'anthropometry') {
                    setRequestedAnthropometrySubTab(null);
                  }
                  setActiveTab(item.key);
                  scrollToTopInstant();
                }}
                aria-current={isActive ? 'page' : undefined}
                style={kvcActiveNavStyle}
                className={`flex flex-col items-center justify-center gap-0.5 min-w-0 min-h-[50px] py-1 px-1 transition-colors cursor-pointer ${
                  isActive
                    ? item.activeClass
                    : 'text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span
                  style={kvcActivePillStyle}
                  className={
                    isKvcThemeActive && isActive
                      ? 'inline-flex flex-col items-center justify-center gap-0.5 px-2.5 py-1 rounded-xl border transition-colors max-w-full'
                      : 'inline-flex flex-col items-center justify-center gap-0.5 max-w-full'
                  }
                >
                  <Icon
                    strokeWidth={1.75}
                    className="w-[19px] h-[19px] sm:w-[20px] sm:h-[20px] shrink-0"
                  />
                  <span className="text-[10px] sm:text-[11px] font-medium tracking-tight leading-[1.15] text-center max-w-full whitespace-normal break-words">
                    {item.label}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mandatory Daily Wellness Gate Modal (Client View Only, 00:00 – 23:59 local) */}
      {needsDailyWellnessGate && (
        <DailyWellnessGateModal
          activeClient={client}
          todayIso={todayIso}
          onLogout={() => setLogoutConfirmOpen(true)}
          onUpdateNutrition={onUpdateClientNutrition}
        />
      )}

      {/* Minimal Profile Photo, Code & PIN Modal (Client View Only) */}
      <ClientAvatarModal
        open={avatarModalOpen}
        client={client}
        onClose={() => setAvatarModalOpen(false)}
        onUpdateAvatar={onUpdateClientAvatar}
        onUpdateClientPin={onUpdateClientPin}
        onUpdateClientPassword={onUpdateClientPassword}
        onLinkOperatorByCode={onLinkOperatorByCode}
      />

      {/* Explicit Logout Confirmation Modal */}
      <LogoutConfirmModal
        open={logoutConfirmOpen}
        role="client"
        onCancel={() => setLogoutConfirmOpen(false)}
        onConfirm={() => {
          setLogoutConfirmOpen(false);
          onConfirmLogout();
        }}
      />

      {/* Real-Time Internal Chat with Linked Operator */}
      <ChatScreen
        open={chatOpen}
        role="client"
        client={client}
        operatorId={client.operatorId}
        senderName={getClientFullName(client)}
        peerName={linkedOperatorName || 'Il tuo Operatore'}
        onClose={() => setChatOpen(false)}
        onOpenLinkOperator={() => setAvatarModalOpen(true)}
      />
      </div>
    </KvoThemeProvider>
  );
}
