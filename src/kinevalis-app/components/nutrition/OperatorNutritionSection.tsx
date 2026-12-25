import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Droplets,
  Dumbbell,
  Flame,
  Home,
  Info,
  Plus,
  RefreshCw,
  Save,
  Scale,
  Search,
  Sliders,
  Sparkles,
  Trash2,
  TrendingUp,
  Utensils,
  X,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ClientProfile, ThemeMode } from '../../types/anthropometry';
import type {
  MealFoodItem,
  MealTemplate,
  NutritionPlan,
  PersistedExtraSportActivity,
} from '../../types/nutrition';
import {
  getPianoNutrizionaleAttivo,
  getSharedCatalogFoods,
  getStoricoDiario,
  salvaPianoNutrizionale,
  type DailyFoodLogWithDate,
  type SharedCatalogFood,
} from '../../services/nutritionFirestore';
import { ITALIAN_FOODS_DATABASE } from '../../data/foodsDatabase';
import { resolveClientBodyCompositionSummary } from '../../utils/clientWeight';
import { useKvoTheme } from '../../context/KvoThemeContext';
import {
  BMR_FORMULA_META,
  DEFAULT_OFF_BLOCKS,
  GOAL_PRESETS,
  balanceBlocksTo24h,
  computeDynamicWeeklyMetabolicProfile,
  computeMacroTargetsFromKcal,
  computeRecommendedFiberG,
  computeRollingWeightStats,
  computeSmartCyclingSuggestion,
  createDefaultMealsTemplate,
  distributeMacrosAcrossMeals,
  isExact24Hours,
  mealMacrosToKcal,
  recalibratePlanTargets,
  round1,
  round2,
  sumBlockHours,
  type BmrFormulaOption,
  type FactorialBlock,
  type NutritionGoal,
} from '../../utils/nutritionPlanMath';
import {
  ALL_OCCUPATIONAL_PAR_ITEMS,
  COMPENDIUM_2024_OCCUPATIONS,
  FAO_LARN_OCCUPATIONS,
  resolveOccupationPar,
  type OccupationalCatalogItem,
  type OccupationalParSource,
} from '../../data/occupationalParCatalog';
import {
  ALL_SPORTS_PAR_ITEMS,
  COMPENDIUM_2024_SPORTS,
  COMPENDIUM_2024_SPORTS_CATEGORIES,
  FAO_LARN_SPORTS,
  FAO_LARN_SPORTS_CATEGORIES,
} from '../../data/sportsParCatalog';
import {
  ALL_DAILY_PAR_ITEMS,
  COMPENDIUM_2024_DAILY_ACTIVITIES,
  COMPENDIUM_2024_DAILY_CATEGORIES,
  FAO_LARN_DAILY_ACTIVITIES,
  FAO_LARN_DAILY_CATEGORIES,
} from '../../data/dailyParCatalog';
import { CustomSelect } from '../ui/CustomSelect';
import { SegmentedControl, type SegmentedTabItem } from '../ui/SegmentedControl';

export type OperatorNutritionTab = 'metabolism' | 'macros' | 'meals' | 'checkin';

const OPERATOR_TABS: Array<SegmentedTabItem<OperatorNutritionTab>> = [
  { id: 'metabolism', label: 'Metabolismo & 24h', shortLabel: 'Metab.' },
  { id: 'macros', label: 'Obiettivo & Macro', shortLabel: 'Macro' },
  { id: 'meals', label: 'Pasti & Modalità', shortLabel: 'Pasti' },
  { id: 'checkin', label: 'Check-in & Ricalib.', shortLabel: 'Check-in' },
];

interface OperatorNutritionSectionProps {
  client: ClientProfile;
  theme: ThemeMode;
  initialTab?: OperatorNutritionTab;
  onPlanSaved?: (plan: NutritionPlan) => void;
}

const FORMULA_OPTIONS: BmrFormulaOption[] = [
  'Katch-McArdle',
  'Cunningham',
  'Mifflin-St Jeor',
  'LARN',
];

const GOAL_LIST: NutritionGoal[] = ['recomp', 'cut', 'hypertrophy', 'endurance'];

type MealFoodMacroGroup = 'Carboidrati' | 'Proteine' | 'Lipidi / Grassi' | 'Fibre';

interface CategorizedCatalogFood extends SharedCatalogFood {
  macroGroup: MealFoodMacroGroup;
}

const MEAL_FOOD_CATEGORY_TABS: Array<{
  id: 'Tutti' | MealFoodMacroGroup;
  label: string;
  activeClass: string;
  dotClass: string;
  badgeClass: string;
}> = [
  {
    id: 'Tutti',
    label: 'Tutti',
    activeClass:
      'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white',
    dotClass: 'bg-slate-400',
    badgeClass: 'bg-slate-500/15 text-slate-600 dark:text-slate-300',
  },
  {
    id: 'Carboidrati',
    label: 'Carboidrati',
    activeClass: 'bg-sky-600 text-white border-sky-600',
    dotClass: 'bg-sky-500',
    badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  },
  {
    id: 'Proteine',
    label: 'Proteine',
    activeClass: 'bg-rose-600 text-white border-rose-600',
    dotClass: 'bg-rose-500',
    badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  },
  {
    id: 'Lipidi / Grassi',
    label: 'Lipidi / Grassi',
    activeClass: 'bg-amber-600 text-white border-amber-600',
    dotClass: 'bg-amber-500',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
  {
    id: 'Fibre',
    label: 'Fibre',
    activeClass: 'bg-emerald-600 text-white border-emerald-600',
    dotClass: 'bg-emerald-500',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
];

function classifyFoodMacroGroup(food: {
  name: string;
  category?: string;
  macroCategory?: string;
  p: number;
  c: number;
  f: number;
  fiber: number;
  kcal: number;
}): MealFoodMacroGroup {
  const cat = (food.category || '').toLowerCase();
  const name = food.name.toLowerCase();

  if (
    cat === 'verdura' ||
    cat === 'fibre' ||
    cat.includes('verdur') ||
    cat.includes('ortagg') ||
    cat.includes('fibr') ||
    name.includes('crusca') ||
    name.includes('psillio') ||
    name.includes('psyllium') ||
    name.includes('all-bran') ||
    (cat === 'frutta' && food.fiber >= 5.0 && food.kcal <= 100)
  ) {
    return 'Fibre';
  }

  if (food.macroCategory === 'Proteine') return 'Proteine';
  if (food.macroCategory === 'Grassi') return 'Lipidi / Grassi';
  if (food.macroCategory === 'Carboidrati') return 'Carboidrati';

  const pKcal = food.p * 4;
  const cKcal = food.c * 4;
  const fKcal = food.f * 9;
  if (fKcal >= pKcal && fKcal >= cKcal) return 'Lipidi / Grassi';
  if (pKcal >= cKcal && pKcal >= fKcal) return 'Proteine';
  return 'Carboidrati';
}

function getMacroGroupBadgeClass(group: MealFoodMacroGroup): string {
  const found = MEAL_FOOD_CATEGORY_TABS.find((t) => t.id === group);
  return found ? found.badgeClass : 'bg-slate-500/15 text-slate-600 dark:text-slate-300';
}

function formatItalianDate(isoDate: string | null): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

interface FoodItemDraft {
  name: string;
  grams: string;
  kcal: string;
  p: string;
  c: string;
  fiber: string;
  f: string;
  per100g?: {
    kcal: number;
    p: number;
    c: number;
    f: number;
    fiber: number;
  };
  equivName: string;
  equivGrams: string;
}

const EMPTY_FOOD_DRAFT: FoodItemDraft = {
  name: '',
  grams: '100',
  kcal: '',
  p: '',
  c: '',
  fiber: '',
  f: '',
  per100g: undefined,
  equivName: '',
  equivGrams: '',
};

function scaleFromPer100g(
  per100g: { kcal: number; p: number; c: number; f: number; fiber: number },
  grams: number
) {
  const safeGrams = Math.max(0, grams);
  const factor = safeGrams / 100;
  return {
    kcal: Math.round(per100g.kcal * factor),
    p: round1(per100g.p * factor),
    c: round1(per100g.c * factor),
    f: round1(per100g.f * factor),
    fiber: round1(per100g.fiber * factor),
  };
}

function syncMealTotalsFromItems(meal: MealTemplate, items: MealFoodItem[]): MealTemplate {
  if (items.length === 0) {
    return { ...meal, items: [], fiber: 0 };
  }
  const p = Math.round(items.reduce((acc, it) => acc + (it.p || 0), 0));
  const c = Math.round(items.reduce((acc, it) => acc + (it.c || 0), 0));
  const f = Math.round(items.reduce((acc, it) => acc + (it.f || 0), 0));
  const fiber = round1(items.reduce((acc, it) => acc + (it.fiber || 0), 0));
  return {
    ...meal,
    items,
    p,
    c,
    f,
    fiber,
  };
}

function getPresetCalorieVisual(goal: NutritionGoal): {
  badgeClass: string;
  sliderClass: string;
  barClass: string;
  textClass: string;
} {
  if (goal === 'cut') {
    return {
      badgeClass: 'bg-[#f43f5e]/15 text-[#f43f5e] border border-[#f43f5e]/35',
      sliderClass:
        'accent-[#f43f5e] [&::-webkit-slider-thumb]:bg-[#f43f5e] [&::-moz-range-thumb]:bg-[#f43f5e]',
      barClass: 'bg-[#f43f5e]',
      textClass: 'text-[#f43f5e]',
    };
  }
  if (goal === 'recomp') {
    return {
      badgeClass: 'bg-[#0ea5e9]/15 text-[#0ea5e9] border border-[#0ea5e9]/35',
      sliderClass:
        'accent-[#0ea5e9] [&::-webkit-slider-thumb]:bg-[#0ea5e9] [&::-moz-range-thumb]:bg-[#0ea5e9]',
      barClass: 'bg-[#0ea5e9]',
      textClass: 'text-[#0ea5e9]',
    };
  }
  if (goal === 'endurance') {
    return {
      badgeClass: 'bg-[#f59e0b]/15 text-[#f59e0b] border border-[#f59e0b]/35',
      sliderClass:
        'accent-[#f59e0b] [&::-webkit-slider-thumb]:bg-[#f59e0b] [&::-moz-range-thumb]:bg-[#f59e0b]',
      barClass: 'bg-[#f59e0b]',
      textClass: 'text-[#f59e0b]',
    };
  }
  return {
    badgeClass: 'bg-[#10b981]/15 text-[#10b981] border border-[#10b981]/35',
    sliderClass:
      'accent-[#10b981] [&::-webkit-slider-thumb]:bg-[#10b981] [&::-moz-range-thumb]:bg-[#10b981]',
    barClass: 'bg-[#10b981]',
    textClass: 'text-[#10b981]',
  };
}

const FIBER_MIN_G = 25;
const FIBER_MAX_G = 45;

function computePresetMacroBounds(
  goal: NutritionGoal,
  bodyWeightKg: number,
  weeklyAvgKcal: number
): {
  protein: { minPct: number; maxPct: number; minG: number; maxG: number };
  fat: { minPct: number; maxPct: number; minG: number; maxG: number };
  fiber: { minG: number; maxG: number };
} {
  const safeBw = Math.max(30, bodyWeightKg || 70);
  const safeKcal = Math.max(800, weeklyAvgKcal || 2000);
  const ranges = GOAL_PRESETS[goal].ranges;

  const pMinPctBw = Math.ceil(((ranges.protein.gPerKgMin * safeBw * 4) / safeKcal) * 100);
  const pMaxPctBw = Math.floor(((ranges.protein.gPerKgMax * safeBw * 4) / safeKcal) * 100);
  const pInterMin = Math.max(ranges.protein.pctMin, pMinPctBw);
  const pInterMax = Math.min(ranges.protein.pctMax, pMaxPctBw);
  const proteinMinPct = pInterMin <= pInterMax ? pInterMin : ranges.protein.pctMin;
  const proteinMaxPct = pInterMin <= pInterMax ? pInterMax : ranges.protein.pctMax;

  const fMinPctBw = Math.ceil(((ranges.fat.gPerKgMin * safeBw * 9) / safeKcal) * 100);
  const fMaxPctBw = Math.floor(((ranges.fat.gPerKgMax * safeBw * 9) / safeKcal) * 100);
  const fInterMin = Math.max(ranges.fat.pctMin, fMinPctBw);
  const fInterMax = Math.min(ranges.fat.pctMax, fMaxPctBw);
  const fatMinPct = fInterMin <= fInterMax ? fInterMin : ranges.fat.pctMin;
  const fatMaxPct = fInterMin <= fInterMax ? fInterMax : ranges.fat.pctMax;

  return {
    protein: {
      minPct: proteinMinPct,
      maxPct: proteinMaxPct,
      minG: Math.round((safeKcal * (proteinMinPct / 100)) / 4),
      maxG: Math.round((safeKcal * (proteinMaxPct / 100)) / 4),
    },
    fat: {
      minPct: fatMinPct,
      maxPct: fatMaxPct,
      minG: Math.round((safeKcal * (fatMinPct / 100)) / 9),
      maxG: Math.round((safeKcal * (fatMaxPct / 100)) / 9),
    },
    fiber: {
      minG: FIBER_MIN_G,
      maxG: FIBER_MAX_G,
    },
  };
}

function clampInt(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function OperatorNutritionSection({
  client,
  theme,
  initialTab = 'metabolism',
  onPlanSaved,
}: OperatorNutritionSectionProps) {
  const { isKvoTheme, palette: kvoPalette } = useKvoTheme();
  const isDark = theme === 'dark';
  const bodySummary = useMemo(() => resolveClientBodyCompositionSummary(client), [client]);

  const [activeTab, setActiveTab] = useState<OperatorNutritionTab>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Loading & persistence states
  const [loadingPlan, setLoadingPlan] = useState(true);
  const [savingPlan, setSavingPlan] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [activePlanId, setActivePlanId] = useState<string | undefined>(undefined);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  // Tab 1: Metabolism & 24h Factorial state (weight & FFM auto-synced from latest Valutazione)
  const [fallbackPlanWeightKg, setFallbackPlanWeightKg] = useState<number | null>(null);
  const weightKg = useMemo(() => {
    if (typeof bodySummary.weightKg === 'number' && bodySummary.weightKg > 0) {
      return Math.min(200, Math.max(20, round1(bodySummary.weightKg)));
    }
    if (typeof fallbackPlanWeightKg === 'number' && fallbackPlanWeightKg > 0) {
      return Math.min(200, Math.max(20, round1(fallbackPlanWeightKg)));
    }
    return 72;
  }, [bodySummary.weightKg, fallbackPlanWeightKg]);

  const ffmKg = useMemo(() => {
    if (typeof bodySummary.ffmKg === 'number' && bodySummary.ffmKg > 0) {
      return Math.min(weightKg, Math.max(15, round1(bodySummary.ffmKg)));
    }
    return undefined;
  }, [bodySummary.ffmKg, weightKg]);

  const [formula, setFormula] = useState<BmrFormulaOption>(() =>
    bodySummary.ffmKg ? 'Katch-McArdle' : 'Mifflin-St Jeor'
  );
  const [trainingDaysPerWeek, setTrainingDaysPerWeek] = useState<number>(() => {
    const initial = computeSmartCyclingSuggestion({
      client,
      goal: 'hypertrophy',
      manualTrainingDaysPerWeek: 3,
    });
    return initial.detectedOnDays ?? 3;
  });
  const [manualTrainingDaysOverride, setManualTrainingDaysOverride] = useState<boolean>(false);
  const [factorialExpanded, setFactorialExpanded] = useState<boolean>(false);
  const [baseBlocks, setBaseBlocks] = useState<FactorialBlock[]>(() =>
    DEFAULT_OFF_BLOCKS.map((b) => ({ ...b }))
  );
  const [weeklyExtraSports, setWeeklyExtraSports] = useState<
    Record<string, PersistedExtraSportActivity[]>
  >({});
  const [calendarDurationOverrides, setCalendarDurationOverrides] = useState<
    Record<string, number>
  >({});
  const [selectedWeekdayIndex, setSelectedWeekdayIndex] = useState<number>(() => {
    const todayJs = new Date().getDay();
    return (todayJs + 6) % 7;
  });
  const [catalogPickerDomain, setCatalogPickerDomain] = useState<'daily' | 'work' | 'sport' | null>(null);
  const [occupationSearch, setOccupationSearch] = useState<string>('');
  const [occupationSourceFilter, setOccupationSourceFilter] = useState<'all' | OccupationalParSource>('all');
  const [occupationCategoryFilter, setOccupationCategoryFilter] = useState<string>('Tutte');

  // Tab 2: Goal & Macros state (weekly kcal derived exclusively from TDEE * (1 + calorieDeltaPct / 100))
  const [goal, setGoal] = useState<NutritionGoal>('hypertrophy');
  const [calorieDeltaPct, setCalorieDeltaPct] = useState<number>(10);
  const [proteinBasis, setProteinBasis] = useState<'weight' | 'ffm'>('weight');
  const [proteinPct, setProteinPct] = useState<number>(22);
  const [fatPct, setFatPct] = useState<number>(25);
  const [fiberG, setFiberG] = useState<number>(35);
  const [cyclingEnabled, setCyclingEnabled] = useState<boolean>(true);
  const [onBonusKcal, setOnBonusKcal] = useState<number>(() => {
    const initial = computeSmartCyclingSuggestion({
      client,
      goal: 'hypertrophy',
      manualTrainingDaysPerWeek: 3,
    });
    return initial.suggestedOnDeltaKcal;
  });

  // Tab 3: Meals & Mode state + categorized searchable food catalog (~308 foods + shared_catalog + custom)
  const [mode, setMode] = useState<NutritionPlan['mode']>('structured_meals');
  const [mealsTemplate, setMealsTemplate] = useState<MealTemplate[]>(() =>
    createDefaultMealsTemplate({ kcal: 2600, p: 145, c: 359, f: 65 })
  );
  const [expandedMealId, setExpandedMealId] = useState<string | null>('m1');
  const [newItemDraftByMeal, setNewItemDraftByMeal] = useState<Record<string, FoodItemDraft>>({});
  const [sharedCatalogFoods, setSharedCatalogFoods] = useState<SharedCatalogFood[]>([]);
  const [foodSearchByMeal, setFoodSearchByMeal] = useState<Record<string, string>>({});
  const [foodCategoryByMeal, setFoodCategoryByMeal] = useState<
    Record<string, 'Tutti' | MealFoodMacroGroup>
  >({});
  const [openFoodDropdownMealId, setOpenFoodDropdownMealId] = useState<string | null>(null);

  // Load Firestore `shared_catalog` foods once on mount
  useEffect(() => {
    let cancelled = false;
    getSharedCatalogFoods().then((items) => {
      if (!cancelled) setSharedCatalogFoods(items);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Unified searchable food catalog organized into 4 macro groups (Carboidrati, Proteine, Lipidi / Grassi, Fibre)
  const foodCatalog = useMemo<CategorizedCatalogFood[]>(() => {
    const seen = new Set<string>();
    const result: CategorizedCatalogFood[] = [];

    const pushUnique = (item: SharedCatalogFood, macroCategoryHint?: string) => {
      const key = item.name.trim().toLowerCase();
      if (!key || seen.has(key)) return;
      seen.add(key);
      result.push({
        ...item,
        macroGroup: classifyFoodMacroGroup({
          name: item.name,
          category: item.category,
          macroCategory: macroCategoryHint,
          p: item.p,
          c: item.c,
          f: item.f,
          fiber: item.fiber,
          kcal: item.kcal,
        }),
      });
    };

    for (const item of sharedCatalogFoods) {
      pushUnique(item);
    }
    for (const custom of client.nutrition.customFoods ?? []) {
      pushUnique(
        {
          id: custom.id,
          name: custom.name,
          aliases: custom.aliases,
          category: custom.category,
          kcal: custom.kcal,
          p: custom.protein,
          c: custom.carbs,
          f: custom.fat,
          fiber: custom.fiber ?? 0,
          source: 'custom',
        },
        custom.macroCategory
      );
    }
    for (const builtin of ITALIAN_FOODS_DATABASE) {
      pushUnique(
        {
          id: builtin.id,
          name: builtin.name,
          aliases: builtin.aliases,
          category: builtin.category,
          kcal: builtin.kcal,
          p: builtin.protein,
          c: builtin.carbs,
          f: builtin.fat,
          fiber: builtin.fiber ?? 0,
          source: 'builtin',
        },
        builtin.macroCategory
      );
    }

    return result;
  }, [sharedCatalogFoods, client.nutrition.customFoods]);

  const foodCategoryCounts = useMemo(() => {
    const counts: Record<'Tutti' | MealFoodMacroGroup, number> = {
      Tutti: foodCatalog.length,
      Carboidrati: 0,
      Proteine: 0,
      'Lipidi / Grassi': 0,
      Fibre: 0,
    };
    for (const f of foodCatalog) {
      counts[f.macroGroup] += 1;
    }
    return counts;
  }, [foodCatalog]);

  // Tab 4: Check-in & Recalibration history
  const [historyLoading, setHistoryLoading] = useState(false);
  const [diaryHistory, setDiaryHistory] = useState<DailyFoodLogWithDate[]>([]);
  const [historyLoadedOnce, setHistoryLoadedOnce] = useState(false);

  // Load active plan from Firestore on mount / client change
  useEffect(() => {
    let cancelled = false;
    setLoadingPlan(true);
    setSaveFeedback(null);
    setHistoryLoadedOnce(false);
    setDiaryHistory([]);
    setManualTrainingDaysOverride(false);

    getPianoNutrizionaleAttivo(client.id)
      .then((existing) => {
        if (cancelled) return;
        if (existing) {
          setActivePlanId(existing.id);
          setLastSavedAt(existing.createdAt || null);
          setMode(existing.mode);
          setFormula(existing.metabolicProfile.formula);
          setFallbackPlanWeightKg(
            typeof existing.metabolicProfile.weightKg === 'number' &&
              existing.metabolicProfile.weightKg > 0
              ? existing.metabolicProfile.weightKg
              : null
          );
          const loadedBaseBlocks =
            existing.metabolicProfile.factorialBlocks?.off &&
            existing.metabolicProfile.factorialBlocks.off.length > 0
              ? existing.metabolicProfile.factorialBlocks.off.map((b) => ({ ...b }))
              : DEFAULT_OFF_BLOCKS.map((b) => ({ ...b }));
          setBaseBlocks(loadedBaseBlocks);

          const loadedExtraSports: Record<string, PersistedExtraSportActivity[]> = {};
          if (existing.metabolicProfile.weeklyExtraSports) {
            for (const [k, list] of Object.entries(existing.metabolicProfile.weeklyExtraSports)) {
              if (Array.isArray(list) && list.length > 0) {
                loadedExtraSports[k] = list.map((item) => ({ ...item }));
              }
            }
          }
          setWeeklyExtraSports(loadedExtraSports);

          const loadedOverrides: Record<string, number> = {};
          if (existing.metabolicProfile.calendarDurationOverrides) {
            for (const [k, h] of Object.entries(existing.metabolicProfile.calendarDurationOverrides)) {
              if (typeof h === 'number' && Number.isFinite(h) && h >= 0) {
                loadedOverrides[k] = h;
              }
            }
          }
          setCalendarDurationOverrides(loadedOverrides);

          const loadedSuggestion = computeSmartCyclingSuggestion({
            client,
            goal: existing.targets.goal,
            manualTrainingDaysPerWeek: 3,
            weeklyExtraSports: loadedExtraSports,
            calendarDurationOverrides: loadedOverrides,
          });
          const savedTrainingDays =
            typeof existing.metabolicProfile.trainingDaysPerWeek === 'number' &&
            existing.metabolicProfile.trainingDaysPerWeek >= 1 &&
            existing.metabolicProfile.trainingDaysPerWeek <= 6
              ? Math.round(existing.metabolicProfile.trainingDaysPerWeek)
              : null;
          const resolvedOnDays = loadedSuggestion.detectedOnDays ?? savedTrainingDays ?? 3;
          setTrainingDaysPerWeek(resolvedOnDays);
          if (
            savedTrainingDays !== null &&
            loadedSuggestion.detectedOnDays !== null &&
            savedTrainingDays !== loadedSuggestion.detectedOnDays
          ) {
            setManualTrainingDaysOverride(true);
            setTrainingDaysPerWeek(savedTrainingDays);
          }

          setGoal(existing.targets.goal);
          setCyclingEnabled(existing.targets.cyclingEnabled);

          const avgKcal = existing.targets.cyclingEnabled
            ? Math.round(
                (existing.targets.dayOn.kcal * resolvedOnDays +
                  existing.targets.dayOff.kcal * (7 - resolvedOnDays)) /
                  7
              )
            : existing.targets.dayOn.kcal;
          const baseTdeeForPlan =
            existing.metabolicProfile.tdeeWeeklyAvg > 0
              ? existing.metabolicProfile.tdeeWeeklyAvg
              : avgKcal;
          const loadedDeltaPct =
            baseTdeeForPlan > 0
              ? Math.max(
                  -25,
                  Math.min(20, Math.round(((avgKcal - baseTdeeForPlan) / baseTdeeForPlan) * 100))
                )
              : GOAL_PRESETS[existing.targets.goal].kcalDeltaPct;
          setCalorieDeltaPct(loadedDeltaPct);
          const safeAvgForPct = Math.max(800, avgKcal);
          setProteinPct(
            clampInt(
              ((existing.targets.dayOn.p * 4) / safeAvgForPct) * 100,
              5,
              60
            )
          );
          setFatPct(
            clampInt(
              ((existing.targets.dayOn.f * 9) / safeAvgForPct) * 100,
              10,
              60
            )
          );
          setFiberG(
            clampInt(
              typeof existing.targets.dayOn.fiber === 'number' &&
                Number.isFinite(existing.targets.dayOn.fiber)
                ? existing.targets.dayOn.fiber
                : computeRecommendedFiberG(existing.targets.goal, avgKcal),
              FIBER_MIN_G,
              FIBER_MAX_G
            )
          );
          setOnBonusKcal(
            existing.targets.cyclingEnabled
              ? Math.max(0, Math.round((existing.targets.dayOn.kcal - avgKcal) / 10) * 10)
              : 0
          );
          const resolvedMeals =
            existing.mealsTemplate && existing.mealsTemplate.length > 0
              ? existing.mealsTemplate
              : createDefaultMealsTemplate(existing.targets.dayOn);
          setMealsTemplate(resolvedMeals);
          setExpandedMealId(resolvedMeals[0]?.id ?? null);
        } else {
          setActivePlanId(undefined);
          setLastSavedAt(null);
          const initSuggestion = computeSmartCyclingSuggestion({
            client,
            goal: 'hypertrophy',
            manualTrainingDaysPerWeek: 3,
          });
          const initOnDays = initSuggestion.detectedOnDays ?? 3;
          setTrainingDaysPerWeek(initOnDays);

          setFallbackPlanWeightKg(null);
          const initW = Math.min(200, Math.max(20, round1(bodySummary.weightKg ?? 72)));
          const initFfm = bodySummary.ffmKg
            ? Math.min(initW, Math.max(15, round1(bodySummary.ffmKg)))
            : undefined;
          const initFormula: BmrFormulaOption = initFfm ? 'Katch-McArdle' : 'Mifflin-St Jeor';
          setFormula(initFormula);
          const initBaseBlocks = DEFAULT_OFF_BLOCKS.map((b) => ({ ...b }));
          setBaseBlocks(initBaseBlocks);
          setWeeklyExtraSports({});
          setCalendarDurationOverrides({});
          const { metabolicProfile: initMetab } = computeDynamicWeeklyMetabolicProfile({
            client,
            formula: initFormula,
            weightKg: initW,
            ffmKg: initFfm,
            heightCm: bodySummary.heightCm ?? 175,
            age: bodySummary.age ?? 30,
            sex: bodySummary.sex,
            baseBlocks: initBaseBlocks,
            weeklyExtraSports: {},
            calendarDurationOverrides: {},
            trainingDaysPerWeek: initOnDays,
          });
          const preset = GOAL_PRESETS.hypertrophy;
          const initWeeklyKcal = Math.max(
            800,
            Math.round(initMetab.tdeeWeeklyAvg * (1 + preset.kcalDeltaPct / 100))
          );
          const initBounds = computePresetMacroBounds('hypertrophy', initW, initWeeklyKcal);
          const initPPct = clampInt(
            ((initW * preset.defaultProteinPerKg * 4) / initWeeklyKcal) * 100,
            initBounds.protein.minPct,
            initBounds.protein.maxPct
          );
          const initFPct = clampInt(
            ((initW * preset.defaultFatPerKg * 9) / initWeeklyKcal) * 100,
            initBounds.fat.minPct,
            initBounds.fat.maxPct
          );
          const initP = Math.round((initWeeklyKcal * (initPPct / 100)) / 4);
          const initF = Math.round((initWeeklyKcal * (initFPct / 100)) / 9);
          const initFiber = clampInt(
            computeRecommendedFiberG('hypertrophy', initWeeklyKcal),
            FIBER_MIN_G,
            FIBER_MAX_G
          );
          const initBonus = initSuggestion.suggestedOnDeltaKcal;
          setGoal('hypertrophy');
          setCalorieDeltaPct(preset.kcalDeltaPct);
          setProteinPct(initPPct);
          setFatPct(initFPct);
          setFiberG(initFiber);
          setCyclingEnabled(preset.defaultCyclingEnabled);
          setOnBonusKcal(initBonus);
          const initTargets = computeMacroTargetsFromKcal({
            weeklyAvgKcal: initWeeklyKcal,
            proteinG: initP,
            fatG: initF,
            fiberG: initFiber,
            cyclingEnabled: preset.defaultCyclingEnabled,
            onBonusKcal: initBonus,
            trainingDaysPerWeek: initOnDays,
          });
          setMealsTemplate(createDefaultMealsTemplate(initTargets.dayOn));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingPlan(false);
      });

    return () => {
      cancelled = true;
    };
  }, [client.id, bodySummary.weightKg, bodySummary.ffmKg, bodySummary.heightCm, bodySummary.age, bodySummary.sex]);

  // Load check-in diary history when entering Tab 4
  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const logs = await getStoricoDiario(client.id, 30);
      setDiaryHistory(logs);
      setHistoryLoadedOnce(true);
    } finally {
      setHistoryLoading(false);
    }
  }, [client.id]);

  useEffect(() => {
    if (activeTab === 'checkin' && !historyLoadedOnce) {
      void loadHistory();
    }
  }, [activeTab, historyLoadedOnce, loadHistory]);

  // Derived dynamic weekly metabolic profile (Base OFF Day + Calendar + Extra Sports across Lun–Dom)
  const { metabolicProfile, weeklySchedule } = useMemo(
    () =>
      computeDynamicWeeklyMetabolicProfile({
        client,
        formula,
        weightKg,
        ffmKg,
        heightCm: bodySummary.heightCm ?? 175,
        age: bodySummary.age ?? 30,
        sex: bodySummary.sex,
        baseBlocks,
        weeklyExtraSports,
        calendarDurationOverrides,
        trainingDaysPerWeek,
      }),
    [
      client,
      formula,
      weightKg,
      ffmKg,
      bodySummary.heightCm,
      bodySummary.age,
      bodySummary.sex,
      baseBlocks,
      weeklyExtraSports,
      calendarDurationOverrides,
      trainingDaysPerWeek,
    ]
  );

  const baseHoursTotal = weeklySchedule.baseTotalHours;
  const isBaseValid24 = weeklySchedule.isBaseValid24;
  const isFactorialValid = isBaseValid24;
  const resolvedBaseBlocks = weeklySchedule.resolvedBaseBlocks;
  const selectedDay = weeklySchedule.days[selectedWeekdayIndex] ?? weeklySchedule.days[0];

  const activeCatalogDataset = useMemo(() => {
    if (catalogPickerDomain === 'daily') {
      return {
        all: ALL_DAILY_PAR_ITEMS,
        faoCount: FAO_LARN_DAILY_ACTIVITIES.length,
        compendiumCount: COMPENDIUM_2024_DAILY_ACTIVITIES.length,
        faoCategories: FAO_LARN_DAILY_CATEGORIES,
        compendiumCategories: COMPENDIUM_2024_DAILY_CATEGORIES,
      };
    }
    if (catalogPickerDomain === 'sport') {
      return {
        all: ALL_SPORTS_PAR_ITEMS,
        faoCount: FAO_LARN_SPORTS.length,
        compendiumCount: COMPENDIUM_2024_SPORTS.length,
        faoCategories: FAO_LARN_SPORTS_CATEGORIES,
        compendiumCategories: COMPENDIUM_2024_SPORTS_CATEGORIES,
      };
    }
    return {
      all: ALL_OCCUPATIONAL_PAR_ITEMS,
      faoCount: FAO_LARN_OCCUPATIONS.length,
      compendiumCount: COMPENDIUM_2024_OCCUPATIONS.length,
      faoCategories: [] as string[],
      compendiumCategories: [] as string[],
    };
  }, [catalogPickerDomain]);

  const supportsCategoryFilter =
    catalogPickerDomain === 'daily' || catalogPickerDomain === 'sport';

  const availableCatalogCategories = useMemo(() => {
    if (!supportsCategoryFilter) return [];
    if (occupationSourceFilter === 'fao_larn') return activeCatalogDataset.faoCategories;
    if (occupationSourceFilter === 'compendium_2024') {
      return activeCatalogDataset.compendiumCategories;
    }
    return [...activeCatalogDataset.faoCategories, ...activeCatalogDataset.compendiumCategories];
  }, [supportsCategoryFilter, occupationSourceFilter, activeCatalogDataset]);

  useEffect(() => {
    if (
      occupationCategoryFilter !== 'Tutte' &&
      !availableCatalogCategories.includes(occupationCategoryFilter)
    ) {
      setOccupationCategoryFilter('Tutte');
    }
  }, [availableCatalogCategories, occupationCategoryFilter]);

  const filteredOccupationalEntries = useMemo(() => {
    const q = occupationSearch.trim().toLowerCase();
    return activeCatalogDataset.all
      .filter((item) => {
        if (occupationSourceFilter !== 'all' && item.source !== occupationSourceFilter) {
          return false;
        }
        if (
          supportsCategoryFilter &&
          occupationCategoryFilter !== 'Tutte' &&
          item.category !== occupationCategoryFilter
        ) {
          return false;
        }
        if (!q) return true;
        return (
          item.label.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          (item.compendiumCode ? item.compendiumCode.toLowerCase().includes(q) : false)
        );
      })
      .sort((a, b) => a.label.localeCompare(b.label, 'it', { sensitivity: 'base' }))
      .map((item) => ({
        item,
        resolved: resolveOccupationPar(item, {
          sex: bodySummary.sex,
          weightKg,
          bmr24h: metabolicProfile.bmr,
        }),
      }));
  }, [
    activeCatalogDataset,
    supportsCategoryFilter,
    occupationSearch,
    occupationSourceFilter,
    occupationCategoryFilter,
    bodySummary.sex,
    weightKg,
    metabolicProfile.bmr,
  ]);

  const catalogSourceOptions = useMemo(
    () => [
      {
        value: 'all' as const,
        label: `Tutte le fonti (${activeCatalogDataset.all.length})`,
      },
      {
        value: 'fao_larn' as const,
        label: `PAR Certificato FAO/LARN (${activeCatalogDataset.faoCount})`,
      },
      {
        value: 'compendium_2024' as const,
        label: `Compendium 2024 — MET (${activeCatalogDataset.compendiumCount})`,
      },
    ],
    [activeCatalogDataset]
  );

  const catalogCategoryOptions = useMemo(
    () => [
      { value: 'Tutte', label: 'Tutte le categorie / sezioni' },
      ...availableCatalogCategories.map((cat) => ({ value: cat, label: cat })),
    ],
    [availableCatalogCategories]
  );

  const activePreset = GOAL_PRESETS[goal];
  const [presetMinDeltaPct, presetMaxDeltaPct] = activePreset.kcalRangePct;

  // Derived weekly caloric target: strictly constrained to the active Preset's % range and linked to TDEE
  const clampedCalorieDeltaPct = Math.max(
    presetMinDeltaPct,
    Math.min(presetMaxDeltaPct, Math.round(calorieDeltaPct))
  );
  const weeklyAvgKcal = useMemo(
    () =>
      Math.max(
        800,
        Math.round(metabolicProfile.tdeeWeeklyAvg * (1 + clampedCalorieDeltaPct / 100))
      ),
    [metabolicProfile.tdeeWeeklyAvg, clampedCalorieDeltaPct]
  );

  // Derived macro targets (exact weekly caloric parity + hard bounds per active Preset)
  const proteinDenominatorKg = useMemo(() => {
    if (proteinBasis === 'ffm' && typeof ffmKg === 'number' && ffmKg > 20) {
      return ffmKg;
    }
    return Math.max(30, weightKg || 70);
  }, [proteinBasis, ffmKg, weightKg]);

  const fatDenominatorKg = Math.max(30, weightKg || 70);
  const safeBodyWeightKg = Math.max(30, weightKg || 70);

  const macroBounds = useMemo(
    () => computePresetMacroBounds(goal, safeBodyWeightKg, weeklyAvgKcal),
    [goal, safeBodyWeightKg, weeklyAvgKcal]
  );

  const effectiveProteinPct = clampInt(
    proteinPct,
    macroBounds.protein.minPct,
    macroBounds.protein.maxPct
  );
  const effectiveFatPct = clampInt(
    fatPct,
    macroBounds.fat.minPct,
    macroBounds.fat.maxPct
  );
  const effectiveProteinG = Math.round((weeklyAvgKcal * (effectiveProteinPct / 100)) / 4);
  const effectiveFatG = Math.round((weeklyAvgKcal * (effectiveFatPct / 100)) / 9);
  const effectiveFiberG = clampInt(fiberG, FIBER_MIN_G, FIBER_MAX_G);

  // Keep state values strictly synchronized within integer % bounds (P/F) and 25–45 g/die (Fiber)
  useEffect(() => {
    if (calorieDeltaPct !== clampedCalorieDeltaPct) {
      setCalorieDeltaPct(clampedCalorieDeltaPct);
    }
  }, [calorieDeltaPct, clampedCalorieDeltaPct]);

  useEffect(() => {
    if (proteinPct !== effectiveProteinPct) setProteinPct(effectiveProteinPct);
  }, [proteinPct, effectiveProteinPct]);

  useEffect(() => {
    if (fatPct !== effectiveFatPct) setFatPct(effectiveFatPct);
  }, [fatPct, effectiveFatPct]);

  useEffect(() => {
    if (fiberG !== effectiveFiberG) setFiberG(effectiveFiberG);
  }, [fiberG, effectiveFiberG]);

  // Intelligent ON/OFF carbohydrate cycling suggestion derived from weekly calendar + extra sports
  const cyclingSuggestion = useMemo(
    () =>
      computeSmartCyclingSuggestion({
        client,
        goal,
        manualTrainingDaysPerWeek: trainingDaysPerWeek,
        weeklyExtraSports,
        calendarDurationOverrides,
      }),
    [client, goal, trainingDaysPerWeek, weeklyExtraSports, calendarDurationOverrides]
  );

  // Automatically sync X ON / Y OFF with detected weekly ON days (calendar + extra sports) when not manually overridden
  useEffect(() => {
    if (
      !manualTrainingDaysOverride &&
      cyclingSuggestion.hasScheduledSessions &&
      cyclingSuggestion.detectedOnDays !== null
    ) {
      setTrainingDaysPerWeek(cyclingSuggestion.detectedOnDays);
    }
  }, [
    manualTrainingDaysOverride,
    cyclingSuggestion.hasScheduledSessions,
    cyclingSuggestion.detectedOnDays,
  ]);

  const macroComputation = useMemo(
    () =>
      computeMacroTargetsFromKcal({
        weeklyAvgKcal,
        proteinG: effectiveProteinG,
        fatG: effectiveFatG,
        fiberG: effectiveFiberG,
        cyclingEnabled,
        onBonusKcal,
        trainingDaysPerWeek,
      }),
    [
      weeklyAvgKcal,
      effectiveProteinG,
      effectiveFatG,
      effectiveFiberG,
      cyclingEnabled,
      onBonusKcal,
      trainingDaysPerWeek,
    ]
  );

  const dayOffCarbsPerKg = round2(macroComputation.dayOff.c / safeBodyWeightKg);
  const isDayOffCarbsTooLow =
    cyclingEnabled && (macroComputation.dayOff.c < 90 || dayOffCarbsPerKg < 1.5);

  const proteinPerKg = round2(effectiveProteinG / proteinDenominatorKg);
  const proteinPerKgBw = round2(effectiveProteinG / safeBodyWeightKg);
  const fatPerKg = round2(effectiveFatG / fatDenominatorKg);

  const avgCarbsG = Math.round(
    (macroComputation.dayOn.c * trainingDaysPerWeek +
      macroComputation.dayOff.c * (7 - trainingDaysPerWeek)) /
      7
  );
  const carbsPerKg = round2(avgCarbsG / safeBodyWeightKg);

  const proteinKcal = effectiveProteinG * 4;
  const fatKcal = effectiveFatG * 9;
  const avgCarbsKcal = avgCarbsG * 4;
  const pPct = effectiveProteinPct;
  const fPct = effectiveFatPct;
  const cPct = Math.max(0, 100 - pPct - fPct);

  const fiberKcal = Math.round(effectiveFiberG * 2);
  const fiberPer1000Kcal = round1((effectiveFiberG / Math.max(1, weeklyAvgKcal)) * 1000);
  const fiberPct = round1((fiberKcal / Math.max(1, weeklyAvgKcal)) * 100);

  // Meals template sum check vs Day ON target (including total daily fiber)
  const mealsSum = useMemo(() => {
    const p = mealsTemplate.reduce((a, m) => a + (m.p || 0), 0);
    const c = mealsTemplate.reduce((a, m) => a + (m.c || 0), 0);
    const f = mealsTemplate.reduce((a, m) => a + (m.f || 0), 0);
    const fiber = round1(
      mealsTemplate.reduce((a, m) => {
        const mealFiber =
          m.items && m.items.length > 0
            ? m.items.reduce((acc, it) => acc + (it.fiber || 0), 0)
            : m.fiber || 0;
        return a + mealFiber;
      }, 0)
    );
    const kcal = mealsTemplate.reduce((a, m) => {
      if (m.items && m.items.length > 0) {
        return a + m.items.reduce((acc, it) => acc + (it.kcal || mealMacrosToKcal(it.p, it.c, it.f)), 0);
      }
      return a + mealMacrosToKcal(m.p, m.c, m.f);
    }, 0);
    return { p, c, f, fiber, kcal: Math.round(kcal) };
  }, [mealsTemplate]);

  const rollingStats = useMemo(
    () => computeRollingWeightStats(diaryHistory),
    [diaryHistory]
  );

  // Handlers: Goal Preset selection (sets default % and clamps P/F/Fiber into new category bounds)
  const handleSelectGoalPreset = (nextGoal: NutritionGoal) => {
    setGoal(nextGoal);
    const preset = GOAL_PRESETS[nextGoal];
    const [minPct, maxPct] = preset.kcalRangePct;
    const nextDeltaPct = Math.max(minPct, Math.min(maxPct, preset.kcalDeltaPct));
    const nextKcal = Math.max(
      800,
      Math.round(metabolicProfile.tdeeWeeklyAvg * (1 + nextDeltaPct / 100))
    );
    const nextBounds = computePresetMacroBounds(nextGoal, safeBodyWeightKg, nextKcal);
    const nextPPct = clampInt(
      ((safeBodyWeightKg * preset.defaultProteinPerKg * 4) / nextKcal) * 100,
      nextBounds.protein.minPct,
      nextBounds.protein.maxPct
    );
    const nextFPct = clampInt(
      ((fatDenominatorKg * preset.defaultFatPerKg * 9) / nextKcal) * 100,
      nextBounds.fat.minPct,
      nextBounds.fat.maxPct
    );
    const nextP = Math.round((nextKcal * (nextPPct / 100)) / 4);
    const nextF = Math.round((nextKcal * (nextFPct / 100)) / 9);
    const nextFiber = clampInt(
      computeRecommendedFiberG(nextGoal, nextKcal),
      FIBER_MIN_G,
      FIBER_MAX_G
    );
    const nextSuggestion = computeSmartCyclingSuggestion({
      client,
      goal: nextGoal,
      manualTrainingDaysPerWeek: trainingDaysPerWeek,
      weeklyExtraSports,
      calendarDurationOverrides,
    });
    const nextOnDays =
      !manualTrainingDaysOverride &&
      nextSuggestion.hasScheduledSessions &&
      nextSuggestion.detectedOnDays !== null
        ? nextSuggestion.detectedOnDays
        : trainingDaysPerWeek;
    const nextBonus = nextSuggestion.suggestedOnDeltaKcal;

    if (
      !manualTrainingDaysOverride &&
      nextSuggestion.hasScheduledSessions &&
      nextSuggestion.detectedOnDays !== null
    ) {
      setTrainingDaysPerWeek(nextSuggestion.detectedOnDays);
    }
    setCalorieDeltaPct(nextDeltaPct);
    setProteinPct(nextPPct);
    setFatPct(nextFPct);
    setFiberG(nextFiber);
    setCyclingEnabled(preset.defaultCyclingEnabled);
    setOnBonusKcal(nextBonus);

    const nextMacros = computeMacroTargetsFromKcal({
      weeklyAvgKcal: nextKcal,
      proteinG: nextP,
      fatG: nextF,
      fiberG: nextFiber,
      cyclingEnabled: preset.defaultCyclingEnabled,
      onBonusKcal: nextBonus,
      trainingDaysPerWeek: nextOnDays,
    });
    setMealsTemplate((prev) => distributeMacrosAcrossMeals(prev, nextMacros.dayOn));
  };

  const handleManualSelectTrainingDays = (days: number) => {
    const clamped = Math.max(1, Math.min(6, Math.round(days)));
    setManualTrainingDaysOverride(true);
    setTrainingDaysPerWeek(clamped);
  };

  const handleToggleCycling = () => {
    setCyclingEnabled((prev) => {
      const next = !prev;
      if (next) {
        if (
          !manualTrainingDaysOverride &&
          cyclingSuggestion.hasScheduledSessions &&
          cyclingSuggestion.detectedOnDays !== null
        ) {
          setTrainingDaysPerWeek(cyclingSuggestion.detectedOnDays);
        }
        if (onBonusKcal <= 0) {
          setOnBonusKcal(cyclingSuggestion.suggestedOnDeltaKcal);
        }
      }
      return next;
    });
  };

  // Handlers: Dynamic 24h Factorial Builder (Base Day OFF + Weekly Extra Sports + Calendar Overrides)
  const baseOccupationCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const block of baseBlocks) {
      if (block.occupationId) {
        map.set(block.occupationId, (map.get(block.occupationId) ?? 0) + 1);
      }
    }
    return map;
  }, [baseBlocks]);

  const selectedDayExtraSportCounts = useMemo(() => {
    const map = new Map<string, number>();
    const list = weeklyExtraSports[selectedDay.dayKey] ?? [];
    for (const item of list) {
      map.set(item.occupationId, (map.get(item.occupationId) ?? 0) + 1);
    }
    return map;
  }, [weeklyExtraSports, selectedDay.dayKey]);

  const handleUpdateBaseBlockHours = (idx: number, nextHours: number) => {
    const clean = Math.max(0, Math.min(24, round1(Number.isFinite(nextHours) ? nextHours : 0)));
    setBaseBlocks((prev) =>
      prev.map((b, i) => (i === idx ? { ...b, hours: clean } : b))
    );
  };

  const handleAddBaseCatalogActivity = (
    item: OccupationalCatalogItem,
    domain: 'daily' | 'work'
  ) => {
    const resolved = resolveOccupationPar(item, {
      sex: bodySummary.sex,
      weightKg,
      bmr24h: metabolicProfile.bmr,
    });
    setBaseBlocks((prev) => {
      const remaining = round1(24 - sumBlockHours(prev));
      const isSleepActivity =
        item.id === 'daily_fao_sonno' || item.id === 'daily_comp_07030';
      const defaultHours =
        domain === 'daily'
          ? isSleepActivity
            ? remaining >= 1
              ? Math.min(8, remaining)
              : 8.0
            : remaining === 0.5
            ? 0.5
            : 1.0
          : remaining >= 0.5
          ? Math.min(8, remaining)
          : 1.0;
      return [
        ...prev,
        {
          id: `${item.id}_${Date.now().toString(36)}`,
          label: item.label,
          par: resolved.displayPar,
          hours: defaultHours,
          occupationId: item.id,
          category: item.category,
          source: item.source,
        },
      ];
    });
  };

  const handleRemoveBaseBlock = (idx: number) => {
    setBaseBlocks((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  };

  const handleAddExtraSportToDay = (dayKey: string, item: OccupationalCatalogItem) => {
    const newEntry: PersistedExtraSportActivity = {
      id: `extra_${dayKey}_${item.id}_${Date.now().toString(36)}`,
      occupationId: item.id,
      label: item.label,
      hours: 1.0,
      category: item.category,
      source: item.source,
    };
    setWeeklyExtraSports((prev) => ({
      ...prev,
      [dayKey]: [...(prev[dayKey] ?? []), newEntry],
    }));
  };

  const handleUpdateExtraSportHours = (dayKey: string, extraId: string, nextHours: number) => {
    const clean = Math.max(0.5, Math.min(12, round1(Number.isFinite(nextHours) ? nextHours : 0.5)));
    setWeeklyExtraSports((prev) => ({
      ...prev,
      [dayKey]: (prev[dayKey] ?? []).map((entry) =>
        entry.id === extraId ? { ...entry, hours: clean } : entry
      ),
    }));
  };

  const handleRemoveExtraSport = (dayKey: string, extraId: string) => {
    setWeeklyExtraSports((prev) => {
      const nextList = (prev[dayKey] ?? []).filter((entry) => entry.id !== extraId);
      if (nextList.length === 0) {
        const copy = { ...prev };
        delete copy[dayKey];
        return copy;
      }
      return {
        ...prev,
        [dayKey]: nextList,
      };
    });
  };

  const handleUpdateCalendarSportHours = (entryKey: string, nextHours: number) => {
    const clean = Math.max(0, Math.min(12, round1(Number.isFinite(nextHours) ? nextHours : 0)));
    setCalendarDurationOverrides((prev) => ({
      ...prev,
      [entryKey]: clean,
    }));
  };

  const handleResetCalendarSportHours = (entryKey: string) => {
    setCalendarDurationOverrides((prev) => {
      if (!(entryKey in prev)) return prev;
      const copy = { ...prev };
      delete copy[entryKey];
      return copy;
    });
  };

  // Handlers: Meals template editing
  const handleAddMeal = () => {
    const nextId = `m_${Date.now().toString(36)}`;
    setMealsTemplate((prev) => [
      ...prev,
      { id: nextId, name: `Pasto ${prev.length + 1}`, p: 25, c: 40, f: 10, items: [] },
    ]);
  };

  const handleUpdateMealField = (
    mealId: string,
    field: 'name' | 'p' | 'c' | 'f',
    value: string | number
  ) => {
    setMealsTemplate((prev) =>
      prev.map((m) => {
        if (m.id !== mealId) return m;
        if (field === 'name') return { ...m, name: String(value) };
        const num = Math.max(0, Math.round(Number(value) || 0));
        return { ...m, [field]: num };
      })
    );
  };

  const handleDeleteMeal = (mealId: string) => {
    setMealsTemplate((prev) => (prev.length <= 1 ? prev : prev.filter((m) => m.id !== mealId)));
  };

  const handleSelectFoodFromCatalog = (mealId: string, food: SharedCatalogFood) => {
    const prevDraft = newItemDraftByMeal[mealId] ?? EMPTY_FOOD_DRAFT;
    const parsedGrams = parseFloat(prevDraft.grams.replace(',', '.'));
    const grams = Number.isFinite(parsedGrams) && parsedGrams > 0 ? parsedGrams : 100;
    const per100g = {
      kcal: food.kcal,
      p: food.p,
      c: food.c,
      f: food.f,
      fiber: food.fiber,
    };
    const scaled = scaleFromPer100g(per100g, grams);

    setNewItemDraftByMeal((prev) => ({
      ...prev,
      [mealId]: {
        ...prevDraft,
        name: food.name,
        grams: String(grams),
        kcal: String(scaled.kcal),
        p: String(scaled.p),
        c: String(scaled.c),
        fiber: String(scaled.fiber),
        f: String(scaled.f),
        per100g,
      },
    }));
    setFoodSearchByMeal((prev) => ({ ...prev, [mealId]: food.name }));
    setOpenFoodDropdownMealId(null);
  };

  const handleChangeDraftGrams = (mealId: string, rawGrams: string) => {
    const prevDraft = newItemDraftByMeal[mealId] ?? EMPTY_FOOD_DRAFT;
    const parsedGrams = parseFloat(rawGrams.replace(',', '.'));

    if (prevDraft.per100g && Number.isFinite(parsedGrams) && parsedGrams >= 0) {
      const scaled = scaleFromPer100g(prevDraft.per100g, parsedGrams);
      setNewItemDraftByMeal((prev) => ({
        ...prev,
        [mealId]: {
          ...prevDraft,
          grams: rawGrams,
          kcal: String(scaled.kcal),
          p: String(scaled.p),
          c: String(scaled.c),
          fiber: String(scaled.fiber),
          f: String(scaled.f),
        },
      }));
      return;
    }

    setNewItemDraftByMeal((prev) => ({
      ...prev,
      [mealId]: { ...prevDraft, grams: rawGrams },
    }));
  };

  const handleAddFoodItemToMeal = (mealId: string) => {
    const draft = newItemDraftByMeal[mealId];
    if (!draft || !draft.name.trim()) return;
    const grams = Math.max(1, Math.round(parseFloat(draft.grams.replace(',', '.')) || 100));

    // Resolve per100g either from selected catalog item or exact name lookup in catalog
    const matchedCatalog =
      !draft.per100g
        ? foodCatalog.find(
            (item) => item.name.trim().toLowerCase() === draft.name.trim().toLowerCase()
          )
        : undefined;

    const resolvedPer100g =
      draft.per100g ??
      (matchedCatalog
        ? {
            kcal: matchedCatalog.kcal,
            p: matchedCatalog.p,
            c: matchedCatalog.c,
            f: matchedCatalog.f,
            fiber: matchedCatalog.fiber,
          }
        : undefined);

    let kcal = 0;
    let p = 0;
    let c = 0;
    let f = 0;
    let fiber = 0;

    if (resolvedPer100g) {
      const scaled = scaleFromPer100g(resolvedPer100g, grams);
      kcal = scaled.kcal;
      p = scaled.p;
      c = scaled.c;
      f = scaled.f;
      fiber = scaled.fiber;
    } else {
      p = Math.max(0, round1(parseFloat(draft.p.replace(',', '.')) || 0));
      c = Math.max(0, round1(parseFloat(draft.c.replace(',', '.')) || 0));
      f = Math.max(0, round1(parseFloat(draft.f.replace(',', '.')) || 0));
      fiber = Math.max(0, round1(parseFloat(draft.fiber.replace(',', '.')) || 0));
      const parsedKcal = parseFloat(draft.kcal.replace(',', '.'));
      kcal =
        Number.isFinite(parsedKcal) && parsedKcal > 0
          ? Math.round(parsedKcal)
          : mealMacrosToKcal(p, c, f);
    }

    const per100g = resolvedPer100g ?? {
      kcal: round1((kcal / grams) * 100),
      p: round2((p / grams) * 100),
      c: round2((c / grams) * 100),
      f: round2((f / grams) * 100),
      fiber: round2((fiber / grams) * 100),
    };

    const newItem: MealFoodItem = {
      name: draft.name.trim(),
      grams,
      kcal,
      p,
      c,
      f,
      fiber,
      per100g,
      ...(draft.equivName.trim()
        ? {
            equivalents: [
              {
                name: draft.equivName.trim(),
                grams: Math.max(1, Math.round(Number(draft.equivGrams) || grams)),
              },
            ],
          }
        : {}),
    };

    setMealsTemplate((prev) =>
      prev.map((m) =>
        m.id === mealId ? syncMealTotalsFromItems(m, [...(m.items || []), newItem]) : m
      )
    );
    setNewItemDraftByMeal((prev) => ({
      ...prev,
      [mealId]: { ...EMPTY_FOOD_DRAFT },
    }));
    setFoodSearchByMeal((prev) => ({ ...prev, [mealId]: '' }));
    setOpenFoodDropdownMealId(null);
  };

  const handleUpdateAddedItemGrams = (mealId: string, itemIndex: number, rawGrams: string) => {
    const parsed = parseFloat(rawGrams.replace(',', '.'));
    const nextGrams = Number.isFinite(parsed) && parsed >= 0 ? Math.min(3000, parsed) : 0;

    setMealsTemplate((prev) =>
      prev.map((m) => {
        if (m.id !== mealId) return m;
        const nextItems = m.items.map((item, idx) => {
          if (idx !== itemIndex) return item;
          const baseGrams = item.grams > 0 ? item.grams : 100;
          const per100g = item.per100g ?? {
            kcal: round1((item.kcal / baseGrams) * 100),
            p: round2((item.p / baseGrams) * 100),
            c: round2((item.c / baseGrams) * 100),
            f: round2((item.f / baseGrams) * 100),
            fiber: round2(((item.fiber ?? 0) / baseGrams) * 100),
          };
          const scaled = scaleFromPer100g(per100g, nextGrams);
          return {
            ...item,
            grams: nextGrams,
            kcal: scaled.kcal,
            p: scaled.p,
            c: scaled.c,
            f: scaled.f,
            fiber: scaled.fiber,
            per100g,
          };
        });
        return syncMealTotalsFromItems(m, nextItems);
      })
    );
  };

  const handleRemoveFoodItemFromMeal = (mealId: string, itemIndex: number) => {
    setMealsTemplate((prev) =>
      prev.map((m) => {
        if (m.id !== mealId) return m;
        const nextItems = m.items.filter((_, idx) => idx !== itemIndex);
        if (nextItems.length === 0) {
          return { ...m, items: [], fiber: 0 };
        }
        return syncMealTotalsFromItems(m, nextItems);
      })
    );
  };

  // Build current NutritionPlan object strictly adhering to `types/nutrition.ts`
  const buildPlanPayload = useCallback((): NutritionPlan => {
    return {
      ...(activePlanId ? { id: activePlanId } : {}),
      isActive: true,
      createdAt: new Date().toISOString(),
      mode,
      metabolicProfile,
      targets: {
        goal,
        cyclingEnabled,
        dayOn: macroComputation.dayOn,
        dayOff: macroComputation.dayOff,
      },
      mealsTemplate,
    };
  }, [
    activePlanId,
    mode,
    metabolicProfile,
    goal,
    cyclingEnabled,
    macroComputation.dayOn,
    macroComputation.dayOff,
    mealsTemplate,
  ]);

  // Save plan to Firestore (`clients/{kvcId}/nutrition_plans/{planId}`)
  const handleSavePlan = async (overridePlan?: NutritionPlan) => {
    if (!isFactorialValid && !overridePlan) {
      setSaveFeedback({
        type: 'error',
        message: 'La somma delle ore nella Giornata Base (OFF) del Fattoriale 24h deve essere esattamente 24.0 h prima di salvare.',
      });
      setActiveTab('metabolism');
      setFactorialExpanded(true);
      return;
    }

    setSavingPlan(true);
    setSaveFeedback(null);
    try {
      const payload = overridePlan ?? buildPlanPayload();
      const saved = await salvaPianoNutrizionale(client.id, payload);
      setActivePlanId(saved.id);
      setLastSavedAt(saved.createdAt);
      setSaveFeedback({
        type: 'success',
        message: `Piano nutrizionale salvato e attivo per ${client.firstName}.`,
      });
      onPlanSaved?.(saved);
    } catch (err) {
      console.error('[OperatorNutritionSection] Errore salvataggio piano:', err);
      setSaveFeedback({
        type: 'error',
        message: 'Impossibile salvare su Firestore in questo momento. Riprova tra poco.',
      });
    } finally {
      setSavingPlan(false);
    }
  };

  // Quick recalibration from Tab 4
  const handleQuickRecalibrate = async (deltaKcal: number, saveImmediately: boolean) => {
    const currentPlan = buildPlanPayload();
    const recalibrated = recalibratePlanTargets(currentPlan, deltaKcal);
    const nextAvg = recalibrated.targets.cyclingEnabled
      ? Math.round(
          (recalibrated.targets.dayOn.kcal * trainingDaysPerWeek +
            recalibrated.targets.dayOff.kcal * (7 - trainingDaysPerWeek)) /
            7
        )
      : recalibrated.targets.dayOn.kcal;

    const nextPct =
      metabolicProfile.tdeeWeeklyAvg > 0
        ? Math.max(
            -25,
            Math.min(
              20,
              Math.round(
                ((nextAvg - metabolicProfile.tdeeWeeklyAvg) / metabolicProfile.tdeeWeeklyAvg) * 100
              )
            )
          )
        : 0;
    setCalorieDeltaPct(nextPct);
    setMealsTemplate(recalibrated.mealsTemplate);

    if (saveImmediately) {
      await handleSavePlan(recalibrated);
    } else {
      setSaveFeedback({
        type: 'success',
        message: `Ricalibrazione ${deltaKcal > 0 ? '+' : ''}${deltaKcal} kcal applicata (nuova media ${nextAvg} kcal). Premi "Salva Piano" per confermare.`,
      });
    }
  };

  const tdeeDeltaPct = clampedCalorieDeltaPct;

  if (loadingPlan) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] p-6 text-center">
        <div className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-[#8E8E93]">
          <RefreshCw className="w-4 h-4 animate-spin text-emerald-600 dark:text-emerald-400" />
          <span>Caricamento piano nutrizionale...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 w-full min-w-0">
      {/* 4-Tab Segmented Control */}
      <SegmentedControl
        items={OPERATOR_TABS}
        value={activeTab}
        onChange={setActiveTab}
        accent={isKvoTheme && activeTab === 'metabolism' ? 'blue' : 'emerald'}
        ariaLabel="Sezioni Piano Nutrizionale Operatore"
      />

      {/* Feedback Banner */}
      {saveFeedback && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm ${
            saveFeedback.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-800 dark:text-rose-300'
          }`}
        >
          {saveFeedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span className="min-w-0 flex-1">{saveFeedback.message}</span>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 1: METABOLISMO & FATTORIALE 24H                                 */}
      {/* =================================================================== */}
      {activeTab === 'metabolism' && (
        <div className="space-y-4 kvo-valutazione-scope">
          {/* Auto-pulled Anthropometry Card (Weight & FFM automatically synced from Valutazione) */}
          <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Scale className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Dati antropometrici e BMR
                </h2>
              </div>
              {(bodySummary.weightDate || bodySummary.fullEvalDate) && (
                <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 tabular-nums">
                  Sincronizzato da Valutazione ·{' '}
                  {formatItalianDate(bodySummary.weightDate || bodySummary.fullEvalDate)}
                </span>
              )}
            </div>

            <div className="rounded-xl border border-slate-200/80 dark:border-[#2C2C2E] bg-slate-50/80 dark:bg-[#141416] px-3.5 py-2.5 flex flex-col justify-center">
              <span className="text-[11px] font-medium text-slate-500 dark:text-[#8E8E93]">
                Profilo anagrafico
              </span>
              <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 mt-0.5 tabular-nums">
                {bodySummary.sex === 'M' ? 'Uomo' : 'Donna'} · {bodySummary.age ?? 30} anni ·{' '}
                {bodySummary.heightCm ?? 175} cm · {weightKg.toFixed(1).replace('.', ',')} kg ·{' '}
                {typeof ffmKg === 'number' && ffmKg > 0
                  ? `FFM ${ffmKg.toFixed(1).replace('.', ',')} kg`
                  : 'FFM n/d'}
              </span>
            </div>

            {/* BMR Formula Cards */}
            <div className="space-y-2 pt-1">
              <span className="text-xs font-medium text-slate-600 dark:text-[#A1A1AA]">
                Formula Metabolismo Basale (BMR)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {FORMULA_OPTIONS.map((opt) => {
                  const meta = BMR_FORMULA_META[opt];
                  const active = formula === opt;
                  const missingFfmNotice = meta.requiresFfm && !ffmKg;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setFormula(opt)}
                      className={`text-left rounded-xl border p-3 transition-all cursor-pointer ${
                        active
                          ? 'border-emerald-500 bg-emerald-500/10 dark:bg-emerald-500/15 ring-1 ring-emerald-500/30'
                          : 'border-slate-200 dark:border-[#2C2C2E] bg-slate-50/70 dark:bg-[#141416] hover:border-slate-300 dark:hover:border-[#3A3A3E]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                          {meta.label}
                        </span>
                        {active && (
                          <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-[#8E8E93] mt-0.5">
                        {meta.equationHint}
                      </p>
                      {missingFfmNotice && (
                        <p className="text-[10px] text-amber-700 dark:text-amber-400 mt-1">
                          FFM non rilevata: viene usata una stima di default.
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 24h Dynamic Factorial Builder (Giornata Base OFF + Mappa Settimanale Calendario + Sport Extra) */}
          <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] overflow-hidden">
            {/* Clickable Accordion Header */}
            <button
              type="button"
              aria-expanded={factorialExpanded}
              onClick={() => setFactorialExpanded((v) => !v)}
              className="w-full flex flex-wrap items-center justify-between gap-2.5 p-4 text-left hover:bg-slate-50/80 dark:hover:bg-[#232326]/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Fattoriale 24 ore (Settimana Dinamica + Calendario)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-[#8E8E93]">
                    Giornata Base OFF (24.0 h) + sedute da Calendario e sport extra · LAF medio su 7 giorni
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 ml-auto">
                {!isBaseValid24 ? (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/45 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span>Incompleto: Base OFF {baseHoursTotal.toFixed(1)}h / 24h</span>
                  </span>
                ) : weeklySchedule.hasAnyShortfall ? (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/45 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span>
                      Tempo libero insufficiente ({weeklySchedule.shortfallDays.map((d) => d.shortLabel).join(', ')})
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      24h · {weeklySchedule.activeOnDaysCount} ON / {weeklySchedule.activeOffDaysCount} OFF
                    </span>
                  </span>
                )}
                <ChevronDown
                  className={`w-4 h-4 text-slate-500 dark:text-[#8E8E93] transition-transform duration-200 ${
                    factorialExpanded ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </button>

            {/* Always-interactive Giorni ON/sett (1–6) & Weekly Calendar Sync Strip */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="px-4 py-2.5 border-t border-slate-200/80 dark:border-[#2C2C2E] bg-slate-50/60 dark:bg-[#141416]/70 flex flex-wrap items-center justify-between gap-2"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-600 dark:text-[#A1A1AA]">
                  Giorni ON/sett:
                </span>
                <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-[#323236] bg-white dark:bg-[#1C1C1E] p-0.5">
                  {[1, 2, 3, 4, 5, 6].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleManualSelectTrainingDays(d);
                      }}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold tabular-nums cursor-pointer transition-colors ${
                        trainingDaysPerWeek === d
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'text-slate-600 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
                {manualTrainingDaysOverride &&
                  cyclingSuggestion.detectedOnDays !== null &&
                  cyclingSuggestion.detectedOnDays !== trainingDaysPerWeek && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setManualTrainingDaysOverride(false);
                        setTrainingDaysPerWeek(cyclingSuggestion.detectedOnDays!);
                      }}
                      className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      Riallinea a mappa ({cyclingSuggestion.detectedOnDays} ON)
                    </button>
                  )}
              </div>
              <span className="text-[11px] font-medium text-slate-500 dark:text-[#8E8E93] tabular-nums">
                Settimana:{' '}
                <strong className="text-slate-800 dark:text-slate-200">
                  {weeklySchedule.activeOnDaysCount} ON / {weeklySchedule.activeOffDaysCount} OFF
                </strong>
                {weeklySchedule.calendarSessionsCount > 0 || weeklySchedule.extraSportsCount > 0
                  ? ` (${weeklySchedule.calendarSessionsCount} calendario · ${weeklySchedule.extraSportsCount} extra)`
                  : ' (nessuno sport programmato)'}
              </span>
            </div>

            {factorialExpanded && (
              <div className="p-4 pt-3.5 border-t border-slate-200/80 dark:border-[#2C2C2E] space-y-5">
                {/* Active Profile Context Strip for Dynamic PAR */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-slate-50/80 dark:bg-[#141416] px-3.5 py-2.5 text-[11px] text-slate-600 dark:text-[#A1A1AA]">
                  <span className="font-medium">
                    Calibrazione PAR attiva:{' '}
                    <strong className="text-slate-900 dark:text-white">
                      {bodySummary.sex === 'M' ? 'Uomo' : 'Donna'}
                    </strong>
                    {' · '}
                    <strong className="text-slate-900 dark:text-white tabular-nums">
                      {weightKg.toFixed(1)} kg
                    </strong>
                    {' · '}
                    BMR{' '}
                    <strong className="text-slate-900 dark:text-white tabular-nums">
                      {metabolicProfile.bmr} kcal
                    </strong>
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-[#8E8E93]">
                    Indici PAR certificati FAO/LARN &amp; Compendium 2024 (sola lettura)
                  </span>
                </div>

                {/* =============================================================== */}
                {/* PART 1: MAPPA SETTIMANALE DINAMICA (LUN – DOM) + SPORT EXTRA    */}
                {/* =============================================================== */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <div className="min-w-0">
                        <h4 className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                          Mappa Settimanale Dinamica (Lunedì – Domenica)
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-[#8E8E93] tabular-nums">
                          Settimana {formatItalianDate(weeklySchedule.weekMondayIso)} –{' '}
                          {formatItalianDate(weeklySchedule.weekSundayIso)} · Seleziona un giorno per gestire sedute da calendario o sport extra
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      LAF medio 7 gg: {weeklySchedule.lafWeeklyAvg.toFixed(2)}
                    </span>
                  </div>

                  {/* Compact 7-Day Summary Rows (Lun – Dom) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5">
                    {weeklySchedule.days.map((day) => {
                      const isSelected = day.dayIndex === selectedDay.dayIndex;
                      const hasShortfall = day.leisureShortfallHours > 0;
                      const summaryText = day.isOnDay
                        ? `${day.shortLabel} · ON (${day.disciplinesSummary || 'Sport'}) · LAF ${day.displayLaf.toFixed(2)}`
                        : `${day.shortLabel} · OFF · LAF ${day.displayLaf.toFixed(2)}`;

                      return (
                        <button
                          key={day.dayKey}
                          type="button"
                          onClick={() => {
                            setSelectedWeekdayIndex(day.dayIndex);
                          }}
                          className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                            isSelected
                              ? day.isOnDay
                                ? 'border-emerald-500 bg-emerald-500/12 dark:bg-emerald-500/18 ring-1 ring-emerald-500/30'
                                : 'border-sky-500 bg-sky-500/10 dark:bg-sky-500/15 ring-1 ring-sky-500/30'
                              : 'border-slate-200 dark:border-[#2C2C2E] bg-slate-50/75 dark:bg-[#141416] hover:border-slate-300 dark:hover:border-[#3A3A3E]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                hasShortfall
                                  ? 'bg-amber-500'
                                  : day.isOnDay
                                  ? 'bg-emerald-500'
                                  : 'bg-sky-400 dark:bg-sky-500'
                              }`}
                            />
                            <span className="text-xs font-semibold text-slate-900 dark:text-white truncate tabular-nums">
                              {summaryText}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {day.calendarSports.length > 0 && (
                              <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                                Cal. {day.calendarSports.length}
                              </span>
                            )}
                            {day.extraSports.length > 0 && (
                              <span className="rounded-md border border-indigo-500/35 bg-indigo-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">
                                Extra {day.extraSports.length}
                              </span>
                            )}
                            {hasShortfall && (
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected Day Detail Card (Calendar Sessions + Extra Sports + Auto 24h Balance) */}
                  <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-slate-50/70 dark:bg-[#141416] p-3.5 sm:p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                          {selectedDay.fullLabel}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-[#8E8E93] tabular-nums">
                          ({formatItalianDate(selectedDay.dateIso)})
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide ${
                            selectedDay.isOnDay
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35'
                              : 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/35'
                          }`}
                        >
                          {selectedDay.isOnDay ? 'Giorno ON' : 'Giorno OFF'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-xs tabular-nums">
                        <span className="text-slate-500 dark:text-[#8E8E93]">
                          Totale:{' '}
                          <strong
                            className={
                              selectedDay.leisureShortfallHours > 0 || !isBaseValid24
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }
                          >
                            {selectedDay.totalHours.toFixed(1)}h
                          </strong>
                        </span>
                        <span className="text-slate-300 dark:text-[#3A3A3E]">|</span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          LAF {selectedDay.displayLaf.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    {/* Automatic 24.0 h Sedentary Deduction Status or Warning */}
                    {selectedDay.isOnDay && (
                      selectedDay.leisureShortfallHours > 0 ? (
                        <div className="flex items-start gap-2 rounded-xl border border-amber-500/45 bg-amber-500/12 px-3 py-2 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                          <span>
                            Le attività sportive di {selectedDay.fullLabel} ({selectedDay.totalSportHours.toFixed(1)} h) superano il tempo libero sedentario disponibile nella Giornata Base ({selectedDay.availableLeisureHours.toFixed(1)} h) di{' '}
                            <strong>+{selectedDay.leisureShortfallHours.toFixed(1)} h</strong>. Riduci la durata sportiva oppure aumenta il blocco sedentario / tempo libero nella Giornata Base.
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-3 py-1.5 text-[11px] text-emerald-800 dark:text-emerald-300 tabular-nums">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <span>
                            Bilanciamento automatico 24.0 h: −{selectedDay.leisureDeductedHours.toFixed(1)} h scalate dal tempo libero sedentario della Giornata Base.
                          </span>
                        </div>
                      )
                    )}

                    {/* Sport Activities List for Selected Weekday */}
                    {selectedDay.allSports.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-[#8E8E93] rounded-xl border border-dashed border-slate-300 dark:border-[#323236] bg-white/60 dark:bg-[#1C1C1E]/60 px-3.5 py-3">
                        Nessuna seduta programmata in calendario per {selectedDay.fullLabel}. Il giorno utilizza il profilo della Giornata Base (OFF). Aggiungi un&apos;attività sportiva extra qui sotto per convertirlo automaticamente in Giorno ON.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {selectedDay.allSports.map((sp) => {
                          const isCalendar = sp.origin === 'calendar';
                          const isOverridden =
                            isCalendar &&
                            sp.entryKey in calendarDurationOverrides &&
                            typeof sp.defaultCalendarHours === 'number' &&
                            Math.abs(sp.hours - sp.defaultCalendarHours) > 0.01;

                          return (
                            <div
                              key={`${selectedDay.dayKey}_${sp.origin}_${sp.entryKey}`}
                              className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] px-3.5 py-2.5"
                            >
                              <div className="sm:col-span-6 min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide shrink-0 ${
                                      isCalendar
                                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35'
                                        : 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/35'
                                    }`}
                                  >
                                    {isCalendar ? 'Da Calendario' : 'Extra'}
                                  </span>
                                  <p className="text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-white truncate">
                                    {isCalendar && sp.workoutTitle ? sp.workoutTitle : sp.label}
                                  </p>
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-500 dark:text-[#8E8E93]">
                                  {isCalendar && (
                                    <span className="font-medium text-slate-600 dark:text-slate-300 truncate max-w-full">
                                      {sp.label}
                                    </span>
                                  )}
                                  {sp.resolvedSource === 'compendium_2024' ? (
                                    <span className="tabular-nums">
                                      Compendium 2024
                                      {sp.compendiumCode ? ` (Cod. ${sp.compendiumCode})` : ''}
                                      {typeof sp.met === 'number'
                                        ? ` · ${sp.met} MET → ${sp.displayPar.toFixed(2)} PAR`
                                        : ''}
                                    </span>
                                  ) : (
                                    <span className="tabular-nums">
                                      PAR Certificato FAO/LARN
                                      {sp.rangeHint ? ` · Range ${sp.rangeHint}` : ''}
                                    </span>
                                  )}
                                  {sp.usedFallbackSingleSex && (
                                    <span className="text-amber-700 dark:text-amber-400 font-medium">
                                      Valore PAR unico di riferimento
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="sm:col-span-2 flex items-center gap-1.5">
                                <span className="text-[11px] font-medium text-slate-500 dark:text-[#8E8E93]">
                                  PAR
                                </span>
                                <span
                                  aria-label={`Indice PAR certificato ${sp.displayPar.toFixed(2)}`}
                                  className="inline-flex items-center justify-center min-w-[3.75rem] rounded-xl border border-slate-200 dark:border-[#2C2C2E] bg-slate-50 dark:bg-[#141416] px-2.5 py-1 text-xs font-bold tabular-nums text-slate-900 dark:text-white select-none"
                                >
                                  {sp.displayPar.toFixed(2)}
                                </span>
                              </div>

                              <div className="sm:col-span-3 flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    isCalendar
                                      ? handleUpdateCalendarSportHours(sp.entryKey, sp.hours - 0.5)
                                      : handleUpdateExtraSportHours(selectedDay.dayKey, sp.extraId!, sp.hours - 0.5)
                                  }
                                  className="w-7 h-7 rounded-xl border border-slate-200 dark:border-[#2C2C2E] bg-slate-50 dark:bg-[#141416] text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#2A2A2E] cursor-pointer"
                                >
                                  −
                                </button>
                                <input
                                  type="number"
                                  step="0.5"
                                  min={isCalendar ? 0 : 0.5}
                                  max={12}
                                  value={sp.hours}
                                  onChange={(e) => {
                                    const val = parseFloat(e.target.value);
                                    if (isCalendar) {
                                      handleUpdateCalendarSportHours(sp.entryKey, val);
                                    } else {
                                      handleUpdateExtraSportHours(selectedDay.dayKey, sp.extraId!, val);
                                    }
                                  }}
                                  className="w-14 text-center rounded-xl border border-slate-200 dark:border-[#2C2C2E] bg-slate-50 dark:bg-[#141416] px-1.5 py-1 text-xs font-semibold tabular-nums text-slate-900 dark:text-white"
                                />
                                <span className="text-[11px] text-slate-500 dark:text-[#8E8E93]">h</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    isCalendar
                                      ? handleUpdateCalendarSportHours(sp.entryKey, sp.hours + 0.5)
                                      : handleUpdateExtraSportHours(selectedDay.dayKey, sp.extraId!, sp.hours + 0.5)
                                  }
                                  className="w-7 h-7 rounded-xl border border-slate-200 dark:border-[#2C2C2E] bg-slate-50 dark:bg-[#141416] text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#2A2A2E] cursor-pointer"
                                >
                                  +
                                </button>
                                <span
                                  title="Inserisci la durata netta di allenamento attivo, separando eventuale riscaldamento blando o recupero passivo."
                                  className="inline-flex items-center justify-center p-0.5 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-help"
                                  aria-label="Durata netta attiva"
                                >
                                  <Info className="w-3.5 h-3.5" />
                                </span>
                              </div>

                              <div className="sm:col-span-1 flex justify-end">
                                {isCalendar ? (
                                  isOverridden ? (
                                    <button
                                      type="button"
                                      onClick={() => handleResetCalendarSportHours(sp.entryKey)}
                                      title={`Ripristina durata stimata da calendario (${sp.defaultCalendarHours?.toFixed(1)} h)`}
                                      className="p-1.5 rounded-xl text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
                                    >
                                      <RefreshCw className="w-3.5 h-3.5" />
                                    </button>
                                  ) : (
                                    <span
                                      title="Sincronizzato automaticamente dal Calendario Allenamento"
                                      className="p-1.5 text-emerald-600/70 dark:text-emerald-400/70"
                                    >
                                      <Calendar className="w-3.5 h-3.5" />
                                    </span>
                                  )
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRemoveExtraSport(selectedDay.dayKey, sp.extraId!)
                                    }
                                    title="Rimuovi attività sportiva extra"
                                    className="p-1.5 rounded-xl text-slate-400 hover:text-rose-500 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* "+ Aggiungi attività sportiva extra" Accordion Card (Opens Certified Sports Catalog) */}
                    <div className="space-y-2.5 pt-1">
                      <button
                        type="button"
                        aria-expanded={catalogPickerDomain === 'sport'}
                        onClick={() => {
                          setOccupationCategoryFilter('Tutte');
                          setCatalogPickerDomain((prev) => (prev === 'sport' ? null : 'sport'));
                        }}
                        className={`w-full flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-all cursor-pointer ${
                          catalogPickerDomain === 'sport'
                            ? 'border-emerald-500 bg-emerald-500/10 dark:bg-emerald-500/15'
                            : 'border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] hover:border-emerald-500/45'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Dumbbell className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <div className="min-w-0">
                            <span className="block text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-white truncate">
                              + Aggiungi attività sportiva extra per {selectedDay.fullLabel} ({ALL_SPORTS_PAR_ITEMS.length})
                            </span>
                            <span className="block text-[11px] text-slate-500 dark:text-[#8E8E93] truncate">
                              {catalogPickerDomain === 'sport'
                                ? 'Clicca di nuovo per chiudere'
                                : 'Catalogo Attività Sportive & Fitness A–Z · Non altera il Calendario Allenamento'}
                            </span>
                          </div>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-500 dark:text-[#8E8E93] shrink-0 transition-transform duration-200 ${
                            catalogPickerDomain === 'sport' ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {catalogPickerDomain === 'sport' && (
                        <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] p-3.5 sm:p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-[11px] text-slate-500 dark:text-[#8E8E93]">
                              Extra su <strong className="text-slate-900 dark:text-white">{selectedDay.fullLabel}</strong> · PAR certificato per{' '}
                              <strong className="text-slate-900 dark:text-white">
                                {bodySummary.sex === 'M' ? 'Uomo' : 'Donna'}
                              </strong>{' '}
                              ({weightKg.toFixed(1)} kg · BMR {metabolicProfile.bmr} kcal)
                            </p>
                            <span
                              title="Inserisci la durata netta di allenamento attivo, separando eventuale riscaldamento blando o recupero passivo."
                              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-[#2C2C2E] bg-slate-50 dark:bg-[#141416] px-2.5 py-1 text-[10.5px] font-medium text-slate-600 dark:text-slate-300 cursor-help select-none"
                            >
                              <Info className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <span>Durata netta attiva</span>
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                            <div className="sm:col-span-5 relative">
                              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type="text"
                                value={occupationSearch}
                                onChange={(e) => setOccupationSearch(e.target.value)}
                                placeholder="Cerca disciplina, codice Compendium o categoria..."
                                className="w-full h-9 rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-slate-50 dark:bg-[#141416] pl-9 pr-8 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                              />
                              {occupationSearch && (
                                <button
                                  type="button"
                                  onClick={() => setOccupationSearch('')}
                                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                                  aria-label="Pulisci ricerca"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>

                            <div className="sm:col-span-3">
                              <CustomSelect
                                value={occupationSourceFilter}
                                options={catalogSourceOptions}
                                onChange={(val) =>
                                  setOccupationSourceFilter(val as 'all' | OccupationalParSource)
                                }
                                ariaLabel="Filtra per fonte PAR"
                                size="sm"
                                rounded="2xl"
                              />
                            </div>

                            <div className="sm:col-span-4">
                              <CustomSelect
                                value={occupationCategoryFilter}
                                options={catalogCategoryOptions}
                                onChange={(val) => setOccupationCategoryFilter(val)}
                                ariaLabel="Filtra per categoria o sezione sportiva"
                                size="sm"
                                rounded="2xl"
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8E8E93] px-0.5">
                            <span className="tabular-nums">
                              {filteredOccupationalEntries.length} attività sportive trovate (A–Z)
                            </span>
                            {(occupationSearch ||
                              occupationSourceFilter !== 'all' ||
                              occupationCategoryFilter !== 'Tutte') && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOccupationSearch('');
                                  setOccupationSourceFilter('all');
                                  setOccupationCategoryFilter('Tutte');
                                }}
                                className="text-emerald-700 dark:text-emerald-400 hover:underline font-medium cursor-pointer"
                              >
                                Azzera filtri
                              </button>
                            )}
                          </div>

                          <div className="max-h-72 overflow-y-auto divide-y divide-slate-200/80 dark:divide-[#2C2C2E] rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-slate-50/50 dark:bg-[#141416]">
                            {filteredOccupationalEntries.length === 0 ? (
                              <div className="p-4 text-center text-xs text-slate-500 dark:text-[#8E8E93]">
                                Nessuna attività sportiva corrisponde ai filtri selezionati.
                              </div>
                            ) : (
                              filteredOccupationalEntries.map(({ item, resolved }) => {
                                const addedCount = selectedDayExtraSportCounts.get(item.id) ?? 0;
                                return (
                                  <div
                                    key={item.id}
                                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-white/80 dark:hover:bg-[#1C1C1E]/80 transition-colors"
                                  >
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="text-xs font-semibold text-slate-900 dark:text-white leading-snug">
                                          {item.label}
                                        </span>
                                        {addedCount > 0 && (
                                          <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-indigo-700 dark:text-indigo-400 tabular-nums">
                                            <Check className="w-3 h-3" />
                                            {addedCount > 1 ? `×${addedCount}` : 'Extra attivo'}
                                          </span>
                                        )}
                                      </div>
                                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-500 dark:text-[#8E8E93]">
                                        <span className="font-medium text-slate-600 dark:text-slate-300">
                                          {item.category}
                                        </span>
                                        <span>·</span>
                                        {resolved.source === 'fao_larn' ? (
                                          <span className="tabular-nums">
                                            PAR Certificato FAO/LARN
                                            {resolved.rangeHint ? ` (${resolved.rangeHint})` : ''}
                                          </span>
                                        ) : (
                                          <span className="tabular-nums">
                                            Compendium 2024:{' '}
                                            {typeof resolved.met === 'number'
                                              ? `${resolved.met} MET → ${resolved.displayPar.toFixed(2)} PAR`
                                              : `${resolved.displayPar.toFixed(2)} PAR`}
                                            {resolved.compendiumCode
                                              ? ` · Cod. ${resolved.compendiumCode}`
                                              : ''}
                                            {resolved.rangeHint
                                              ? ` (${resolved.rangeHint} MET)`
                                              : ''}
                                          </span>
                                        )}
                                        {resolved.usedFallbackSingleSex && (
                                          <span className="text-amber-700 dark:text-amber-400 font-medium">
                                            Valore PAR unico di riferimento
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-2.5 shrink-0">
                                      <div className="text-right tabular-nums">
                                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                                          {resolved.displayPar.toFixed(2)}
                                        </span>
                                        <span className="block text-[9px] uppercase tracking-wider text-slate-500 dark:text-[#8E8E93]">
                                          PAR
                                        </span>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleAddExtraSportToDay(selectedDay.dayKey, item)
                                        }
                                        className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                        <span>Aggiungi</span>
                                      </button>
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* =============================================================== */}
                {/* PART 2: GIORNATA BASE SENZA SPORT (GIORNO OFF · 24.0 h ESATTE)  */}
                {/* =============================================================== */}
                <div className="space-y-3 pt-2 border-t border-slate-200/80 dark:border-[#2C2C2E]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Home className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                      <div className="min-w-0">
                        <h4 className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                          Giornata Base senza sport (Giorno OFF)
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-[#8E8E93] tabular-nums">
                          Sonno, lavoro e attività quotidiane = 24.0 h esatte · Tempo libero sedentario disponibile per giorni ON:{' '}
                          <strong className="text-slate-700 dark:text-slate-200">
                            {weeklySchedule.availableBaseLeisureHours.toFixed(1)} h
                          </strong>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-[11px] font-bold tabular-nums px-2 py-0.5 rounded-md ${
                          isBaseValid24
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {baseHoursTotal.toFixed(1)} / 24.0 h
                      </span>
                      <span className="text-xs font-semibold tabular-nums text-sky-700 dark:text-sky-400">
                        LAF OFF {metabolicProfile.lafOff.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {/* Base Day 24h Blocks List (Read-Only Certified PAR) */}
                  <div className="space-y-2.5">
                    {resolvedBaseBlocks.map((block, idx) => (
                      <div
                        key={`base_${block.id}_${idx}`}
                        className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-slate-50/75 dark:bg-[#141416] px-3.5 py-2.5"
                      >
                        <div className="sm:col-span-6 min-w-0">
                          <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {block.label}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-500 dark:text-[#8E8E93]">
                            {block.catalogCategory && (
                              <span className="font-medium text-slate-600 dark:text-slate-300">
                                {block.catalogCategory}
                              </span>
                            )}
                            {block.resolvedSource === 'compendium_2024' ? (
                              <span className="tabular-nums">
                                Compendium 2024
                                {block.compendiumCode ? ` (Cod. ${block.compendiumCode})` : ''}
                                {typeof block.met === 'number'
                                  ? ` · ${block.met} MET → ${block.displayPar.toFixed(2)} PAR`
                                  : ''}
                              </span>
                            ) : (
                              <span className="tabular-nums">
                                PAR Certificato FAO/LARN
                                {block.rangeHint ? ` · Range ${block.rangeHint}` : ''}
                              </span>
                            )}
                            {block.usedFallbackSingleSex && (
                              <span className="text-amber-700 dark:text-amber-400 font-medium">
                                Valore PAR unico di riferimento
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="sm:col-span-2 flex items-center gap-1.5">
                          <span className="text-[11px] font-medium text-slate-500 dark:text-[#8E8E93]">
                            PAR
                          </span>
                          <span
                            aria-label={`Indice PAR certificato ${block.displayPar.toFixed(2)}`}
                            className="inline-flex items-center justify-center min-w-[3.75rem] rounded-xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] px-2.5 py-1 text-xs font-bold tabular-nums text-slate-900 dark:text-white select-none"
                          >
                            {block.displayPar.toFixed(2)}
                          </span>
                        </div>
                        <div className="sm:col-span-3 flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleUpdateBaseBlockHours(idx, block.hours - 0.5)}
                            className="w-7 h-7 rounded-xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#2A2A2E] cursor-pointer"
                          >
                            −
                          </button>
                          <input
                            type="number"
                            step="0.5"
                            min={0}
                            max={24}
                            value={block.hours}
                            onChange={(e) =>
                              handleUpdateBaseBlockHours(idx, parseFloat(e.target.value))
                            }
                            className="w-14 text-center rounded-xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] px-1.5 py-1 text-xs font-semibold tabular-nums text-slate-900 dark:text-white"
                          />
                          <span className="text-[11px] text-slate-500 dark:text-[#8E8E93]">h</span>
                          <button
                            type="button"
                            onClick={() => handleUpdateBaseBlockHours(idx, block.hours + 0.5)}
                            className="w-7 h-7 rounded-xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#2A2A2E] cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                        <div className="sm:col-span-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleRemoveBaseBlock(idx)}
                            disabled={baseBlocks.length <= 1}
                            title="Rimuovi blocco"
                            className="p-1.5 rounded-xl text-slate-400 hover:text-rose-500 disabled:opacity-30 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Balance Base Day to 24.0 h helper */}
                  {!isExact24Hours(baseBlocks) && (
                    <div className="flex justify-end pt-0.5">
                      <button
                        type="button"
                        onClick={() => setBaseBlocks((prev) => balanceBlocksTo24h(prev))}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-xs font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-500/20 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Bilancia Giornata Base a 24.0 h</span>
                      </button>
                    </div>
                  )}

                  {/* Unified Accordion Cards for Non-Sport Base Day: Attività Quotidiane & Mansioni lavorative */}
                  <div className="space-y-2.5 pt-1">
                    {(
                      [
                        {
                          domain: 'daily' as const,
                          title: `Attività Quotidiane & Tempo Libero (${ALL_DAILY_PAR_ITEMS.length})`,
                          Icon: Home,
                        },
                        {
                          domain: 'work' as const,
                          title: `Mansioni lavorative (${ALL_OCCUPATIONAL_PAR_ITEMS.length})`,
                          Icon: Briefcase,
                        },
                      ] as const
                    ).map(({ domain, title, Icon }) => {
                      const isOpen = catalogPickerDomain === domain;
                      return (
                        <div key={domain} className="space-y-2.5">
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            onClick={() => {
                              setOccupationCategoryFilter('Tutte');
                              setCatalogPickerDomain((prev) => (prev === domain ? null : domain));
                            }}
                            className={`w-full flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-all cursor-pointer ${
                              isOpen
                                ? 'border-emerald-500 bg-emerald-500/10 dark:bg-emerald-500/15'
                                : 'border-slate-200 dark:border-[#2C2C2E] bg-slate-50/80 dark:bg-[#141416] hover:border-emerald-500/45'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <div className="min-w-0">
                                <span className="block text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-white truncate">
                                  {title}
                                </span>
                                <span className="block text-[11px] text-slate-500 dark:text-[#8E8E93] truncate">
                                  {isOpen
                                    ? 'Clicca di nuovo per chiudere'
                                    : 'Elenco alfabetico A–Z · FAO/LARN & Compendium'}
                                </span>
                              </div>
                            </div>
                            <ChevronDown
                              className={`w-4 h-4 text-slate-500 dark:text-[#8E8E93] shrink-0 transition-transform duration-200 ${
                                isOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </button>

                          {isOpen && (
                            <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-slate-50/75 dark:bg-[#141416] p-3.5 sm:p-4 space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-[11px] text-slate-500 dark:text-[#8E8E93]">
                                  Giornata Base (OFF) · PAR calcolato automaticamente per{' '}
                                  <strong className="text-slate-900 dark:text-white">
                                    {bodySummary.sex === 'M' ? 'Uomo' : 'Donna'}
                                  </strong>{' '}
                                  ({weightKg.toFixed(1)} kg · BMR {metabolicProfile.bmr} kcal)
                                </p>
                              </div>

                              {/* Search + Custom Dropdown Filters (no sector filter for Mansioni lavorative) */}
                              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                                <div
                                  className={`${
                                    supportsCategoryFilter ? 'sm:col-span-5' : 'sm:col-span-7'
                                  } relative`}
                                >
                                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                  <input
                                    type="text"
                                    value={occupationSearch}
                                    onChange={(e) => setOccupationSearch(e.target.value)}
                                    placeholder={
                                      domain === 'daily'
                                        ? 'Cerca attività quotidiana, codice Compendium o categoria...'
                                        : 'Cerca mansione o codice Compendium...'
                                    }
                                    className="w-full h-9 rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] pl-9 pr-8 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                                  />
                                  {occupationSearch && (
                                    <button
                                      type="button"
                                      onClick={() => setOccupationSearch('')}
                                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                                      aria-label="Pulisci ricerca"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>

                                <div
                                  className={
                                    supportsCategoryFilter ? 'sm:col-span-3' : 'sm:col-span-5'
                                  }
                                >
                                  <CustomSelect
                                    value={occupationSourceFilter}
                                    options={catalogSourceOptions}
                                    onChange={(val) =>
                                      setOccupationSourceFilter(val as 'all' | OccupationalParSource)
                                    }
                                    ariaLabel="Filtra per fonte PAR"
                                    size="sm"
                                    rounded="2xl"
                                  />
                                </div>

                                {supportsCategoryFilter && (
                                  <div className="sm:col-span-4">
                                    <CustomSelect
                                      value={occupationCategoryFilter}
                                      options={catalogCategoryOptions}
                                      onChange={(val) => setOccupationCategoryFilter(val)}
                                      ariaLabel="Filtra per categoria o sezione attività quotidiane"
                                      size="sm"
                                      rounded="2xl"
                                    />
                                  </div>
                                )}
                              </div>

                              {/* Results Count */}
                              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8E8E93] px-0.5">
                                <span className="tabular-nums">
                                  {filteredOccupationalEntries.length}{' '}
                                  {domain === 'daily'
                                    ? 'attività quotidiane trovate (A–Z)'
                                    : 'mansioni trovate (A–Z)'}
                                </span>
                                {(occupationSearch ||
                                  occupationSourceFilter !== 'all' ||
                                  (supportsCategoryFilter &&
                                    occupationCategoryFilter !== 'Tutte')) && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOccupationSearch('');
                                      setOccupationSourceFilter('all');
                                      setOccupationCategoryFilter('Tutte');
                                    }}
                                    className="text-emerald-700 dark:text-emerald-400 hover:underline font-medium cursor-pointer"
                                  >
                                    Azzera filtri
                                  </button>
                                )}
                              </div>

                              {/* Scrollable Catalog List */}
                              <div className="max-h-72 overflow-y-auto divide-y divide-slate-200/80 dark:divide-[#2C2C2E] rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E]">
                                {filteredOccupationalEntries.length === 0 ? (
                                  <div className="p-4 text-center text-xs text-slate-500 dark:text-[#8E8E93]">
                                    Nessuna attività corrisponde ai filtri selezionati.
                                  </div>
                                ) : (
                                  filteredOccupationalEntries.map(({ item, resolved }) => {
                                    const addedCount = baseOccupationCounts.get(item.id) ?? 0;
                                    return (
                                      <div
                                        key={item.id}
                                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-slate-50/90 dark:hover:bg-[#232326]/70 transition-colors"
                                      >
                                        <div className="min-w-0 flex-1">
                                          <div className="flex items-center gap-1.5 flex-wrap">
                                            <span className="text-xs font-semibold text-slate-900 dark:text-white leading-snug">
                                              {item.label}
                                            </span>
                                            {addedCount > 0 && (
                                              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                                <Check className="w-3 h-3" />
                                                {addedCount > 1 ? `×${addedCount}` : 'In lista'}
                                              </span>
                                            )}
                                          </div>
                                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-500 dark:text-[#8E8E93]">
                                            <span className="font-medium text-slate-600 dark:text-slate-300">
                                              {item.category}
                                            </span>
                                            <span>·</span>
                                            {resolved.source === 'fao_larn' ? (
                                              <span className="tabular-nums">
                                                PAR Certificato FAO/LARN
                                                {resolved.rangeHint
                                                  ? ` (${resolved.rangeHint})`
                                                  : ''}
                                              </span>
                                            ) : (
                                              <span className="tabular-nums">
                                                Compendium 2024:{' '}
                                                {typeof resolved.met === 'number'
                                                  ? `${resolved.met} MET → ${resolved.displayPar.toFixed(2)} PAR`
                                                  : `${resolved.displayPar.toFixed(2)} PAR`}
                                                {resolved.compendiumCode
                                                  ? ` · Cod. ${resolved.compendiumCode}`
                                                  : ''}
                                                {resolved.rangeHint
                                                  ? ` (${resolved.rangeHint} MET)`
                                                  : ''}
                                              </span>
                                            )}
                                            {resolved.usedFallbackSingleSex && (
                                              <span className="text-amber-700 dark:text-amber-400 font-medium">
                                                Valore PAR unico di riferimento
                                              </span>
                                            )}
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-2.5 shrink-0">
                                          <div className="text-right tabular-nums">
                                            <span className="text-xs font-bold text-slate-900 dark:text-white">
                                              {resolved.displayPar.toFixed(2)}
                                            </span>
                                            <span className="block text-[9px] uppercase tracking-wider text-slate-500 dark:text-[#8E8E93]">
                                              PAR
                                            </span>
                                          </div>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleAddBaseCatalogActivity(item, domain)
                                            }
                                            className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer"
                                          >
                                            <Plus className="w-3 h-3" />
                                            <span>Aggiungi</span>
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Live Metabolic Summary KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] p-3">
              <span className="text-[11px] text-slate-500 dark:text-[#8E8E93]">BMR Stimato</span>
              <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {metabolicProfile.bmr} <span className="text-xs font-normal text-slate-500">kcal</span>
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] p-3">
              <span className="text-[11px] text-slate-500 dark:text-[#8E8E93]">LAF ON</span>
              <p className="text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                {metabolicProfile.lafOn.toFixed(2)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] p-3">
              <span className="text-[11px] text-slate-500 dark:text-[#8E8E93]">LAF OFF</span>
              <p className="text-lg font-bold tabular-nums text-sky-700 dark:text-sky-400 mt-0.5">
                {metabolicProfile.lafOff.toFixed(2)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] p-3">
              <span className="text-[11px] text-slate-500 dark:text-[#8E8E93]">LAF Medio Sett.</span>
              <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {metabolicProfile.lafWeeklyAvg.toFixed(2)}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 dark:bg-emerald-500/15 p-3">
              <span className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                TDEE Medio Sett.
              </span>
              <p className="text-lg font-bold tabular-nums text-emerald-900 dark:text-emerald-200 mt-0.5">
                {metabolicProfile.tdeeWeeklyAvg}{' '}
                <span className="text-xs font-normal">kcal</span>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: OBIETTIVO & MACRO                                            */}
      {/* =================================================================== */}
      {activeTab === 'macros' && (
        <div className="space-y-4">
          {/* Color-Coded Goal Presets */}
          <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Obiettivo nutrizionale (Preset)
                </h2>
              </div>
              <span className="text-[11px] tabular-nums text-slate-500 dark:text-[#8E8E93]">
                TDEE base: {metabolicProfile.tdeeWeeklyAvg} kcal
              </span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {GOAL_LIST.map((goalKey) => {
                const preset = GOAL_PRESETS[goalKey];
                const isSelected = goal === goalKey;
                return (
                  <button
                    key={goalKey}
                    type="button"
                    onClick={() => handleSelectGoalPreset(goalKey)}
                    className={`text-left rounded-xl border p-3 transition-all cursor-pointer ${
                      isSelected
                        ? preset.activeCardClass
                        : 'border-slate-200 dark:border-[#2C2C2E] bg-slate-50/70 dark:bg-[#141416] hover:border-slate-300 dark:hover:border-[#3A3A3E]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                        <span className={`w-2 h-2 rounded-full ${preset.accentDotClass}`} />
                        {preset.label}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${preset.badgeClass}`}
                      >
                        {preset.kcalDeltaPct > 0 ? `+${preset.kcalDeltaPct}%` : `${preset.kcalDeltaPct}%`}
                      </span>
                    </div>
                    <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 mt-1.5 tabular-nums">
                      {preset.kcalRangeLabel}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-[#8E8E93] mt-0.5 tabular-nums">
                      Ritmo: {preset.weeklyPaceLabel}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Weekly Calories & Synchronized Macro Sliders */}
          <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] p-4 space-y-5">
            {/* Weekly Kcal Target: color & range synchronized directly with active Preset card */}
            {(() => {
              const presetVisual = getPresetCalorieVisual(goal);
              const sliderMinKcal = Math.max(
                800,
                Math.round(metabolicProfile.tdeeWeeklyAvg * (1 + presetMinDeltaPct / 100))
              );
              const sliderMaxKcal = Math.max(
                sliderMinKcal,
                Math.round(metabolicProfile.tdeeWeeklyAvg * (1 + presetMaxDeltaPct / 100))
              );
              const spanPct = Math.max(1, presetMaxDeltaPct - presetMinDeltaPct);
              const fillPct = ((tdeeDeltaPct - presetMinDeltaPct) / spanPct) * 100;
              const fmtPct = (v: number) => (v > 0 ? `+${v}%` : `${v}%`);

              return (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sliders className={`w-4 h-4 ${presetVisual.textClass}`} />
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        Target Calorico Medio Settimanale
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-md tabular-nums transition-colors ${presetVisual.badgeClass}`}
                      >
                        {fmtPct(tdeeDeltaPct)} vs TDEE
                      </span>
                      <div
                        aria-readonly="true"
                        title={`Valore calcolato automaticamente dallo slider (${activePreset.kcalRangeLabel}) o dal Preset`}
                        className="w-24 text-right rounded-xl border border-slate-200 dark:border-[#323236] bg-slate-50 dark:bg-[#141416] px-2.5 py-1.5 text-sm font-bold tabular-nums text-slate-900 dark:text-white select-none"
                      >
                        {weeklyAvgKcal}
                      </div>
                      <span className="text-xs text-slate-500 dark:text-[#8E8E93]">kcal</span>
                    </div>
                  </div>
                  <div className="relative flex items-center h-6">
                    <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-[#2C2C2E] overflow-hidden pointer-events-none">
                      <div
                        className={`h-full rounded-full transition-colors duration-150 ${presetVisual.barClass}`}
                        style={{ width: `${fillPct}%` }}
                      />
                    </div>
                    <input
                      type="range"
                      aria-label={`Target Calorico Medio Settimanale (${activePreset.label})`}
                      min={presetMinDeltaPct}
                      max={presetMaxDeltaPct}
                      step={1}
                      value={tdeeDeltaPct}
                      onChange={(e) => setCalorieDeltaPct(Number(e.target.value))}
                      className={`absolute inset-0 w-full h-full appearance-none bg-transparent cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white dark:[&::-webkit-slider-thumb]:border-[#1C1C1E] [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white dark:[&::-moz-range-thumb]:border-[#1C1C1E] ${presetVisual.sliderClass}`}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] tabular-nums text-slate-500 dark:text-[#8E8E93]">
                    <span>
                      {fmtPct(presetMinDeltaPct)} ({sliderMinKcal} kcal)
                    </span>
                    <span>
                      Default {activePreset.label}: {fmtPct(activePreset.kcalDeltaPct)}
                    </span>
                    <span>
                      {fmtPct(presetMaxDeltaPct)} ({sliderMaxKcal} kcal)
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#8E8E93]">
                    Intervallo {activePreset.label}:{' '}
                    <strong className="text-slate-800 dark:text-slate-200">
                      {activePreset.kcalRangeLabel}
                    </strong>{' '}
                    · Ritmo {activePreset.weeklyPaceLabel}
                  </div>
                </div>
              );
            })()}

            {/* Proteine: slider-only integer 1% steps with full live values in header */}
            <div className="rounded-xl border border-slate-200/80 dark:border-[#2C2C2E] bg-slate-50/70 dark:bg-[#141416] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                  <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                    Proteine
                  </span>
                  <span className="text-[11px] sm:text-xs font-semibold text-rose-700 dark:text-rose-300 tabular-nums">
                    {pPct}% · {effectiveProteinG} g ({proteinKcal} kcal ·{' '}
                    {proteinBasis === 'ffm'
                      ? `${proteinPerKg.toFixed(2).replace('.', ',')} g/kg FFM`
                      : `${proteinPerKgBw.toFixed(2).replace('.', ',')} g/kg BW`}
                    )
                  </span>
                </div>

                {/* Weight vs FFM switch */}
                <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-[#323236] bg-white dark:bg-[#1C1C1E] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setProteinBasis('weight')}
                    className={`px-2 py-1 rounded-md font-semibold cursor-pointer transition-colors ${
                      proteinBasis === 'weight'
                        ? 'bg-rose-500 text-white'
                        : 'text-slate-600 dark:text-[#A1A1AA]'
                    }`}
                  >
                    Peso ({weightKg.toFixed(1)} kg)
                  </button>
                  <button
                    type="button"
                    disabled={!ffmKg}
                    onClick={() => setProteinBasis('ffm')}
                    title={ffmKg ? 'Calcola g/kg su Massa Magra FFM' : 'Inserisci FFM in Tab 1'}
                    className={`px-2 py-1 rounded-md font-semibold cursor-pointer transition-colors disabled:opacity-40 ${
                      proteinBasis === 'ffm'
                        ? 'bg-rose-500 text-white'
                        : 'text-slate-600 dark:text-[#A1A1AA]'
                    }`}
                  >
                    FFM {ffmKg ? `(${ffmKg.toFixed(1)} kg)` : '(n/d)'}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-[#8E8E93] tabular-nums">
                <span>
                  Range {activePreset.label}:{' '}
                  <strong className="text-slate-700 dark:text-slate-200">
                    {activePreset.ranges.protein.pctMin}%–{activePreset.ranges.protein.pctMax}%
                  </strong>{' '}
                  ·{' '}
                  <strong className="text-slate-700 dark:text-slate-200">
                    {activePreset.ranges.protein.gPerKgMin.toFixed(1).replace('.', ',')}–
                    {activePreset.ranges.protein.gPerKgMax.toFixed(1).replace('.', ',')} g/kg BW/die
                  </strong>
                </span>
                <span>
                  Limiti: {macroBounds.protein.minPct}%–{macroBounds.protein.maxPct}% (
                  {macroBounds.protein.minG}–{macroBounds.protein.maxG} g)
                </span>
              </div>

              <input
                type="range"
                aria-label="Percentuale Proteine"
                min={macroBounds.protein.minPct}
                max={macroBounds.protein.maxPct}
                step={1}
                value={effectiveProteinPct}
                onChange={(e) =>
                  setProteinPct(
                    clampInt(
                      Number(e.target.value),
                      macroBounds.protein.minPct,
                      macroBounds.protein.maxPct
                    )
                  )
                }
                className="w-full accent-rose-500 cursor-pointer"
              />
            </div>

            {/* Lipidi: slider-only integer 1% steps with full live values in header */}
            <div className="rounded-xl border border-slate-200/80 dark:border-[#2C2C2E] bg-slate-50/70 dark:bg-[#141416] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                  <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                    Grassi / Lipidi
                  </span>
                  <span className="text-[11px] sm:text-xs font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                    {fPct}% · {effectiveFatG} g ({fatKcal} kcal ·{' '}
                    {fatPerKg.toFixed(2).replace('.', ',')} g/kg BW)
                  </span>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-[#8E8E93]">
                  Base: peso corporeo ({weightKg.toFixed(1)} kg)
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-[#8E8E93] tabular-nums">
                <span>
                  Range {activePreset.label}:{' '}
                  <strong className="text-slate-700 dark:text-slate-200">
                    {activePreset.ranges.fat.pctMin}%–{activePreset.ranges.fat.pctMax}%
                  </strong>{' '}
                  ·{' '}
                  <strong className="text-slate-700 dark:text-slate-200">
                    {activePreset.ranges.fat.gPerKgMin.toFixed(1).replace('.', ',')}–
                    {activePreset.ranges.fat.gPerKgMax.toFixed(1).replace('.', ',')} g/kg BW/die
                  </strong>
                </span>
                <span>
                  Limiti: {macroBounds.fat.minPct}%–{macroBounds.fat.maxPct}% (
                  {macroBounds.fat.minG}–{macroBounds.fat.maxG} g)
                </span>
              </div>

              <input
                type="range"
                aria-label="Percentuale Grassi / Lipidi"
                min={macroBounds.fat.minPct}
                max={macroBounds.fat.maxPct}
                step={1}
                value={effectiveFatPct}
                onChange={(e) =>
                  setFatPct(
                    clampInt(
                      Number(e.target.value),
                      macroBounds.fat.minPct,
                      macroBounds.fat.maxPct
                    )
                  )
                }
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>

            {/* Carboidrati: calculated automatically by difference */}
            <div className="rounded-xl border border-sky-500/30 bg-sky-500/8 dark:bg-sky-500/10 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
                  <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                    Carboidrati (calcolati per differenza)
                  </span>
                </div>
                <span className="text-xs font-bold tabular-nums text-sky-700 dark:text-sky-300">
                  {cPct}% · {avgCarbsG} g ({avgCarbsKcal} kcal ·{' '}
                  {carbsPerKg.toFixed(2).replace('.', ',')} g/kg BW)
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-[#8E8E93] tabular-nums">
                Range {activePreset.label}:{' '}
                <strong className="text-slate-700 dark:text-slate-200">
                  {activePreset.ranges.carbs.pctMin}%–{activePreset.ranges.carbs.pctMax}%
                </strong>{' '}
                ·{' '}
                <strong className="text-slate-700 dark:text-slate-200">
                  {activePreset.ranges.carbs.gPerKgMin.toFixed(1).replace('.', ',')}–
                  {activePreset.ranges.carbs.gPerKgMax.toFixed(1).replace('.', ',')} g/kg BW/die
                </strong>
              </div>
              {/* Stacked macro bar */}
              <div className="w-full h-2.5 rounded-full overflow-hidden flex bg-slate-200 dark:bg-[#2C2C2E]">
                <div className="bg-rose-500 transition-all" style={{ width: `${pPct}%` }} />
                <div className="bg-sky-500 transition-all" style={{ width: `${cPct}%` }} />
                <div className="bg-amber-500 transition-all" style={{ width: `${fPct}%` }} />
              </div>
              {macroComputation.carbsClampedWarning && (
                <div className="flex items-start gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/12 px-2.5 py-1.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    Proteine + Lipidi superano il target calorico impostato; i carboidrati sono stati limitati a 0 g.
                  </span>
                </div>
              )}
            </div>

            {/* Fibre: slider-only 25–45 g/die (step 1 g) with green (25–30) / amber (31–45) visual zones */}
            {(() => {
              const isFiberHigh = effectiveFiberG > 30;
              const fiberSpan = Math.max(1, FIBER_MAX_G - FIBER_MIN_G);
              const thresholdPct = ((30 - FIBER_MIN_G) / fiberSpan) * 100; // 25%
              const fillPct = ((effectiveFiberG - FIBER_MIN_G) / fiberSpan) * 100;
              const greenFillPct = Math.min(fillPct, thresholdPct);
              const amberFillPct = Math.max(0, fillPct - thresholdPct);

              return (
                <div
                  className={`rounded-xl border p-3.5 space-y-2.5 transition-colors ${
                    isFiberHigh
                      ? 'border-amber-500/35 bg-amber-500/5 dark:bg-amber-500/8'
                      : 'border-slate-200/80 dark:border-[#2C2C2E] bg-slate-50/70 dark:bg-[#141416]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`w-2.5 h-2.5 rounded-full transition-colors ${
                          isFiberHigh ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                      />
                      <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                        Fibre
                      </span>
                      <span
                        className={`text-[11px] sm:text-xs font-semibold tabular-nums transition-colors ${
                          isFiberHigh
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {effectiveFiberG} g/die ({fiberPer1000Kcal.toFixed(1).replace('.', ',')} g/1000 kcal · {fiberKcal} kcal · {fiberPct.toFixed(1).replace('.', ',')}%)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setFiberG(
                          clampInt(
                            computeRecommendedFiberG(goal, weeklyAvgKcal),
                            FIBER_MIN_G,
                            FIBER_MAX_G
                          )
                        )
                      }
                      className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      Valore consigliato (
                      {clampInt(
                        computeRecommendedFiberG(goal, weeklyAvgKcal),
                        FIBER_MIN_G,
                        FIBER_MAX_G
                      )}{' '}
                      g)
                    </button>
                  </div>

                  {isFiberHigh && (
                    <div className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/12 px-2.5 py-1.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                      <span>
                        Soglia &gt; 30 g/die: verificare tolleranza gastrointestinale
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-[#8E8E93] tabular-nums">
                    <span>
                      Range {activePreset.label}:{' '}
                      <strong className="text-slate-700 dark:text-slate-200">
                        {activePreset.ranges.fiber.gPer1000Min.toFixed(1).replace('.', ',')}–
                        {activePreset.ranges.fiber.gPer1000Max.toFixed(1).replace('.', ',')} g/1000 kcal
                      </strong>
                    </span>
                    <span>
                      Limiti: {FIBER_MIN_G}–{FIBER_MAX_G} g/die
                    </span>
                  </div>

                  {/* Dual-zone slider: green 25–30 g/die, yellow/amber 31–45 g/die */}
                  <div className="space-y-1">
                    <div className="relative flex items-center h-6">
                      <div className="relative w-full h-2 rounded-full overflow-hidden flex pointer-events-none">
                        <div
                          className="h-full bg-emerald-500/30 dark:bg-emerald-500/25"
                          style={{ width: `${thresholdPct}%` }}
                        />
                        <div
                          className="h-full bg-amber-400/35 dark:bg-amber-500/25"
                          style={{ width: `${100 - thresholdPct}%` }}
                        />
                        {/* Active green fill (25–30 g) */}
                        <div
                          className="absolute inset-y-0 left-0 bg-emerald-500 transition-all duration-100"
                          style={{ width: `${greenFillPct}%` }}
                        />
                        {/* Active yellow/amber fill (31–45 g) */}
                        {amberFillPct > 0 && (
                          <div
                            className="absolute inset-y-0 bg-amber-500 transition-all duration-100"
                            style={{ left: `${thresholdPct}%`, width: `${amberFillPct}%` }}
                          />
                        )}
                        {/* Subtle 30 g threshold divider */}
                        <div
                          className="absolute inset-y-0 w-0.5 bg-white/80 dark:bg-[#141416]/80"
                          style={{ left: `${thresholdPct}%` }}
                        />
                      </div>
                      <input
                        type="range"
                        aria-label="Fibre giornaliere in grammi"
                        min={FIBER_MIN_G}
                        max={FIBER_MAX_G}
                        step={1}
                        value={effectiveFiberG}
                        onChange={(e) =>
                          setFiberG(clampInt(Number(e.target.value), FIBER_MIN_G, FIBER_MAX_G))
                        }
                        className={`absolute inset-0 w-full h-full appearance-none bg-transparent cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white dark:[&::-webkit-slider-thumb]:border-[#1C1C1E] [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white dark:[&::-moz-range-thumb]:border-[#1C1C1E] ${
                          isFiberHigh
                            ? 'accent-[#f59e0b] [&::-webkit-slider-thumb]:bg-[#f59e0b] [&::-moz-range-thumb]:bg-[#f59e0b]'
                            : 'accent-[#10b981] [&::-webkit-slider-thumb]:bg-[#10b981] [&::-moz-range-thumb]:bg-[#10b981]'
                        }`}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] tabular-nums text-slate-500 dark:text-[#8E8E93]">
                      <span className="text-emerald-700 dark:text-emerald-400 font-medium">25 g</span>
                      <span className="text-amber-700 dark:text-amber-400 font-medium">
                        30 g (soglia)
                      </span>
                      <span className="text-amber-700 dark:text-amber-400 font-medium">45 g</span>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* ON / OFF Cycling Card */}
          <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] p-4 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Ciclizzazione Giorno ON / Giorno OFF
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-[#8E8E93]">
                  Sposta carboidrati sui giorni di allenamento mantenendo invariata la media settimanale ({macroComputation.weeklyAvgActualKcal} kcal/die).
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={cyclingEnabled}
                onClick={handleToggleCycling}
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${
                  cyclingEnabled ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-[#3A3A3E]'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
                    cyclingEnabled ? 'translate-x-5.5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            {cyclingEnabled && (
              <div className="space-y-3">
                {/* Compact Intelligent Kinevalis Suggestion Box */}
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/6 dark:bg-emerald-500/10 p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                          Suggerimento Kinevalis: +{cyclingSuggestion.suggestedOnDeltaKcal} kcal ON
                        </span>
                        {cyclingSuggestion.hasScheduledSessions && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-white/80 dark:bg-[#141416] px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                            <Calendar className="w-2.5 h-2.5" />
                            {trainingDaysPerWeek} ON / {7 - trainingDaysPerWeek} OFF
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-[#A1A1AA] leading-snug">
                        {cyclingSuggestion.rationale}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (
                          !manualTrainingDaysOverride &&
                          cyclingSuggestion.hasScheduledSessions &&
                          cyclingSuggestion.detectedOnDays !== null
                        ) {
                          setTrainingDaysPerWeek(cyclingSuggestion.detectedOnDays);
                        }
                        setOnBonusKcal(cyclingSuggestion.suggestedOnDeltaKcal);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                        onBonusKcal === cyclingSuggestion.suggestedOnDeltaKcal
                          ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                      }`}
                    >
                      {onBonusKcal === cyclingSuggestion.suggestedOnDeltaKcal ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Applicato</span>
                        </>
                      ) : (
                        <span>Applica</span>
                      )}
                    </button>
                  </div>

                  {/* Manual X ON / Y OFF split selector when no calendar sessions are scheduled yet */}
                  {!cyclingSuggestion.hasScheduledSessions && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-emerald-500/20">
                      <span className="text-[11px] text-slate-600 dark:text-[#A1A1AA]">
                        Ripartizione manuale ON / OFF:
                      </span>
                      <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-[#323236] bg-white dark:bg-[#141416] p-0.5">
                        {[1, 2, 3, 4, 5, 6].map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => handleManualSelectTrainingDays(d)}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold tabular-nums cursor-pointer transition-colors ${
                              trainingDaysPerWeek === d
                                ? 'bg-emerald-600 text-white'
                                : 'text-slate-600 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            {d} ON
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Manual ON surplus slider (10 kcal steps) */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                    <span className="text-slate-600 dark:text-[#A1A1AA]">
                      Surplus glucidico Giorno ON rispetto alla media settimanale
                    </span>
                    <span className="font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      +{onBonusKcal} kcal ON ({trainingDaysPerWeek} ON / {7 - trainingDaysPerWeek} OFF)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={600}
                    step={10}
                    value={onBonusKcal}
                    onChange={(e) => setOnBonusKcal(Number(e.target.value))}
                    className="w-full accent-emerald-600 cursor-pointer"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/8 dark:bg-emerald-500/12 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                    Giorno ON ({trainingDaysPerWeek} gg)
                  </span>
                  <span className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
                    {macroComputation.dayOn.kcal} kcal
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2 mt-2.5 text-center">
                  <div className="rounded-lg bg-white/80 dark:bg-[#141416] py-1.5">
                    <span className="block text-[10px] text-rose-600 dark:text-rose-400 font-semibold">PRO</span>
                    <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                      {macroComputation.dayOn.p} g
                    </span>
                  </div>
                  <div className="rounded-lg bg-white/80 dark:bg-[#141416] py-1.5">
                    <span className="block text-[10px] text-sky-600 dark:text-sky-400 font-semibold">CHO</span>
                    <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                      {macroComputation.dayOn.c} g
                    </span>
                  </div>
                  <div className="rounded-lg bg-white/80 dark:bg-[#141416] py-1.5">
                    <span className="block text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">FIB</span>
                    <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                      {macroComputation.dayOn.fiber ?? fiberG} g
                    </span>
                  </div>
                  <div className="rounded-lg bg-white/80 dark:bg-[#141416] py-1.5">
                    <span className="block text-[10px] text-amber-600 dark:text-amber-400 font-semibold">FAT</span>
                    <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                      {macroComputation.dayOn.f} g
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-[#323236] bg-slate-50/80 dark:bg-[#141416] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                    Giorno OFF ({7 - trainingDaysPerWeek} gg)
                  </span>
                  <span className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
                    {macroComputation.dayOff.kcal} kcal
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2 mt-2.5 text-center">
                  <div className="rounded-lg bg-white dark:bg-[#1C1C1E] py-1.5">
                    <span className="block text-[10px] text-rose-600 dark:text-rose-400 font-semibold">PRO</span>
                    <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                      {macroComputation.dayOff.p} g
                    </span>
                  </div>
                  <div className="rounded-lg bg-white dark:bg-[#1C1C1E] py-1.5">
                    <span className="block text-[10px] text-sky-600 dark:text-sky-400 font-semibold">CHO</span>
                    <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                      {macroComputation.dayOff.c} g
                    </span>
                  </div>
                  <div className="rounded-lg bg-white dark:bg-[#1C1C1E] py-1.5">
                    <span className="block text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">FIB</span>
                    <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                      {macroComputation.dayOff.fiber ?? fiberG} g
                    </span>
                  </div>
                  <div className="rounded-lg bg-white dark:bg-[#1C1C1E] py-1.5">
                    <span className="block text-[10px] text-amber-600 dark:text-amber-400 font-semibold">FAT</span>
                    <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                      {macroComputation.dayOff.f} g
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {isDayOffCarbsTooLow && (
              <div className="flex items-start gap-2 rounded-xl border border-orange-500/35 bg-orange-500/10 dark:bg-orange-500/12 px-3 py-2 text-[11px] sm:text-xs font-medium text-orange-800 dark:text-orange-300">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-orange-600 dark:text-orange-400" />
                <span>
                  Attenzione: carboidrati molto bassi nei giorni OFF, valuta uno scarto più moderato o un aumento della media calorica settimanale{' '}
                  <span className="opacity-80 tabular-nums">
                    ({macroComputation.dayOff.c} g · {dayOffCarbsPerKg.toFixed(1).replace('.', ',')} g/kg)
                  </span>
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: PASTI & MODALITÀ                                             */}
      {/* =================================================================== */}
      {activeTab === 'meals' && (
        <div className="space-y-4">
          {/* Mode Switch Card */}
          <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Utensils className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Modalità di erogazione al cliente
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setMode('structured_meals')}
                className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                  mode === 'structured_meals'
                    ? 'border-emerald-500 bg-emerald-500/10 dark:bg-emerald-500/15 ring-1 ring-emerald-500/30'
                    : 'border-slate-200 dark:border-[#2C2C2E] bg-slate-50/70 dark:bg-[#141416]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                    Pasti strutturati
                  </span>
                  {mode === 'structured_meals' && (
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-[#8E8E93] mt-1">
                  Il cliente vede la suddivisione pasto per pasto (con macro e alimenti guida) e conferma con 1 tap “In Target”.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMode('macro_targets_only')}
                className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                  mode === 'macro_targets_only'
                    ? 'border-emerald-500 bg-emerald-500/10 dark:bg-emerald-500/15 ring-1 ring-emerald-500/30'
                    : 'border-slate-200 dark:border-[#2C2C2E] bg-slate-50/70 dark:bg-[#141416]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                    Solo target macro flessibili
                  </span>
                  {mode === 'macro_targets_only' && (
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-[#8E8E93] mt-1">
                  Approccio flessibile: focus su kcal totali e barre P / C / F giornaliere con registrazione rapida dei pasti.
                </p>
              </button>
            </div>
          </div>

          {/* Meals Distribution Builder */}
          <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Distribuzione sui pasti giornalieri (base Giorno ON)
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-[#8E8E93]">
                  Nei giorni OFF i carboidrati dei pasti vengono scalati automaticamente se la ciclizzazione è attiva.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setMealsTemplate((prev) =>
                      distributeMacrosAcrossMeals(prev, macroComputation.dayOn)
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Auto-distribuisci</span>
                </button>
                <button
                  type="button"
                  onClick={handleAddMeal}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-[#323236] bg-slate-50 dark:bg-[#141416] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#232326] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Pasto</span>
                </button>
              </div>
            </div>

            {/* Sum vs Target Check Strip (includes Fibre g) */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 rounded-xl border border-slate-200/80 dark:border-[#2C2C2E] bg-slate-50/80 dark:bg-[#141416] p-2.5 text-center">
              <div className="col-span-2 sm:col-span-1">
                <span className="block text-[10px] text-slate-500 dark:text-[#8E8E93]">Kcal Pasti</span>
                <span
                  className={`text-xs sm:text-sm font-bold tabular-nums ${
                    Math.abs(mealsSum.kcal - macroComputation.dayOn.kcal) <= 25
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {mealsSum.kcal} / {macroComputation.dayOn.kcal}
                </span>
              </div>
              <div>
                <span className="block text-[10px] text-rose-600 dark:text-rose-400">PRO (g)</span>
                <span className="text-xs sm:text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                  {mealsSum.p} / {macroComputation.dayOn.p}
                </span>
              </div>
              <div>
                <span className="block text-[10px] text-sky-600 dark:text-sky-400">CHO (g)</span>
                <span className="text-xs sm:text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                  {mealsSum.c} / {macroComputation.dayOn.c}
                </span>
              </div>
              <div>
                <span className="block text-[10px] text-emerald-600 dark:text-emerald-400">Fibre (g)</span>
                <span
                  className={`text-xs sm:text-sm font-bold tabular-nums ${
                    mealsSum.fiber > activePreset.ranges.fiber.maxG
                      ? 'text-amber-700 dark:text-amber-400'
                      : Math.abs(mealsSum.fiber - fiberG) <= 5
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {mealsSum.fiber.toFixed(1)} / {fiberG} g
                </span>
              </div>
              <div>
                <span className="block text-[10px] text-amber-600 dark:text-amber-400">FAT (g)</span>
                <span className="text-xs sm:text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                  {mealsSum.f} / {macroComputation.dayOn.f}
                </span>
              </div>
            </div>

            {/* Meal Rows */}
            <div className="space-y-2.5">
              {mealsTemplate.map((meal) => {
                const mealItemsKcal =
                  meal.items && meal.items.length > 0
                    ? Math.round(
                        meal.items.reduce(
                          (acc, it) => acc + (it.kcal || mealMacrosToKcal(it.p, it.c, it.f)),
                          0
                        )
                      )
                    : mealMacrosToKcal(meal.p, meal.c, meal.f);
                const mealFiber =
                  meal.items && meal.items.length > 0
                    ? round1(meal.items.reduce((acc, it) => acc + (it.fiber || 0), 0))
                    : round1(meal.fiber || 0);
                const isExpanded = expandedMealId === meal.id;
                const draft = newItemDraftByMeal[meal.id] ?? EMPTY_FOOD_DRAFT;
                const searchQuery = foodSearchByMeal[meal.id] ?? '';
                const selectedCategory = foodCategoryByMeal[meal.id] ?? 'Tutti';
                const normalizedQuery = searchQuery.trim().toLowerCase();

                const matchingFoods = isExpanded
                  ? foodCatalog.filter((food) => {
                      if (selectedCategory !== 'Tutti' && food.macroGroup !== selectedCategory) {
                        return false;
                      }
                      if (!normalizedQuery) return true;
                      if (food.name.toLowerCase().includes(normalizedQuery)) return true;
                      if (food.macroGroup.toLowerCase().includes(normalizedQuery)) return true;
                      if (food.category?.toLowerCase().includes(normalizedQuery)) return true;
                      return food.aliases?.some((a) => a.toLowerCase().includes(normalizedQuery));
                    })
                  : [];

                return (
                  <div
                    key={meal.id}
                    className="rounded-xl border border-slate-200 dark:border-[#2C2C2E] bg-slate-50/70 dark:bg-[#141416] p-3 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <input
                        type="text"
                        value={meal.name}
                        onChange={(e) => handleUpdateMealField(meal.id, 'name', e.target.value)}
                        className="flex-1 min-w-[140px] bg-transparent text-sm font-semibold text-slate-900 dark:text-white focus:outline-none border-b border-transparent focus:border-emerald-500"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                          {mealItemsKcal} kcal
                        </span>
                        <span className="text-[11px] font-medium tabular-nums text-slate-500 dark:text-[#8E8E93]">
                          Fib {mealFiber.toFixed(1)}g
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedMealId((prev) => (prev === meal.id ? null : meal.id))
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-[#323236] bg-white dark:bg-[#1C1C1E] text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          <span>Alimenti ({meal.items?.length ?? 0})</span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMeal(meal.id)}
                          disabled={mealsTemplate.length <= 1}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 disabled:opacity-30 cursor-pointer"
                          title="Elimina pasto"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <label className="space-y-0.5">
                        <span className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                          Proteine (g)
                        </span>
                        <input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          max={250}
                          value={meal.p}
                          onChange={(e) => handleUpdateMealField(meal.id, 'p', e.target.value)}
                          className="w-full rounded-lg border border-slate-200 dark:border-[#323236] bg-white dark:bg-[#1C1C1E] px-2.5 py-1.5 text-xs font-semibold tabular-nums text-slate-900 dark:text-white"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[10px] font-semibold text-sky-600 dark:text-sky-400">
                          Carboidrati (g)
                        </span>
                        <input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          max={400}
                          value={meal.c}
                          onChange={(e) => handleUpdateMealField(meal.id, 'c', e.target.value)}
                          className="w-full rounded-lg border border-slate-200 dark:border-[#323236] bg-white dark:bg-[#1C1C1E] px-2.5 py-1.5 text-xs font-semibold tabular-nums text-slate-900 dark:text-white"
                        />
                      </label>
                      <div className="space-y-0.5">
                        <span className="block text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                          Fibre (g)
                        </span>
                        <div className="w-full rounded-lg border border-slate-200/80 dark:border-[#2C2C2E] bg-slate-100/80 dark:bg-[#18181B] px-2.5 py-1.5 text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                          {mealFiber.toFixed(1)}
                        </div>
                      </div>
                      <label className="space-y-0.5">
                        <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                          Lipidi (g)
                        </span>
                        <input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          max={150}
                          value={meal.f}
                          onChange={(e) => handleUpdateMealField(meal.id, 'f', e.target.value)}
                          className="w-full rounded-lg border border-slate-200 dark:border-[#323236] bg-white dark:bg-[#1C1C1E] px-2.5 py-1.5 text-xs font-semibold tabular-nums text-slate-900 dark:text-white"
                        />
                      </label>
                    </div>

                    {/* Searchable Food Catalog + Added Food Items with Real-Time Gram Sync */}
                    {isExpanded && (
                      <div className="pt-2.5 border-t border-slate-200/80 dark:border-[#2C2C2E] space-y-2.5">
                        {meal.items.length > 0 && (
                          <div className="space-y-1.5">
                            {meal.items.map((item, idx) => (
                              <div
                                key={`${meal.id}_item_${idx}`}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white dark:bg-[#1C1C1E] border border-slate-200/80 dark:border-[#2C2C2E] px-2.5 py-2 text-xs"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                                      {item.name}
                                    </span>
                                    <div className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-[#323236] bg-slate-50 dark:bg-[#141416] px-1.5 py-0.5">
                                      <input
                                        type="number"
                                        inputMode="decimal"
                                        min={0}
                                        max={3000}
                                        aria-label={`Grammi per ${item.name}`}
                                        value={item.grams}
                                        onChange={(e) =>
                                          handleUpdateAddedItemGrams(meal.id, idx, e.target.value)
                                        }
                                        className="w-12 text-right bg-transparent text-xs font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none"
                                      />
                                      <span className="text-[10px] text-slate-500">g</span>
                                    </div>
                                  </div>
                                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] tabular-nums text-slate-500 dark:text-[#8E8E93]">
                                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                      {item.kcal} kcal
                                    </span>
                                    <span>·</span>
                                    <span>P {item.p}g</span>
                                    <span>C {item.c}g</span>
                                    <span className="text-emerald-700 dark:text-emerald-400">
                                      Fib {(item.fiber ?? 0).toFixed(1)}g
                                    </span>
                                    <span>F {item.f}g</span>
                                  </div>
                                  {item.equivalents && item.equivalents.length > 0 && (
                                    <span className="block text-[10px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                                      Alt: {item.equivalents.map((eq) => `${eq.name} ${eq.grams}g`).join(', ')}
                                    </span>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveFoodItemFromMeal(meal.id, idx)}
                                  className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                                  title="Rimuovi alimento"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Compact Food Selector: 4-Category Filter + Single Inline Row (Search | Grams | + Aggiungi) */}
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {MEAL_FOOD_CATEGORY_TABS.map((catTab) => {
                              const isActiveCat = selectedCategory === catTab.id;
                              return (
                                <button
                                  key={`${meal.id}_cat_${catTab.id}`}
                                  type="button"
                                  onClick={() => {
                                    setFoodCategoryByMeal((prev) => ({
                                      ...prev,
                                      [meal.id]: catTab.id,
                                    }));
                                    setOpenFoodDropdownMealId(meal.id);
                                  }}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                                    isActiveCat
                                      ? catTab.activeClass
                                      : 'border-slate-200 dark:border-[#323236] bg-white dark:bg-[#1C1C1E] text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-[#45454A]'
                                  }`}
                                >
                                  {!isActiveCat && (
                                    <span className={`w-1.5 h-1.5 rounded-full ${catTab.dotClass}`} />
                                  )}
                                  <span>{catTab.label}</span>
                                  <span className="text-[10px] opacity-75 tabular-nums">
                                    ({foodCategoryCounts[catTab.id]})
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          <div className="relative">
                            <div className="flex items-center gap-1.5">
                              <div className="relative flex-1 min-w-0 flex items-center">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
                                <input
                                  type="text"
                                  placeholder={`Cerca tra ${foodCategoryCounts[selectedCategory]} alimenti (${selectedCategory})...`}
                                  value={searchQuery}
                                  onFocus={() => setOpenFoodDropdownMealId(meal.id)}
                                  onChange={(e) => {
                                    const q = e.target.value;
                                    setFoodSearchByMeal((prev) => ({ ...prev, [meal.id]: q }));
                                    setOpenFoodDropdownMealId(meal.id);
                                    setNewItemDraftByMeal((prev) => ({
                                      ...prev,
                                      [meal.id]: { ...draft, name: q, per100g: undefined },
                                    }));
                                  }}
                                  className="w-full rounded-lg border border-slate-200 dark:border-[#323236] bg-white dark:bg-[#1C1C1E] pl-8 pr-7 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                                />
                                {(searchQuery || openFoodDropdownMealId === meal.id) && (
                                  <button
                                    type="button"
                                    aria-label="Chiudi ricerca alimenti"
                                    onClick={() => {
                                      if (openFoodDropdownMealId === meal.id) {
                                        setOpenFoodDropdownMealId(null);
                                      } else {
                                        setFoodSearchByMeal((prev) => ({ ...prev, [meal.id]: '' }));
                                        setNewItemDraftByMeal((prev) => ({
                                          ...prev,
                                          [meal.id]: { ...EMPTY_FOOD_DRAFT },
                                        }));
                                      }
                                    }}
                                    className="absolute right-2 p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>

                              <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#323236] bg-white dark:bg-[#1C1C1E] px-2 py-2 shrink-0">
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  min={1}
                                  max={3000}
                                  aria-label="Grammatura alimento (g)"
                                  placeholder="100"
                                  value={draft.grams}
                                  onChange={(e) => handleChangeDraftGrams(meal.id, e.target.value)}
                                  className="w-12 text-right bg-transparent text-xs font-semibold tabular-nums text-slate-900 dark:text-white focus:outline-none"
                                />
                                <span className="text-[11px] font-medium text-slate-500 dark:text-[#8E8E93]">
                                  g
                                </span>
                              </div>

                              <button
                                type="button"
                                disabled={!draft.name.trim()}
                                onClick={() => handleAddFoodItemToMeal(meal.id)}
                                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer shrink-0 transition-colors"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Aggiungi</span>
                              </button>
                            </div>

                            {openFoodDropdownMealId === meal.id && (
                              <div className="mt-1 rounded-xl border border-slate-200 dark:border-[#323236] bg-white dark:bg-[#1C1C1E] shadow-lg overflow-hidden z-20">
                                <div className="flex items-center justify-between px-3 py-1.5 bg-slate-50 dark:bg-[#161618] border-b border-slate-100 dark:border-[#262629] text-[10px] font-medium text-slate-500 dark:text-[#8E8E93]">
                                  <span className="tabular-nums">
                                    {matchingFoods.length} alimenti in {selectedCategory}
                                  </span>
                                  <span>Valori per 100 g</span>
                                </div>
                                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-[#262629]">
                                  {matchingFoods.length > 0 ? (
                                    matchingFoods.map((food) => (
                                      <button
                                        key={`${meal.id}_opt_${food.id}`}
                                        type="button"
                                        onClick={() => handleSelectFoodFromCatalog(meal.id, food)}
                                        className="w-full text-left px-3 py-2 hover:bg-emerald-500/10 dark:hover:bg-emerald-500/15 transition-colors cursor-pointer"
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                            {food.name}
                                          </span>
                                          <div className="flex items-center gap-1.5 shrink-0">
                                            <span
                                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${getMacroGroupBadgeClass(
                                                food.macroGroup
                                              )}`}
                                            >
                                              {food.macroGroup}
                                            </span>
                                            {food.source === 'shared_catalog' && (
                                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[9px] font-bold">
                                                Cloud
                                              </span>
                                            )}
                                            <span className="text-[11px] font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                                              {food.kcal} kcal
                                            </span>
                                          </div>
                                        </div>
                                        <div className="text-[10px] tabular-nums text-slate-500 dark:text-[#8E8E93] mt-0.5">
                                          P {food.p}g · C {food.c}g · Fib {food.fiber}g · F {food.f}g
                                          {food.category ? ` · ${food.category}` : ''}
                                        </div>
                                      </button>
                                    ))
                                  ) : (
                                    <div className="px-3 py-2.5 text-xs text-slate-500 dark:text-[#8E8E93]">
                                      Nessun alimento trovato in {selectedCategory}. Prova un&apos;altra categoria o cerca per nome.
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            type="text"
                            placeholder="Equivalente opz. (es. Riso basmati)"
                            value={draft.equivName}
                            onChange={(e) =>
                              setNewItemDraftByMeal((prev) => ({
                                ...prev,
                                [meal.id]: { ...draft, equivName: e.target.value },
                              }))
                            }
                            className="flex-1 min-w-[140px] rounded-lg border border-slate-200 dark:border-[#323236] bg-white dark:bg-[#1C1C1E] px-2 py-1.5 text-xs text-slate-900 dark:text-white"
                          />
                          <input
                            type="number"
                            inputMode="decimal"
                            placeholder="g eq."
                            value={draft.equivGrams}
                            onChange={(e) =>
                              setNewItemDraftByMeal((prev) => ({
                                ...prev,
                                [meal.id]: { ...draft, equivGrams: e.target.value },
                              }))
                            }
                            className="w-20 rounded-lg border border-slate-200 dark:border-[#323236] bg-white dark:bg-[#1C1C1E] px-2 py-1.5 text-xs text-slate-900 dark:text-white"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 4: CHECK-IN & RICALIBRAZIONE                                    */}
      {/* =================================================================== */}
      {activeTab === 'checkin' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Andamento diario alimentare (ultimi 30 giorni)
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-[#8E8E93]">
                Media mobile del peso mattutino, aderenza reale e ricalibrazione rapida del piano.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadHistory()}
              disabled={historyLoading}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-[#323236] bg-white dark:bg-[#1C1C1E] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#232326] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${historyLoading ? 'animate-spin' : ''}`} />
              <span>Aggiorna storico</span>
            </button>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] p-3.5">
              <span className="text-[11px] text-slate-500 dark:text-[#8E8E93]">Media Peso 7gg</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                  {rollingStats.current7dWeightAvg !== null
                    ? `${rollingStats.current7dWeightAvg.toFixed(1)} kg`
                    : '—'}
                </span>
                {rollingStats.weightDeltaKg !== null && (
                  <span
                    className={`inline-flex items-center text-[11px] font-semibold tabular-nums ${
                      rollingStats.weightDeltaKg >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {rollingStats.weightDeltaKg >= 0 ? (
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    ) : (
                      <ArrowDownRight className="w-3.5 h-3.5" />
                    )}
                    {rollingStats.weightDeltaKg > 0 ? '+' : ''}
                    {rollingStats.weightDeltaKg.toFixed(2)} kg
                  </span>
                )}
              </div>
              <span className="text-[10px] text-slate-500 dark:text-[#8E8E93]">
                {rollingStats.previous7dWeightAvg !== null
                  ? `7gg prec: ${rollingStats.previous7dWeightAvg.toFixed(1)} kg`
                  : 'Confronto attivo da 2 settimane'}
              </span>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] p-3.5">
              <span className="text-[11px] text-slate-500 dark:text-[#8E8E93]">Aderenza Media 7gg</span>
              <p className="text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                {rollingStats.avgAdherence7d !== null ? `${rollingStats.avgAdherence7d}%` : '—'}
              </p>
              <span className="text-[10px] text-slate-500 dark:text-[#8E8E93]">
                {rollingStats.avgKcal7d !== null
                  ? `Media assunta: ${rollingStats.avgKcal7d} kcal`
                  : 'Nessun diario registrato'}
              </span>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] p-3.5">
              <span className="text-[11px] text-slate-500 dark:text-[#8E8E93]">Idratazione Media</span>
              <p className="text-lg font-bold tabular-nums text-sky-700 dark:text-sky-400 mt-1 flex items-center gap-1">
                <Droplets className="w-4 h-4 shrink-0" />
                <span>
                  {rollingStats.avgWaterMl7d !== null
                    ? `${(rollingStats.avgWaterMl7d / 1000).toFixed(2)} L`
                    : '—'}
                </span>
              </p>
              <span className="text-[10px] text-slate-500 dark:text-[#8E8E93]">
                {rollingStats.totalDaysLogged} giorni registrati
              </span>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] p-3.5">
              <span className="text-[11px] text-slate-500 dark:text-[#8E8E93]">Check-in (1–5)</span>
              <div className="flex items-center gap-2.5 mt-1.5 text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                <span>En: {rollingStats.avgEnergy7d ?? '—'}</span>
                <span>Fa: {rollingStats.avgHunger7d ?? '—'}</span>
                <span>So: {rollingStats.avgSleep7d ?? '—'}</span>
              </div>
              <span className="text-[10px] text-slate-500 dark:text-[#8E8E93]">
                Energia · Fame · Sonno
              </span>
            </div>
          </div>

          {/* Quick Plan Recalibration Box */}
          <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/8 dark:bg-emerald-500/12 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Ricalibrazione calorica rapida
                  </h3>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Mantiene invariate Proteine ({macroComputation.dayOn.p}g) e Lipidi ({macroComputation.dayOn.f}g), ricalcolando automaticamente Carboidrati e pasti.
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold tabular-nums px-2.5 py-1 rounded-lg bg-white dark:bg-[#1C1C1E] border border-emerald-500/30 text-emerald-800 dark:text-emerald-300">
                Attuale: ON {macroComputation.dayOn.kcal} · OFF {macroComputation.dayOff.kcal} kcal
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={savingPlan}
                onClick={() => void handleQuickRecalibrate(-150, true)}
                className="px-3 py-2 rounded-xl border border-rose-500/40 bg-rose-500/12 text-xs font-semibold text-rose-800 dark:text-rose-300 hover:bg-rose-500/20 transition-colors cursor-pointer disabled:opacity-50"
              >
                −150 kcal e Salva
              </button>
              <button
                type="button"
                disabled={savingPlan}
                onClick={() => void handleQuickRecalibrate(-100, false)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-[#323236] bg-white dark:bg-[#1C1C1E] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#242428] transition-colors cursor-pointer"
              >
                −100 kcal (anteprima)
              </button>
              <button
                type="button"
                disabled={savingPlan}
                onClick={() => void handleQuickRecalibrate(100, false)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-[#323236] bg-white dark:bg-[#1C1C1E] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#242428] transition-colors cursor-pointer"
              >
                +100 kcal (anteprima)
              </button>
              <button
                type="button"
                disabled={savingPlan}
                onClick={() => void handleQuickRecalibrate(150, true)}
                className="px-3 py-2 rounded-xl border border-emerald-500/40 bg-emerald-600 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                +150 kcal e Salva
              </button>
            </div>
          </div>

          {/* Rolling Weight & Adherence Chart */}
          {rollingStats.chartPoints.length > 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  Trend Peso Mattutino (Media Mobile 7gg) & Aderenza (%)
                </span>
              </div>
              <div className="w-full h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={rollingStats.chartPoints} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={isKvoTheme ? kvoPalette.cardBorder : isDark ? '#2C2C2E' : '#E2E8F0'}
                    />
                    <XAxis
                      dataKey="shortDate"
                      tick={{
                        fontSize: 11,
                        fill: isKvoTheme
                          ? kvoPalette.textSecondary
                          : isDark
                          ? '#8E8E93'
                          : '#64748B',
                      }}
                    />
                    <YAxis
                      yAxisId="weight"
                      domain={['dataMin - 1', 'dataMax + 1']}
                      tick={{
                        fontSize: 11,
                        fill: isKvoTheme
                          ? kvoPalette.textSecondary
                          : isDark
                          ? '#8E8E93'
                          : '#64748B',
                      }}
                    />
                    <YAxis
                      yAxisId="adherence"
                      orientation="right"
                      domain={[0, 100]}
                      tick={{
                        fontSize: 11,
                        fill: isKvoTheme
                          ? kvoPalette.nutrizione
                          : isDark
                          ? '#10B981'
                          : '#059669',
                      }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isKvoTheme
                          ? kvoPalette.cardBg
                          : isDark
                          ? '#1C1C1E'
                          : '#FFFFFF',
                        borderColor: isKvoTheme
                          ? kvoPalette.cardBorder
                          : isDark
                          ? '#323236'
                          : '#E2E8F0',
                        color: isKvoTheme ? kvoPalette.textPrimary : undefined,
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Line
                      yAxisId="weight"
                      type="monotone"
                      dataKey="weightKg"
                      name="Peso (kg)"
                      stroke={isKvoTheme ? kvoPalette.textSecondary : '#94A3B8'}
                      strokeWidth={1.5}
                      dot={{ r: 3 }}
                      connectNulls
                    />
                    <Line
                      yAxisId="weight"
                      type="monotone"
                      dataKey="rollingWeightKg"
                      name="Media Mobile 7gg (kg)"
                      stroke={isKvoTheme ? kvoPalette.valutazione : '#3B82F6'}
                      strokeWidth={2.5}
                      dot={false}
                      connectNulls
                    />
                    <Line
                      yAxisId="adherence"
                      type="monotone"
                      dataKey="adherenceScore"
                      name="Aderenza (%)"
                      stroke={isKvoTheme ? kvoPalette.nutrizione : '#10B981'}
                      strokeWidth={2}
                      strokeDasharray="4 3"
                      dot={{ r: 2 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-[#323236] bg-slate-50/70 dark:bg-[#141416] p-6 text-center space-y-1.5">
              <Activity className="w-6 h-6 text-slate-400 mx-auto" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Nessun diario giornaliero compilato dal cliente
              </p>
              <p className="text-xs text-slate-500 dark:text-[#8E8E93]">
                Appena {client.firstName} inizierà a registrare i pasti e il check-in mattutino, qui vedrai la media mobile del peso e lo score di aderenza.
              </p>
            </div>
          )}

          {/* Recent Daily Logs List */}
          {diaryHistory.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-200 dark:border-[#2C2C2E] text-xs font-semibold text-slate-700 dark:text-slate-200">
                Ultimi check-in registrati
              </div>
              <div className="divide-y divide-slate-100 dark:divide-[#262629]">
                {diaryHistory.slice(0, 14).map((row) => (
                  <div
                    key={row.date}
                    className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                        {formatItalianDate(row.date)}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          row.dayType === 'ON'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-200/80 dark:bg-[#2C2C2E] text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {row.dayType}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 tabular-nums text-slate-600 dark:text-[#A1A1AA]">
                      <span>
                        Peso:{' '}
                        <strong className="text-slate-900 dark:text-white">
                          {row.morningCheckIn?.weightKg
                            ? `${row.morningCheckIn.weightKg.toFixed(1)} kg`
                            : '—'}
                        </strong>
                      </span>
                      <span>
                        Assunto:{' '}
                        <strong className="text-slate-900 dark:text-white">
                          {row.totalsConsumed?.kcal ?? 0} kcal
                        </strong>
                      </span>
                      <span>
                        Acqua: <strong>{row.waterMl ?? 0} ml</strong>
                      </span>
                      <span
                        className={`font-bold ${
                          row.adherenceScore >= 85
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : row.adherenceScore >= 65
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {row.adherenceScore}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Persistent Save Footer Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
              ON {macroComputation.dayOn.kcal} kcal · OFF {macroComputation.dayOff.kcal} kcal
            </span>
            <span className="text-slate-400">·</span>
            <span className="text-slate-600 dark:text-[#A1A1AA]">
              {mode === 'structured_meals' ? 'Pasti strutturati' : 'Solo target macro'}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-[#8E8E93] mt-0.5">
            {lastSavedAt
              ? `Ultimo salvataggio: ${new Date(lastSavedAt).toLocaleString('it-IT', {
                  day: '2-digit',
                  month: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                })}`
              : 'Piano non ancora salvato su cloud per questo cliente.'}
          </p>
        </div>

        <button
          type="button"
          disabled={savingPlan || !isFactorialValid}
          onClick={() => void handleSavePlan()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors cursor-pointer shrink-0"
        >
          {savingPlan ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          <span>{savingPlan ? 'Salvataggio...' : 'Salva e Attiva Piano'}</span>
        </button>
      </div>
    </div>
  );
}
