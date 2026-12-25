export type BmrFormula = 'mifflin' | 'harris' | 'schofield';

export type DetMode = 'laf' | 'factorial' | 'empirical';

export type EmpiricalWindowDays = 14 | 28;

export type LafLevel =
  | 'sedentario'
  | 'leggermente_attivo'
  | 'moderatamente_attivo'
  | 'attivo'
  | 'molto_attivo';

export type PregnancyStatus = 'none' | 'trimester_1' | 'trimester_2' | 'trimester_3';

export type AthleteWeightBasis = 'auto' | 'actual' | 'ffm' | 'ideal24';

export type AthleteVolumeLevel =
  | 'abilita'
  | 'basso'
  | 'moderato'
  | 'elevato'
  | 'molto_elevato';

export type FatTargetMode = 'percent' | 'g_per_kg';

export type WaterTargetMode = 'weight_35' | 'kcal_1' | 'manual';

export type MealType =
  | 'breakfast'
  | 'morning_snack'
  | 'lunch'
  | 'afternoon_snack'
  | 'dinner';

export type FoodMacroCategory = 'Carboidrati' | 'Proteine' | 'Grassi';

export type MetIntensityLevel = 'leggero' | 'moderato' | 'intenso';

export type EnergyPhase = 'cutting' | 'maintenance' | 'bulking';

export type SubjectLevel = 'sedentary' | 'intermediate' | 'advanced';

export type EiSourceMode = 'target' | 'diary7d';

export type SafetyLevel = 'green' | 'yellow' | 'red';

export interface FactorialActivityEntry {
  activityId: string;
  hours: number;
}

export interface NutritionTargetConfig {
  bmrFormula: BmrFormula;
  detMode: DetMode;
  lafLevel: LafLevel;
  /** Optional custom numeric LAF factor (e.g. 1.00–3.00) used in Operator Personal Profile */
  customLafValue?: number | null;
  factorialActivities: FactorialActivityEntry[];
  empiricalWindowDays?: EmpiricalWindowDays;
  empiricalTdeeKcal?: number | null;
  pregnancyStatus: PregnancyStatus;
  calorieDeltaKcal: number;
  macroPreset: 'larn' | 'athlete' | 'custom';
  larnCarbPercent: number;
  larnFatPercent: number;
  larnProteinGPerKg: number;
  athleteWeightBasis: AthleteWeightBasis;
  athleteVolume: AthleteVolumeLevel;
  athleteCarbGPerKg: number;
  athleteProteinGPerKg: number;
  athleteFatMode: FatTargetMode;
  athleteFatPercent: number;
  athleteFatGPerKg: number;
  isManualTargetOverride: boolean;
  targetKcal: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
  targetFiberG: number;
  targetSaturatedFatMaxG: number;
  waterTargetMode: WaterTargetMode;
  manualWaterTargetMl: number;
  updatedAt?: string;
}

export interface FoodItem {
  id: string;
  name: string;
  aliases?: string[];
  category: string;
  macroCategory: FoodMacroCategory;
  defaultUnit: 'g' | 'ml';
  pieceGrams?: number;
  pieceLabel?: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  saturatedFat: number;
  fiber: number;
  isCustom?: boolean;
}

export interface FoodLogEntry {
  id: string;
  meal: MealType;
  foodId: string;
  foodName: string;
  quantity: number;
  unit: 'g' | 'ml';
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  saturatedFat: number;
  fiber: number;
  createdAt: string;
}

export interface WaterLogEntry {
  id: string;
  amountMl: number;
  createdAt: string;
}

export interface DailyNutritionLog {
  date: string;
  entries: FoodLogEntry[];
  waterEntries: WaterLogEntry[];
}

export interface MealPlanGuideItem {
  id: string;
  foodId: string;
  foodName: string;
  quantity: number;
  unit: 'g' | 'ml';
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  saturatedFat: number;
  fiber: number;
}

export interface MealPlanGuideMeal {
  items: MealPlanGuideItem[];
  notes: string;
}

export interface MealPlanGuide {
  meals: Record<MealType, MealPlanGuideMeal>;
  updatedAt?: string;
}

export interface MealPlanGuideEntry extends MealPlanGuide {
  id: string;
  title: string;
}

export interface SweatLossRecord {
  id: string;
  date: string;
  createdAt: string;
  preWeightKg: number;
  postWeightKg: number;
  fluidsMl: number;
  foodG: number;
  urineMl: number;
  sweatLossMl: number;
  dehydrationPercent: number;
  isWarning: boolean;
  rehydrationMinMl: number;
  rehydrationMaxMl: number;
  notes?: string;
}

export interface SportSessionRecord {
  id: string;
  date: string;
  activityId: string;
  activityName: string;
  met: number;
  minutes: number;
  intensity?: MetIntensityLevel;
  createdAt?: string;
}

export interface EnergyManagementConfig {
  phase: EnergyPhase;
  subjectLevel: SubjectLevel;
  phasePercent: number;
  extremePhaseConfirmed: boolean;
  sedentaryBulkAcknowledged: boolean;
  manualTdeeKcal: number | null;
  manualTdeeDate: string | null;
  customRateMinPct: number | null;
  customRateMaxPct: number | null;
  eiSource: EiSourceMode;
  eeeDailyKcal: number | null;
  eeeOrigin: 'met' | 'manual' | null;
}

export interface TdeeHistoryEntry {
  id: string;
  date: string;
  tdeeKcal: number;
  source?: string;
  notes?: string;
  createdAt?: string;
}

export interface WeeklyWellnessScores {
  sleep: number;
  daytimeEnergy: number;
  hungerSatiety: number;
  moodIrritability: number;
  muscleRecovery: number;
  trainingPerformance: number;
  libido: number | null;
  injuryIllness: number;
}

export interface WeeklyWellnessFlags {
  menstrualChanges: boolean;
  persistentFatigue: boolean;
  restrictiveEating: boolean;
}

export interface WeeklyWellnessEntry {
  id: string;
  date: string;
  createdAt: string;
  scores: WeeklyWellnessScores;
  averageScore: number;
  flags: WeeklyWellnessFlags;
  eaSnapshot: number | null;
  notes?: string;
}

export interface EnergySafetyState {
  config: EnergyManagementConfig;
  tdeeHistory: TdeeHistoryEntry[];
  wellnessHistory: WeeklyWellnessEntry[];
}

export interface ClientNutritionState {
  targetConfig: NutritionTargetConfig;
  customFoods: FoodItem[];
  dailyLogs: Record<string, DailyNutritionLog>;
  sweatChecks: SweatLossRecord[];
  energySafety: EnergySafetyState;
  mealPlanGuides: MealPlanGuideEntry[];
  mealPlanGuide?: MealPlanGuide;
  energyExpenditureCompleted?: boolean;
  energyExpenditureUpdatedAt?: string;
  sportSessions: SportSessionRecord[];
}

// ============================================================================
// Firestore Nutrition Plans & Daily Food Logs (Subcollections under clients/)
// ============================================================================

export interface MacroTargets {
  kcal: number;
  p: number; // Proteine (g)
  c: number; // Carboidrati (g)
  f: number; // Lipidi (g)
  fiber?: number; // Fibre (g)
}

export interface MealFoodItem {
  name: string;
  grams: number;
  kcal: number;
  p: number;
  c: number;
  f: number;
  fiber?: number;
  per100g?: {
    kcal: number;
    p: number;
    c: number;
    f: number;
    fiber: number;
  };
  equivalents?: { name: string; grams: number }[];
}

export interface MealTemplate {
  id: string;
  name: string; // es. "Colazione", "Post-Workout"
  p: number;
  c: number;
  f: number;
  fiber?: number;
  items: MealFoodItem[];
}

export interface PersistedFactorialBlock {
  id: string;
  label: string;
  par: number;
  hours: number;
  occupationId?: string;
  category?: string;
  source?: 'base' | 'fao_larn' | 'compendium_2024';
  manualParOverride?: boolean;
}

export interface PersistedExtraSportActivity {
  id: string;
  occupationId: string;
  label: string;
  hours: number;
  category?: string;
  source?: 'fao_larn' | 'compendium_2024';
}

// Documento: clients/{kvcId}/nutrition_plans/{planId}
export interface NutritionPlan {
  id?: string;
  isActive: boolean;
  createdAt: string; // ISO string
  mode: 'structured_meals' | 'macro_targets_only';
  metabolicProfile: {
    formula: 'Katch-McArdle' | 'Cunningham' | 'Mifflin-St Jeor' | 'LARN';
    weightKg: number;
    ffmKg?: number;
    bmr: number;
    lafOn: number;
    lafOff: number;
    lafWeeklyAvg: number;
    tdeeWeeklyAvg: number;
    trainingDaysPerWeek?: number;
    factorialBlocks?: {
      on: PersistedFactorialBlock[];
      off: PersistedFactorialBlock[];
    };
    weeklyExtraSports?: Record<string, PersistedExtraSportActivity[]>;
    calendarDurationOverrides?: Record<string, number>;
  };
  targets: {
    goal: 'hypertrophy' | 'recomp' | 'cut' | 'endurance';
    cyclingEnabled: boolean;
    dayOn: MacroTargets;
    dayOff: MacroTargets;
  };
  mealsTemplate: MealTemplate[];
}

export interface MealLogEntry {
  mealId: string;
  status: 'completed_as_planned' | 'custom_logged' | 'skipped';
  kcal: number;
  p: number;
  c: number;
  f: number;
  fiber?: number;
}

// Documento: clients/{kvcId}/food_logs/{YYYY-MM-DD}
export interface DailyFoodLog {
  planId: string;
  dayType: 'ON' | 'OFF';
  morningCheckIn?: {
    weightKg?: number;
    energy?: number; // 1-5
    hunger?: number; // 1-5
    sleep?: number; // 1-5
  };
  waterMl: number;
  mealsLog: MealLogEntry[];
  totalsConsumed: MacroTargets;
  adherenceScore: number; // 0-100%
}

