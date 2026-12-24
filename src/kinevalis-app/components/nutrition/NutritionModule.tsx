import React, { useEffect, useState } from 'react';
import type { AppRole, ClientProfile, ThemeMode } from '../../types/anthropometry';
import type { NutritionPlan } from '../../types/nutrition';
import { scrollToTopInstant } from '../../utils/scroll';
import { SegmentedControl, type SegmentedTabItem } from '../ui/SegmentedControl';
import { ClientFoodDiarySection } from './ClientFoodDiarySection';
import {
  OperatorNutritionSection,
  type OperatorNutritionTab,
} from './OperatorNutritionSection';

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

type PersonalViewMode = 'plan' | 'diary';

const PERSONAL_MODE_TABS: Array<SegmentedTabItem<PersonalViewMode>> = [
  { id: 'plan', label: 'Piano Nutrizionale', shortLabel: 'Piano' },
  { id: 'diary', label: 'Diario Alimentare', shortLabel: 'Diario' },
];

function mapRequestedSubTabToOperatorTab(
  tab?: NutritionSubTab
): OperatorNutritionTab {
  switch (tab) {
    case 'guide':
      return 'meals';
    case 'wellness':
      return 'checkin';
    case 'targets':
    default:
      return 'metabolism';
  }
}

export function NutritionModule({
  role,
  isPersonalProfile = false,
  theme,
  client,
  requestedSubTab,
  onUpdateClientNutrition,
}: NutritionModuleProps) {
  const isClient = role === 'client';

  const [personalView, setPersonalView] = useState<PersonalViewMode>(() =>
    requestedSubTab?.tab === 'diary' ? 'diary' : 'plan'
  );
  const [operatorInitialTab, setOperatorInitialTab] = useState<OperatorNutritionTab>(() =>
    mapRequestedSubTabToOperatorTab(requestedSubTab?.tab)
  );

  useEffect(() => {
    if (!requestedSubTab) return;
    if (!isClient && isPersonalProfile && requestedSubTab.tab === 'diary') {
      setPersonalView('diary');
      scrollToTopInstant();
      return;
    }
    if (!isClient) {
      setPersonalView('plan');
      setOperatorInitialTab(mapRequestedSubTabToOperatorTab(requestedSubTab.tab));
      scrollToTopInstant();
    }
  }, [requestedSubTab, isClient, isPersonalProfile]);

  const handlePlanSaved = (savedPlan: NutritionPlan) => {
    const dayOn = savedPlan.targets.dayOn;
    onUpdateClientNutrition((prevClient) => ({
      ...prevClient,
      nutrition: {
        ...prevClient.nutrition,
        energyExpenditureCompleted: true,
        energyExpenditureUpdatedAt: savedPlan.createdAt,
        targetConfig: {
          ...prevClient.nutrition.targetConfig,
          targetKcal: dayOn.kcal,
          targetProteinG: dayOn.p,
          targetCarbsG: dayOn.c,
          targetFatG: dayOn.f,
          updatedAt: savedPlan.createdAt,
        },
      },
    }));
  };

  const showDiaryView = isClient || (isPersonalProfile && personalView === 'diary');

  return (
    <div className="space-y-4 w-full min-w-0 kvo-nutrition-surface">
      {/* Uniform Module Header */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-800 dark:text-white">
              {showDiaryView ? 'Diario Alimentare' : 'Nutrizione'}
            </h1>
            {client.nutrition.targetConfig.targetKcal > 0 && (
              <span className="text-[11px] sm:text-xs font-medium tabular-nums text-emerald-800 dark:text-[#10B981]">
                Target {client.nutrition.targetConfig.targetKcal.toLocaleString('it-IT')} kcal
              </span>
            )}
          </div>
        </div>

        {!isClient && isPersonalProfile && (
          <SegmentedControl
            items={PERSONAL_MODE_TABS}
            value={personalView}
            onChange={(next) => {
              setPersonalView(next);
              scrollToTopInstant();
            }}
            accent="emerald"
            ariaLabel="Modalità Nutrizione Profilo Personale"
          />
        )}
      </div>

      {/* Main Content */}
      {showDiaryView ? (
        <ClientFoodDiarySection client={client} />
      ) : (
        <OperatorNutritionSection
          client={client}
          theme={theme}
          initialTab={operatorInitialTab}
          onPlanSaved={handlePlanSaved}
        />
      )}
    </div>
  );
}
