import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { AppRole, ClientProfile, ThemeMode } from '../../types/anthropometry';
import type {
  ClientNutritionState,
  FactorialActivityEntry,
  LafLevel,
} from '../../types/nutrition';
import { getTodayIsoDate } from '../../utils/calculations';
import {
  analyzeWeightChangeRate,
  calculateDiary7DayAverageKcal,
  calculateEnergyAvailability,
  evaluateSafetyEngine,
  getDefaultWeightRateRange,
} from '../../utils/energyManagement';
import {
  buildCascadedTargetPatch,
  computeNutritionCascade,
  getLatestClientBiometrics,
} from '../../utils/nutrition';
import { scrollToTopInstant } from '../../utils/scroll';
import { SegmentedControl, type SegmentedTabItem } from '../ui/SegmentedControl';
import { ClientEnergyExpenditureSection } from './ClientEnergyExpenditureSection';
import { NutritionDiarySubTab } from './NutritionDiarySubTab';
import { NutritionGuidePlanSubTab } from './NutritionGuidePlanSubTab';
import { NutritionTargetsSubTab } from './NutritionTargetsSubTab';
import { NutritionWellnessAnalysisSubTab } from './NutritionWellnessAnalysisSubTab';

export type NutritionSubTab = 'diary' | 'guide' | 'targets' | 'wellness';

interface NutritionModuleProps {
  role: AppRole;
  isPersonalProfile?: boolean;
  theme: ThemeMode;
  client: ClientProfile;
  requestedSubTab?: { tab: NutritionSubTab; nonce: number } | null;
  onUpdateClientNutrition: (
    updater: (client: ClientProfile) => ClientProfile
  ) => void;
}

const OPERATOR_SUB_TABS: Array<SegmentedTabItem<NutritionSubTab>> = [
  { id: 'guide', label: 'Scheda guida', shortLabel: 'Guida' },
  { id: 'targets', label: 'Fabbisogno & Target', shortLabel: 'Target' },
  { id: 'wellness', label: 'Wellness & Analisi', shortLabel: 'Wellness' },
];

const PERSONAL_OPERATOR_SUB_TABS: Array<SegmentedTabItem<NutritionSubTab>> = [
  { id: 'diary', label: 'Diario', shortLabel: 'Diario' },
  { id: 'guide', label: 'Scheda guida', shortLabel: 'Guida' },
  { id: 'targets', label: 'Fabbisogno & Target', shortLabel: 'Target' },
  { id: 'wellness', label: 'Wellness & Analisi', shortLabel: 'Wellness' },
];

export function NutritionModule({
  role,
  isPersonalProfile = false,
  theme,
  client,
  requestedSubTab,
  onUpdateClientNutrition,
}: NutritionModuleProps) {
  const isClient = role === 'client';
  const allowDiary = isClient || isPersonalProfile;

  const [subTab, setSubTab] = useState<NutritionSubTab>(() => {
    if (isClient) return 'diary';
    if (requestedSubTab) {
      return requestedSubTab.tab === 'diary' && !allowDiary
        ? 'targets'
        : requestedSubTab.tab;
    }
    return 'targets';
  });
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayIsoDate());

  useEffect(() => {
    if (isClient) {
      setSubTab('diary');
      return;
    }
    if (requestedSubTab) {
      setSubTab(
        requestedSubTab.tab === 'diary' && !allowDiary ? 'targets' : requestedSubTab.tab
      );
      scrollToTopInstant();
      return;
    }
    if (!allowDiary) {
      setSubTab((prev) => (prev === 'diary' ? 'targets' : prev));
    }
  }, [requestedSubTab, isClient, allowDiary]);

  const handleSelectSubTab = (next: NutritionSubTab) => {
    if (isClient) {
      setSubTab('diary');
      return;
    }
    setSubTab(next === 'diary' && !allowDiary ? 'targets' : next);
    scrollToTopInstant();
  };

  const activeSubTab: NutritionSubTab = isClient
    ? 'diary'
    : subTab === 'diary' && !allowDiary
    ? 'targets'
    : subTab;

  const biometrics = useMemo(() => getLatestClientBiometrics(client), [client]);
  const eCfg = client.nutrition.energySafety.config;
  const tCfg = client.nutrition.targetConfig;

  const weightRate = useMemo(() => {
    const def = getDefaultWeightRateRange(eCfg.phase, eCfg.subjectLevel);
    return analyzeWeightChangeRate({
      measurements: client.measurements,
      phase: eCfg.phase,
      targetMinPct: eCfg.customRateMinPct ?? def.minPct,
      targetMaxPct: eCfg.customRateMaxPct ?? def.maxPct,
    });
  }, [
    client.measurements,
    eCfg.phase,
    eCfg.subjectLevel,
    eCfg.customRateMinPct,
    eCfg.customRateMaxPct,
  ]);

  const currentEa = useMemo(() => {
    const diary7d = calculateDiary7DayAverageKcal(
      client.nutrition.dailyLogs,
      getTodayIsoDate()
    );
    const eiKcal =
      eCfg.eiSource === 'diary7d'
        ? diary7d.averageKcal
        : tCfg.targetKcal > 0
        ? tCfg.targetKcal
        : null;

    return calculateEnergyAvailability({
      eiKcal,
      eeeKcal: eCfg.eeeDailyKcal,
      ffmKg: biometrics.ffmKg,
    });
  }, [
    client.nutrition.dailyLogs,
    eCfg.eiSource,
    eCfg.eeeDailyKcal,
    tCfg.targetKcal,
    biometrics.ffmKg,
  ]);

  const safetyEval = useMemo(
    () =>
      evaluateSafetyEngine({
        sex: biometrics.sex,
        phase: eCfg.phase,
        phasePercent: eCfg.phasePercent,
        ea: currentEa,
        weightRate,
        wellnessHistory: client.nutrition.energySafety.wellnessHistory,
      }),
    [
      biometrics.sex,
      eCfg.phase,
      eCfg.phasePercent,
      currentEa,
      weightRate,
      client.nutrition.energySafety.wellnessHistory,
    ]
  );

  const handleUpdateNutrition = (
    updater: (prev: ClientNutritionState) => ClientNutritionState
  ) => {
    onUpdateClientNutrition((prevClient) => ({
      ...prevClient,
      nutrition: updater(prevClient.nutrition),
    }));
  };

  // One-time mandatory Dispendio Energetico gate applies strictly when a client opens Diario alimentare
  const needsClientEnergyGate =
    isClient && client.nutrition.energyExpenditureCompleted !== true;

  const handleSaveClientEnergyExpenditure = (
    nextActivities: FactorialActivityEntry[],
    nextLafLevel: LafLevel
  ) => {
    const nowIso = new Date().toISOString();
    handleUpdateNutrition((prev) => {
      const nextTargetBase = {
        ...prev.targetConfig,
        lafLevel: nextLafLevel,
        factorialActivities: nextActivities,
        updatedAt: nowIso,
      };

      let finalTargetConfig = nextTargetBase;

      if (!prev.targetConfig.isManualTargetOverride) {
        const nextCascade = computeNutritionCascade({
          sex: biometrics.sex,
          weightKg: biometrics.weightKg ?? 0,
          heightCm: biometrics.heightCm ?? 0,
          age: biometrics.age ?? 0,
          bmi: biometrics.bmi,
          ffmKg: biometrics.ffmKg,
          targetConfig: nextTargetBase,
          energyConfig: prev.energySafety.config,
          energyExpenditureCompleted: true,
        });

        const blockedByRedSafety =
          safetyEval.blockAutoCalorieSuggestions &&
          nextCascade.effectivePhase === 'cutting' &&
          nextCascade.phaseTargetKcal < prev.targetConfig.targetKcal;

        const blockedByExtreme =
          nextCascade.phaseClass.requiresExplicitConfirmation &&
          !prev.energySafety.config.extremePhaseConfirmed;

        if (
          nextCascade.maintenanceTdeeKcal !== null &&
          !blockedByRedSafety &&
          !blockedByExtreme
        ) {
          finalTargetConfig = {
            ...nextTargetBase,
            ...buildCascadedTargetPatch(nextCascade),
            updatedAt: nowIso,
          };
        }
      }

      return {
        ...prev,
        energyExpenditureCompleted: true,
        energyExpenditureUpdatedAt: nowIso,
        targetConfig: finalTargetConfig,
      };
    });
    if (needsClientEnergyGate) {
      scrollToTopInstant();
    }
  };

  const SafetyBadgeIcon =
    safetyEval.level === 'red'
      ? ShieldAlert
      : safetyEval.level === 'yellow'
      ? AlertTriangle
      : ShieldCheck;

  const safetyBadgeClasses =
    safetyEval.level === 'red'
      ? 'text-red-700 dark:text-[#EF4444] bg-[#EF4444]/10 border-[#EF4444]/30'
      : safetyEval.level === 'yellow'
      ? 'text-amber-800 dark:text-[#F59E0B] bg-[#F59E0B]/10 border-[#F59E0B]/30'
      : 'text-emerald-800 dark:text-[#10B981] bg-[#059669]/10 dark:bg-[#10B981]/15 border-[#059669]/30 dark:border-[#10B981]/30';

  return (
    <div className="space-y-4">
      {/* Uniform Module Header + iOS Segmented Control */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-800 dark:text-white">
              {isClient ? 'Diario alimentare' : 'Nutrizione'}
            </h1>
            {!needsClientEnergyGate && (
              <span className="text-[11px] sm:text-xs font-medium tabular-nums text-emerald-800 dark:text-[#10B981]">
                Target {tCfg.targetKcal.toLocaleString('it-IT')} kcal
              </span>
            )}
          </div>

          {!isClient && (
            <button
              type="button"
              onClick={() => handleSelectSubTab('wellness')}
              title="Apri Wellness & Analisi"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold transition-opacity hover:opacity-85 cursor-pointer shrink-0 ${safetyBadgeClasses}`}
            >
              <SafetyBadgeIcon strokeWidth={1.75} className="w-3.5 h-3.5 shrink-0" />
              <span>Safety: {safetyEval.label}</span>
            </button>
          )}
        </div>

        {!isClient && (
          <SegmentedControl
            items={isPersonalProfile ? PERSONAL_OPERATOR_SUB_TABS : OPERATOR_SUB_TABS}
            value={activeSubTab}
            onChange={handleSelectSubTab}
            accent="emerald"
            ariaLabel="Sotto-sezioni Nutrizione"
          />
        )}
      </div>

      {/* Active Sub-Tab View */}
      {allowDiary &&
        activeSubTab === 'diary' &&
        (needsClientEnergyGate ? (
          <ClientEnergyExpenditureSection
            mode="gate"
            clientId={client.id}
            lafLevel={client.nutrition.targetConfig.lafLevel}
            activities={client.nutrition.targetConfig.factorialActivities}
            isCompleted={false}
            onSave={handleSaveClientEnergyExpenditure}
          />
        ) : (
          <div className="space-y-4">
            <NutritionDiarySubTab
              role="client"
              client={client}
              selectedDate={selectedDate}
              onChangeDate={setSelectedDate}
              onUpdateNutrition={handleUpdateNutrition}
            />

            <ClientEnergyExpenditureSection
              mode="accordion"
              clientId={client.id}
              lafLevel={client.nutrition.targetConfig.lafLevel}
              activities={client.nutrition.targetConfig.factorialActivities}
              isCompleted={client.nutrition.energyExpenditureCompleted === true}
              onSave={handleSaveClientEnergyExpenditure}
            />
          </div>
        ))}

      {!isClient && activeSubTab === 'guide' && (
        <NutritionGuidePlanSubTab
          client={client}
          onUpdateNutrition={handleUpdateNutrition}
        />
      )}

      {!isClient && activeSubTab === 'targets' && (
        <NutritionTargetsSubTab
          client={client}
          safetyEval={safetyEval}
          onUpdateNutrition={handleUpdateNutrition}
          onGoToWellness={() => handleSelectSubTab('wellness')}
        />
      )}

      {!isClient && activeSubTab === 'wellness' && (
        <NutritionWellnessAnalysisSubTab
          theme={theme}
          client={client}
          safetyEval={safetyEval}
          currentEa={currentEa}
          onUpdateNutrition={handleUpdateNutrition}
        />
      )}
    </div>
  );
}
