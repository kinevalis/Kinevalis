export type BmrFormula = 'mifflin' | 'harris' | 'schofield';

export type DetMode = 'laf' | 'factorial' | 'empirical';

export type EmpiricalWindowDays = 14 | 28;

export type LafLevel =
  | 'sedentario'
  | 'leggermente_attivo'
  | 'moderatamente_attivo'
  | 'attivo'
  | 'molto_attivo';

export type MacroPreset = 'larn' | 'athlete' | 'custom';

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

export type FoodCategory =
  | 'Cereali e derivati'
  | 'Proteine e carni'
  | 'Pesce'
  | 'Uova e latticini'
  | 'Legumi'
  | 'Frutta'
  | 'Verdura'
  | 'Grassi e frutta secca'
  | 'Integratori'
  | 'Bevande e altro'
  | 'Personalizzato';

export type FoodMacroCategory = 'Carboidrati' | 'Proteine' | 'Grassi';

export interface FoodItem {
  id: string;
  name: string;
  aliases?: string[];
  category: FoodCategory;
  macroCategory: FoodMacroCategory;
  defaultUnit: 'g' | 'ml';
  /** Approximate weight in g/ml for 1 natural unit/piece (e.g. 1 uovo = 60g, 1 banana = 120g) */
  pieceGrams?: number;
  pieceLabel?: string;
  /** Values per 100g or 100ml */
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
  date: string; // YYYY-MM-DD
  entries: FoodLogEntry[];
  waterEntries: WaterLogEntry[];
}

export interface FactorialActivityEntry {
  activityId: string;
  hours: number;
}

export type PregnancyStatus = 'none' | 'trimester_1' | 'trimester_2' | 'trimester_3';

export interface NutritionTargetConfig {
  bmrFormula: BmrFormula;
  detMode: DetMode;
  lafLevel: LafLevel;
  factorialActivities: FactorialActivityEntry[];
  /** Selected time window for empirical TDEE calibration (14 or 28 days) */
  empiricalWindowDays?: EmpiricalWindowDays;
  /** Cached empirical TDEE kcal applied when detMode === 'empirical' */
  empiricalTdeeKcal?: number | null;
  /** Optional physiological pregnancy state (only applicable if sex === 'F') */
  pregnancyStatus?: PregnancyStatus;
  /** Optional calorie delta vs DET (e.g., -300 cut, +250 bulk) */
  calorieDeltaKcal: number;
  macroPreset: MacroPreset;
  /** LARN sliders */
  larnCarbPercent: number; // 45-60
  larnFatPercent: number; // 20-35
  larnProteinGPerKg: number; // default 0.9
  /** Athlete settings */
  athleteWeightBasis?: AthleteWeightBasis;
  athleteVolume: AthleteVolumeLevel;
  athleteCarbGPerKg: number;
  athleteProteinGPerKg: number;
  athleteFatMode: FatTargetMode;
  athleteFatPercent: number;
  athleteFatGPerKg: number;
  /** True when the Operator explicitly overrode targetKcal or macro grams manually */
  isManualTargetOverride?: boolean;
  /** Active daily targets (always editable manually) */
  targetKcal: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
  targetFiberG: number;
  targetSaturatedFatMaxG: number;
  /** Hydration target settings */
  waterTargetMode: WaterTargetMode;
  manualWaterTargetMl: number;
  updatedAt?: string;
}

export interface SweatLossRecord {
  id: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
  preWeightKg: number;
  postWeightKg: number;
  fluidsMl: number;
  foodG: number;
  urineMl: number;
  sweatLossMl: number;
  dehydrationPercent: number;
  isWarning: boolean; // > 2%
}

export type EnergyPhase = 'cutting' | 'maintenance' | 'bulking';

export type SubjectLevel = 'sedentary' | 'intermediate' | 'advanced';

export type DataOriginTag = 'Misurato' | 'Stimato' | 'Manuale';

export type EiSourceMode = 'target' | 'diary7d';

export type SafetyLevel = 'green' | 'yellow' | 'red';

export interface TdeeHistoryEntry {
  id: string;
  date: string; // YYYY-MM-DD
  tdeeKcal: number;
  origin: 'manual' | 'estimated';
  createdAt: string;
}

export interface WeeklyWellnessScores {
  sleep: number; // 1-5
  daytimeEnergy: number; // 1-5
  hungerSatiety: number; // 1-5
  moodIrritability: number; // 1-5
  muscleRecovery: number; // 1-5
  trainingPerformance: number; // 1-5
  libido: number | null; // 1-5 optional
  injuryIllness: number; // 1-5
}

export interface WeeklyWellnessFlags {
  menstrualChanges: boolean; // only applicable if sex === 'F'
  persistentFatigue: boolean;
  restrictiveEating: boolean;
}

export interface WeeklyWellnessEntry {
  id: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
  scores: WeeklyWellnessScores;
  averageScore: number; // 1.0 - 5.0
  flags: WeeklyWellnessFlags;
  eaSnapshot: number | null; // kcal/kg FFM/day if calculable at save time
  notes?: string;
}

export interface EnergyManagementConfig {
  phase: EnergyPhase;
  subjectLevel: SubjectLevel;
  /** Positive percentage magnitude: deficit % in cutting, surplus % in bulking, 0 in maintenance */
  phasePercent: number;
  /** Explicit professional confirmation for extreme deficit (>25%) or surplus (>20%) */
  extremePhaseConfirmed: boolean;
  /** Confirmation acknowledged when activating Bulking on a sedentary subject */
  sedentaryBulkAcknowledged: boolean;
  /** Optional manual TDEE override (null = use calculated DET) */
  manualTdeeKcal: number | null;
  manualTdeeDate: string | null;
  /** Custom operational weight change target (% body weight / week, positive magnitudes) */
  customRateMinPct: number | null;
  customRateMaxPct: number | null;
  /** Energy Availability parameters */
  eiSource: EiSourceMode;
  eeeDailyKcal: number | null;
  eeeOrigin: 'manual' | 'met' | null;
}

export interface EnergySafetyState {
  config: EnergyManagementConfig;
  tdeeHistory: TdeeHistoryEntry[];
  wellnessHistory: WeeklyWellnessEntry[];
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

export type MetIntensityLevel = 'leggero' | 'moderato' | 'intenso';

export interface SportSessionRecord {
  id: string;
  date: string; // YYYY-MM-DD (local diary date)
  activityId: string;
  activityName: string;
  met: number;
  minutes: number;
  intensity?: MetIntensityLevel;
  createdAt?: string;
}

export interface ClientNutritionState {
  targetConfig: NutritionTargetConfig;
  customFoods: FoodItem[];
  dailyLogs: Record<string, DailyNutritionLog>;
  sweatChecks: SweatLossRecord[];
  energySafety: EnergySafetyState;
  /** Multiple meal plan guides managed by the Operator (canonical) */
  mealPlanGuides: MealPlanGuideEntry[];
  /** Legacy single meal plan guide (auto-migrated into mealPlanGuides on load) */
  mealPlanGuide?: MealPlanGuide;
  /** True once the client has completed the one-time 24h typical day + LAF setup in Diario alimentare */
  energyExpenditureCompleted?: boolean;
  /** ISO timestamp of the latest Dispendio Energetico save by the client */
  energyExpenditureUpdatedAt?: string;
  /** Sport sessions logged by the client in Diario alimentare (synced read-only with MET/kcal to Operator) */
  sportSessions: SportSessionRecord[];
}
