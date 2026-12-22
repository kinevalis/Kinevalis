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
