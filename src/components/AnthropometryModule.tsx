import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppRole,
  ClientProfile,
  MeasurementPreTestData,
  MeasurementRecord,
  ProfileDefaults,
  ThemeMode,
} from '../types/anthropometry';
import { getDefaultWaistProtocolForClient } from '../utils/anthropometryProtocol';
import { formatItalianDate } from '../utils/calculations';
import { scrollToTopInstant } from '../utils/scroll';
import { getClientFullName } from '../utils/storage';
import { SegmentedControl, type SegmentedTabItem } from './ui/SegmentedControl';
import { NewMeasurementTab } from './NewMeasurementTab';
import { HistoryChartsTab } from './HistoryChartsTab';
import { ClientWeeklyWeightCard } from './ClientWeeklyWeightCard';
import { PreTestModal, type PreTestConfirmationPayload } from './PreTestModal';

export type AnthropometrySubTab = 'new' | 'weekly' | 'history';

interface ConfirmedPreTestSession {
  nonce: number;
  date: string;
  preTest: MeasurementPreTestData;
}

interface AnthropometryModuleProps {
  role: AppRole;
  isPersonalProfile?: boolean;
  theme: ThemeMode;
  client: ClientProfile;
  todayIso: string;
  editingRecord: MeasurementRecord | null;
  requestedSubTab?: { tab: AnthropometrySubTab; nonce: number } | null;
  onSaveMeasurement: (record: MeasurementRecord) => void;
  onUpdateMeasurement: (record: MeasurementRecord) => void;
  onCancelEdit: () => void;
  onEditMeasurement: (record: MeasurementRecord) => void;
  onDeleteMeasurement: (id: string) => void;
  onUpdateDefaults: (defaults: ProfileDefaults) => void;
}

const OPERATOR_SUB_TABS: Array<SegmentedTabItem<AnthropometrySubTab>> = [
  { id: 'new', label: 'Nuova Valutazione', shortLabel: 'Nuova' },
  { id: 'history', label: 'Storico & Grafici', shortLabel: 'Storico' },
];

const PERSONAL_OPERATOR_SUB_TABS: Array<SegmentedTabItem<AnthropometrySubTab>> = [
  { id: 'new', label: 'Nuova Valutazione', shortLabel: 'Nuova' },
  { id: 'weekly', label: 'Peso settimanale', shortLabel: 'Peso' },
  { id: 'history', label: 'Storico & Grafici', shortLabel: 'Storico' },
];

const CLIENT_SUB_TABS: Array<SegmentedTabItem<AnthropometrySubTab>> = [
  { id: 'new', label: 'Antropometria', shortLabel: 'Antropometria' },
  { id: 'history', label: 'Dati & Storico', shortLabel: 'Storico' },
];

export function AnthropometryModule({
  role,
  isPersonalProfile = false,
  theme,
  client,
  todayIso,
  editingRecord,
  requestedSubTab,
  onSaveMeasurement,
  onUpdateMeasurement,
  onCancelEdit,
  onEditMeasurement,
  onDeleteMeasurement,
  onUpdateDefaults,
}: AnthropometryModuleProps) {
  const shouldOpenPreTestOnMount =
    role === 'operator' && !editingRecord && requestedSubTab?.tab === 'new';

  const [subTab, setSubTab] = useState<AnthropometrySubTab>(() => {
    if (role === 'client') {
      return requestedSubTab?.tab === 'history' ? 'history' : 'new';
    }
    if (editingRecord) return 'new';
    if (isPersonalProfile && requestedSubTab?.tab === 'weekly') return 'weekly';
    return 'history';
  });

  const [preTestModalOpen, setPreTestModalOpen] = useState<boolean>(shouldOpenPreTestOnMount);
  const [preTestPreferredDate, setPreTestPreferredDate] = useState<string | undefined>(undefined);
  const [confirmedSession, setConfirmedSession] = useState<ConfirmedPreTestSession | null>(null);
  const [hasUnlockedSession, setHasUnlockedSession] = useState<boolean>(false);

  const lastHandledNonceRef = useRef<number | null>(
    requestedSubTab ? requestedSubTab.nonce : null
  );
  const prevContextRef = useRef<{ clientId: string; role: AppRole; isPersonal: boolean }>({
    clientId: client.id,
    role,
    isPersonal: isPersonalProfile,
  });

  // Reset modal/session state cleanly when switching active client or role
  useEffect(() => {
    if (
      prevContextRef.current.clientId === client.id &&
      prevContextRef.current.role === role &&
      prevContextRef.current.isPersonal === isPersonalProfile
    ) {
      return;
    }
    prevContextRef.current = { clientId: client.id, role, isPersonal: isPersonalProfile };
    setPreTestModalOpen(false);
    setPreTestPreferredDate(undefined);
    setConfirmedSession(null);
    setHasUnlockedSession(false);
    setSubTab(role === 'client' ? 'new' : editingRecord ? 'new' : 'history');
  }, [client.id, role, isPersonalProfile, editingRecord]);

  // Handle explicit cross-tab navigation requests (e.g. Home "Nuova valutazione" / "Peso settimanale")
  useEffect(() => {
    if (!requestedSubTab) return;
    if (lastHandledNonceRef.current === requestedSubTab.nonce) return;
    lastHandledNonceRef.current = requestedSubTab.nonce;

    if (role === 'client') {
      setSubTab(requestedSubTab.tab === 'history' ? 'history' : 'new');
      scrollToTopInstant();
      return;
    }

    if (requestedSubTab.tab === 'weekly' && isPersonalProfile) {
      setPreTestModalOpen(false);
      setPreTestPreferredDate(undefined);
      setConfirmedSession(null);
      setHasUnlockedSession(false);
      onCancelEdit();
      setSubTab('weekly');
      scrollToTopInstant();
      return;
    }

    if (requestedSubTab.tab === 'new') {
      if (editingRecord) {
        setPreTestModalOpen(false);
        setSubTab('new');
        scrollToTopInstant();
      } else {
        setSubTab('history');
        setPreTestPreferredDate(undefined);
        setPreTestModalOpen(true);
        scrollToTopInstant();
      }
    } else {
      setPreTestModalOpen(false);
      setPreTestPreferredDate(undefined);
      setConfirmedSession(null);
      setHasUnlockedSession(false);
      setSubTab('history');
      scrollToTopInstant();
    }
  }, [requestedSubTab, role, isPersonalProfile, editingRecord, onCancelEdit]);

  // Inspecting a saved evaluation from Storico opens "Nuova" in read-only locked mode (no Pre-Test modal)
  useEffect(() => {
    if (editingRecord && role === 'operator') {
      setPreTestModalOpen(false);
      setPreTestPreferredDate(undefined);
      setConfirmedSession(null);
      setHasUnlockedSession(false);
      setSubTab('new');
      scrollToTopInstant();
    }
  }, [editingRecord, role]);

  const openPreTestModal = (preferredDate?: string) => {
    if (role !== 'operator') return;
    setPreTestPreferredDate(preferredDate);
    setPreTestModalOpen(true);
  };

  const handleSelectSubTab = (next: AnthropometrySubTab) => {
    if (role === 'client') {
      setSubTab(next === 'history' ? 'history' : 'new');
      scrollToTopInstant();
      return;
    }

    if (next === 'new') {
      if (subTab === 'new' && hasUnlockedSession && !editingRecord) {
        return;
      }
      openPreTestModal();
      return;
    }

    if (next === 'weekly' && isPersonalProfile) {
      setPreTestModalOpen(false);
      setPreTestPreferredDate(undefined);
      setConfirmedSession(null);
      setHasUnlockedSession(false);
      onCancelEdit();
      setSubTab('weekly');
      scrollToTopInstant();
      return;
    }

    setPreTestModalOpen(false);
    setPreTestPreferredDate(undefined);
    setConfirmedSession(null);
    setHasUnlockedSession(false);
    onCancelEdit();
    setSubTab('history');
    scrollToTopInstant();
  };

  const handlePreTestSkip = () => {
    setPreTestModalOpen(false);
    setPreTestPreferredDate(undefined);
    setConfirmedSession(null);
    setHasUnlockedSession(false);
    onCancelEdit();
    setSubTab('history');
    scrollToTopInstant();
  };

  const handlePreTestConfirm = (payload: PreTestConfirmationPayload) => {
    if (!payload.preTest.strictlyCompliant) return;
    setPreTestModalOpen(false);
    setPreTestPreferredDate(undefined);
    onCancelEdit();
    setConfirmedSession({
      nonce: Date.now(),
      date: payload.date,
      preTest: payload.preTest,
    });
    setHasUnlockedSession(true);
    setSubTab('new');
    scrollToTopInstant();
  };

  const handleSaveMeasurementWrapped = (record: MeasurementRecord) => {
    onSaveMeasurement(record);
    setHasUnlockedSession(false);
  };

  const latestMeasurement = useMemo(() => {
    if (client.measurements.length === 0) return null;
    return [...client.measurements].sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.createdAt.localeCompare(a.createdAt);
    })[0];
  }, [client.measurements]);

  const defaultWaistProtocol = useMemo(
    () => getDefaultWaistProtocolForClient(client.measurements),
    [client.measurements]
  );

  const subTabs =
    role === 'client'
      ? CLIENT_SUB_TABS
      : isPersonalProfile
      ? PERSONAL_OPERATOR_SUB_TABS
      : OPERATOR_SUB_TABS;

  const activeSubTab: AnthropometrySubTab =
    role === 'operator' && !isPersonalProfile && subTab === 'weekly' ? 'history' : subTab;

  return (
    <div className="space-y-4">
      {/* Uniform Module Header + iOS Segmented Control */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#111113] dark:text-white">
              {role === 'client' ? 'I miei progressi' : 'Valutazione'}
            </h1>
            <span className="text-[11px] sm:text-xs font-medium tabular-nums text-[#2563EB] dark:text-[#3B82F6]">
              {client.measurements.length}{' '}
              {client.measurements.length === 1 ? 'misura' : 'misure'}
            </span>
          </div>
          {latestMeasurement && (
            <span className="text-[11px] tabular-nums text-[#6E6E73] dark:text-[#8E8E93]">
              Ultima: {formatItalianDate(latestMeasurement.date)}
            </span>
          )}
        </div>

        <SegmentedControl
          items={subTabs}
          value={activeSubTab}
          onChange={handleSelectSubTab}
          accent="blue"
          ariaLabel={
            role === 'client' ? 'Sotto-sezioni I miei progressi' : 'Sotto-sezioni Valutazione'
          }
        />
      </div>

      {/* Active Sub-Tab View */}
      {activeSubTab === 'new' &&
        (role === 'client' ? (
          <ClientWeeklyWeightCard
            theme={theme}
            client={client}
            todayIso={todayIso}
            onSaveMeasurement={onSaveMeasurement}
            onGoToHistory={() => handleSelectSubTab('history')}
          />
        ) : (
          <NewMeasurementTab
            clientId={client.id}
            birthDate={client.birthDate}
            todayIso={todayIso}
            defaults={client.defaults}
            measurements={client.measurements}
            editingRecord={editingRecord}
            confirmedPreTest={confirmedSession}
            onSaveMeasurement={handleSaveMeasurementWrapped}
            onUpdateMeasurement={onUpdateMeasurement}
            onCancelEdit={onCancelEdit}
            onUpdateDefaults={onUpdateDefaults}
            onGoToHistory={() => handleSelectSubTab('history')}
            onRequestNewEvaluation={(preferredDate) => openPreTestModal(preferredDate)}
          />
        ))}

      {role === 'operator' && isPersonalProfile && activeSubTab === 'weekly' && (
        <ClientWeeklyWeightCard
          theme={theme}
          client={client}
          todayIso={todayIso}
          isPersonalProfile
          onSaveMeasurement={onSaveMeasurement}
          onGoToHistory={() => handleSelectSubTab('history')}
          onGoToFullEvaluation={() => openPreTestModal()}
        />
      )}

      {activeSubTab === 'history' && (
        <HistoryChartsTab
          role={role}
          theme={theme}
          client={client}
          todayIso={todayIso}
          clientName={getClientFullName(client)}
          measurements={client.measurements}
          onEditMeasurement={(record) => {
            onEditMeasurement(record);
            setSubTab('new');
            scrollToTopInstant();
          }}
          onDeleteMeasurement={onDeleteMeasurement}
          onGoToNewMeasurement={() => {
            if (role === 'operator') {
              openPreTestModal();
              return;
            }
            onCancelEdit();
            handleSelectSubTab('new');
          }}
        />
      )}

      {/* Operator-only Pre-Test Questionnaire Modal (strictly invisible in Client View) */}
      {role === 'operator' && (
        <PreTestModal
          open={preTestModalOpen}
          sex={client.defaults.sex}
          initialDate={preTestPreferredDate}
          measurements={client.measurements}
          waistProtocol={defaultWaistProtocol}
          onSkip={handlePreTestSkip}
          onConfirm={handlePreTestConfirm}
        />
      )}
    </div>
  );
}
