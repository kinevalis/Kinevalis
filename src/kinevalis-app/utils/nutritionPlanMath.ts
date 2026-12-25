import type { ClientProfile, Sex } from '../types/anthropometry';
import type {
  DailyFoodLog,
  MacroTargets,
  MealLogEntry,
  MealTemplate,
  NutritionPlan,
  PersistedExtraSportActivity,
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
import {
  getOccupationById,
  resolveOccupationPar,
  type OccupationalParSource,
} from '../data/occupationalParCatalog';
import { getSportActivityById } from '../data/sportsParCatalog';
import { getDailyActivityById } from '../data/dailyParCatalog';

export type BmrFormulaOption = NutritionPlan['metabolicProfile']['formula'];
export type NutritionGoal = NutritionPlan['targets']['goal'];

export type FactorialBlockSource = 'base' | OccupationalParSource;

export interface FactorialBlock {
  id: string;
  label: string;
  par: number;
  hours: number;
  occupationId?: string;
  category?: string;
  source?: FactorialBlockSource;
  manualParOverride?: boolean;
}

export interface ResolvedFactorialBlock extends FactorialBlock {
  /** Exact full-precision PAR used for LAF/TDEE intermediate calculations */
  exactPar: number;
  /** Rounded PAR (2 decimal places) for clean UI display */
  displayPar: number;
  resolvedSource: FactorialBlockSource;
  catalogDomain?: 'daily' | 'work' | 'sport';
  usedFallbackSingleSex: boolean;
  fallbackSexSource?: Sex;
  met?: number;
  compendiumCode?: string | null;
  rangeHint?: string;
  catalogCategory?: string;
}

export interface PresetFactorialBlockDef {
  id: string;
  label: string;
  par: number;
  description: string;
  source: 'fao_larn' | 'compendium_2024';
  category: string;
  occupationId?: string;
}

export const PRESET_FACTORIAL_BLOCKS: PresetFactorialBlockDef[] = [
  {
    id: 'sleep',
    label: 'Sonno / Riposo a letto',
    par: 1.0,
    description: 'Riposo notturno completo (FAO/WHO/UNU & LARN Annex 5)',
    source: 'fao_larn',
    category: 'Attività quotidiane (FAO/LARN)',
  },
  {
    id: 'sitting_quietly',
    label: 'Riposo seduto / relax / pasti',
    par: 1.2,
    description: 'Seduto fermo, pasti, TV, lettura rilassata (FAO/WHO/UNU Annex 5)',
    source: 'fao_larn',
    category: 'Attività quotidiane (FAO/LARN)',
  },
  {
    id: 'sedentary',
    label: 'Lavoro sedentario (ufficio, vendita al banco)',
    par: 1.5,
    description: 'Profilo tipo sedentario (FAO/WHO/UNU Tab. 5.2 & LARN)',
    source: 'fao_larn',
    category: 'Profili tipo (Tab. 5.2 & LARN)',
    occupationId: 'fao_profili_sedentario',
  },
  {
    id: 'light_standing',
    label: 'Lavoro in piedi con carichi leggeri',
    par: 2.2,
    description: 'Profilo tipo in piedi leggero (FAO/WHO/UNU Tab. 5.2 & LARN)',
    source: 'fao_larn',
    category: 'Profili tipo (Tab. 5.2 & LARN)',
    occupationId: 'fao_profili_piedi_leggeri',
  },
  {
    id: 'personal_domestic',
    label: 'Cura personale e attività domestiche leggere',
    par: 2.3,
    description: 'Igiene, preparazione pasti, riordino casa (FAO/WHO/UNU Annex 5)',
    source: 'fao_larn',
    category: 'Attività quotidiane (FAO/LARN)',
  },
  {
    id: 'walking',
    label: 'Camminata a passo sostenuto (Walking quickly)',
    par: 3.8,
    description: 'Spostamenti attivi a passo sostenuto (FAO/WHO/UNU Tab. 5.2)',
    source: 'fao_larn',
    category: 'Altre attività motorie (Tab. 5.2 & Annex 5)',
    occupationId: 'sport_fao_walking_quickly',
  },
  {
    id: 'resistance',
    label: 'Sollevamento pesi / powerlifting / bodybuilding vigoroso (Weight lifting, vigorous)',
    par: 6.0,
    description: 'Allenamento contro-resistenza vigoroso (Compendium 2024 Cod. 02050)',
    source: 'compendium_2024',
    category: '02 – Conditioning',
    occupationId: 'sport_comp_02050',
  },
  {
    id: 'cardio_mod',
    label: 'Corsa di fondo / lunga distanza (Running – long distance)',
    par: 6.34,
    description: 'Corsa aerobica di fondo (FAO/WHO/UNU Annex 5)',
    source: 'fao_larn',
    category: 'Sports activities (Annex 5)',
    occupationId: 'sport_fao_running_long',
  },
];

export const DEFAULT_ON_BLOCKS: FactorialBlock[] = [
  {
    id: 'sleep',
    label: 'Sonno (Sleeping – valore convenzionale fattoriale)',
    par: 1.0,
    hours: 8.0,
    occupationId: 'daily_fao_sonno',
    category: 'Riposo e posture di base',
    source: 'fao_larn',
  },
  {
    id: 'sedentary',
    label: 'Lavoro sedentario (ufficio, vendita al banco)',
    par: 1.5,
    hours: 8.0,
    occupationId: 'fao_profili_sedentario',
    category: 'Profili tipo (Tab. 5.2 & LARN)',
    source: 'fao_larn',
  },
  {
    id: 'sitting_quietly',
    label: 'Seduti tranquilli (Sitting quietly)',
    par: 1.2,
    hours: 4.5,
    occupationId: 'daily_fao_seduti_tranquilli',
    category: 'Riposo e posture di base',
    source: 'fao_larn',
  },
  {
    id: 'personal_domestic',
    label: 'Cura personale standard modello fattoriale (doccia, vestirsi)',
    par: 2.3,
    hours: 2.0,
    occupationId: 'daily_fao_cura_personale_standard',
    category: 'Cura personale e pasti',
    source: 'fao_larn',
  },
  {
    id: 'resistance',
    label: 'Sollevamento pesi / powerlifting / bodybuilding vigoroso (Weight lifting, vigorous)',
    par: 6.0,
    hours: 1.5,
    occupationId: 'sport_comp_02050',
    category: '02 – Conditioning',
    source: 'compendium_2024',
  },
];

export const DEFAULT_OFF_BLOCKS: FactorialBlock[] = [
  {
    id: 'sleep',
    label: 'Sonno (Sleeping – valore convenzionale fattoriale)',
    par: 1.0,
    hours: 8.0,
    occupationId: 'daily_fao_sonno',
    category: 'Riposo e posture di base',
    source: 'fao_larn',
  },
  {
    id: 'sedentary',
    label: 'Lavoro sedentario (ufficio, vendita al banco)',
    par: 1.5,
    hours: 8.0,
    occupationId: 'fao_profili_sedentario',
    category: 'Profili tipo (Tab. 5.2 & LARN)',
    source: 'fao_larn',
  },
  {
    id: 'sitting_quietly',
    label: 'Seduti tranquilli (Sitting quietly)',
    par: 1.2,
    hours: 5.5,
    occupationId: 'daily_fao_seduti_tranquilli',
    category: 'Riposo e posture di base',
    source: 'fao_larn',
  },
  {
    id: 'personal_domestic',
    label: 'Cura personale standard modello fattoriale (doccia, vestirsi)',
    par: 2.3,
    hours: 2.5,
    occupationId: 'daily_fao_cura_personale_standard',
    category: 'Cura personale e pasti',
    source: 'fao_larn',
  },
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

const CERTIFIED_BASE_PAR_BY_PREFIX: Record<
  string,
  { par: number; category: string; source: 'fao_larn' }
> = {
  sleep: { par: 1.0, category: 'Attività quotidiane (FAO/LARN)', source: 'fao_larn' },
  sitting_quietly: { par: 1.2, category: 'Attività quotidiane (FAO/LARN)', source: 'fao_larn' },
  personal_domestic: { par: 2.3, category: 'Attività quotidiane (FAO/LARN)', source: 'fao_larn' },
  sedentary: { par: 1.5, category: 'Profili tipo (Tab. 5.2 & LARN)', source: 'fao_larn' },
  light_standing: { par: 2.2, category: 'Profili tipo (Tab. 5.2 & LARN)', source: 'fao_larn' },
  walking: { par: 3.8, category: 'Altre attività motorie (Tab. 5.2 & Annex 5)', source: 'fao_larn' },
  moderate_work: { par: 3.2, category: 'Profili tipo (Tab. 5.2 & LARN)', source: 'fao_larn' },
  resistance: { par: 6.0, category: '02 – Conditioning', source: 'fao_larn' },
  cardio_mod: { par: 6.34, category: 'Sports activities (Annex 5)', source: 'fao_larn' },
  hiit_sport: { par: 8.0, category: 'Sports activities (Annex 5)', source: 'fao_larn' },
};

export function resolveFactorialBlocks(
  blocks: FactorialBlock[],
  params: { sex: Sex; weightKg: number; bmr24h: number }
): ResolvedFactorialBlock[] {
  return blocks.map((block) => {
    const dailyItem = block.occupationId ? getDailyActivityById(block.occupationId) : undefined;
    const occupationItem =
      !dailyItem && block.occupationId ? getOccupationById(block.occupationId) : undefined;
    const sportItem =
      !dailyItem && !occupationItem && block.occupationId
        ? getSportActivityById(block.occupationId)
        : undefined;
    const catalogItem = dailyItem ?? occupationItem ?? sportItem;

    if (catalogItem) {
      // PAR strictly resolved from certified FAO/LARN or Compendium 2024 source (never manually overridden)
      const resolved = resolveOccupationPar(catalogItem, params);
      return {
        ...block,
        label: catalogItem.label,
        par: resolved.exactPar,
        exactPar: resolved.exactPar,
        displayPar: round2(resolved.exactPar),
        category: catalogItem.category,
        source: catalogItem.source,
        manualParOverride: false,
        resolvedSource: catalogItem.source,
        catalogDomain: dailyItem ? 'daily' : sportItem ? 'sport' : 'work',
        usedFallbackSingleSex: resolved.usedFallbackSingleSex,
        fallbackSexSource: resolved.fallbackSexSource,
        met: resolved.met,
        compendiumCode: resolved.compendiumCode,
        rangeHint: resolved.rangeHint,
        catalogCategory: catalogItem.category,
      };
    }

    const prefixKey = Object.keys(CERTIFIED_BASE_PAR_BY_PREFIX).find(
      (key) => block.id === key || block.id.startsWith(`${key}_`)
    );
    const certifiedBase = prefixKey ? CERTIFIED_BASE_PAR_BY_PREFIX[prefixKey] : undefined;
    const exactPar = certifiedBase
      ? certifiedBase.par
      : Number.isFinite(block.par) && block.par > 0
      ? block.par
      : 1.0;

    return {
      ...block,
      par: exactPar,
      exactPar,
      displayPar: round2(exactPar),
      source: certifiedBase?.source ?? (block.source === 'base' ? 'fao_larn' : block.source ?? 'fao_larn'),
      manualParOverride: false,
      resolvedSource:
        certifiedBase?.source ?? (block.source === 'base' ? 'fao_larn' : block.source ?? 'fao_larn'),
      usedFallbackSingleSex: false,
      catalogCategory: certifiedBase?.category ?? block.category ?? 'Attività quotidiane (FAO/LARN)',
    };
  });
}

/**
 * Restituisce il LAF con piena precisione in virgola mobile (senza arrotondamenti intermedi).
 */
export function computeRawLafFromBlocks(blocks: FactorialBlock[]): number {
  const totalHours = blocks.reduce((acc, b) => acc + Math.max(0, b.hours || 0), 0);
  if (totalHours <= 0) return 1.4;
  const weighted = blocks.reduce(
    (acc, b) => acc + Math.max(0, b.hours || 0) * Math.max(0.9, b.par || 1),
    0
  );
  return weighted / totalHours;
}

export function computeLafFromBlocks(blocks: FactorialBlock[]): number {
  return round2(computeRawLafFromBlocks(blocks));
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

  // Risolve reattivamente i PAR di catalogo (FAO/LARN per sesso biologico + Compendium 2024 da MET/Peso/BMR)
  // mantenendo la piena precisione in virgola mobile nei calcoli intermedi.
  const resolvedOn = resolveFactorialBlocks(params.onBlocks, {
    sex: params.sex,
    weightKg: params.weightKg,
    bmr24h: bmr,
  });
  const resolvedOff = resolveFactorialBlocks(params.offBlocks, {
    sex: params.sex,
    weightKg: params.weightKg,
    bmr24h: bmr,
  });

  const rawLafOn = computeRawLafFromBlocks(resolvedOn);
  const rawLafOff = computeRawLafFromBlocks(resolvedOff);
  const rawLafWeeklyAvg = (rawLafOn * daysOn + rawLafOff * daysOff) / 7;

  const lafOn = round2(rawLafOn);
  const lafOff = round2(rawLafOff);
  const lafWeeklyAvg = round2(rawLafWeeklyAvg);
  const tdeeWeeklyAvg = Math.round(bmr * rawLafWeeklyAvg);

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
    factorialBlocks: {
      on: resolvedOn.map((b) => ({
        id: b.id,
        label: b.label,
        par: b.displayPar,
        hours: b.hours,
        ...(b.occupationId ? { occupationId: b.occupationId } : {}),
        ...(b.category ? { category: b.category } : {}),
        ...(b.source ? { source: b.source } : {}),
        ...(b.manualParOverride ? { manualParOverride: true } : {}),
      })),
      off: resolvedOff.map((b) => ({
        id: b.id,
        label: b.label,
        par: b.displayPar,
        hours: b.hours,
        ...(b.occupationId ? { occupationId: b.occupationId } : {}),
        ...(b.category ? { category: b.category } : {}),
        ...(b.source ? { source: b.source } : {}),
        ...(b.manualParOverride ? { manualParOverride: true } : {}),
      })),
    },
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
// Dynamic Weekly 24h Factorial Engine (Base OFF Day + Calendar + Extra Sports)
// ============================================================================

export const WEEKDAY_META: ReadonlyArray<{
  index: number;
  key: string;
  shortLabel: string;
  fullLabel: string;
}> = [
  { index: 0, key: '0', shortLabel: 'Lun', fullLabel: 'Lunedì' },
  { index: 1, key: '1', shortLabel: 'Mar', fullLabel: 'Martedì' },
  { index: 2, key: '2', shortLabel: 'Mer', fullLabel: 'Mercoledì' },
  { index: 3, key: '3', shortLabel: 'Gio', fullLabel: 'Giovedì' },
  { index: 4, key: '4', shortLabel: 'Ven', fullLabel: 'Venerdì' },
  { index: 5, key: '5', shortLabel: 'Sab', fullLabel: 'Sabato' },
  { index: 6, key: '6', shortLabel: 'Dom', fullLabel: 'Domenica' },
];

export interface WeeklySportEntry {
  entryKey: string;
  origin: 'calendar' | 'extra';
  occupationId: string;
  label: string;
  shortLabel: string;
  hours: number;
  defaultCalendarHours?: number;
  scheduledWorkoutId?: string;
  workoutTitle?: string;
  workoutCategory?: TrainingCategory;
  extraId?: string;
  exactPar: number;
  displayPar: number;
  resolvedSource: 'fao_larn' | 'compendium_2024';
  usedFallbackSingleSex: boolean;
  met?: number;
  compendiumCode?: string | null;
  rangeHint?: string;
  catalogCategory?: string;
}

export interface WeeklyFactorialDay {
  dayIndex: number;
  dayKey: string;
  shortLabel: string;
  fullLabel: string;
  dateIso: string;
  isOnDay: boolean;
  calendarSports: WeeklySportEntry[];
  extraSports: WeeklySportEntry[];
  allSports: WeeklySportEntry[];
  disciplinesSummary: string;
  totalSportHours: number;
  leisureDeductedHours: number;
  availableLeisureHours: number;
  leisureShortfallHours: number;
  resolvedBlocks: ResolvedFactorialBlock[];
  totalHours: number;
  rawLaf: number;
  displayLaf: number;
}

export interface WeeklyFactorialSchedule {
  weekMondayIso: string;
  weekSundayIso: string;
  hasCalendarSessions: boolean;
  hasExtraSports: boolean;
  calendarSessionsCount: number;
  extraSportsCount: number;
  days: WeeklyFactorialDay[];
  activeOnDaysCount: number;
  activeOffDaysCount: number;
  resolvedBaseBlocks: ResolvedFactorialBlock[];
  baseTotalHours: number;
  isBaseValid24: boolean;
  availableBaseLeisureHours: number;
  hasAnyShortfall: boolean;
  shortfallDays: WeeklyFactorialDay[];
  rawLafOff: number;
  rawLafOn: number;
  rawLafWeeklyAvg: number;
  lafOff: number;
  lafOn: number;
  lafWeeklyAvg: number;
  bmr: number;
  tdeeWeeklyAvg: number;
}

const SLEEP_BLOCK_IDS = new Set(['sleep', 'daily_fao_sonno', 'daily_comp_07030']);

const PRIORITY_1_SEDENTARY_IDS = new Set([
  'sitting_quietly',
  'daily_fao_seduti_tranquilli',
  'daily_comp_07020',
  'daily_comp_07021',
  'daily_comp_07022',
  'daily_fao_riposo_sdraiati',
  'daily_comp_07010',
  'daily_comp_07011',
  'daily_comp_07070',
  'daily_fao_in_piedi_tranquilli',
  'daily_comp_07040',
  'daily_comp_07041',
]);

function getSedentaryLeisurePriority(block: ResolvedFactorialBlock): 0 | 1 | 2 {
  const occId = block.occupationId ?? '';
  if (
    SLEEP_BLOCK_IDS.has(occId) ||
    SLEEP_BLOCK_IDS.has(block.id) ||
    block.id.startsWith('sleep_') ||
    block.id.startsWith('daily_fao_sonno') ||
    block.id.startsWith('daily_comp_07030')
  ) {
    return 0;
  }
  if (block.catalogDomain === 'work' || block.catalogDomain === 'sport') {
    return 0;
  }
  if (
    PRIORITY_1_SEDENTARY_IDS.has(occId) ||
    PRIORITY_1_SEDENTARY_IDS.has(block.id) ||
    block.id.startsWith('sitting_quietly') ||
    block.catalogCategory === '07 – Inactivity' ||
    block.catalogCategory === 'Riposo e posture di base'
  ) {
    return 1;
  }
  if (
    block.catalogCategory === 'Tempo libero e svago' ||
    block.catalogCategory === '09 – Miscellaneous' ||
    block.catalogCategory === '21 – Volunteer Activities'
  ) {
    return 2;
  }
  const lower = block.label.toLowerCase();
  if (
    /(sedut|tempo libero|svago|tv|televis|sdraiat|riposo|legger|musica|videogioch|scrivania|pc|computer|relax)/.test(
      lower
    ) &&
    !/(sonno|dormir)/.test(lower)
  ) {
    return 2;
  }
  return 0;
}

export function extractShortSportLabel(fullLabel: string): string {
  const withoutParens = fullLabel.replace(/\([^)]*\)/g, '').trim();
  const baseSegment = withoutParens.split(/[:–—,-]/)[0]?.trim() || withoutParens;
  const lower = baseSegment.toLowerCase();

  if (lower.includes('nuoto')) return 'Nuoto';
  if (lower.includes('corsa')) return 'Corsa';
  if (lower.includes('ciclismo') || lower.includes('cyclette') || lower.includes('mountain bike')) {
    return 'Ciclismo';
  }
  if (lower.includes('calcio')) return 'Calcio';
  if (lower.includes('pallacanestro')) return 'Basket';
  if (lower.includes('pallavolo')) return 'Pallavolo';
  if (lower.includes('tennis')) return 'Tennis';
  if (lower.includes('badminton')) return 'Badminton';
  if (lower.includes('arrampicata')) return 'Arrampicata';
  if (lower.includes('pugilato')) return 'Pugilato';
  if (lower.includes('arti marziali')) return 'Arti Marziali';
  if (lower.includes('canottaggio')) return 'Canottaggio';
  if (lower.includes('canoa')) return 'Canoa';
  if (lower.includes('pilates')) return 'Pilates';
  if (lower.includes('yoga')) return 'Yoga';
  if (lower.includes('hiit') || lower.includes('tabata')) return 'HIIT';
  if (lower.includes('circuito')) return 'Circuit';
  if (lower.includes('kettlebell')) return 'Kettlebell';
  if (lower.includes('calistenia')) return 'Calistenia';
  if (lower.includes('sollevamento pesi') || lower.includes('powerlifting')) return 'Pesi';
  if (lower.includes('pesi')) return 'Pesi';
  if (lower.includes('ellittica')) return 'Ellittica';
  if (lower.includes('camminata')) return 'Camminata';
  if (lower.includes('danza') || lower.includes('zumba')) return 'Danza';
  if (lower.includes('sci')) return 'Sci';
  if (lower.includes('rugby')) return 'Rugby';
  if (lower.includes('golf')) return 'Golf';
  if (lower.includes('salto con la corda')) return 'Corda';
  if (lower.includes('equitazione')) return 'Equitazione';
  if (lower.includes('vela')) return 'Vela';
  if (lower.includes('stand up paddle')) return 'SUP';

  const words = baseSegment.split(/\s+/).filter(Boolean);
  const compact = words.slice(0, 2).join(' ');
  return compact.length > 18 ? `${compact.slice(0, 17)}…` : compact || 'Sport';
}

function roundToHalfHour(hours: number, minHours = 0.5, maxHours = 6.0): number {
  const rounded = Math.round(hours * 2) / 2;
  return Math.max(minHours, Math.min(maxHours, round1(rounded)));
}

function mapScheduledWorkoutToCertifiedSport(params: {
  sw: ScheduledWorkout;
  routine?: WorkoutRoutine;
  completedSession?: WorkoutSessionRecord;
}): { occupationId: string; shortLabel: string; defaultHours: number } {
  const { sw, routine, completedSession } = params;
  const category: TrainingCategory = sw.category || 'forza';
  const titleLower = `${sw.workoutTitle || ''} ${routine?.name || ''}`.toLowerCase();

  const recordedSec = completedSession?.durationSeconds ?? sw.durationSeconds;
  const recordedHours =
    typeof recordedSec === 'number' && Number.isFinite(recordedSec) && recordedSec > 0
      ? recordedSec / 3600
      : null;

  const workingSets = routine
    ? routine.exercises.reduce((acc, ex) => {
        const nonWarmup = ex.sets.filter((s) => s.type !== 'warmup').length;
        return acc + (nonWarmup > 0 ? nonWarmup : ex.sets.length);
      }, 0)
    : 0;

  // Check explicit non-gym discipline keywords in workout title first
  if (titleLower.includes('nuoto') || titleLower.includes('piscina')) {
    return {
      occupationId: titleLower.includes('veloc') || titleLower.includes('vigor')
        ? 'sport_comp_18230'
        : 'sport_comp_18240',
      shortLabel: 'Nuoto',
      defaultHours: recordedHours !== null ? roundToHalfHour(recordedHours) : 1.0,
    };
  }
  if (titleLower.includes('ciclismo') || titleLower.includes('bici') || titleLower.includes('mtb')) {
    return {
      occupationId: titleLower.includes('mtb') || titleLower.includes('sterrat')
        ? 'sport_fao_cycling_dirt'
        : 'sport_fao_cycling_road',
      shortLabel: 'Ciclismo',
      defaultHours: recordedHours !== null ? roundToHalfHour(recordedHours) : 1.5,
    };
  }

  if (category === 'corsa') {
    const { distanceKm, durationMin } = extractRunningLoad(routine, sw, completedSession);
    let occupationId = 'sport_fao_running_long';

    if (distanceKm !== null && durationMin !== null && durationMin > 0) {
      const speedKmh = distanceKm / (durationMin / 60);
      if (speedKmh < 8.6) occupationId = 'sport_comp_12030';
      else if (speedKmh < 9.5) occupationId = 'sport_comp_12045';
      else if (speedKmh < 10.4) occupationId = 'sport_comp_12050';
      else if (speedKmh < 11.1) occupationId = 'sport_comp_12060';
      else if (speedKmh < 12.5) occupationId = 'sport_comp_12070';
      else occupationId = 'sport_comp_12100';
    } else if (/(sprint|ripetut|veloc|fartlek|interv|soglia)/.test(titleLower)) {
      occupationId = 'sport_fao_running_sprint';
    }

    let estHours = 1.0;
    if (durationMin !== null && durationMin > 0) {
      estHours = roundToHalfHour(durationMin / 60);
    } else if (distanceKm !== null && distanceKm > 0) {
      estHours = roundToHalfHour(distanceKm / 10);
    } else if (recordedHours !== null) {
      estHours = roundToHalfHour(recordedHours);
    }

    return {
      occupationId,
      shortLabel: 'Corsa',
      defaultHours: estHours,
    };
  }

  if (category === 'circuit') {
    let occupationId = 'sport_fao_circuit_training';
    if (/(tabata|hiit.*vigor|alta intens)/.test(titleLower)) {
      occupationId = 'sport_comp_02214';
    } else if (titleLower.includes('hiit')) {
      occupationId = 'sport_comp_02210';
    } else if (titleLower.includes('kettlebell')) {
      occupationId = 'sport_comp_02040';
    } else if (titleLower.includes('corpo libero')) {
      occupationId = 'sport_comp_02032';
    }

    let estHours = 1.0;
    if (routine) {
      let totalSec = 0;
      for (const ex of routine.exercises) {
        if (ex.circuitConfig) {
          const stations = Math.max(1, ex.circuitConfig.stations.length);
          const rounds = Math.max(1, ex.circuitConfig.rounds);
          const cycleSec =
            stations *
              (Math.max(10, ex.circuitConfig.workSeconds) +
                Math.max(0, ex.circuitConfig.restSeconds)) +
            Math.max(0, ex.circuitConfig.roundRestSeconds);
          totalSec += rounds * cycleSec;
        }
      }
      if (totalSec > 0) estHours = roundToHalfHour(totalSec / 3600);
    }
    if (recordedHours !== null && estHours === 1.0) {
      estHours = roundToHalfHour(recordedHours);
    }

    return {
      occupationId,
      shortLabel: titleLower.includes('hiit') ? 'HIIT' : 'Circuit',
      defaultHours: estHours,
    };
  }

  if (category === 'potenza') {
    const isPlyo = /(pliometr|esplosiv|salt|box jump)/.test(titleLower);
    const estHours =
      recordedHours !== null
        ? roundToHalfHour(recordedHours)
        : workingSets >= 18
        ? 1.5
        : 1.0;

    return {
      occupationId: isPlyo ? 'sport_comp_02057' : 'sport_comp_02050',
      shortLabel: isPlyo ? 'Pliometria' : 'Potenza',
      defaultHours: estHours,
    };
  }

  if (category === 'mobilita') {
    const isPilates = titleLower.includes('pilates');
    const isYoga = titleLower.includes('yoga');
    return {
      occupationId: isPilates ? 'sport_comp_02105' : 'sport_comp_02150',
      shortLabel: isPilates ? 'Pilates' : isYoga ? 'Yoga' : 'Mobilità',
      defaultHours: recordedHours !== null ? roundToHalfHour(recordedHours) : 0.5,
    };
  }

  // Default: 'forza' (Forza / Ipertrofia)
  const isHypertrophy = /(ipertrof|hypertroph|bodybuild|bulk)/.test(titleLower);
  const isCalisthenics = /(calisten|corpo libero)/.test(titleLower);
  const occupationId = isCalisthenics ? 'sport_fao_callisthenics' : 'sport_comp_02050';
  const estHours =
    recordedHours !== null
      ? roundToHalfHour(recordedHours)
      : workingSets >= 20
      ? 1.5
      : 1.0;

  return {
    occupationId,
    shortLabel: isHypertrophy ? 'Ipertrofia' : 'Forza',
    defaultHours: estHours,
  };
}

function selectActiveCalendarWeek(
  scheduledWorkouts: ScheduledWorkout[],
  todayIso: string
): { weekMondayIso: string; sessions: ScheduledWorkout[] } {
  const currentWeekKey = getIsoWeekMondayKey(todayIso) ?? todayIso;
  if (!scheduledWorkouts || scheduledWorkouts.length === 0) {
    return { weekMondayIso: currentWeekKey, sessions: [] };
  }

  const byWeek = new Map<string, ScheduledWorkout[]>();
  for (const sw of scheduledWorkouts) {
    if (!sw.date) continue;
    const weekKey = getIsoWeekMondayKey(sw.date);
    if (!weekKey) continue;
    const list = byWeek.get(weekKey);
    if (list) list.push(sw);
    else byWeek.set(weekKey, [sw]);
  }

  if (byWeek.size === 0) {
    return { weekMondayIso: currentWeekKey, sessions: [] };
  }

  const nextWeekKey = addDaysToIso(currentWeekKey, 7);

  const currentWeek = byWeek.get(currentWeekKey);
  if (currentWeek && currentWeek.length > 0) {
    return { weekMondayIso: currentWeekKey, sessions: currentWeek };
  }

  const nextWeek = byWeek.get(nextWeekKey);
  if (nextWeek && nextWeek.length > 0) {
    return { weekMondayIso: nextWeekKey, sessions: nextWeek };
  }

  const futureWeeks = Array.from(byWeek.keys())
    .filter((wk) => wk > nextWeekKey)
    .sort((a, b) => a.localeCompare(b));
  if (futureWeeks.length > 0) {
    return { weekMondayIso: futureWeeks[0], sessions: byWeek.get(futureWeeks[0]) ?? [] };
  }

  const pastWeeks = Array.from(byWeek.keys())
    .filter((wk) => wk < currentWeekKey && diffDaysBetweenIso(currentWeekKey, wk) <= 28)
    .sort((a, b) => b.localeCompare(a));
  if (pastWeeks.length > 0) {
    return { weekMondayIso: pastWeeks[0], sessions: byWeek.get(pastWeeks[0]) ?? [] };
  }

  return { weekMondayIso: currentWeekKey, sessions: [] };
}

/**
 * Costruisce la mappa settimanale dinamica (Lunedì – Domenica) del Fattoriale 24 ore:
 * - Parte dalla Giornata Base senza sport (OFF, vincolo 24.0 h).
 * - Importa automaticamente le sedute dal Calendario Allenamento della settimana attiva
 *   mappandole ai PAR certificati del catalogo sportivo.
 * - Integra eventuali attività sportive extra aggiunte dall'utente per singolo giorno.
 * - Scala automaticamente le ore sportive dai blocchi sedentari / tempo libero della Giornata Base
 *   mantenendo 24.0 h esatte su ogni giorno ON (segnalando shortfall solo se le ore sportive superano
 *   il tempo libero disponibile).
 * - Calcola il LAF di ciascun giorno e il LAF medio settimanale come media aritmetica dei 7 LAF.
 */
export function buildWeeklyFactorialSchedule(params: {
  client: ClientProfile;
  formula: BmrFormulaOption;
  weightKg: number;
  ffmKg?: number;
  heightCm: number;
  age: number;
  sex: Sex;
  baseBlocks: FactorialBlock[];
  weeklyExtraSports?: Record<string, PersistedExtraSportActivity[]>;
  calendarDurationOverrides?: Record<string, number>;
  todayIso?: string;
}): WeeklyFactorialSchedule {
  const todayIso = params.todayIso ?? getTodayIsoDate();

  const bmr = calculateBmr(params.formula, {
    weightKg: params.weightKg,
    ffmKg: params.ffmKg,
    heightCm: params.heightCm,
    age: params.age,
    sex: params.sex,
  });

  const parContext = {
    sex: params.sex,
    weightKg: params.weightKg,
    bmr24h: bmr,
  };

  const resolvedBaseBlocks = resolveFactorialBlocks(params.baseBlocks, parContext);
  const baseTotalHours = sumBlockHours(resolvedBaseBlocks);
  const isBaseValid24 = Math.abs(baseTotalHours - 24) < 0.05;
  const rawLafOff = computeRawLafFromBlocks(resolvedBaseBlocks);

  const eligibleBaseLeisureIndices = resolvedBaseBlocks
    .map((block, index) => ({ index, priority: getSedentaryLeisurePriority(block) }))
    .filter((entry) => entry.priority > 0)
    .sort((a, b) => a.priority - b.priority || a.index - b.index)
    .map((entry) => entry.index);

  const availableBaseLeisureHours = round1(
    eligibleBaseLeisureIndices.reduce(
      (sum, idx) => sum + Math.max(0, resolvedBaseBlocks[idx]?.hours ?? 0),
      0
    )
  );

  const { weekMondayIso, sessions: weekSessions } = selectActiveCalendarWeek(
    params.client.scheduledWorkouts ?? [],
    todayIso
  );
  const weekSundayIso = addDaysToIso(weekMondayIso, 6);

  const routinesById = new Map<string, WorkoutRoutine>();
  for (const r of params.client.routines ?? []) {
    routinesById.set(r.id, r);
  }
  const sessionsById = new Map<string, WorkoutSessionRecord>();
  for (const s of params.client.workoutSessions ?? []) {
    sessionsById.set(s.id, s);
  }

  const calendarSessionsByDay: ScheduledWorkout[][] = Array.from({ length: 7 }, () => []);
  for (const sw of weekSessions) {
    const dt = parseIsoDateLocal(sw.date);
    if (!dt) continue;
    const dayIdx = (dt.getDay() + 6) % 7;
    if (dayIdx >= 0 && dayIdx < 7) {
      calendarSessionsByDay[dayIdx].push(sw);
    }
  }

  let totalExtraSportsCount = 0;

  const days: WeeklyFactorialDay[] = WEEKDAY_META.map((meta) => {
    const dateIso = addDaysToIso(weekMondayIso, meta.index);
    const daySws = calendarSessionsByDay[meta.index] ?? [];

    const calendarSports: WeeklySportEntry[] = daySws.map((sw, idx) => {
      const mapped = mapScheduledWorkoutToCertifiedSport({
        sw,
        routine: routinesById.get(sw.workoutId),
        completedSession: sw.sessionId ? sessionsById.get(sw.sessionId) : undefined,
      });
      const sportItem = getSportActivityById(mapped.occupationId) ?? getSportActivityById('sport_comp_02050')!;
      const resolved = resolveOccupationPar(sportItem, parContext);
      const overrideKey = sw.id || `cal_${meta.key}_${idx}`;
      const overrideHours = params.calendarDurationOverrides?.[overrideKey];
      const hours =
        typeof overrideHours === 'number' && Number.isFinite(overrideHours) && overrideHours >= 0
          ? Math.min(12, round1(overrideHours))
          : mapped.defaultHours;

      return {
        entryKey: overrideKey,
        origin: 'calendar',
        occupationId: sportItem.id,
        label: sportItem.label,
        shortLabel: mapped.shortLabel,
        hours,
        defaultCalendarHours: mapped.defaultHours,
        scheduledWorkoutId: sw.id,
        workoutTitle: sw.workoutTitle,
        workoutCategory: sw.category,
        exactPar: resolved.exactPar,
        displayPar: resolved.displayPar,
        resolvedSource: resolved.source,
        usedFallbackSingleSex: resolved.usedFallbackSingleSex,
        met: resolved.met,
        compendiumCode: resolved.compendiumCode,
        rangeHint: resolved.rangeHint,
        catalogCategory: sportItem.category,
      };
    });

    const rawExtras = params.weeklyExtraSports?.[meta.key] ?? [];
    const extraSports: WeeklySportEntry[] = [];
    for (const ex of rawExtras) {
      const sportItem = getSportActivityById(ex.occupationId);
      if (!sportItem) continue;
      const resolved = resolveOccupationPar(sportItem, parContext);
      const cleanHours = Math.max(0.5, Math.min(12, round1(Number.isFinite(ex.hours) ? ex.hours : 1.0)));
      extraSports.push({
        entryKey: ex.id,
        origin: 'extra',
        occupationId: sportItem.id,
        label: sportItem.label,
        shortLabel: extractShortSportLabel(sportItem.label),
        hours: cleanHours,
        extraId: ex.id,
        exactPar: resolved.exactPar,
        displayPar: resolved.displayPar,
        resolvedSource: resolved.source,
        usedFallbackSingleSex: resolved.usedFallbackSingleSex,
        met: resolved.met,
        compendiumCode: resolved.compendiumCode,
        rangeHint: resolved.rangeHint,
        catalogCategory: sportItem.category,
      });
    }
    totalExtraSportsCount += extraSports.length;

    const allSports = [...calendarSports, ...extraSports];
    const activeSports = allSports.filter((s) => s.hours > 0);
    const totalSportHours = round1(allSports.reduce((acc, s) => acc + Math.max(0, s.hours), 0));
    const isOnDay = allSports.length > 0 && totalSportHours > 0;

    // Deduct sport hours from Base Day sedentary/leisure blocks (never sleep/work)
    const adjustedBaseBlocks: ResolvedFactorialBlock[] = resolvedBaseBlocks.map((b) => ({ ...b }));
    let remainingToDeduct = totalSportHours;
    let deducted = 0;

    if (remainingToDeduct > 0) {
      for (const idx of eligibleBaseLeisureIndices) {
        if (remainingToDeduct <= 0.001) break;
        const blk = adjustedBaseBlocks[idx];
        if (!blk || blk.hours <= 0) continue;
        const take = Math.min(blk.hours, remainingToDeduct);
        blk.hours = round1(Math.max(0, blk.hours - take));
        deducted = round1(deducted + take);
        remainingToDeduct = round1(Math.max(0, remainingToDeduct - take));
      }
    }

    const leisureShortfallHours = round1(Math.max(0, totalSportHours - availableBaseLeisureHours));

    const sportResolvedBlocks: ResolvedFactorialBlock[] = activeSports.map((sp) => ({
      id: `sport_${meta.key}_${sp.entryKey}`,
      label: sp.label,
      par: sp.exactPar,
      hours: sp.hours,
      occupationId: sp.occupationId,
      category: sp.catalogCategory,
      source: sp.resolvedSource,
      manualParOverride: false,
      exactPar: sp.exactPar,
      displayPar: sp.displayPar,
      resolvedSource: sp.resolvedSource,
      catalogDomain: 'sport',
      usedFallbackSingleSex: sp.usedFallbackSingleSex,
      met: sp.met,
      compendiumCode: sp.compendiumCode,
      rangeHint: sp.rangeHint,
      catalogCategory: sp.catalogCategory,
    }));

    const resolvedBlocks = [...adjustedBaseBlocks, ...sportResolvedBlocks];
    const totalHours = sumBlockHours(resolvedBlocks);
    const rawLaf = isOnDay ? computeRawLafFromBlocks(resolvedBlocks) : rawLafOff;

    const distinctShortLabels: string[] = [];
    for (const sp of activeSports) {
      if (!distinctShortLabels.includes(sp.shortLabel)) {
        distinctShortLabels.push(sp.shortLabel);
      }
    }
    const disciplinesSummary = distinctShortLabels.join(' + ');

    return {
      dayIndex: meta.index,
      dayKey: meta.key,
      shortLabel: meta.shortLabel,
      fullLabel: meta.fullLabel,
      dateIso,
      isOnDay,
      calendarSports,
      extraSports,
      allSports,
      disciplinesSummary,
      totalSportHours,
      leisureDeductedHours: deducted,
      availableLeisureHours: availableBaseLeisureHours,
      leisureShortfallHours,
      resolvedBlocks,
      totalHours,
      rawLaf,
      displayLaf: round2(rawLaf),
    };
  });

  const onDays = days.filter((d) => d.isOnDay);
  const activeOnDaysCount = onDays.length;
  const activeOffDaysCount = 7 - activeOnDaysCount;
  const rawLafWeeklyAvg =
    days.reduce((sum, d) => sum + d.rawLaf, 0) / 7;
  const rawLafOn =
    onDays.length > 0
      ? onDays.reduce((sum, d) => sum + d.rawLaf, 0) / onDays.length
      : rawLafOff;

  const shortfallDays = days.filter((d) => d.leisureShortfallHours > 0);

  return {
    weekMondayIso,
    weekSundayIso,
    hasCalendarSessions: weekSessions.length > 0,
    hasExtraSports: totalExtraSportsCount > 0,
    calendarSessionsCount: weekSessions.length,
    extraSportsCount: totalExtraSportsCount,
    days,
    activeOnDaysCount,
    activeOffDaysCount,
    resolvedBaseBlocks,
    baseTotalHours,
    isBaseValid24,
    availableBaseLeisureHours,
    hasAnyShortfall: shortfallDays.length > 0,
    shortfallDays,
    rawLafOff,
    rawLafOn,
    rawLafWeeklyAvg,
    lafOff: round2(rawLafOff),
    lafOn: round2(rawLafOn),
    lafWeeklyAvg: round2(rawLafWeeklyAvg),
    bmr,
    tdeeWeeklyAvg: Math.round(bmr * rawLafWeeklyAvg),
  };
}

export function computeDynamicWeeklyMetabolicProfile(params: {
  client: ClientProfile;
  formula: BmrFormulaOption;
  weightKg: number;
  ffmKg?: number;
  heightCm: number;
  age: number;
  sex: Sex;
  baseBlocks: FactorialBlock[];
  weeklyExtraSports?: Record<string, PersistedExtraSportActivity[]>;
  calendarDurationOverrides?: Record<string, number>;
  trainingDaysPerWeek: number;
  todayIso?: string;
}): {
  metabolicProfile: NutritionPlan['metabolicProfile'];
  weeklySchedule: WeeklyFactorialSchedule;
} {
  const weeklySchedule = buildWeeklyFactorialSchedule({
    client: params.client,
    formula: params.formula,
    weightKg: params.weightKg,
    ffmKg: params.ffmKg,
    heightCm: params.heightCm,
    age: params.age,
    sex: params.sex,
    baseBlocks: params.baseBlocks,
    weeklyExtraSports: params.weeklyExtraSports,
    calendarDurationOverrides: params.calendarDurationOverrides,
    todayIso: params.todayIso,
  });

  const firstOnDay = weeklySchedule.days.find((d) => d.isOnDay);
  const representativeOnBlocks = firstOnDay
    ? firstOnDay.resolvedBlocks.filter((b) => b.hours > 0)
    : weeklySchedule.resolvedBaseBlocks;

  const serializeBlock = (b: ResolvedFactorialBlock) => ({
    id: b.id,
    label: b.label,
    par: b.displayPar,
    hours: b.hours,
    ...(b.occupationId ? { occupationId: b.occupationId } : {}),
    ...(b.category ? { category: b.category } : {}),
    ...(b.source ? { source: b.source } : {}),
  });

  const cleanWeeklyExtraSports: Record<string, PersistedExtraSportActivity[]> = {};
  if (params.weeklyExtraSports) {
    for (const [key, list] of Object.entries(params.weeklyExtraSports)) {
      if (Array.isArray(list) && list.length > 0) {
        cleanWeeklyExtraSports[key] = list.map((item) => ({
          id: item.id,
          occupationId: item.occupationId,
          label: item.label,
          hours: round1(item.hours),
          ...(item.category ? { category: item.category } : {}),
          ...(item.source ? { source: item.source } : {}),
        }));
      }
    }
  }

  const cleanCalendarOverrides: Record<string, number> = {};
  if (params.calendarDurationOverrides) {
    for (const [key, hours] of Object.entries(params.calendarDurationOverrides)) {
      if (typeof hours === 'number' && Number.isFinite(hours) && hours >= 0) {
        cleanCalendarOverrides[key] = round1(hours);
      }
    }
  }

  const effectiveTrainingDays =
    weeklySchedule.activeOnDaysCount > 0
      ? Math.max(1, Math.min(6, weeklySchedule.activeOnDaysCount))
      : Math.max(1, Math.min(6, Math.round(params.trainingDaysPerWeek || 3)));

  const metabolicProfile: NutritionPlan['metabolicProfile'] = {
    formula: params.formula,
    weightKg: round1(params.weightKg),
    ...(typeof params.ffmKg === 'number' && Number.isFinite(params.ffmKg) && params.ffmKg > 0
      ? { ffmKg: round1(params.ffmKg) }
      : {}),
    bmr: weeklySchedule.bmr,
    lafOn: weeklySchedule.lafOn,
    lafOff: weeklySchedule.lafOff,
    lafWeeklyAvg: weeklySchedule.lafWeeklyAvg,
    tdeeWeeklyAvg: weeklySchedule.tdeeWeeklyAvg,
    trainingDaysPerWeek: effectiveTrainingDays,
    factorialBlocks: {
      on: representativeOnBlocks.map(serializeBlock),
      off: weeklySchedule.resolvedBaseBlocks.map(serializeBlock),
    },
    ...(Object.keys(cleanWeeklyExtraSports).length > 0
      ? { weeklyExtraSports: cleanWeeklyExtraSports }
      : {}),
    ...(Object.keys(cleanCalendarOverrides).length > 0
      ? { calendarDurationOverrides: cleanCalendarOverrides }
      : {}),
  };

  return { metabolicProfile, weeklySchedule };
}

// ============================================================================
// Intelligent ON / OFF Carbohydrate Cycling Suggestion Engine
// ============================================================================

export interface SmartCyclingSuggestion {
  /** True when scheduled calendar sessions or weekly extra sports were found */
  hasScheduledSessions: boolean;
  /** True when at least one extra sport activity is configured in Fattoriale 24h */
  hasExtraSports: boolean;
  /** True when at least one day combines 2+ sport activities (e.g. Potenza + Nuoto) */
  hasMultiDisciplineDay: boolean;
  /** Distinct ON days detected from calendar + extra sports (null if none) */
  detectedOnDays: number | null;
  /** Effective ON days used for calculation (clamped 1..6) */
  effectiveOnDays: number;
  /** Effective OFF days (7 - effectiveOnDays) */
  effectiveOffDays: number;
  /** Total sport activities analyzed in the week (calendar + extra) */
  sessionCount: number;
  /** Suggested Day ON carbohydrate surplus in kcal (rounded to 10 kcal steps) */
  suggestedOnDeltaKcal: number;
  /** True when 5 ON / 2 OFF or 6 ON / 1 OFF frequency moderation was applied */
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

function estimateExtraSportDeltaKcal(params: {
  occupationId: string;
  hours: number;
}): { kcal: number; label: string } {
  const item = getSportActivityById(params.occupationId);
  const hours = Math.max(0.25, Math.min(6, params.hours || 1));
  if (!item) {
    return { kcal: Math.round(240 * Math.min(2, hours)), label: 'Sport Extra' };
  }

  // Use certified MET or FAO/LARN PAR as intensity proxy
  const intensityIndex =
    item.source === 'compendium_2024' && typeof item.met === 'number'
      ? item.met
      : item.parMen ?? item.parWomen ?? 5.5;

  let basePerHourKcal = 240;
  if (intensityIndex < 3.5) {
    basePerHourKcal = 150;
  } else if (intensityIndex < 5.5) {
    basePerHourKcal = 220;
  } else if (intensityIndex < 7.5) {
    basePerHourKcal = 290;
  } else if (intensityIndex < 10.0) {
    basePerHourKcal = 350;
  } else {
    basePerHourKcal = 410;
  }

  // Sublinear scaling beyond 1h so 1.5h–2h endurance sessions increase carbs realistically
  const durationFactor = hours <= 1 ? 0.55 + 0.45 * hours : 1 + (hours - 1) * 0.55;
  const kcal = Math.max(120, Math.min(450, basePerHourKcal * durationFactor));

  return {
    kcal,
    label: extractShortSportLabel(item.label),
  };
}

/**
 * Analizza le sedute programmate nella settimana dal calendario del profilo (Cliente KVC o Operatore)
 * insieme alle eventuali attività sportive extra inserite nel Fattoriale 24 ore,
 * adattando il suggerimento del surplus glucidico anche ai giorni multi-disciplina (es. Potenza + Nuoto).
 */
export function computeSmartCyclingSuggestion(params: {
  client: ClientProfile;
  goal: NutritionGoal;
  manualTrainingDaysPerWeek: number;
  weeklyExtraSports?: Record<string, PersistedExtraSportActivity[]>;
  calendarDurationOverrides?: Record<string, number>;
  todayIso?: string;
}): SmartCyclingSuggestion {
  const todayIso = params.todayIso ?? getTodayIsoDate();
  const weekSessions = selectActiveCalendarWeekSessions(
    params.client.scheduledWorkouts ?? [],
    todayIso
  );

  // Organize calendar sessions + extra sports across weekdays 0 (Lun) .. 6 (Dom)
  const routinesById = new Map<string, WorkoutRoutine>();
  for (const r of params.client.routines ?? []) {
    routinesById.set(r.id, r);
  }
  const sessionsById = new Map<string, WorkoutSessionRecord>();
  for (const s of params.client.workoutSessions ?? []) {
    sessionsById.set(s.id, s);
  }

  type DayDemandItem = { kcal: number; label: string; origin: 'calendar' | 'extra' };
  const itemsByDay: DayDemandItem[][] = Array.from({ length: 7 }, () => []);
  const categoryCounts = new Map<string, number>();

  for (const sw of weekSessions) {
    const dt = parseIsoDateLocal(sw.date);
    if (!dt) continue;
    const dayIdx = (dt.getDay() + 6) % 7;
    if (dayIdx < 0 || dayIdx > 6) continue;

    const routine = routinesById.get(sw.workoutId);
    const completedSession = sw.sessionId ? sessionsById.get(sw.sessionId) : undefined;
    const mapped = mapScheduledWorkoutToCertifiedSport({ sw, routine, completedSession });
    const overrideHours = sw.id ? params.calendarDurationOverrides?.[sw.id] : undefined;

    if (typeof overrideHours === 'number' && overrideHours <= 0) {
      continue;
    }

    const est = estimateSessionDeltaKcal({
      sw,
      routine,
      completedSession,
      goal: params.goal,
    });

    let adjustedKcal = est.kcal;
    if (
      typeof overrideHours === 'number' &&
      Number.isFinite(overrideHours) &&
      overrideHours > 0 &&
      mapped.defaultHours > 0
    ) {
      const ratio = Math.max(0.65, Math.min(1.5, overrideHours / mapped.defaultHours));
      adjustedKcal = Math.max(120, Math.min(480, est.kcal * (0.5 + 0.5 * ratio)));
    }

    itemsByDay[dayIdx].push({
      kcal: adjustedKcal,
      label: est.label,
      origin: 'calendar',
    });
    categoryCounts.set(est.label, (categoryCounts.get(est.label) ?? 0) + 1);
  }

  let extraSportCount = 0;
  if (params.weeklyExtraSports) {
    for (let d = 0; d < 7; d++) {
      const list = params.weeklyExtraSports[String(d)] ?? [];
      for (const ex of list) {
        if (!ex || ex.hours <= 0) continue;
        const est = estimateExtraSportDeltaKcal({
          occupationId: ex.occupationId,
          hours: ex.hours,
        });
        itemsByDay[d].push({
          kcal: est.kcal,
          label: est.label,
          origin: 'extra',
        });
        categoryCounts.set(est.label, (categoryCounts.get(est.label) ?? 0) + 1);
        extraSportCount += 1;
      }
    }
  }

  const activeDayLoads = itemsByDay.filter((arr) => arr.length > 0);
  const totalActivityCount = weekSessions.length + extraSportCount;

  // Fallback when neither calendar sessions nor extra sports exist
  if (activeDayLoads.length === 0) {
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
        ? 'Nessuna seduta in calendario o extra: stima standard 3 ON / 4 OFF'
        : highFrequencyModerated
        ? `Nessuna seduta in calendario o extra: stima manuale ${effectiveOnDays} ON / ${effectiveOffDays} OFF · moderato alta frequenza`
        : `Nessuna seduta in calendario o extra: stima manuale ${effectiveOnDays} ON / ${effectiveOffDays} OFF`;

    return {
      hasScheduledSessions: false,
      hasExtraSports: false,
      hasMultiDisciplineDay: false,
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

  const detectedOnDays = Math.max(1, Math.min(6, activeDayLoads.length));
  const effectiveOnDays = detectedOnDays;
  const effectiveOffDays = 7 - effectiveOnDays;

  let totalDayKcal = 0;
  let hasMultiDisciplineDay = false;
  let multiDisciplineExample: string | null = null;

  for (const dayItems of activeDayLoads) {
    if (dayItems.length === 1) {
      totalDayKcal += dayItems[0].kcal;
    } else {
      hasMultiDisciplineDay = true;
      // Combine strongest discipline + 65% of additional discipline(s) on the same day
      const sorted = [...dayItems].sort((a, b) => b.kcal - a.kcal);
      const combined = sorted.reduce(
        (sum, item, idx) => sum + (idx === 0 ? item.kcal : item.kcal * 0.65),
        0
      );
      totalDayKcal += Math.min(550, combined);

      if (!multiDisciplineExample) {
        const uniqueLabels = Array.from(new Set(dayItems.map((i) => i.label)));
        multiDisciplineExample = uniqueLabels.slice(0, 2).join(' + ');
      }
    }
  }

  const rawWeightedAvg = totalDayKcal / activeDayLoads.length;

  let suggestedOnDeltaKcal = roundTo10Kcal(rawWeightedAvg);
  let highFrequencyModerated = false;

  if (effectiveOnDays >= 5) {
    highFrequencyModerated = true;
    const t = clamp01((rawWeightedAvg - 150) / 350);
    const maxCap = hasMultiDisciplineDay ? 220 : 180;
    const moderated =
      effectiveOnDays === 5
        ? 130 + t * (maxCap - 130)
        : 120 + t * (maxCap - 20 - 120);
    suggestedOnDeltaKcal = Math.max(120, Math.min(maxCap, roundTo10Kcal(moderated)));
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

  const sourceBreakdown =
    weekSessions.length > 0 && extraSportCount > 0
      ? `${totalActivityCount} attività/sett. (${weekSessions.length} calendario + ${extraSportCount} extra)`
      : extraSportCount > 0
      ? extraSportCount === 1
        ? '1 attività sportiva extra/sett.'
        : `${extraSportCount} attività sportive extra/sett.`
      : weekSessions.length === 1
      ? '1 seduta/sett.'
      : `${weekSessions.length} sedute/sett.`;

  const disciplineDetail =
    hasMultiDisciplineDay && multiDisciplineExample
      ? `multi-disciplina (${multiDisciplineExample})`
      : `prevalenza ${topCategoriesText}`;

  const rationale = highFrequencyModerated
    ? `${sourceBreakdown} · ${disciplineDetail} · moderato (${effectiveOnDays} ON / ${effectiveOffDays} OFF)`
    : `${sourceBreakdown} · ${disciplineDetail}`;

  return {
    hasScheduledSessions: true,
    hasExtraSports: extraSportCount > 0,
    hasMultiDisciplineDay,
    detectedOnDays,
    effectiveOnDays,
    effectiveOffDays,
    sessionCount: totalActivityCount,
    suggestedOnDeltaKcal,
    highFrequencyModerated,
    rationale,
    dominantCategories,
  };
}

