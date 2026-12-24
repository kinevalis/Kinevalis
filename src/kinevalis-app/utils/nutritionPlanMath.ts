import type { ClientProfile, Sex } from '../types/anthropometry';
import type {
  DailyFoodLog,
  MacroTargets,
  MealLogEntry,
  MealTemplate,
  NutritionPlan,
} from '../types/nutrition';
import type {
  RunningConfig,
  RunningLog,
  ScheduledWorkout,
  TrainingCategory,
  WorkoutRoutine,
  WorkoutSessionRecord,
} from '../types/training';
import type { DailyFoodLogWithDate } from '../services/nutritionFirestore';
import { getTodayIsoDate } from './calculations';

export type BmrFormulaOption = NutritionPlan['metabolicProfile']['formula'];
export type NutritionGoal = NutritionPlan['targets']['goal'];

export interface FactorialBlock {
  id: string;
  label: string;
  par: number;
  hours: number;
}

export interface PresetFactorialBlockDef {
  id: string;
  label: string;
  par: number;
  description: string;
}

export const PRESET_FACTORIAL_BLOCKS: PresetFactorialBlockDef[] = [
  { id: 'sleep', label: 'Sonno / Riposo a letto', par: 1.0, description: 'Riposo notturno completo' },
  { id: 'sedentary', label: 'Sedentario / Scrivania / PC', par: 1.4, description: 'Ufficio, studio, guida, relax seduto' },
  { id: 'light_standing', label: 'In piedi / Faccende leggere', par: 1.85, description: 'Attività domestiche, lavoro leggero in piedi' },
  { id: 'walking', label: 'Camminata / Spostamenti attivi', par: 2.5, description: 'Passi quotidiani, camminata moderata' },
  { id: 'moderate_work', label: 'Lavoro fisico moderato', par: 3.2, description: 'Movimentazione carichi, lavoro manuale attivo' },
  { id: 'resistance', label: 'Allenamento Forza / Palestra', par: 4.5, description: 'Seduta pesi, ipertrofia o forza' },
  { id: 'cardio_mod', label: 'Corsa / Ciclismo / Cardio', par: 6.5, description: 'Endurance aerobico continuo o ritmato' },
  { id: 'hiit_sport', label: 'Sport intenso / HIIT', par: 8.0, description: 'Ripetute ad alta intensità, partite, competizioni' },
];

export const DEFAULT_ON_BLOCKS: FactorialBlock[] = [
  { id: 'sleep', label: 'Sonno / Riposo a letto', par: 1.0, hours: 8.0 },
  { id: 'sedentary', label: 'Sedentario / Scrivania / PC', par: 1.4, hours: 10.5 },
  { id: 'light_standing', label: 'In piedi / Faccende leggere', par: 1.85, hours: 3.0 },
  { id: 'walking', label: 'Camminata / Spostamenti attivi', par: 2.5, hours: 1.0 },
  { id: 'resistance', label: 'Allenamento Forza / Palestra', par: 4.5, hours: 1.5 },
];

export const DEFAULT_OFF_BLOCKS: FactorialBlock[] = [
  { id: 'sleep', label: 'Sonno / Riposo a letto', par: 1.0, hours: 8.0 },
  { id: 'sedentary', label: 'Sedentario / Scrivania / PC', par: 1.4, hours: 12.0 },
  { id: 'light_standing', label: 'In piedi / Faccende leggere', par: 1.85, hours: 3.0 },
  { id: 'walking', label: 'Camminata / Spostamenti attivi', par: 2.5, hours: 1.0 },
];

export interface MacroRangeSpec {
  pctMin: number;
  pctMax: number;
  gPerKgMin: number;
  gPerKgMax: number;
}

export interface FiberRangeSpec {
  pctMin: number;
  pctMax: number;
  gPer1000Min: number;
  gPer1000Max: number;
  minG?: number;
  maxG: number;
  gPerDayLabel: string;
}

export interface GoalPresetMeta {
  id: NutritionGoal;
  label: string;
  shortLabel: string;
  description: string;
  kcalDeltaPct: number; // default % vs TDEE weekly avg
  kcalRangePct: [number, number]; // recommended [min%, max%] vs TDEE
  kcalRangeLabel: string;
  weeklyPaceLabel: string;
  defaultProteinPerKg: number;
  defaultFatPerKg: number;
  defaultFiberPer1000Kcal: number;
  defaultCyclingEnabled: boolean;
  defaultOnBonusPct: number;
  ranges: {
    carbs: MacroRangeSpec;
    protein: MacroRangeSpec;
    fat: MacroRangeSpec;
    fiber: FiberRangeSpec;
  };
  badgeClass: string;
  activeCardClass: string;
  accentDotClass: string;
}

export const GOAL_PRESETS: Record<NutritionGoal, GoalPresetMeta> = {
  recomp: {
    id: 'recomp',
    label: 'Ricomposizione',
    shortLabel: 'Ricomp.',
    description: 'Normocalorica settimanale (0%) per migliorare il rapporto massa magra/grassa.',
    kcalDeltaPct: 0,
    kcalRangePct: [-5, 5],
    kcalRangeLabel: '-5% / +5% vs TDEE',
    weeklyPaceLabel: '0% BW/settimana',
    defaultProteinPerKg: 1.9,
    defaultFatPerKg: 0.9,
    defaultFiberPer1000Kcal: 14.5,
    defaultCyclingEnabled: true,
    defaultOnBonusPct: 8,
    ranges: {
      carbs: { pctMin: 45, pctMax: 65, gPerKgMin: 3.0, gPerKgMax: 12.0 },
      protein: { pctMin: 15, pctMax: 30, gPerKgMin: 1.2, gPerKgMax: 2.2 },
      fat: { pctMin: 20, pctMax: 35, gPerKgMin: 0.5, gPerKgMax: 1.5 },
      fiber: {
        pctMin: 1.5,
        pctMax: 3.0,
        gPer1000Min: 12.6,
        gPer1000Max: 16.7,
        maxG: 45,
        gPerDayLabel: 'max 45 g/die',
      },
    },
    badgeClass:
      'bg-[#0ea5e9]/15 text-[#0ea5e9] border-[#0ea5e9]/35',
    activeCardClass:
      'border-[#0ea5e9] bg-[#0ea5e9]/10 dark:bg-[#0ea5e9]/15 ring-1 ring-[#0ea5e9]/40',
    accentDotClass: 'bg-[#0ea5e9]',
  },
  cut: {
    id: 'cut',
    label: 'Cut / Definizione',
    shortLabel: 'Cut',
    description: 'Deficit mirato (-20%) con proteine elevate a protezione della massa magra.',
    kcalDeltaPct: -20,
    kcalRangePct: [-25, -15],
    kcalRangeLabel: '-15% / -25% vs TDEE',
    weeklyPaceLabel: '-0,5% / -1,0% BW/settimana',
    defaultProteinPerKg: 2.3,
    defaultFatPerKg: 0.75,
    defaultFiberPer1000Kcal: 16.0,
    defaultCyclingEnabled: true,
    defaultOnBonusPct: 8,
    ranges: {
      carbs: { pctMin: 30, pctMax: 55, gPerKgMin: 2.0, gPerKgMax: 5.0 },
      protein: { pctMin: 25, pctMax: 40, gPerKgMin: 1.9, gPerKgMax: 3.2 },
      fat: { pctMin: 15, pctMax: 30, gPerKgMin: 0.5, gPerKgMax: 1.0 },
      fiber: {
        pctMin: 2.0,
        pctMax: 3.5,
        gPer1000Min: 14.0,
        gPer1000Max: 18.0,
        minG: 25,
        maxG: 45,
        gPerDayLabel: 'min 25–30 g/die, max 45 g/die',
      },
    },
    badgeClass:
      'bg-[#f43f5e]/15 text-[#f43f5e] border-[#f43f5e]/35',
    activeCardClass:
      'border-[#f43f5e] bg-[#f43f5e]/10 dark:bg-[#f43f5e]/15 ring-1 ring-[#f43f5e]/40',
    accentDotClass: 'bg-[#f43f5e]',
  },
  hypertrophy: {
    id: 'hypertrophy',
    label: 'Ipertrofia',
    shortLabel: 'Ipertrofia',
    description: 'Surplus controllato (+10%) con carboidrati sostenuti per la sintesi muscolare.',
    kcalDeltaPct: 10,
    kcalRangePct: [5, 20],
    kcalRangeLabel: '+5% / +20% vs TDEE',
    weeklyPaceLabel: '+0,25% / +0,5% BW/settimana',
    defaultProteinPerKg: 1.9,
    defaultFatPerKg: 0.9,
    defaultFiberPer1000Kcal: 13.5,
    defaultCyclingEnabled: true,
    defaultOnBonusPct: 8,
    ranges: {
      carbs: { pctMin: 45, pctMax: 65, gPerKgMin: 4.0, gPerKgMax: 7.0 },
      protein: { pctMin: 15, pctMax: 25, gPerKgMin: 1.6, gPerKgMax: 2.2 },
      fat: { pctMin: 20, pctMax: 35, gPerKgMin: 0.5, gPerKgMax: 1.5 },
      fiber: {
        pctMin: 1.5,
        pctMax: 2.5,
        gPer1000Min: 12.0,
        gPer1000Max: 15.0,
        minG: 30,
        maxG: 45,
        gPerDayLabel: '30–45 g/die',
      },
    },
    badgeClass:
      'bg-[#10b981]/15 text-[#10b981] border-[#10b981]/35',
    activeCardClass:
      'border-[#10b981] bg-[#10b981]/10 dark:bg-[#10b981]/15 ring-1 ring-[#10b981]/40',
    accentDotClass: 'bg-[#10b981]',
  },
  endurance: {
    id: 'endurance',
    label: 'Endurance',
    shortLabel: 'Endurance',
    description: 'Supporto energetico (+5%) con ampia disponibilità glucidica per la resa aerobica.',
    kcalDeltaPct: 5,
    kcalRangePct: [0, 15],
    kcalRangeLabel: '0% / +15% vs TDEE',
    weeklyPaceLabel: '0% / +0,25% BW/settimana',
    defaultProteinPerKg: 1.7,
    defaultFatPerKg: 0.9,
    defaultFiberPer1000Kcal: 13.5,
    defaultCyclingEnabled: true,
    defaultOnBonusPct: 10,
    ranges: {
      carbs: { pctMin: 45, pctMax: 65, gPerKgMin: 5.0, gPerKgMax: 10.0 },
      protein: { pctMin: 15, pctMax: 25, gPerKgMin: 1.4, gPerKgMax: 2.0 },
      fat: { pctMin: 20, pctMax: 30, gPerKgMin: 0.8, gPerKgMax: 1.2 },
      fiber: {
        pctMin: 1.5,
        pctMax: 2.5,
        gPer1000Min: 12.0,
        gPer1000Max: 15.0,
        maxG: 45,
        gPerDayLabel: 'max 45 g/die',
      },
    },
    badgeClass:
      'bg-[#f59e0b]/15 text-[#f59e0b] border-[#f59e0b]/35',
    activeCardClass:
      'border-[#f59e0b] bg-[#f59e0b]/10 dark:bg-[#f59e0b]/15 ring-1 ring-[#f59e0b]/40',
    accentDotClass: 'bg-[#f59e0b]',
  },
};

export function computeRecommendedFiberG(goal: NutritionGoal, weeklyAvgKcal: number): number {
  const preset = GOAL_PRESETS[goal];
  const raw = Math.round((Math.max(1000, weeklyAvgKcal) / 1000) * preset.defaultFiberPer1000Kcal);
  const minG = preset.ranges.fiber.minG ?? 20;
  return Math.max(minG, Math.min(preset.ranges.fiber.maxG, raw));
}

export const BMR_FORMULA_META: Record<
  BmrFormulaOption,
  {
    label: string;
    requiresFfm: boolean;
    equationHint: string;
  }
> = {
  'Katch-McArdle': {
    label: 'Katch-McArdle',
    requiresFfm: true,
    equationHint: '370 + 21.6 × FFM (kg)',
  },
  Cunningham: {
    label: 'Cunningham',
    requiresFfm: true,
    equationHint: '500 + 22.0 × FFM (kg)',
  },
  'Mifflin-St Jeor': {
    label: 'Mifflin-St Jeor',
    requiresFfm: false,
    equationHint: '10×P + 6.25×H − 5×Età (+5 M / −161 F)',
  },
  LARN: {
    label: 'LARN (Schofield)',
    requiresFfm: false,
    equationHint: 'Equazioni LARN 2014 per fascia d’età e sesso',
  },
};

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function calculateBmr(
  formula: BmrFormulaOption,
  params: {
    weightKg: number;
    ffmKg?: number;
    heightCm: number;
    age: number;
    sex: Sex;
  }
): number {
  const weight = Math.max(30, Math.min(200, params.weightKg || 70));
  const height = Math.max(120, Math.min(220, params.heightCm || 175));
  const age = Math.max(12, Math.min(100, params.age || 30));
  const ffm =
    typeof params.ffmKg === 'number' && Number.isFinite(params.ffmKg) && params.ffmKg > 20
      ? params.ffmKg
      : weight * (params.sex === 'M' ? 0.82 : 0.74);

  switch (formula) {
    case 'Katch-McArdle':
      return Math.round(370 + 21.6 * ffm);
    case 'Cunningham':
      return Math.round(500 + 22 * ffm);
    case 'Mifflin-St Jeor':
      return Math.round(10 * weight + 6.25 * height - 5 * age + (params.sex === 'M' ? 5 : -161));
    case 'LARN': {
      // LARN 2014 / Schofield equations (kcal/die)
      if (params.sex === 'M') {
        if (age < 18) return Math.round(17.686 * weight + 658.2);
        if (age < 30) return Math.round(15.057 * weight + 692.2);
        if (age < 60) return Math.round(11.472 * weight + 873.1);
        if (age < 75) return Math.round(11.711 * weight + 587.7);
        return Math.round(9.082 * weight + 658.5);
      } else {
        if (age < 18) return Math.round(13.384 * weight + 692.6);
        if (age < 30) return Math.round(14.818 * weight + 486.6);
        if (age < 60) return Math.round(8.126 * weight + 845.6);
        if (age < 75) return Math.round(9.082 * weight + 658.5);
        return Math.round(9.082 * weight + 658.5);
      }
    }
  }
}

export function sumBlockHours(blocks: FactorialBlock[]): number {
  const total = blocks.reduce((acc, b) => acc + (Number.isFinite(b.hours) ? Math.max(0, b.hours) : 0), 0);
  return round1(total);
}

export function isExact24Hours(blocks: FactorialBlock[]): boolean {
  return Math.abs(sumBlockHours(blocks) - 24) < 0.05;
}

export function balanceBlocksTo24h(blocks: FactorialBlock[]): FactorialBlock[] {
  const total = sumBlockHours(blocks);
  const diff = round1(24 - total);
  if (Math.abs(diff) < 0.05 || blocks.length === 0) return blocks;

  const targetIdx =
    blocks.findIndex((b) => b.id === 'sedentary') !== -1
      ? blocks.findIndex((b) => b.id === 'sedentary')
      : 0;

  return blocks.map((b, idx) => {
    if (idx !== targetIdx) return b;
    return {
      ...b,
      hours: Math.max(0, round1(b.hours + diff)),
    };
  });
}

export function computeLafFromBlocks(blocks: FactorialBlock[]): number {
  const totalHours = blocks.reduce((acc, b) => acc + Math.max(0, b.hours || 0), 0);
  if (totalHours <= 0) return 1.4;
  const weighted = blocks.reduce((acc, b) => acc + Math.max(0, b.hours || 0) * Math.max(0.9, b.par || 1), 0);
  return round2(weighted / totalHours);
}

export function computeWeeklyMetabolicProfile(params: {
  formula: BmrFormulaOption;
  weightKg: number;
  ffmKg?: number;
  heightCm: number;
  age: number;
  sex: Sex;
  onBlocks: FactorialBlock[];
  offBlocks: FactorialBlock[];
  trainingDaysPerWeek: number;
}): NutritionPlan['metabolicProfile'] {
  const daysOn = Math.max(0, Math.min(7, Math.round(params.trainingDaysPerWeek)));
  const daysOff = 7 - daysOn;

  const bmr = calculateBmr(params.formula, {
    weightKg: params.weightKg,
    ffmKg: params.ffmKg,
    heightCm: params.heightCm,
    age: params.age,
    sex: params.sex,
  });

  const lafOn = computeLafFromBlocks(params.onBlocks);
  const lafOff = computeLafFromBlocks(params.offBlocks);
  const lafWeeklyAvg = round2((lafOn * daysOn + lafOff * daysOff) / 7);
  const tdeeWeeklyAvg = Math.round(bmr * lafWeeklyAvg);

  return {
    formula: params.formula,
    weightKg: round1(params.weightKg),
    ...(typeof params.ffmKg === 'number' && Number.isFinite(params.ffmKg) && params.ffmKg > 0
      ? { ffmKg: round1(params.ffmKg) }
      : {}),
    bmr,
    lafOn,
    lafOff,
    lafWeeklyAvg,
    tdeeWeeklyAvg,
    trainingDaysPerWeek: daysOn,
  };
}

export function buildMacroTargetForKcal(
  targetKcal: number,
  proteinG: number,
  fatG: number,
  fiberG?: number
): MacroTargets {
  const safeP = Math.max(0, Math.round(proteinG));
  const safeF = Math.max(0, Math.round(fatG));
  const remainingKcal = targetKcal - safeP * 4 - safeF * 9;
  const safeC = Math.max(0, Math.round(remainingKcal / 4));
  const actualKcal = safeP * 4 + safeC * 4 + safeF * 9;
  return {
    kcal: actualKcal,
    p: safeP,
    c: safeC,
    f: safeF,
    ...(typeof fiberG === 'number' && Number.isFinite(fiberG) && fiberG >= 0
      ? { fiber: Math.round(fiberG) }
      : {}),
  };
}

/**
 * Calcola i target Giorno ON e Giorno OFF mantenendo esatta parità calorica media settimanale.
 * Proteine e Lipidi restano costanti (o vincolati ai grammi configurati), Carboidrati calcolati per differenza.
 */
export function computeMacroTargetsFromKcal(params: {
  weeklyAvgKcal: number;
  proteinG: number;
  fatG: number;
  fiberG?: number;
  cyclingEnabled: boolean;
  onBonusKcal: number;
  trainingDaysPerWeek: number;
}): {
  dayOn: MacroTargets;
  dayOff: MacroTargets;
  weeklyAvgActualKcal: number;
  carbsClampedWarning: boolean;
} {
  const daysOn = Math.max(1, Math.min(6, Math.round(params.trainingDaysPerWeek || 4)));
  const daysOff = 7 - daysOn;
  const baseWeekly = Math.max(1000, Math.round(params.weeklyAvgKcal));
  const safeP = Math.max(0, Math.round(params.proteinG));
  const safeF = Math.max(0, Math.round(params.fatG));
  const safeFiber =
    typeof params.fiberG === 'number' && Number.isFinite(params.fiberG)
      ? Math.max(0, Math.round(params.fiberG))
      : undefined;
  const minKcalFromPF = safeP * 4 + safeF * 9;

  if (!params.cyclingEnabled) {
    const single = buildMacroTargetForKcal(baseWeekly, safeP, safeF, safeFiber);
    return {
      dayOn: single,
      dayOff: { ...single },
      weeklyAvgActualKcal: single.kcal,
      carbsClampedWarning: baseWeekly < minKcalFromPF,
    };
  }

  // Ensure dayOff kcal doesn't drop below P+F kcal
  const maxAllowedDeltaOn = Math.max(
    0,
    Math.floor(((baseWeekly - minKcalFromPF) * daysOff) / daysOn)
  );
  const clampedDeltaOn = Math.max(0, Math.min(Math.round(params.onBonusKcal), maxAllowedDeltaOn));

  const targetOnKcal = baseWeekly + clampedDeltaOn;
  const targetOffKcal = Math.round((baseWeekly * 7 - targetOnKcal * daysOn) / daysOff);

  const dayOn = buildMacroTargetForKcal(targetOnKcal, safeP, safeF, safeFiber);
  const dayOff = buildMacroTargetForKcal(targetOffKcal, safeP, safeF, safeFiber);

  const weeklyAvgActualKcal = Math.round((dayOn.kcal * daysOn + dayOff.kcal * daysOff) / 7);
  const carbsClampedWarning =
    targetOnKcal < minKcalFromPF || targetOffKcal < minKcalFromPF;

  return {
    dayOn,
    dayOff,
    weeklyAvgActualKcal,
    carbsClampedWarning,
  };
}

export function createDefaultMealsTemplate(target: MacroTargets): MealTemplate[] {
  const baseMeals: Array<{ id: string; name: string; pPct: number; cPct: number; fPct: number }> = [
    { id: 'm1', name: 'Colazione', pPct: 0.22, cPct: 0.22, fPct: 0.25 },
    { id: 'm2', name: 'Pranzo', pPct: 0.28, cPct: 0.30, fPct: 0.30 },
    { id: 'm3', name: 'Post-Workout / Spuntino', pPct: 0.22, cPct: 0.26, fPct: 0.15 },
    { id: 'm4', name: 'Cena', pPct: 0.28, cPct: 0.22, fPct: 0.30 },
  ];

  const meals: MealTemplate[] = baseMeals.map((m) => ({
    id: m.id,
    name: m.name,
    p: Math.round(target.p * m.pPct),
    c: Math.round(target.c * m.cPct),
    f: Math.round(target.f * m.fPct),
    items: [],
  }));

  // Adjust rounding residual on the last meal so sum === target exactly
  const sumP = meals.reduce((a, m) => a + m.p, 0);
  const sumC = meals.reduce((a, m) => a + m.c, 0);
  const sumF = meals.reduce((a, m) => a + m.f, 0);
  const last = meals[meals.length - 1];
  last.p = Math.max(0, last.p + (target.p - sumP));
  last.c = Math.max(0, last.c + (target.c - sumC));
  last.f = Math.max(0, last.f + (target.f - sumF));

  return meals;
}

export function distributeMacrosAcrossMeals(
  meals: MealTemplate[],
  target: MacroTargets
): MealTemplate[] {
  if (meals.length === 0) return createDefaultMealsTemplate(target);

  const count = meals.length;
  const next = meals.map((m) => ({
    ...m,
    p: Math.floor(target.p / count),
    c: Math.floor(target.c / count),
    f: Math.floor(target.f / count),
  }));

  const remP = target.p - next.reduce((a, m) => a + m.p, 0);
  const remC = target.c - next.reduce((a, m) => a + m.c, 0);
  const remF = target.f - next.reduce((a, m) => a + m.f, 0);

  for (let i = 0; i < remP; i++) next[i % count].p += 1;
  for (let i = 0; i < remC; i++) next[i % count].c += 1;
  for (let i = 0; i < remF; i++) next[i % count].f += 1;

  return next;
}

export function mealMacrosToKcal(p: number, c: number, f: number): number {
  return Math.round(Math.max(0, p) * 4 + Math.max(0, c) * 4 + Math.max(0, f) * 9);
}

/**
 * Restituisce i target pasto per Giorno ON o Giorno OFF.
 * Se il giorno è OFF e la ciclizzazione è attiva, scala proporzionalmente i carboidrati dei pasti
 * rispetto al rapporto dayOff.c / dayOn.c mantenendo intatti i pasti del template.
 */
export function resolveMealsForDayType(
  plan: NutritionPlan,
  dayType: 'ON' | 'OFF'
): MealTemplate[] {
  const baseMeals =
    plan.mealsTemplate && plan.mealsTemplate.length > 0
      ? plan.mealsTemplate
      : createDefaultMealsTemplate(plan.targets.dayOn);

  if (dayType === 'ON' || !plan.targets.cyclingEnabled) {
    return baseMeals;
  }

  const onC = Math.max(1, plan.targets.dayOn.c);
  const offC = Math.max(0, plan.targets.dayOff.c);
  const ratioC = offC / onC;

  const scaled = baseMeals.map((m) => ({
    ...m,
    c: Math.max(0, Math.round(m.c * ratioC)),
  }));

  // Fix rounding drift on carbs
  const diffC = offC - scaled.reduce((a, m) => a + m.c, 0);
  if (scaled.length > 0 && diffC !== 0) {
    const largestIdx = scaled.reduce(
      (bestIdx, curr, idx, arr) => (curr.c > arr[bestIdx].c ? idx : bestIdx),
      0
    );
    scaled[largestIdx].c = Math.max(0, scaled[largestIdx].c + diffC);
  }

  return scaled;
}

export function computeTotalsFromMealsLog(mealsLog: MealLogEntry[]): MacroTargets {
  let p = 0;
  let c = 0;
  let f = 0;
  let kcal = 0;

  for (const entry of mealsLog) {
    if (entry.status === 'skipped') continue;
    p += Math.max(0, entry.p || 0);
    c += Math.max(0, entry.c || 0);
    f += Math.max(0, entry.f || 0);
    kcal += Math.max(0, entry.kcal || mealMacrosToKcal(entry.p, entry.c, entry.f));
  }

  return {
    kcal: Math.round(kcal),
    p: Math.round(p),
    c: Math.round(c),
    f: Math.round(f),
  };
}

/**
 * Calcola lo score di aderenza (0-100%) confrontando kcal e macro consumati con il target giornaliero.
 * Isolato rigorosamente da qualsiasi caloria da GPS / cardiofrequenzimetro / allenamento.
 */
export function calculateAdherenceScore(
  consumed: MacroTargets,
  target: MacroTargets
): number {
  if (consumed.kcal <= 0 && consumed.p <= 0 && consumed.c <= 0 && consumed.f <= 0) {
    return 0;
  }

  const scoreDimension = (actual: number, goal: number): number => {
    if (goal <= 0) return 100;
    const errRatio = Math.abs(actual - goal) / goal;
    return Math.max(0, Math.min(100, (1 - errRatio) * 100));
  };

  const kcalScore = scoreDimension(consumed.kcal, target.kcal);
  const pScore = scoreDimension(consumed.p, target.p);
  const cScore = scoreDimension(consumed.c, target.c);
  const fScore = scoreDimension(consumed.f, target.f);

  // Weighted adherence: 40% kcal, 30% proteins, 15% carbs, 15% fats
  return Math.round(kcalScore * 0.4 + pScore * 0.3 + cScore * 0.15 + fScore * 0.15);
}

/**
 * Rileva automaticamente se una data è Giorno ON o OFF in base agli allenamenti pianificati o svolti.
 * NOTA: usato ESCLUSIVAMENTE per selezionare la scheda macro ON vs OFF; non aggiunge mai kcal di allenamento.
 */
export function inferDayTypeForDate(client: ClientProfile, dateIso: string): 'ON' | 'OFF' {
  const hasScheduled = client.scheduledWorkouts.some((w) => w.date === dateIso);
  if (hasScheduled) return 'ON';
  const hasCompleted = client.workoutSessions.some((s) => s.date === dateIso);
  if (hasCompleted) return 'ON';
  return 'OFF';
}

export interface RollingDiaryStats {
  totalDaysLogged: number;
  current7dWeightAvg: number | null;
  previous7dWeightAvg: number | null;
  weightDeltaKg: number | null;
  weightDeltaPct: number | null;
  avgAdherence7d: number | null;
  avgKcal7d: number | null;
  avgWaterMl7d: number | null;
  avgEnergy7d: number | null;
  avgHunger7d: number | null;
  avgSleep7d: number | null;
  chartPoints: Array<{
    date: string;
    shortDate: string;
    weightKg: number | null;
    rollingWeightKg: number | null;
    adherenceScore: number;
    kcal: number;
    dayType: 'ON' | 'OFF';
  }>;
}

export function computeRollingWeightStats(
  historyDesc: DailyFoodLogWithDate[]
): RollingDiaryStats {
  const chronological = [...historyDesc].sort((a, b) => a.date.localeCompare(b.date));

  const validWeights = chronological.filter(
    (d) =>
      typeof d.morningCheckIn?.weightKg === 'number' &&
      Number.isFinite(d.morningCheckIn.weightKg) &&
      d.morningCheckIn.weightKg > 0
  );

  const recent7 = chronological.slice(-7);
  const prev7 = chronological.slice(-14, -7);

  const avg = (nums: number[]): number | null => {
    if (nums.length === 0) return null;
    return nums.reduce((a, b) => a + b, 0) / nums.length;
  };

  const recent7Weights = recent7
    .map((d) => d.morningCheckIn?.weightKg)
    .filter((w): w is number => typeof w === 'number' && Number.isFinite(w) && w > 0);
  const prev7Weights = prev7
    .map((d) => d.morningCheckIn?.weightKg)
    .filter((w): w is number => typeof w === 'number' && Number.isFinite(w) && w > 0);

  // If sparse check-ins, fallback to last 7 valid weight entries vs prior valid entries
  const curWeightAvgRaw =
    recent7Weights.length > 0
      ? avg(recent7Weights)
      : avg(validWeights.slice(-7).map((d) => d.morningCheckIn!.weightKg!));
  const prevWeightAvgRaw =
    prev7Weights.length > 0
      ? avg(prev7Weights)
      : validWeights.length > 7
      ? avg(validWeights.slice(-14, -7).map((d) => d.morningCheckIn!.weightKg!))
      : null;

  const current7dWeightAvg = curWeightAvgRaw !== null ? round2(curWeightAvgRaw) : null;
  const previous7dWeightAvg = prevWeightAvgRaw !== null ? round2(prevWeightAvgRaw) : null;

  const weightDeltaKg =
    current7dWeightAvg !== null && previous7dWeightAvg !== null
      ? round2(current7dWeightAvg - previous7dWeightAvg)
      : null;
  const weightDeltaPct =
    weightDeltaKg !== null && previous7dWeightAvg && previous7dWeightAvg > 0
      ? round2((weightDeltaKg / previous7dWeightAvg) * 100)
      : null;

  const avgAdherence7d =
    recent7.length > 0
      ? Math.round(recent7.reduce((a, d) => a + (d.adherenceScore || 0), 0) / recent7.length)
      : null;
  const avgKcal7d =
    recent7.length > 0
      ? Math.round(
          recent7.reduce((a, d) => a + (d.totalsConsumed?.kcal || 0), 0) / recent7.length
        )
      : null;
  const avgWaterMl7d =
    recent7.length > 0
      ? Math.round(recent7.reduce((a, d) => a + (d.waterMl || 0), 0) / recent7.length)
      : null;

  const energyVals = recent7
    .map((d) => d.morningCheckIn?.energy)
    .filter((v): v is number => typeof v === 'number' && v >= 1 && v <= 5);
  const hungerVals = recent7
    .map((d) => d.morningCheckIn?.hunger)
    .filter((v): v is number => typeof v === 'number' && v >= 1 && v <= 5);
  const sleepVals = recent7
    .map((d) => d.morningCheckIn?.sleep)
    .filter((v): v is number => typeof v === 'number' && v >= 1 && v <= 5);

  // Build chronological points with 7-entry rolling weight average
  const chartPoints = chronological.map((entry, idx) => {
    const windowSlice = chronological.slice(Math.max(0, idx - 6), idx + 1);
    const windowWeights = windowSlice
      .map((w) => w.morningCheckIn?.weightKg)
      .filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0);
    const rollingWeightKg =
      windowWeights.length > 0
        ? round2(windowWeights.reduce((a, b) => a + b, 0) / windowWeights.length)
        : null;

    const parts = entry.date.split('-');
    const shortDate = parts.length === 3 ? `${parts[2]}/${parts[1]}` : entry.date;

    return {
      date: entry.date,
      shortDate,
      weightKg:
        typeof entry.morningCheckIn?.weightKg === 'number' &&
        entry.morningCheckIn.weightKg > 0
          ? entry.morningCheckIn.weightKg
          : null,
      rollingWeightKg,
      adherenceScore: entry.adherenceScore ?? 0,
      kcal: entry.totalsConsumed?.kcal ?? 0,
      dayType: entry.dayType,
    };
  });

  return {
    totalDaysLogged: chronological.length,
    current7dWeightAvg,
    previous7dWeightAvg,
    weightDeltaKg,
    weightDeltaPct,
    avgAdherence7d,
    avgKcal7d,
    avgWaterMl7d,
    avgEnergy7d: energyVals.length > 0 ? round1(avg(energyVals)!) : null,
    avgHunger7d: hungerVals.length > 0 ? round1(avg(hungerVals)!) : null,
    avgSleep7d: sleepVals.length > 0 ? round1(avg(sleepVals)!) : null,
    chartPoints,
  };
}

/**
 * Ricalibra un NutritionPlan applicando un delta calorico (es. +150 o -150 kcal)
 * mantenendo costanti Proteine e Lipidi e ricalcolando Carboidrati e pasti.
 */
export function recalibratePlanTargets(
  plan: NutritionPlan,
  deltaKcal: number
): NutritionPlan {
  const nextDayOn = buildMacroTargetForKcal(
    Math.max(1000, plan.targets.dayOn.kcal + deltaKcal),
    plan.targets.dayOn.p,
    plan.targets.dayOn.f,
    plan.targets.dayOn.fiber
  );
  const nextDayOff = plan.targets.cyclingEnabled
    ? buildMacroTargetForKcal(
        Math.max(1000, plan.targets.dayOff.kcal + deltaKcal),
        plan.targets.dayOff.p,
        plan.targets.dayOff.f,
        plan.targets.dayOff.fiber
      )
    : { ...nextDayOn };

  const nextMeals =
    plan.mealsTemplate.length > 0
      ? distributeMacrosAcrossMeals(plan.mealsTemplate, nextDayOn)
      : createDefaultMealsTemplate(nextDayOn);

  return {
    ...plan,
    targets: {
      ...plan.targets,
      dayOn: nextDayOn,
      dayOff: nextDayOff,
    },
    mealsTemplate: nextMeals,
  };
}

export function createEmptyDailyFoodLog(
  planId: string,
  dayType: 'ON' | 'OFF'
): DailyFoodLog {
  return {
    planId,
    dayType,
    waterMl: 0,
    mealsLog: [],
    totalsConsumed: { kcal: 0, p: 0, c: 0, f: 0 },
    adherenceScore: 0,
  };
}

// ============================================================================
// Intelligent ON / OFF Carbohydrate Cycling Suggestion Engine
// ============================================================================

export interface SmartCyclingSuggestion {
  /** True when scheduled sessions were found in the active/upcoming calendar week */
  hasScheduledSessions: boolean;
  /** Distinct ON days detected from the weekly calendar (null if no scheduled sessions) */
  detectedOnDays: number | null;
  /** Effective ON days used for calculation (clamped 1..6) */
  effectiveOnDays: number;
  /** Effective OFF days (7 - effectiveOnDays) */
  effectiveOffDays: number;
  /** Total scheduled sessions analyzed in the selected week */
  sessionCount: number;
  /** Suggested Day ON carbohydrate surplus in kcal (rounded to 10 kcal steps) */
  suggestedOnDeltaKcal: number;
  /** True when 5 ON / 2 OFF or 6 ON / 1 OFF frequency moderation (+120..+180 kcal) was applied */
  highFrequencyModerated: boolean;
  /** Concise dynamic Italian rationale */
  rationale: string;
  /** Dominant category display names ordered by prevalence */
  dominantCategories: string[];
}

function parseIsoDateLocal(iso: string): Date | null {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const [y, m, d] = parts;
  if (y < 1900 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return new Date(y, m - 1, d);
}

function formatDateLocalIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getIsoWeekMondayKey(iso: string): string | null {
  const dt = parseIsoDateLocal(iso);
  if (!dt) return null;
  // JS getDay(): Sun=0, Mon=1 ... Sat=6 -> offset from Monday = (day + 6) % 7
  const diffFromMonday = (dt.getDay() + 6) % 7;
  dt.setDate(dt.getDate() - diffFromMonday);
  return formatDateLocalIso(dt);
}

function addDaysToIso(iso: string, days: number): string {
  const dt = parseIsoDateLocal(iso) ?? new Date();
  dt.setDate(dt.getDate() + days);
  return formatDateLocalIso(dt);
}

function diffDaysBetweenIso(isoA: string, isoB: string): number {
  const a = parseIsoDateLocal(isoA);
  const b = parseIsoDateLocal(isoB);
  if (!a || !b) return 9999;
  return Math.round((a.getTime() - b.getTime()) / (1000 * 60 * 60 * 24));
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function roundTo10Kcal(kcal: number): number {
  return Math.round(kcal / 10) * 10;
}

function parseDurationTextToMinutes(text?: string): number | null {
  if (!text) return null;
  const trimmed = text.trim();
  if (!trimmed) return null;

  // Match HH:MM:SS or MM:SS
  const colonParts = trimmed.split(':').map((p) => Number(p.trim()));
  if (colonParts.length === 3 && colonParts.every((n) => Number.isFinite(n))) {
    return colonParts[0] * 60 + colonParts[1] + colonParts[2] / 60;
  }
  if (colonParts.length === 2 && colonParts.every((n) => Number.isFinite(n))) {
    return colonParts[0] + colonParts[1] / 60;
  }

  // Match "1h 15" / "1h30m"
  const hourMinMatch = trimmed.match(/(\d+(?:[.,]\d+)?)\s*h(?:our|ore|r)?(?:\s*(\d+)\s*(?:min|m|')?)?/i);
  if (hourMinMatch) {
    const h = parseFloat(hourMinMatch[1].replace(',', '.'));
    const m = hourMinMatch[2] ? parseFloat(hourMinMatch[2]) : 0;
    if (Number.isFinite(h)) return h * 60 + (Number.isFinite(m) ? m : 0);
  }

  // Match "45 min" or "45'"
  const minMatch = trimmed.match(/(\d+(?:[.,]\d+)?)\s*(?:min|m\b|')/i);
  if (minMatch) {
    const m = parseFloat(minMatch[1].replace(',', '.'));
    if (Number.isFinite(m) && m > 0) return m;
  }

  const plainNum = parseFloat(trimmed.replace(',', '.'));
  if (Number.isFinite(plainNum) && plainNum > 0) return plainNum;
  return null;
}

function extractRunningLoad(
  routine: WorkoutRoutine | undefined,
  sw: ScheduledWorkout,
  completedSession: WorkoutSessionRecord | undefined
): { distanceKm: number | null; durationMin: number | null } {
  let totalDistanceKm = 0;
  let hasDistance = false;
  let totalDurationMin = 0;
  let hasDuration = false;

  const inspectConfig = (cfg?: RunningConfig, log?: RunningLog) => {
    const srcKm = log?.distanceKm ?? cfg?.distanceKm;
    const srcVal = log?.distanceValue ?? cfg?.distanceValue;
    const srcUnit = log?.distanceUnit ?? cfg?.distanceUnit ?? 'km';

    if (srcKm) {
      const parsed = parseFloat(srcKm.replace(',', '.'));
      if (Number.isFinite(parsed) && parsed > 0) {
        totalDistanceKm += parsed;
        hasDistance = true;
      }
    } else if (srcVal) {
      const parsed = parseFloat(srcVal.replace(',', '.'));
      if (Number.isFinite(parsed) && parsed > 0) {
        totalDistanceKm += srcUnit === 'm' ? parsed / 1000 : parsed;
        hasDistance = true;
      }
    } else if (cfg?.prescription) {
      const kmMatch = cfg.prescription.match(/(\d+(?:[.,]\d+)?)\s*km/i);
      if (kmMatch) {
        const parsed = parseFloat(kmMatch[1].replace(',', '.'));
        if (Number.isFinite(parsed) && parsed > 0) {
          totalDistanceKm += parsed;
          hasDistance = true;
        }
      } else {
        const mMatch = cfg.prescription.match(/(\d+(?:[.,]\d+)?)\s*m\b/i);
        if (mMatch) {
          const parsed = parseFloat(mMatch[1].replace(',', '.'));
          if (Number.isFinite(parsed) && parsed >= 400) {
            totalDistanceKm += parsed / 1000;
            hasDistance = true;
          }
        }
      }
    }

    const srcSec = log?.durationSeconds ?? cfg?.durationSeconds;
    const srcMin = log?.durationMinutes ?? cfg?.durationMinutes;
    const srcText = log?.durationText ?? cfg?.durationText;

    if (typeof srcSec === 'number' && Number.isFinite(srcSec) && srcSec > 0) {
      totalDurationMin += srcSec / 60;
      hasDuration = true;
    } else if (srcMin) {
      const parsed = parseFloat(srcMin.replace(',', '.'));
      if (Number.isFinite(parsed) && parsed > 0) {
        totalDurationMin += parsed;
        hasDuration = true;
      }
    } else if (srcText) {
      const parsed = parseDurationTextToMinutes(srcText);
      if (parsed !== null && parsed > 0) {
        totalDurationMin += parsed;
        hasDuration = true;
      }
    } else if (cfg?.prescription) {
      const parsed = parseDurationTextToMinutes(cfg.prescription);
      if (parsed !== null && parsed > 0) {
        totalDurationMin += parsed;
        hasDuration = true;
      }
    }
  };

  if (completedSession && completedSession.exercises.length > 0) {
    for (const ex of completedSession.exercises) {
      if (ex.runningConfig || ex.runningLog || ex.category === 'corsa') {
        inspectConfig(ex.runningConfig, ex.runningLog);
      }
    }
  } else if (routine && routine.exercises.length > 0) {
    for (const ex of routine.exercises) {
      if (ex.runningConfig || ex.category === 'corsa') {
        inspectConfig(ex.runningConfig, undefined);
      }
    }
  }

  // Fallback to workout title for distance/duration hints (e.g. "Lungo 14 km", "Corsa 50 min")
  if (!hasDistance && sw.workoutTitle) {
    const kmMatch = sw.workoutTitle.match(/(\d+(?:[.,]\d+)?)\s*km/i);
    if (kmMatch) {
      const parsed = parseFloat(kmMatch[1].replace(',', '.'));
      if (Number.isFinite(parsed) && parsed > 0) {
        totalDistanceKm = parsed;
        hasDistance = true;
      }
    }
  }

  if (!hasDuration) {
    const sec = completedSession?.durationSeconds ?? sw.durationSeconds;
    if (typeof sec === 'number' && Number.isFinite(sec) && sec > 0) {
      totalDurationMin = sec / 60;
      hasDuration = true;
    } else if (sw.workoutTitle) {
      const parsed = parseDurationTextToMinutes(sw.workoutTitle);
      if (parsed !== null && parsed > 0) {
        totalDurationMin = parsed;
        hasDuration = true;
      }
    }
  }

  return {
    distanceKm: hasDistance ? totalDistanceKm : null,
    durationMin: hasDuration ? totalDurationMin : null,
  };
}

function estimateSessionDeltaKcal(params: {
  sw: ScheduledWorkout;
  routine?: WorkoutRoutine;
  completedSession?: WorkoutSessionRecord;
  goal: NutritionGoal;
}): { kcal: number; label: string } {
  const { sw, routine, completedSession, goal } = params;
  const category: TrainingCategory = sw.category || 'forza';

  const workingSets = routine
    ? routine.exercises.reduce((acc, ex) => {
        const nonWarmup = ex.sets.filter((s) => s.type !== 'warmup').length;
        return acc + (nonWarmup > 0 ? nonWarmup : ex.sets.length);
      }, 0)
    : 0;

  if (category === 'corsa') {
    const { distanceKm, durationMin } = extractRunningLoad(routine, sw, completedSession);
    const kmDelta =
      distanceKm !== null ? 300 + clamp01((distanceKm - 5) / 10) * 150 : null;
    const minDelta =
      durationMin !== null ? 300 + clamp01((durationMin - 30) / 45) * 150 : null;

    let kcal = 375;
    if (kmDelta !== null && minDelta !== null) {
      kcal = Math.max(kmDelta, minDelta);
    } else if (kmDelta !== null) {
      kcal = kmDelta;
    } else if (minDelta !== null) {
      kcal = minDelta;
    }
    return {
      kcal: Math.max(300, Math.min(450, kcal)),
      label: 'Corsa',
    };
  }

  if (category === 'circuit') {
    let estDurationMin: number | null = null;
    if (routine) {
      let totalSec = 0;
      for (const ex of routine.exercises) {
        if (ex.circuitConfig) {
          const stations = Math.max(1, ex.circuitConfig.stations.length);
          const rounds = Math.max(1, ex.circuitConfig.rounds);
          const cycleSec =
            stations * (Math.max(10, ex.circuitConfig.workSeconds) + Math.max(0, ex.circuitConfig.restSeconds)) +
            Math.max(0, ex.circuitConfig.roundRestSeconds);
          totalSec += rounds * cycleSec;
        }
      }
      if (totalSec > 0) estDurationMin = totalSec / 60;
    }
    if (estDurationMin === null && sw.durationSeconds && sw.durationSeconds > 0) {
      estDurationMin = sw.durationSeconds / 60;
    }
    const kcal =
      estDurationMin !== null
        ? 250 + clamp01((estDurationMin - 15) / 25) * 70
        : 285;
    return {
      kcal: Math.max(250, Math.min(320, kcal)),
      label: 'Circuit / HIIT',
    };
  }

  if (category === 'potenza') {
    const kcal =
      workingSets > 0
        ? 150 + clamp01((workingSets - 8) / 10) * 50
        : 175;
    return {
      kcal: Math.max(150, Math.min(200, kcal)),
      label: 'Potenza',
    };
  }

  if (category === 'mobilita') {
    return {
      kcal: 150,
      label: 'Mobilità',
    };
  }

  // Default: 'forza' (Forza / Ipertrofia)
  const titleLower = (sw.workoutTitle || routine?.name || '').toLowerCase();
  const isHypertrophyLabel =
    goal === 'hypertrophy' || titleLower.includes('ipertrof') || titleLower.includes('bulk');
  const label = isHypertrophyLabel ? 'Ipertrofia' : 'Forza / Ipertrofia';

  // If explicitly a very short session (<= 25 min duration recorded), lean into short-session range
  const recordedMin =
    (completedSession?.durationSeconds ?? sw.durationSeconds ?? 0) > 0
      ? (completedSession?.durationSeconds ?? sw.durationSeconds ?? 0) / 60
      : null;
  if (recordedMin !== null && recordedMin <= 25) {
    return {
      kcal: 190,
      label,
    };
  }

  const kcal =
    workingSets > 0
      ? 220 + clamp01((workingSets - 10) / 10) * 60
      : 250;
  return {
    kcal: Math.max(220, Math.min(280, kcal)),
    label,
  };
}

function selectActiveCalendarWeekSessions(
  scheduledWorkouts: ScheduledWorkout[],
  todayIso: string
): ScheduledWorkout[] {
  if (!scheduledWorkouts || scheduledWorkouts.length === 0) return [];

  const byWeek = new Map<string, ScheduledWorkout[]>();
  for (const sw of scheduledWorkouts) {
    if (!sw.date) continue;
    const weekKey = getIsoWeekMondayKey(sw.date);
    if (!weekKey) continue;
    const list = byWeek.get(weekKey);
    if (list) list.push(sw);
    else byWeek.set(weekKey, [sw]);
  }

  if (byWeek.size === 0) return [];

  const currentWeekKey = getIsoWeekMondayKey(todayIso) ?? todayIso;
  const nextWeekKey = addDaysToIso(currentWeekKey, 7);

  // 1. Current ISO week (Mon–Sun)
  const currentWeek = byWeek.get(currentWeekKey);
  if (currentWeek && currentWeek.length > 0) return currentWeek;

  // 2. Next ISO week (Mon–Sun)
  const nextWeek = byWeek.get(nextWeekKey);
  if (nextWeek && nextWeek.length > 0) return nextWeek;

  // 3. Nearest upcoming scheduled week
  const futureWeeks = Array.from(byWeek.keys())
    .filter((wk) => wk > nextWeekKey)
    .sort((a, b) => a.localeCompare(b));
  if (futureWeeks.length > 0) {
    return byWeek.get(futureWeeks[0]) ?? [];
  }

  // 4. Most recent past scheduled week within the last 28 days
  const pastWeeks = Array.from(byWeek.keys())
    .filter((wk) => wk < currentWeekKey && diffDaysBetweenIso(currentWeekKey, wk) <= 28)
    .sort((a, b) => b.localeCompare(a));
  if (pastWeeks.length > 0) {
    return byWeek.get(pastWeeks[0]) ?? [];
  }

  return [];
}

/**
 * Analizza le sedute programmate nella settimana dal calendario del profilo (Cliente KVC o Operatore)
 * e restituisce il suggerimento intelligente per la ciclizzazione Giorno ON / Giorno OFF.
 */
export function computeSmartCyclingSuggestion(params: {
  client: ClientProfile;
  goal: NutritionGoal;
  manualTrainingDaysPerWeek: number;
  todayIso?: string;
}): SmartCyclingSuggestion {
  const todayIso = params.todayIso ?? getTodayIsoDate();
  const weekSessions = selectActiveCalendarWeekSessions(
    params.client.scheduledWorkouts ?? [],
    todayIso
  );

  // Fallback when no sessions are scheduled in the active calendar
  if (weekSessions.length === 0) {
    const effectiveOnDays = Math.max(
      1,
      Math.min(6, Math.round(params.manualTrainingDaysPerWeek || 3))
    );
    const effectiveOffDays = 7 - effectiveOnDays;
    const baseRaw = params.goal === 'endurance' ? 300 : 240;

    let suggestedOnDeltaKcal = roundTo10Kcal(baseRaw);
    let highFrequencyModerated = false;

    if (effectiveOnDays >= 5) {
      highFrequencyModerated = true;
      const t = clamp01((baseRaw - 150) / 300);
      const moderated = effectiveOnDays === 5 ? 130 + t * 50 : 120 + t * 40;
      suggestedOnDeltaKcal = Math.max(120, Math.min(180, roundTo10Kcal(moderated)));
    }

    const rationale =
      effectiveOnDays === 3
        ? 'Nessuna seduta in calendario: stima standard 3 ON / 4 OFF'
        : highFrequencyModerated
        ? `Nessuna seduta in calendario: stima manuale ${effectiveOnDays} ON / ${effectiveOffDays} OFF · moderato alta frequenza`
        : `Nessuna seduta in calendario: stima manuale ${effectiveOnDays} ON / ${effectiveOffDays} OFF`;

    return {
      hasScheduledSessions: false,
      detectedOnDays: null,
      effectiveOnDays,
      effectiveOffDays,
      sessionCount: 0,
      suggestedOnDeltaKcal,
      highFrequencyModerated,
      rationale,
      dominantCategories: [],
    };
  }

  // Calendar sessions found: count distinct training days & compute weighted average across sessions
  const distinctDates = new Set(weekSessions.map((s) => s.date));
  const detectedOnDays = Math.max(1, Math.min(6, distinctDates.size));
  const effectiveOnDays = detectedOnDays;
  const effectiveOffDays = 7 - effectiveOnDays;

  const routinesById = new Map<string, WorkoutRoutine>();
  for (const r of params.client.routines ?? []) {
    routinesById.set(r.id, r);
  }
  const sessionsById = new Map<string, WorkoutSessionRecord>();
  for (const s of params.client.workoutSessions ?? []) {
    sessionsById.set(s.id, s);
  }

  let totalDeltaKcal = 0;
  const categoryCounts = new Map<string, number>();

  for (const sw of weekSessions) {
    const est = estimateSessionDeltaKcal({
      sw,
      routine: routinesById.get(sw.workoutId),
      completedSession: sw.sessionId ? sessionsById.get(sw.sessionId) : undefined,
      goal: params.goal,
    });
    totalDeltaKcal += est.kcal;
    categoryCounts.set(est.label, (categoryCounts.get(est.label) ?? 0) + 1);
  }

  const rawWeightedAvg = totalDeltaKcal / weekSessions.length;

  let suggestedOnDeltaKcal = roundTo10Kcal(rawWeightedAvg);
  let highFrequencyModerated = false;

  if (effectiveOnDays >= 5) {
    highFrequencyModerated = true;
    const t = clamp01((rawWeightedAvg - 150) / 300);
    const moderated = effectiveOnDays === 5 ? 130 + t * 50 : 120 + t * 40;
    suggestedOnDeltaKcal = Math.max(120, Math.min(180, roundTo10Kcal(moderated)));
  }

  const dominantCategories = Array.from(categoryCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([label]) => label);

  const topCategoriesText =
    dominantCategories.length === 0
      ? 'Allenamento misto'
      : dominantCategories.length === 1
      ? dominantCategories[0]
      : `${dominantCategories[0]} e ${dominantCategories[1]}`;

  const sessionWord =
    weekSessions.length === 1 ? '1 seduta/sett.' : `${weekSessions.length} sedute/sett.`;

  const rationale = highFrequencyModerated
    ? `${sessionWord} · prevalenza ${topCategoriesText} · moderato (${effectiveOnDays} ON / ${effectiveOffDays} OFF)`
    : `${sessionWord} · prevalenza ${topCategoriesText}`;

  return {
    hasScheduledSessions: true,
    detectedOnDays,
    effectiveOnDays,
    effectiveOffDays,
    sessionCount: weekSessions.length,
    suggestedOnDeltaKcal,
    highFrequencyModerated,
    rationale,
    dominantCategories,
  };
}

