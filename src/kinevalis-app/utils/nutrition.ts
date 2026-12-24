import type { ClientProfile, Sex } from '../types/anthropometry';
import type {
  AthleteVolumeLevel,
  AthleteWeightBasis,
  BmrFormula,
  ClientNutritionState,
  DailyNutritionLog,
  EnergyManagementConfig,
  EnergyPhase,
  FactorialActivityEntry,
  FoodItem,
  FoodLogEntry,
  FoodMacroCategory,
  LafLevel,
  MealPlanGuide,
  MealPlanGuideEntry,
  MealPlanGuideItem,
  MealPlanGuideMeal,
  MealType,
  MetIntensityLevel,
  NutritionTargetConfig,
  PregnancyStatus,
  SportSessionRecord,
  SweatLossRecord,
  WaterTargetMode,
} from '../types/nutrition';
import { resolveClientBodyCompositionSummary } from './clientWeight';
import {
  classifyPhaseAdjustment,
  createInitialEnergySafetyState,
  sanitizeEnergySafetyState,
  type PhaseClassification,
} from './energyManagement';

export interface LafOption {
  id: LafLevel;
  label: string;
  description: string;
  male: number;
  female: number;
}

export const LAF_OPTIONS: LafOption[] = [
  {
    id: 'sedentario',
    label: 'Sedentario',
    description: "Lavoro d'ufficio o sedentario, bassa attività fisica",
    male: 1.45,
    female: 1.45,
  },
  {
    id: 'leggermente_attivo',
    label: 'Leggermente attivo',
    description: 'Lavoro leggero o attività fisica 1–2 volte/settimana',
    male: 1.6,
    female: 1.6,
  },
  {
    id: 'moderatamente_attivo',
    label: 'Moderatamente attivo',
    description: 'Lavoro attivo o allenamento regolare 3–4 volte/settimana',
    male: 1.75,
    female: 1.75,
  },
  {
    id: 'attivo',
    label: 'Attivo',
    description: 'Lavoro fisicamente impegnativo o sport intenso 5–6 volte/settimana',
    male: 1.9,
    female: 1.9,
  },
  {
    id: 'molto_attivo',
    label: 'Molto attivo',
    description: 'Lavoro manuale gravoso o sport agonistico quotidiano',
    male: 2.1,
    female: 2.1,
  },
];

export function normalizeLafLevel(raw: unknown): LafLevel {
  if (
    raw === 'sedentario' ||
    raw === 'leggermente_attivo' ||
    raw === 'moderatamente_attivo' ||
    raw === 'attivo' ||
    raw === 'molto_attivo'
  ) {
    return raw;
  }
  // Automatic retrocompatible migration from legacy 4-tier LAF values
  if (raw === 'leggera') return 'leggermente_attivo';
  if (raw === 'moderata') return 'moderatamente_attivo';
  if (raw === 'moderata_pesante') return 'attivo';
  if (raw === 'pesante') return 'molto_attivo';
  return 'leggermente_attivo';
}

export const MIN_CUSTOM_LAF = 1.0;
export const MAX_CUSTOM_LAF = 3.0;

export function sanitizeCustomLafValue(raw: unknown): number | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
  if (raw < MIN_CUSTOM_LAF || raw > MAX_CUSTOM_LAF) return null;
  return Number(raw.toFixed(2));
}

export type { MetIntensityLevel };

export interface MetSportOption {
  id: string;
  label: string;
  leggero: number;
  moderato: number;
  intenso: number;
}

export const MET_SPORTS_CATALOG: MetSportOption[] = [
  { id: 'atletica_leggera', label: 'Atletica leggera', leggero: 4, moderato: 6, intenso: 8 },
  { id: 'calcio', label: 'Calcio', leggero: 5, moderato: 7, intenso: 11 },
  { id: 'camminare_allenamento', label: 'Camminare allenamento', leggero: 3, moderato: 4, intenso: 5 },
  { id: 'canottaggio_agonistico', label: 'Canottaggio agonistico', leggero: 7, moderato: 10, intenso: 13 },
  { id: 'canottaggio_amatoriale', label: 'Canottaggio amatoriale', leggero: 3, moderato: 4, intenso: 6 },
  { id: 'ciclismo', label: 'Ciclismo', leggero: 3, moderato: 7, intenso: 10 },
  { id: 'corsa', label: 'Corsa', leggero: 12, moderato: 14, intenso: 16 },
  { id: 'equitazione', label: 'Equitazione', leggero: 3, moderato: 5, intenso: 7 },
  { id: 'golf_piedi', label: 'Golf a piedi', leggero: 4, moderato: 4, intenso: 4 },
  { id: 'golf_kart', label: 'Golf con kart', leggero: 3, moderato: 3, intenso: 3 },
  { id: 'hockey', label: 'Hockey', leggero: 6, moderato: 8, intenso: 10 },
  { id: 'jogging', label: 'Jogging', leggero: 7, moderato: 10, intenso: 12 },
  { id: 'nuoto', label: 'Nuoto', leggero: 2, moderato: 3, intenso: 4 },
  { id: 'pallacanestro', label: 'Pallacanestro', leggero: 6, moderato: 8, intenso: 11 },
  { id: 'pallanuoto', label: 'Pallanuoto', leggero: 6, moderato: 8, intenso: 11 },
  { id: 'pallavolo', label: 'Pallavolo', leggero: 5, moderato: 6, intenso: 8 },
  { id: 'pattinaggio_rotelle', label: 'Pattinaggio rotelle', leggero: 5, moderato: 6.5, intenso: 8 },
  { id: 'ping_pong', label: 'Ping-pong', leggero: 4, moderato: 6, intenso: 9 },
  { id: 'racchettoni', label: 'Racchettoni', leggero: 6, moderato: 9, intenso: 12 },
  { id: 'rugby', label: 'Rugby', leggero: 6, moderato: 8, intenso: 11 },
  { id: 'salire_scale', label: 'Salire le scale', leggero: 4, moderato: 6, intenso: 8 },
  { id: 'scherma', label: 'Scherma', leggero: 5, moderato: 7, intenso: 10 },
  { id: 'sci_alpino', label: 'Sci alpino', leggero: 4, moderato: 6, intenso: 8 },
  { id: 'sci_fondo', label: 'Sci di fondo', leggero: 5, moderato: 9, intenso: 13 },
  { id: 'skateboard', label: 'Skateboard', leggero: 5, moderato: 6.5, intenso: 8 },
  { id: 'sollevamento_pesi', label: 'Sollevamento pesi', leggero: 3, moderato: 5, intenso: 7 },
  { id: 'squash', label: 'Squash', leggero: 6, moderato: 9, intenso: 12 },
  { id: 'surf', label: 'Surf', leggero: 2, moderato: 3, intenso: 4 },
  { id: 'tennis', label: 'Tennis', leggero: 4, moderato: 6, intenso: 10 },
  { id: 'tiro_arco', label: "Tiro con l'arco", leggero: 3, moderato: 3, intenso: 3 },
  { id: 'vela', label: 'Vela', leggero: 3, moderato: 4, intenso: 6 },
  { id: 'windsurf', label: 'Windsurf', leggero: 4, moderato: 5, intenso: 7 },
  { id: 'yoga', label: 'Yoga', leggero: 2, moderato: 2, intenso: 2 },
];

/**
 * Strips any parenthetical metadata (e.g. MET values or notes) from a sport label
 * so the client UI always displays clean sport names only.
 */
export function cleanSportActivityLabel(label: string): string {
  return label.replace(/\s*\([^)]*\)/g, '').trim();
}

export type FactorialActivityCategory = 'Quotidiane' | 'Sport';

export type FactorialEnergyModel = 'fao_par' | 'met';

export interface FactorialActivityDefinition {
  id: string;
  label: string;
  category: FactorialActivityCategory;
  /** 'fao_par' uses (BMR/24)*PAR*hours; 'met' uses MET_moderato*weightKg*hours */
  energyModel?: FactorialEnergyModel;
  male: number; // PAR / TAF / IEI multiplier of BMR/h for Male (or reference MET for met entries)
  female: number; // PAR / TAF / IEI multiplier of BMR/h for Female (or reference MET for met entries)
  /** Reference MET value (moderato) when energyModel === 'met' */
  met?: number;
  /** Source id inside MET_SPORTS_CATALOG when energyModel === 'met' */
  metSportId?: string;
  /** True when FAO/WHO/UNU table has no dedicated F value and M reference value is applied */
  femaleUsesMaleRef?: boolean;
}

const DAILY_FACTORIAL_ACTIVITIES: FactorialActivityDefinition[] = [
  // QUOTIDIANE & TEMPO LIBERO (IEI / PAR — Tabelle FAO/WHO/UNU)
  { id: 'dormire', label: 'Dormire e riposo', category: 'Quotidiane', energyModel: 'fao_par', male: 1.0, female: 1.0 },
  { id: 'sdraiato', label: 'Sdraiato / riposo', category: 'Quotidiane', energyModel: 'fao_par', male: 1.2, female: 1.2 },
  { id: 'seduto', label: 'Seduto tranquillo', category: 'Quotidiane', energyModel: 'fao_par', male: 1.2, female: 1.2 },
  { id: 'in_piedi', label: 'In piedi', category: 'Quotidiane', energyModel: 'fao_par', male: 1.4, female: 1.5 },
  { id: 'igiene_personale', label: 'Igiene personale', category: 'Quotidiane', energyModel: 'fao_par', male: 2.5, female: 2.5 },
  { id: 'vestirsi', label: 'Vestirsi', category: 'Quotidiane', energyModel: 'fao_par', male: 2.4, female: 3.3 },
  { id: 'pasti', label: 'Pasti', category: 'Quotidiane', energyModel: 'fao_par', male: 1.4, female: 1.6 },
  { id: 'lettura', label: 'Lettura', category: 'Quotidiane', energyModel: 'fao_par', male: 1.22, female: 1.25 },
  { id: 'tv_radio', label: 'Guardare TV', category: 'Quotidiane', energyModel: 'fao_par', male: 1.64, female: 1.72 },
  { id: 'ascoltare_musica_radio', label: 'Ascoltare musica / radio', category: 'Quotidiane', energyModel: 'fao_par', male: 1.57, female: 1.43 },
  { id: 'studio', label: 'Studio / Istruzione', category: 'Quotidiane', energyModel: 'fao_par', male: 1.5, female: 1.5 },
  { id: 'hobbies', label: 'Giochi da tavolo / carte', category: 'Quotidiane', energyModel: 'fao_par', male: 1.5, female: 1.75 },
  { id: 'dipingere', label: 'Dipingere', category: 'Quotidiane', energyModel: 'fao_par', male: 1.25, female: 1.27 },
  { id: 'cucito', label: 'Cucito', category: 'Quotidiane', energyModel: 'fao_par', male: 1.6, female: 1.5 },
  { id: 'spostamenti', label: 'Spostamenti / Auto', category: 'Quotidiane', energyModel: 'fao_par', male: 2.0, female: 2.0 },
  { id: 'passeggiare', label: 'Passeggiare / strolling', category: 'Quotidiane', energyModel: 'fao_par', male: 2.1, female: 2.5 },
  { id: 'camminata_lenta', label: 'Camminata lenta', category: 'Quotidiane', energyModel: 'fao_par', male: 2.8, female: 3.0 },
  { id: 'camminata_veloce', label: 'Camminata veloce', category: 'Quotidiane', energyModel: 'fao_par', male: 3.8, female: 3.8, femaleUsesMaleRef: true },
  { id: 'camminata_salita', label: 'Camminata in salita', category: 'Quotidiane', energyModel: 'fao_par', male: 7.1, female: 5.4 },
  { id: 'camminata_discesa', label: 'Camminata in discesa', category: 'Quotidiane', energyModel: 'fao_par', male: 3.5, female: 3.2 },
  { id: 'salire_scale', label: 'Salire le scale', category: 'Quotidiane', energyModel: 'fao_par', male: 5.0, female: 5.0, femaleUsesMaleRef: true },
  { id: 'bicicletta', label: 'Bicicletta', category: 'Quotidiane', energyModel: 'fao_par', male: 5.6, female: 3.6 },
  { id: 'spesa', label: 'Spesa', category: 'Quotidiane', energyModel: 'fao_par', male: 2.5, female: 4.6 },
  { id: 'cura_casa', label: 'Lavori domestici generici', category: 'Quotidiane', energyModel: 'fao_par', male: 2.5, female: 2.8 },
  { id: 'cura_figli', label: 'Cura dei figli generica', category: 'Quotidiane', energyModel: 'fao_par', male: 3.0, female: 2.5 },
  { id: 'bagno_bambino', label: 'Fare il bagno al bambino', category: 'Quotidiane', energyModel: 'fao_par', male: 3.5, female: 3.5 },
  { id: 'tenere_bambino', label: 'Tenere in braccio il bambino', category: 'Quotidiane', energyModel: 'fao_par', male: 1.9, female: 1.9 },
  { id: 'lavare_piatti', label: 'Lavare i piatti', category: 'Quotidiane', energyModel: 'fao_par', male: 1.7, female: 1.7 },
  { id: 'sbucciare_verdure', label: 'Sbucciare verdure', category: 'Quotidiane', energyModel: 'fao_par', male: 1.9, female: 1.5 },
  { id: 'impastare', label: 'Impastare', category: 'Quotidiane', energyModel: 'fao_par', male: 3.4, female: 3.4 },
  { id: 'lavare_pavimenti', label: 'Lavare i pavimenti', category: 'Quotidiane', energyModel: 'fao_par', male: 4.4, female: 4.4 },
  { id: 'aspirapolvere', label: 'Aspirapolvere', category: 'Quotidiane', energyModel: 'fao_par', male: 3.9, female: 3.9 },
  { id: 'spazzare', label: 'Spazzare', category: 'Quotidiane', energyModel: 'fao_par', male: 2.3, female: 2.3 },
  { id: 'rifare_letto_freddo', label: 'Rifare il letto (clima freddo)', category: 'Quotidiane', energyModel: 'fao_par', male: 4.9, female: 4.9 },
  { id: 'rifare_letto_tropicale', label: 'Rifare il letto (clima tropicale)', category: 'Quotidiane', energyModel: 'fao_par', male: 3.4, female: 3.4 },
  { id: 'lavare_panni_mano', label: 'Lavare i panni a mano', category: 'Quotidiane', energyModel: 'fao_par', male: 2.8, female: 2.8 },
  { id: 'stendere_panni', label: 'Stendere i panni', category: 'Quotidiane', energyModel: 'fao_par', male: 4.4, female: 4.4 },
  { id: 'stirare', label: 'Stirare', category: 'Quotidiane', energyModel: 'fao_par', male: 3.5, female: 1.7 },
  { id: 'pulizia_cortile_giardino', label: 'Pulizia cortile / giardino', category: 'Quotidiane', energyModel: 'fao_par', male: 3.7, female: 3.6 },
  { id: 'diserbo', label: 'Diserbo', category: 'Quotidiane', energyModel: 'fao_par', male: 3.3, female: 2.9 },
];

// Unique FAO/WHO/UNU sports not covered by MET_SPORTS_CATALOG (zero duplicates)
const UNIQUE_FAO_SPORT_ACTIVITIES: FactorialActivityDefinition[] = [
  { id: 'bowling', label: 'Bowling', category: 'Sport', energyModel: 'fao_par', male: 4.21, female: 4.21, femaleUsesMaleRef: true },
  { id: 'calisthenics', label: 'Calisthenics', category: 'Sport', energyModel: 'fao_par', male: 5.44, female: 5.44, femaleUsesMaleRef: true },
  { id: 'circuit_training', label: 'Circuit training', category: 'Sport', energyModel: 'fao_par', male: 6.96, female: 6.29 },
  { id: 'danza_aerobica_bassa', label: 'Danza aerobica bassa intensità', category: 'Sport', energyModel: 'fao_par', male: 3.51, female: 4.24 },
  { id: 'danza_aerobica_alta', label: 'Danza aerobica alta intensità', category: 'Sport', energyModel: 'fao_par', male: 7.93, female: 8.31 },
  { id: 'danza_ricreativa', label: 'Danza ricreativa', category: 'Sport', energyModel: 'fao_par', male: 5.0, female: 5.09 },
];

// All 33 MET sports unified into the Sport category (using moderato reference MET in 24h Factorial)
const MET_FACTORIAL_SPORT_ACTIVITIES: FactorialActivityDefinition[] = MET_SPORTS_CATALOG.map(
  (sport) => ({
    id: sport.id === 'salire_scale' ? 'met_salire_scale' : sport.id,
    label: cleanSportActivityLabel(sport.label),
    category: 'Sport' as const,
    energyModel: 'met' as const,
    met: sport.moderato,
    metSportId: sport.id,
    male: sport.moderato,
    female: sport.moderato,
  })
);

const UNIFIED_SPORT_FACTORIAL_ACTIVITIES: FactorialActivityDefinition[] = [
  ...MET_FACTORIAL_SPORT_ACTIVITIES,
  ...UNIQUE_FAO_SPORT_ACTIVITIES,
].sort((a, b) => a.label.localeCompare(b.label, 'it'));

export const FACTORIAL_ACTIVITIES: FactorialActivityDefinition[] = [
  ...DAILY_FACTORIAL_ACTIVITIES,
  ...UNIFIED_SPORT_FACTORIAL_ACTIVITIES,
];

export const FAO_FEMALE_FALLBACK_NOTE =
  'Dato F non presente in tabella FAO: applicato valore di riferimento M';

export interface PregnancyStatusOption {
  id: PregnancyStatus;
  label: string;
  shortLabel: string;
  supplementKcal: number;
}

export const PREGNANCY_STATUS_OPTIONS: PregnancyStatusOption[] = [
  { id: 'none', label: 'Non in gravidanza', shortLabel: 'Nessuna', supplementKcal: 0 },
  { id: 'trimester_1', label: '1° trimestre', shortLabel: '1° trim.', supplementKcal: 0 },
  { id: 'trimester_2', label: '2° trimestre', shortLabel: '2° trim.', supplementKcal: 250 },
  { id: 'trimester_3', label: '3° trimestre', shortLabel: '3° trim.', supplementKcal: 500 },
];

export function getPregnancyEnergySupplementKcal(
  status: PregnancyStatus | undefined,
  sex: Sex
): number {
  if (sex !== 'F') return 0;
  if (status === 'trimester_2') return 250;
  if (status === 'trimester_3') return 500;
  return 0;
}

export function getPregnancyStatusOption(
  status: PregnancyStatus | undefined
): PregnancyStatusOption {
  return (
    PREGNANCY_STATUS_OPTIONS.find((opt) => opt.id === status) ??
    PREGNANCY_STATUS_OPTIONS[0]
  );
}

export const PREGNANCY_WEIGHT_GAIN_RANGES: Array<{
  id: 'underweight' | 'normal' | 'overweight' | 'obese';
  label: string;
  bmiHint: string;
  gainRange: string;
  matchesBmi: (bmi: number | null) => boolean;
}> = [
  {
    id: 'underweight',
    label: 'Sottopeso',
    bmiHint: 'BMI < 18,5',
    gainRange: 'fino a 18 kg',
    matchesBmi: (bmi) => bmi !== null && bmi < 18.5,
  },
  {
    id: 'normal',
    label: 'Normopeso',
    bmiHint: 'BMI 18,5–24,9',
    gainRange: '11,5–16 kg',
    matchesBmi: (bmi) => bmi !== null && bmi >= 18.5 && bmi < 25,
  },
  {
    id: 'overweight',
    label: 'Sovrappeso',
    bmiHint: 'BMI 25–29,9',
    gainRange: 'max 11,5 kg',
    matchesBmi: (bmi) => bmi !== null && bmi >= 25 && bmi < 30,
  },
  {
    id: 'obese',
    label: 'Obesità',
    bmiHint: 'BMI ≥ 30',
    gainRange: '5–9 kg',
    matchesBmi: (bmi) => bmi !== null && bmi >= 30,
  },
];

export function getFactorialIndex(def: FactorialActivityDefinition, sex: Sex): number {
  return sex === 'M' ? def.male : def.female;
}

export const DEFAULT_FACTORIAL_ACTIVITIES: FactorialActivityEntry[] = [
  { activityId: 'dormire', hours: 8 },
  { activityId: 'seduto', hours: 7 },
  { activityId: 'studio', hours: 3 },
  { activityId: 'pasti', hours: 1.5 },
  { activityId: 'igiene_personale', hours: 0.5 },
  { activityId: 'spostamenti', hours: 1 },
  { activityId: 'cura_casa', hours: 1 },
  { activityId: 'camminata_lenta', hours: 1 },
  { activityId: 'calisthenics', hours: 1 },
];

export interface AthleteVolumeOption {
  id: AthleteVolumeLevel;
  label: string;
  durationHint: string;
  minGPerKg: number;
  maxGPerKg: number;
  defaultGPerKg: number;
}

export const ATHLETE_VOLUME_OPTIONS: AthleteVolumeOption[] = [
  {
    id: 'abilita',
    label: 'Abilità / Tecnico',
    durationHint: 'Bassa intensità',
    minGPerKg: 3,
    maxGPerKg: 5,
    defaultGPerKg: 4,
  },
  {
    id: 'basso',
    label: 'Basso (~1h/die)',
    durationHint: 'Moderata intensità',
    minGPerKg: 4,
    maxGPerKg: 6,
    defaultGPerKg: 5,
  },
  {
    id: 'moderato',
    label: 'Moderato (2–3h/die)',
    durationHint: 'Endurance / misto',
    minGPerKg: 5,
    maxGPerKg: 8,
    defaultGPerKg: 6.5,
  },
  {
    id: 'elevato',
    label: 'Elevato (3–5h/die)',
    durationHint: 'Alto volume',
    minGPerKg: 8,
    maxGPerKg: 10,
    defaultGPerKg: 9,
  },
  {
    id: 'molto_elevato',
    label: 'Molto elevato (>5h/die)',
    durationHint: 'Estremo / tappe',
    minGPerKg: 10,
    maxGPerKg: 12,
    defaultGPerKg: 11,
  },
];

export const MEAL_SECTIONS: Array<{ id: MealType; label: string; shortLabel: string }> = [
  { id: 'breakfast', label: 'Colazione', shortLabel: 'Colaz.' },
  { id: 'morning_snack', label: 'Spuntino mattutino', shortLabel: 'Spuntino' },
  { id: 'lunch', label: 'Pranzo', shortLabel: 'Pranzo' },
  { id: 'afternoon_snack', label: 'Merenda', shortLabel: 'Merenda' },
  { id: 'dinner', label: 'Cena', shortLabel: 'Cena' },
];

export function normalizeMealType(raw: unknown): MealType {
  if (
    raw === 'breakfast' ||
    raw === 'morning_snack' ||
    raw === 'lunch' ||
    raw === 'afternoon_snack' ||
    raw === 'dinner'
  ) {
    return raw;
  }
  // Retrocompatible mapping for legacy 'snacks' entries
  if (raw === 'snacks') return 'afternoon_snack';
  return 'afternoon_snack';
}

export function createEmptyMealPlanGuide(): MealPlanGuide {
  return {
    meals: {
      breakfast: { items: [], notes: '' },
      morning_snack: { items: [], notes: '' },
      lunch: { items: [], notes: '' },
      afternoon_snack: { items: [], notes: '' },
      dinner: { items: [], notes: '' },
    },
  };
}

export function createEmptyMealPlanGuideEntry(
  title = 'Scheda guida 1',
  id?: string
): MealPlanGuideEntry {
  const base = createEmptyMealPlanGuide();
  return {
    id: id ?? `mpg_plan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: title.trim() || 'Scheda guida',
    meals: base.meals,
  };
}

export function hasMealPlanGuideContent(guide: MealPlanGuide | undefined): boolean {
  if (!guide) return false;
  return MEAL_SECTIONS.some((m) => {
    const meal = guide.meals[m.id];
    return Boolean(meal && (meal.items.length > 0 || meal.notes.trim().length > 0));
  });
}

export function buildMealPlanGuideItem(food: FoodItem, quantity: number): MealPlanGuideItem {
  const safeQty = Math.max(0.1, Number(quantity.toFixed(1)));
  const factor = safeQty / 100;
  return {
    id: `mpg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    foodId: food.id,
    foodName: food.name,
    quantity: safeQty,
    unit: food.defaultUnit,
    kcal: Math.round(food.kcal * factor),
    protein: Number((food.protein * factor).toFixed(1)),
    carbs: Number((food.carbs * factor).toFixed(1)),
    fat: Number((food.fat * factor).toFixed(1)),
    saturatedFat: Number((food.saturatedFat * factor).toFixed(1)),
    fiber: Number((food.fiber * factor).toFixed(1)),
  };
}

export function rescaleGuideItemQuantity(
  item: MealPlanGuideItem,
  nextQty: number,
  catalogFood?: FoodItem
): MealPlanGuideItem {
  const safeQty = Math.max(0.1, Number(nextQty.toFixed(1)));
  if (catalogFood) {
    const factor = safeQty / 100;
    return {
      ...item,
      quantity: safeQty,
      kcal: Math.round(catalogFood.kcal * factor),
      protein: Number((catalogFood.protein * factor).toFixed(1)),
      carbs: Number((catalogFood.carbs * factor).toFixed(1)),
      fat: Number((catalogFood.fat * factor).toFixed(1)),
      saturatedFat: Number((catalogFood.saturatedFat * factor).toFixed(1)),
      fiber: Number((catalogFood.fiber * factor).toFixed(1)),
    };
  }
  const ratio = item.quantity > 0 ? safeQty / item.quantity : 0;
  return {
    ...item,
    quantity: safeQty,
    kcal: Math.round(item.kcal * ratio),
    protein: Number((item.protein * ratio).toFixed(1)),
    carbs: Number((item.carbs * ratio).toFixed(1)),
    fat: Number((item.fat * ratio).toFixed(1)),
    saturatedFat: Number((item.saturatedFat * ratio).toFixed(1)),
    fiber: Number((item.fiber * ratio).toFixed(1)),
  };
}

export function rescaleFoodLogEntryQuantity(
  entry: FoodLogEntry,
  nextQty: number,
  catalogFood?: FoodItem
): FoodLogEntry {
  const safeQty = Math.max(0.1, Number(nextQty.toFixed(1)));
  if (catalogFood) {
    const factor = safeQty / 100;
    return {
      ...entry,
      quantity: safeQty,
      kcal: Math.round(catalogFood.kcal * factor),
      protein: Number((catalogFood.protein * factor).toFixed(1)),
      carbs: Number((catalogFood.carbs * factor).toFixed(1)),
      fat: Number((catalogFood.fat * factor).toFixed(1)),
      saturatedFat: Number((catalogFood.saturatedFat * factor).toFixed(1)),
      fiber: Number((catalogFood.fiber * factor).toFixed(1)),
    };
  }
  const ratio = entry.quantity > 0 ? safeQty / entry.quantity : 0;
  return {
    ...entry,
    quantity: safeQty,
    kcal: Math.round(entry.kcal * ratio),
    protein: Number((entry.protein * ratio).toFixed(1)),
    carbs: Number((entry.carbs * ratio).toFixed(1)),
    fat: Number((entry.fat * ratio).toFixed(1)),
    saturatedFat: Number((entry.saturatedFat * ratio).toFixed(1)),
    fiber: Number((entry.fiber * ratio).toFixed(1)),
  };
}

export function cloneGuideItemToFoodLogEntry(
  item: MealPlanGuideItem,
  meal: MealType,
  indexSalt = 0
): FoodLogEntry {
  return {
    id: `fl_${Date.now()}_${indexSalt}_${Math.random().toString(36).slice(2, 6)}`,
    meal,
    foodId: item.foodId,
    foodName: item.foodName,
    quantity: item.quantity,
    unit: item.unit,
    kcal: item.kcal,
    protein: item.protein,
    carbs: item.carbs,
    fat: item.fat,
    saturatedFat: item.saturatedFat,
    fiber: item.fiber,
    createdAt: new Date().toISOString(),
  };
}

export function computeMealPlanGuideTotals(
  guide: MealPlanGuide | undefined
): Omit<DailyTotals, 'waterMl'> {
  if (!guide) {
    return { kcal: 0, protein: 0, carbs: 0, fat: 0, saturatedFat: 0, fiber: 0 };
  }
  let kcal = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  let saturatedFat = 0;
  let fiber = 0;

  for (const sec of MEAL_SECTIONS) {
    const meal = guide.meals[sec.id];
    if (!meal) continue;
    for (const item of meal.items) {
      kcal += item.kcal;
      protein += item.protein;
      carbs += item.carbs;
      fat += item.fat;
      saturatedFat += item.saturatedFat;
      fiber += item.fiber;
    }
  }

  return {
    kcal: Math.round(kcal),
    protein: Number(protein.toFixed(1)),
    carbs: Number(carbs.toFixed(1)),
    fat: Number(fat.toFixed(1)),
    saturatedFat: Number(saturatedFat.toFixed(1)),
    fiber: Number(fiber.toFixed(1)),
  };
}

export function sanitizeMealPlanGuide(raw: unknown): MealPlanGuide | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<MealPlanGuide>;
  const rawMeals = (obj.meals ?? {}) as Record<string, Partial<MealPlanGuideMeal> | undefined>;
  const empty = createEmptyMealPlanGuide();

  const sanitizeItems = (list: unknown): MealPlanGuideItem[] => {
    if (!Array.isArray(list)) return [];
    return list
      .filter(
        (item): item is MealPlanGuideItem =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as Partial<MealPlanGuideItem>).foodName === 'string' &&
          typeof (item as Partial<MealPlanGuideItem>).quantity === 'number' &&
          Number.isFinite((item as Partial<MealPlanGuideItem>).quantity) &&
          ((item as Partial<MealPlanGuideItem>).quantity ?? 0) > 0
      )
      .map((item, idx) => ({
        id:
          typeof item.id === 'string' && item.id.trim()
            ? item.id
            : `mpg_mig_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        foodId: typeof item.foodId === 'string' ? item.foodId : '',
        foodName: item.foodName.trim(),
        quantity: Number(item.quantity.toFixed(1)),
        unit: item.unit === 'ml' ? 'ml' : 'g',
        kcal: Math.round(Number(item.kcal) || 0),
        protein: Number((Number(item.protein) || 0).toFixed(1)),
        carbs: Number((Number(item.carbs) || 0).toFixed(1)),
        fat: Number((Number(item.fat) || 0).toFixed(1)),
        saturatedFat: Number((Number(item.saturatedFat) || 0).toFixed(1)),
        fiber: Number((Number(item.fiber) || 0).toFixed(1)),
      }));
  };

  for (const sec of MEAL_SECTIONS) {
    const rawMeal = rawMeals[sec.id];
    if (rawMeal && typeof rawMeal === 'object') {
      empty.meals[sec.id] = {
        items: sanitizeItems(rawMeal.items),
        notes: typeof rawMeal.notes === 'string' ? rawMeal.notes : '',
      };
    }
  }

  // Retrocompatible fallback if a guide ever had legacy 'snacks'
  const legacySnacks = rawMeals['snacks'];
  if (legacySnacks && typeof legacySnacks === 'object') {
    const extraItems = sanitizeItems(legacySnacks.items);
    if (extraItems.length > 0) {
      empty.meals.afternoon_snack.items = [
        ...empty.meals.afternoon_snack.items,
        ...extraItems,
      ];
    }
    if (typeof legacySnacks.notes === 'string' && legacySnacks.notes.trim()) {
      empty.meals.afternoon_snack.notes = empty.meals.afternoon_snack.notes
        ? `${empty.meals.afternoon_snack.notes} · ${legacySnacks.notes.trim()}`
        : legacySnacks.notes.trim();
    }
  }

  if (typeof obj.updatedAt === 'string') {
    empty.updatedAt = obj.updatedAt;
  }

  return empty;
}

/**
 * Sanitizes multi-guide meal plan array with automatic retrocompatible migration
 * from legacy single `mealPlanGuide` (preserving all foods, quantities, and notes).
 */
export function sanitizeMealPlanGuides(
  rawGuides: unknown,
  legacyGuide?: unknown
): MealPlanGuideEntry[] {
  if (Array.isArray(rawGuides)) {
    const seenIds = new Set<string>();
    const result: MealPlanGuideEntry[] = [];
    rawGuides.forEach((rawItem, idx) => {
      if (!rawItem || typeof rawItem !== 'object') return;
      const obj = rawItem as Partial<MealPlanGuideEntry>;
      const sanitizedBase = sanitizeMealPlanGuide(obj);
      if (!sanitizedBase) return;
      const rawId =
        typeof obj.id === 'string' && obj.id.trim()
          ? obj.id.trim()
          : `mpg_plan_mig_${idx + 1}`;
      const uniqueId = seenIds.has(rawId) ? `${rawId}_${idx + 1}` : rawId;
      seenIds.add(uniqueId);
      const title =
        typeof obj.title === 'string' && obj.title.trim()
          ? obj.title.trim()
          : `Scheda guida ${result.length + 1}`;
      result.push({
        id: uniqueId,
        title,
        meals: sanitizedBase.meals,
        ...(sanitizedBase.updatedAt ? { updatedAt: sanitizedBase.updatedAt } : {}),
      });
    });
    return result;
  }

  // Legacy single guide auto-migration (only runs when mealPlanGuides array does not yet exist)
  const sanitizedLegacy = sanitizeMealPlanGuide(legacyGuide);
  if (sanitizedLegacy && hasMealPlanGuideContent(sanitizedLegacy)) {
    return [
      {
        id: 'mpg_migrated_1',
        title: 'Scheda guida 1',
        meals: sanitizedLegacy.meals,
        ...(sanitizedLegacy.updatedAt ? { updatedAt: sanitizedLegacy.updatedAt } : {}),
      },
    ];
  }

  return [];
}

export const INITIAL_NUTRITION_TARGET_CONFIG: NutritionTargetConfig = {
  bmrFormula: 'mifflin',
  detMode: 'factorial',
  lafLevel: 'leggermente_attivo',
  customLafValue: null,
  factorialActivities: [],
  pregnancyStatus: 'none',
  calorieDeltaKcal: 0,
  macroPreset: 'larn',
  larnCarbPercent: 50,
  larnFatPercent: 30,
  larnProteinGPerKg: 0.9,
  athleteWeightBasis: 'auto',
  athleteVolume: 'basso',
  athleteCarbGPerKg: 5.0,
  athleteProteinGPerKg: 1.8,
  athleteFatMode: 'percent',
  athleteFatPercent: 25,
  athleteFatGPerKg: 0.9,
  isManualTargetOverride: false,
  targetKcal: 2000,
  targetProteinG: 120,
  targetCarbsG: 230,
  targetFatG: 67,
  targetFiberG: 29,
  targetSaturatedFatMaxG: 22,
  waterTargetMode: 'weight_35',
  manualWaterTargetMl: 2500,
};

export function createInitialClientNutrition(): ClientNutritionState {
  return {
    targetConfig: {
      ...INITIAL_NUTRITION_TARGET_CONFIG,
      factorialActivities: [],
    },
    customFoods: [],
    dailyLogs: {},
    sweatChecks: [],
    energySafety: createInitialEnergySafetyState(),
    mealPlanGuides: [],
    energyExpenditureCompleted: false,
    sportSessions: [],
  };
}

export interface ClientBiometrics {
  sex: Sex;
  age: number | null;
  weightKg: number | null;
  heightCm: number | null;
  bmi: number | null;
  fmPercent: number | null;
  ffmKg: number | null;
  sourceDate: string | null;
  weightIsFromClient: boolean;
  fullEvalDate: string | null;
}

export function getLatestClientBiometrics(client: ClientProfile): ClientBiometrics {
  const resolved = resolveClientBodyCompositionSummary(client);
  return {
    sex: resolved.sex,
    age: resolved.age,
    weightKg: resolved.weightKg,
    heightCm: resolved.heightCm,
    bmi: resolved.bmi,
    fmPercent: resolved.fmPercent,
    ffmKg: resolved.ffmKg,
    sourceDate: resolved.weightDate,
    weightIsFromClient: resolved.weightIsFromClient,
    fullEvalDate: resolved.fullEvalDate,
  };
}

export interface BmrReliabilityInfo {
  levelLabel: string;
  tone: 'emerald' | 'neutral' | 'warning';
  formulaNote: string;
  bmiWarning: string | null;
  profileHint: string | null;
}

export function evaluateBmrReliability(params: {
  formula: BmrFormula;
  bmi: number | null;
  age: number | null;
  sex: Sex;
  fmPercent: number | null;
}): BmrReliabilityInfo {
  const { formula, bmi, age, sex, fmPercent } = params;
  const bmiOutOfRange = bmi !== null && (bmi < 18.5 || bmi > 25);
  const bmiSlightOverweight = bmi !== null && bmi > 25 && bmi <= 27.5;
  const highMuscleProfile =
    fmPercent !== null &&
    ((sex === 'M' && fmPercent <= 12) || (sex === 'F' && fmPercent <= 20));

  const bmiWarning = bmiOutOfRange
    ? `Attenzione: BMI ${bmi.toFixed(1)} kg/m² fuori dal range ottimale 18,5–25, la stima può perdere precisione.`
    : null;

  if (formula === 'mifflin') {
    const isOptimal = !bmiOutOfRange || bmiSlightOverweight;
    return {
      levelLabel: isOptimal ? 'Alta affidabilità' : 'Precisione ridotta',
      tone: bmiOutOfRange ? (bmiSlightOverweight ? 'neutral' : 'warning') : 'emerald',
      formulaNote:
        'Alta affidabilità per adulti sani moderni (preferibile anche in leggero sovrappeso).',
      bmiWarning,
      profileHint:
        age !== null && age < 18
          ? 'Sotto i 18 anni la formula Schofield (FAO/WHO/UNU) offre una stratificazione per età più specifica.'
          : null,
    };
  }

  if (formula === 'harris') {
    return {
      levelLabel: bmiOutOfRange ? 'Attenzione sovrastima' : 'Affidabilità standard',
      tone: bmiOutOfRange ? 'warning' : 'neutral',
      formulaNote:
        'Affidabilità standard su normopeso (tende a sovrastimare leggermente su soggetti sedentari o con BMI > 25).',
      bmiWarning,
      profileHint:
        bmi !== null && bmi > 25
          ? 'Con BMI > 25 è preferibile confrontare il dato con Mifflin-St Jeor.'
          : null,
    };
  }

  // Schofield (FAO/WHO/UNU 2001)
  const isAgeSweetSpot = age !== null && ((age >= 10 && age <= 17) || age > 60);
  return {
    levelLabel: isAgeSweetSpot
      ? 'Ottima per fascia d’età'
      : bmiOutOfRange || highMuscleProfile
      ? 'Stima orientativa'
      : 'Buona per fascia d’età',
    tone: bmiOutOfRange ? 'warning' : isAgeSweetSpot ? 'emerald' : 'neutral',
    formulaNote:
      "Ottima per stratificazione per fasce d'età (inclusi adolescenti 10–17 e >60 anni); basata solo sul peso, meno sensibile a statura ed elevata massa muscolare.",
    bmiWarning,
    profileHint: highMuscleProfile
      ? `Massa grassa rilevata ${fmPercent?.toFixed(1)}%: su profili molto muscolari il solo peso corporeo può sottostimare il dispendio basale.`
      : null,
  };
}

/**
 * Computes Basal Metabolic Rate (MB) in kcal/day.
 * - Mifflin-St Jeor (1990): M: 9.99*kg + 625*m - 4.92*anni + 5 | F: 9.99*kg + 625*m - 4.92*anni - 161
 * - Harris-Benedict (1919): M: 66.5 + 13.75*kg + 500*m - 6.75*anni | F: 655 + 9.56*kg + 185*m - 4.67*anni
 * - Schofield (FAO/WHO/UNU 2001): standard weight-based age brackets
 */
export function calculateBmr(
  formula: BmrFormula,
  params: { sex: Sex; weightKg: number; heightCm: number; age: number }
): number | null {
  const { sex, weightKg, heightCm, age } = params;
  if (!(weightKg > 0) || !(age > 0)) return null;

  if (formula === 'schofield') {
    if (sex === 'M') {
      if (age < 3) return Math.round(59.512 * weightKg - 30.4);
      if (age < 10) return Math.round(22.706 * weightKg + 504.3);
      if (age < 18) return Math.round(17.686 * weightKg + 658.2);
      if (age < 30) return Math.round(15.057 * weightKg + 692.2);
      if (age <= 60) return Math.round(11.472 * weightKg + 873.1);
      return Math.round(11.711 * weightKg + 587.7);
    } else {
      if (age < 3) return Math.round(58.317 * weightKg - 31.1);
      if (age < 10) return Math.round(20.315 * weightKg + 485.9);
      if (age < 18) return Math.round(13.384 * weightKg + 692.6);
      if (age < 30) return Math.round(14.818 * weightKg + 486.6);
      if (age <= 60) return Math.round(8.126 * weightKg + 845.6);
      return Math.round(9.082 * weightKg + 658.5);
    }
  }

  if (!(heightCm > 0)) return null;
  const heightM = heightCm / 100;

  if (formula === 'mifflin') {
    const base = 9.99 * weightKg + 625 * heightM - 4.92 * age;
    return Math.round(sex === 'M' ? base + 5 : base - 161);
  }

  // Harris-Benedict (1919)
  if (sex === 'M') {
    return Math.round(66.5 + 13.75 * weightKg + 500 * heightM - 6.75 * age);
  }
  return Math.round(655 + 9.56 * weightKg + 185 * heightM - 4.67 * age);
}

export function getLafValue(level: LafLevel, sex: Sex): number {
  const opt = LAF_OPTIONS.find((o) => o.id === level) ?? LAF_OPTIONS[0];
  return sex === 'M' ? opt.male : opt.female;
}

export interface FactorialActivityExpenditure {
  energyModel: FactorialEnergyModel;
  met: number | null;
  /** FAO PAR/IEI index for fao_par, or equivalent factorial index (MET*weight)/(BMR/24) for met */
  index: number | null;
  kcal: number | null;
  rawKcal: number | null;
}

export function calculateFactorialActivityExpenditure(params: {
  def: FactorialActivityDefinition;
  hours: number;
  sex: Sex;
  bmrKcal: number | null;
  weightKg: number | null;
}): FactorialActivityExpenditure {
  const { def, hours, sex, bmrKcal, weightKg } = params;
  const validHours = Number.isFinite(hours) && hours > 0 ? hours : 0;
  const validBmr =
    bmrKcal !== null && Number.isFinite(bmrKcal) && bmrKcal > 0 ? bmrKcal : null;
  const validWeight =
    weightKg !== null && Number.isFinite(weightKg) && weightKg > 0 ? weightKg : null;

  if (def.energyModel === 'met' && typeof def.met === 'number' && def.met > 0) {
    const rawKcal =
      validWeight !== null && validHours > 0
        ? def.met * validWeight * validHours
        : null;
    const bmrHourly = validBmr !== null ? validBmr / 24 : null;
    const equivalentIndex =
      validWeight !== null && bmrHourly !== null && bmrHourly > 0
        ? Number(((def.met * validWeight) / bmrHourly).toFixed(2))
        : null;

    return {
      energyModel: 'met',
      met: def.met,
      index: equivalentIndex,
      kcal: rawKcal !== null ? Math.round(rawKcal) : null,
      rawKcal,
    };
  }

  const faoIndex = getFactorialIndex(def, sex);
  const rawKcal =
    validBmr !== null && validHours > 0 ? (validBmr / 24) * faoIndex * validHours : null;

  return {
    energyModel: 'fao_par',
    met: null,
    index: faoIndex,
    kcal: rawKcal !== null ? Math.round(rawKcal) : null,
    rawKcal,
  };
}

export function calculateFactorialDet(
  bmrKcal: number,
  activities: FactorialActivityEntry[],
  sex: Sex,
  weightKg: number | null = null
): {
  totalHours: number;
  detKcal: number;
  realLaf: number;
  hasMissingWeightForMet: boolean;
  breakdown: Array<{
    activityId: string;
    label: string;
    energyModel: FactorialEnergyModel;
    met: number | null;
    index: number | null;
    hours: number;
    kcal: number | null;
  }>;
} {
  let totalHours = 0;
  let detSum = 0;
  let hasMissingWeightForMet = false;
  const breakdown: Array<{
    activityId: string;
    label: string;
    energyModel: FactorialEnergyModel;
    met: number | null;
    index: number | null;
    hours: number;
    kcal: number | null;
  }> = [];

  for (const entry of activities) {
    const def = FACTORIAL_ACTIVITIES.find((a) => a.id === entry.activityId);
    if (!def || !(entry.hours > 0)) continue;

    const exp = calculateFactorialActivityExpenditure({
      def,
      hours: entry.hours,
      sex,
      bmrKcal,
      weightKg,
    });

    totalHours += entry.hours;
    if (exp.energyModel === 'met' && exp.rawKcal === null) {
      hasMissingWeightForMet = true;
    } else if (exp.rawKcal !== null && Number.isFinite(exp.rawKcal)) {
      detSum += exp.rawKcal;
    }

    breakdown.push({
      activityId: def.id,
      label: def.label,
      energyModel: exp.energyModel,
      met: exp.met,
      index: exp.index,
      hours: entry.hours,
      kcal: exp.kcal,
    });
  }

  const detKcal = Math.round(detSum);
  const realLaf = bmrKcal > 0 ? Number((detSum / bmrKcal).toFixed(2)) : 0;

  return {
    totalHours: Number(totalHours.toFixed(2)),
    detKcal,
    realLaf,
    hasMissingWeightForMet,
    breakdown,
  };
}

export function calculateMetSessionKcal(
  met: number,
  weightKg: number,
  hours: number
): number {
  if (!(met > 0) || !(weightKg > 0) || !(hours > 0)) return 0;
  return Math.round(met * weightKg * hours);
}

export interface AthleteReferenceWeightResolution {
  requestedBasis: AthleteWeightBasis;
  resolvedBasis: 'actual' | 'ffm' | 'ideal24';
  referenceWeightKg: number;
  label: string;
  actualWeightKg: number;
  ffmKg: number | null;
  ideal24WeightKg: number | null;
  effectiveBmi: number | null;
  isObeseBmi: boolean;
  autoNote: string | null;
}

export function resolveAthleteReferenceWeight(params: {
  weightKg: number;
  heightCm: number | null;
  bmi: number | null;
  ffmKg: number | null;
  basis?: AthleteWeightBasis;
}): AthleteReferenceWeightResolution {
  const { weightKg, heightCm, bmi, ffmKg, basis = 'auto' } = params;
  const safeActual = Math.max(30, Number.isFinite(weightKg) ? weightKg : 70);
  const safeHeightCm = heightCm && heightCm > 0 ? heightCm : null;
  const ideal24WeightKg = safeHeightCm
    ? Number((24 * (safeHeightCm / 100) * (safeHeightCm / 100)).toFixed(1))
    : null;
  const effectiveBmi =
    bmi !== null && Number.isFinite(bmi)
      ? bmi
      : safeHeightCm
      ? Number((safeActual / ((safeHeightCm / 100) * (safeHeightCm / 100))).toFixed(1))
      : null;
  const validFfm = ffmKg !== null && Number.isFinite(ffmKg) && ffmKg > 20 ? Number(ffmKg.toFixed(1)) : null;
  const isObeseBmi = effectiveBmi !== null && effectiveBmi >= 30;

  if (basis === 'actual') {
    return {
      requestedBasis: basis,
      resolvedBasis: 'actual',
      referenceWeightKg: Number(safeActual.toFixed(1)),
      label: 'Peso corporeo',
      actualWeightKg: Number(safeActual.toFixed(1)),
      ffmKg: validFfm,
      ideal24WeightKg,
      effectiveBmi,
      isObeseBmi,
      autoNote: isObeseBmi
        ? `BMI ${effectiveBmi?.toFixed(1).replace('.', ',')} ≥ 30: il peso corporeo reale può sovrastimare i g/kg; valuta FFM o Peso ideale (BMI 24).`
        : null,
    };
  }

  if (basis === 'ffm' && validFfm !== null) {
    return {
      requestedBasis: basis,
      resolvedBasis: 'ffm',
      referenceWeightKg: validFfm,
      label: 'Massa Magra (FFM)',
      actualWeightKg: Number(safeActual.toFixed(1)),
      ffmKg: validFfm,
      ideal24WeightKg,
      effectiveBmi,
      isObeseBmi,
      autoNote: null,
    };
  }

  if (basis === 'ideal24' && ideal24WeightKg !== null) {
    return {
      requestedBasis: basis,
      resolvedBasis: 'ideal24',
      referenceWeightKg: ideal24WeightKg,
      label: 'Peso ideale (BMI 24)',
      actualWeightKg: Number(safeActual.toFixed(1)),
      ffmKg: validFfm,
      ideal24WeightKg,
      effectiveBmi,
      isObeseBmi,
      autoNote: null,
    };
  }

  // 'auto' (or fallback when explicitly selected basis lacks data)
  if (isObeseBmi) {
    if (validFfm !== null) {
      return {
        requestedBasis: basis,
        resolvedBasis: 'ffm',
        referenceWeightKg: validFfm,
        label: 'Massa Magra (FFM)',
        actualWeightKg: Number(safeActual.toFixed(1)),
        ffmKg: validFfm,
        ideal24WeightKg,
        effectiveBmi,
        isObeseBmi,
        autoNote: `BMI ${effectiveBmi?.toFixed(1).replace('.', ',')} ≥ 30: applicata automaticamente la Massa Magra (${validFfm.toFixed(1).replace('.', ',')} kg) da Valutazione per evitare dosaggi g/kg eccessivi.`,
      };
    }
    if (ideal24WeightKg !== null) {
      return {
        requestedBasis: basis,
        resolvedBasis: 'ideal24',
        referenceWeightKg: ideal24WeightKg,
        label: 'Peso ideale (BMI 24)',
        actualWeightKg: Number(safeActual.toFixed(1)),
        ffmKg: validFfm,
        ideal24WeightKg,
        effectiveBmi,
        isObeseBmi,
        autoNote: `BMI ${effectiveBmi?.toFixed(1).replace('.', ',')} ≥ 30 e FFM non disponibile: applicato automaticamente il Peso ideale BMI 24 (${ideal24WeightKg.toFixed(1).replace('.', ',')} kg) per evitare dosaggi g/kg irrealistici.`,
      };
    }
  }

  return {
    requestedBasis: basis,
    resolvedBasis: 'actual',
    referenceWeightKg: Number(safeActual.toFixed(1)),
    label: 'Peso corporeo',
    actualWeightKg: Number(safeActual.toFixed(1)),
    ffmKg: validFfm,
    ideal24WeightKg,
    effectiveBmi,
    isObeseBmi,
    autoNote: null,
  };
}

/**
 * Picks integer fat grams G closest to desiredFatG within [0, maxFatG] such that
 * (targetKcal - 9 * G) is an exact multiple of 4 (since 9 ≡ 1 mod 4).
 * This guarantees integer P, C, G with 4*P + 4*C + 9*G === targetKcal (0 kcal error).
 */
function pickExactClosureFatGrams(
  targetKcal: number,
  desiredFatG: number,
  maxFatG: number
): number {
  const neededMod = ((targetKcal % 4) + 4) % 4;
  const clampedDesired = Math.max(0, Math.min(maxFatG, desiredFatG));
  const base = Math.round(clampedDesired);
  let bestG = -1;
  let bestDist = Infinity;

  for (let delta = -4; delta <= 4; delta++) {
    const candidate = base + delta;
    if (candidate < 0 || candidate > maxFatG) continue;
    if (((candidate % 4) + 4) % 4 !== neededMod) continue;
    const dist = Math.abs(candidate - clampedDesired);
    if (dist < bestDist) {
      bestDist = dist;
      bestG = candidate;
    }
  }

  if (bestG >= 0) return bestG;

  for (let g = maxFatG; g >= 0; g--) {
    if (((g % 4) + 4) % 4 === neededMod) return g;
  }
  return 0;
}

export interface SuggestedMacrosResult {
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  saturatedFatMaxG: number;
  computedKcal: number;
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
  referenceWeightKg: number;
  actualCarbGPerKg: number;
  actualProteinGPerKg: number;
  actualFatGPerKg: number;
  carbVolumeWarning: string | null;
}

export function calculateSuggestedMacros(params: {
  preset: 'larn' | 'athlete';
  targetKcal: number;
  weightKg: number;
  athleteReferenceWeightKg?: number;
  athleteVolume?: AthleteVolumeLevel;
  larnCarbPercent: number;
  larnFatPercent: number;
  larnProteinGPerKg: number;
  athleteCarbGPerKg: number;
  athleteProteinGPerKg: number;
  athleteFatMode: 'percent' | 'g_per_kg';
  athleteFatPercent: number;
  athleteFatGPerKg: number;
}): SuggestedMacrosResult {
  const {
    preset,
    targetKcal,
    weightKg,
    athleteReferenceWeightKg,
    athleteVolume = 'basso',
    larnFatPercent,
    larnProteinGPerKg,
    athleteProteinGPerKg,
    athleteFatMode,
    athleteFatPercent,
    athleteFatGPerKg,
  } = params;

  const safeKcal = Math.max(800, Math.round(targetKcal));
  const safeActualWeight = Math.max(30, weightKg);
  const refWeight =
    preset === 'athlete'
      ? Math.max(30, athleteReferenceWeightKg ?? safeActualWeight)
      : safeActualWeight;

  // Reserve at least 36 kcal so an exact mod-4 integer fat closure always exists
  const maxProteinG = Math.floor(Math.max(0, safeKcal - 36) / 4);

  let proteinG = 0;
  let desiredFatG = 0;

  if (preset === 'larn') {
    proteinG = Math.min(maxProteinG, Math.max(0, Math.round(safeActualWeight * larnProteinGPerKg)));
    const safeFatPct = Math.min(45, Math.max(15, larnFatPercent));
    desiredFatG = (safeKcal * (safeFatPct / 100)) / 9;
  } else {
    proteinG = Math.min(maxProteinG, Math.max(0, Math.round(refWeight * athleteProteinGPerKg)));
    if (athleteFatMode === 'g_per_kg') {
      desiredFatG = refWeight * Math.max(0.3, athleteFatGPerKg);
    } else {
      const safeFatPct = Math.min(45, Math.max(15, athleteFatPercent));
      desiredFatG = (safeKcal * (safeFatPct / 100)) / 9;
    }
  }

  const maxFatG = Math.floor(Math.max(0, safeKcal - proteinG * 4) / 9);
  const fatG = pickExactClosureFatGrams(safeKcal, desiredFatG, maxFatG);
  const carbsG = Math.max(0, Math.round((safeKcal - proteinG * 4 - fatG * 9) / 4));
  const computedKcal = proteinG * 4 + carbsG * 4 + fatG * 9;

  // LARN Fiber: 12.6–16.7 g / 1000 kcal (midpoint 14.5 g / 1000 kcal)
  const fiberG = Math.round((safeKcal / 1000) * 14.5);
  // LARN Saturated Fat: < 10% total kcal
  const saturatedFatMaxG = Math.round((safeKcal * 0.1) / 9);

  const actualCarbGPerKg = Number((carbsG / refWeight).toFixed(1));
  const actualProteinGPerKg = Number((proteinG / refWeight).toFixed(1));
  const actualFatGPerKg = Number((fatG / refWeight).toFixed(2));

  let carbVolumeWarning: string | null = null;
  if (preset === 'athlete') {
    const volOpt =
      ATHLETE_VOLUME_OPTIONS.find((v) => v.id === athleteVolume) ?? ATHLETE_VOLUME_OPTIONS[1];
    if (actualCarbGPerKg < volOpt.minGPerKg) {
      carbVolumeWarning = `Il Target fase consente ${actualCarbGPerKg
        .toFixed(1)
        .replace('.', ',')} g/kg di carboidrati rispetto al range ${volOpt.minGPerKg}–${
        volOpt.maxGPerKg
      } g/kg del volume scelto (${volOpt.label}): riduci il deficit o modifica il volume.`;
    }
  }

  return {
    proteinG,
    carbsG,
    fatG,
    fiberG,
    saturatedFatMaxG,
    computedKcal,
    proteinPct: Number((((proteinG * 4) / safeKcal) * 100).toFixed(1)),
    carbsPct: Number((((carbsG * 4) / safeKcal) * 100).toFixed(1)),
    fatPct: Number((((fatG * 9) / safeKcal) * 100).toFixed(1)),
    referenceWeightKg: refWeight,
    actualCarbGPerKg,
    actualProteinGPerKg,
    actualFatGPerKg,
    carbVolumeWarning,
  };
}

export interface NutritionCascadeResult {
  // Step 1: MB
  bmrKcal: number | null;
  bmrHourly: number | null;
  // Step 2: DET / Maintenance
  clientEnergyCompleted: boolean;
  selectedLafOption: LafOption;
  lafFactor: number | null;
  lafDetKcal: number | null;
  factorialResult: ReturnType<typeof calculateFactorialDet> | null;
  empiricalDetKcal: number | null;
  activeDetKcal: number | null;
  activeRealLaf: number | null;
  pregnancyStatus: PregnancyStatus;
  isPregnancyActive: boolean;
  pregnancyOption: PregnancyStatusOption;
  pregnancySupplementKcal: number;
  baseTdeeKcal: number | null;
  maintenanceTdeeKcal: number | null;
  tdeeOriginTag: 'Manuale' | 'Stimato';
  detMethodLabel: string;
  // Step 3: Phase target
  effectivePhase: EnergyPhase;
  effectivePhasePercent: number;
  phaseClass: PhaseClassification;
  phaseTargetKcal: number;
  // Step 4: Macros closed strictly on phaseTargetKcal
  athleteWeightInfo: AthleteReferenceWeightResolution;
  macros: SuggestedMacrosResult;
}

/**
 * Single Source of Truth sequential cascade:
 * Step 1 (MB) -> Step 2 (DET / Maintenance) -> Step 3 (Phase Target) -> Step 4 (Exact Macro Split).
 */
export function computeNutritionCascade(params: {
  sex: Sex;
  weightKg: number;
  heightCm: number;
  age: number;
  bmi: number | null;
  ffmKg: number | null;
  targetConfig: NutritionTargetConfig;
  energyConfig: EnergyManagementConfig;
  energyExpenditureCompleted: boolean;
  empiricalTdeeKcal?: number | null;
  isPersonalProfile?: boolean;
}): NutritionCascadeResult {
  const {
    sex,
    weightKg,
    heightCm,
    age,
    bmi,
    ffmKg,
    targetConfig: cfg,
    energyConfig: eCfg,
    energyExpenditureCompleted,
    empiricalTdeeKcal,
    isPersonalProfile = false,
  } = params;

  // Step 1: MB
  const bmrKcal = calculateBmr(cfg.bmrFormula, {
    sex,
    weightKg,
    heightCm,
    age,
  });
  const bmrHourly = bmrKcal !== null ? bmrKcal / 24 : null;

  // Step 2: DET / Maintenance
  const hasFactorialActivities = cfg.factorialActivities.some((a) => a.hours > 0);
  const customLaf = sanitizeCustomLafValue(cfg.customLafValue);
  const clientEnergyCompleted = isPersonalProfile
    ? cfg.detMode === 'laf'
      ? true
      : hasFactorialActivities
    : energyExpenditureCompleted === true && hasFactorialActivities;

  const normalizedLaf = normalizeLafLevel(cfg.lafLevel);
  const selectedLafOption =
    LAF_OPTIONS.find((o) => o.id === normalizedLaf) ?? LAF_OPTIONS[1];

  const lafAvailable = isPersonalProfile || clientEnergyCompleted;
  const lafFactor = lafAvailable
    ? customLaf ?? getLafValue(normalizedLaf, sex)
    : null;
  const lafDetKcal =
    bmrKcal !== null && lafFactor !== null && Number.isFinite(lafFactor)
      ? Math.round(bmrKcal * lafFactor)
      : null;

  const factorialResult = (() => {
    if (bmrKcal === null) return null;
    if (!isPersonalProfile && !clientEnergyCompleted) return null;
    if (!hasFactorialActivities) return null;
    const res = calculateFactorialDet(
      bmrKcal,
      cfg.factorialActivities,
      sex,
      weightKg > 0 ? weightKg : null
    );
    if (
      res.totalHours <= 0 ||
      res.hasMissingWeightForMet ||
      !Number.isFinite(res.detKcal) ||
      !Number.isFinite(res.realLaf)
    ) {
      return null;
    }
    return res;
  })();

  const empiricalDetKcal =
    typeof empiricalTdeeKcal === 'number' &&
    Number.isFinite(empiricalTdeeKcal) &&
    empiricalTdeeKcal > 0
      ? Math.round(empiricalTdeeKcal)
      : typeof cfg.empiricalTdeeKcal === 'number' &&
        Number.isFinite(cfg.empiricalTdeeKcal) &&
        cfg.empiricalTdeeKcal > 0
      ? Math.round(cfg.empiricalTdeeKcal)
      : null;

  const activeDetKcal =
    cfg.detMode === 'empirical'
      ? empiricalDetKcal
      : cfg.detMode === 'factorial'
      ? (factorialResult?.detKcal ?? null)
      : lafDetKcal;
  const activeRealLaf =
    cfg.detMode === 'empirical'
      ? bmrKcal !== null && bmrKcal > 0 && empiricalDetKcal !== null
        ? Number((empiricalDetKcal / bmrKcal).toFixed(2))
        : null
      : cfg.detMode === 'factorial'
      ? (factorialResult?.realLaf ?? null)
      : lafFactor;

  const pregnancyStatus: PregnancyStatus = sex === 'F' ? cfg.pregnancyStatus ?? 'none' : 'none';
  const isPregnancyActive = sex === 'F' && pregnancyStatus !== 'none';
  const pregnancyOption = getPregnancyStatusOption(pregnancyStatus);
  const pregnancySupplementKcal = getPregnancyEnergySupplementKcal(pregnancyStatus, sex);

  const baseTdeeKcal = activeDetKcal;
  const maintenanceTdeeKcal =
    baseTdeeKcal !== null ? baseTdeeKcal + pregnancySupplementKcal : null;
  const tdeeOriginTag: 'Manuale' | 'Stimato' = 'Stimato';

  const detMethodLabel =
    cfg.detMode === 'empirical'
      ? empiricalDetKcal !== null
        ? cfg.empiricalWindowDays
          ? `Empirico (${cfg.empiricalWindowDays} gg)`
          : 'TDEE empirico'
        : 'Empirico in attesa'
      : cfg.detMode === 'factorial'
      ? activeRealLaf !== null
        ? `Fattoriale 24h (LAF ${activeRealLaf.toFixed(2)})`
        : 'Fattoriale 24h'
      : lafFactor !== null
      ? customLaf !== null
        ? `LAF ${lafFactor.toFixed(2)} (pers.)`
        : `LAF ${lafFactor.toFixed(2)}`
      : 'LAF in attesa';

  // Step 3: Phase Energy Target
  const effectivePhase: EnergyPhase =
    isPregnancyActive && eCfg.phase === 'cutting' ? 'maintenance' : eCfg.phase;
  const effectivePhasePercent =
    isPregnancyActive && eCfg.phase === 'cutting'
      ? 0
      : effectivePhase === 'maintenance'
      ? 0
      : eCfg.phasePercent;

  const baseForPhase = maintenanceTdeeKcal ?? Math.max(800, cfg.targetKcal || 2000);
  const phaseClass = classifyPhaseAdjustment({
    phase: effectivePhase,
    percent: effectivePhasePercent,
    tdeeKcal: baseForPhase,
  });

  const phaseTargetKcal =
    maintenanceTdeeKcal !== null ? phaseClass.targetKcal : Math.max(800, cfg.targetKcal || 2000);

  // Step 4: Macro Split closed strictly on phaseTargetKcal
  const athleteWeightInfo = resolveAthleteReferenceWeight({
    weightKg: weightKg > 0 ? weightKg : 70,
    heightCm: heightCm > 0 ? heightCm : null,
    bmi,
    ffmKg,
    basis: cfg.athleteWeightBasis ?? 'auto',
  });

  const presetMode = cfg.macroPreset === 'athlete' ? 'athlete' : 'larn';
  const macros = calculateSuggestedMacros({
    preset: presetMode,
    targetKcal: phaseTargetKcal,
    weightKg: weightKg > 0 ? weightKg : 70,
    athleteReferenceWeightKg: athleteWeightInfo.referenceWeightKg,
    athleteVolume: cfg.athleteVolume,
    larnCarbPercent: cfg.larnCarbPercent,
    larnFatPercent: cfg.larnFatPercent,
    larnProteinGPerKg: cfg.larnProteinGPerKg,
    athleteCarbGPerKg: cfg.athleteCarbGPerKg,
    athleteProteinGPerKg: cfg.athleteProteinGPerKg,
    athleteFatMode: cfg.athleteFatMode,
    athleteFatPercent: cfg.athleteFatPercent,
    athleteFatGPerKg: cfg.athleteFatGPerKg,
  });

  return {
    bmrKcal,
    bmrHourly,
    clientEnergyCompleted,
    selectedLafOption,
    lafFactor,
    lafDetKcal,
    factorialResult,
    empiricalDetKcal,
    activeDetKcal,
    activeRealLaf,
    pregnancyStatus,
    isPregnancyActive,
    pregnancyOption,
    pregnancySupplementKcal,
    baseTdeeKcal,
    maintenanceTdeeKcal,
    tdeeOriginTag,
    detMethodLabel,
    effectivePhase,
    effectivePhasePercent,
    phaseClass,
    phaseTargetKcal,
    athleteWeightInfo,
    macros,
  };
}

export function buildCascadedTargetPatch(
  cascade: NutritionCascadeResult
): Partial<NutritionTargetConfig> {
  return {
    calorieDeltaKcal: cascade.phaseClass.deltaKcal,
    targetKcal: cascade.phaseTargetKcal,
    targetProteinG: cascade.macros.proteinG,
    targetCarbsG: cascade.macros.carbsG,
    targetFatG: cascade.macros.fatG,
    targetFiberG: cascade.macros.fiberG,
    targetSaturatedFatMaxG: cascade.macros.saturatedFatMaxG,
    isManualTargetOverride: false,
  };
}

export function getEffectiveWaterTargetMl(
  config: NutritionTargetConfig,
  weightKg: number | null
): number {
  const mode: WaterTargetMode = config.waterTargetMode;
  if (mode === 'weight_35') {
    if (weightKg && weightKg > 0) {
      return Math.round((weightKg * 35) / 50) * 50;
    }
    return config.manualWaterTargetMl || 2500;
  }
  if (mode === 'kcal_1') {
    if (config.targetKcal > 0) {
      return Math.round(config.targetKcal / 50) * 50;
    }
    return config.manualWaterTargetMl || 2000;
  }
  return Math.max(500, Math.round(config.manualWaterTargetMl || 2000));
}

export function calculateSweatLoss(params: {
  preWeightKg: number;
  postWeightKg: number;
  fluidsMl: number;
  foodG: number;
  urineMl: number;
}): {
  sweatLossMl: number;
  dehydrationPercent: number;
  isWarning: boolean;
  rehydrationMinMl: number;
  rehydrationMaxMl: number;
} | null {
  const { preWeightKg, postWeightKg, fluidsMl, foodG, urineMl } = params;
  if (!(preWeightKg > 0) || !(postWeightKg > 0)) return null;

  const fluidsKg = Math.max(0, fluidsMl) / 1000;
  const foodKg = Math.max(0, foodG) / 1000;
  const urineKg = Math.max(0, urineMl) / 1000;

  // Formula: Pre - (Post - Fluidi - Cibo + Urina)
  const lossKg = preWeightKg - (postWeightKg - fluidsKg - foodKg + urineKg);
  const clampedLossKg = Math.max(0, lossKg);
  const sweatLossMl = Math.round(clampedLossKg * 1000);
  const dehydrationPercent = Number(((clampedLossKg / preWeightKg) * 100).toFixed(2));
  const isWarning = dehydrationPercent > 2;

  return {
    sweatLossMl,
    dehydrationPercent,
    isWarning,
    rehydrationMinMl: Math.round(sweatLossMl * 1.25),
    rehydrationMaxMl: Math.round(sweatLossMl * 1.5),
  };
}

export function buildFoodLogEntry(
  food: FoodItem,
  quantity: number,
  meal: MealType
): FoodLogEntry {
  const safeQty = Math.max(0.1, Number(quantity.toFixed(1)));
  const factor = safeQty / 100;
  return {
    id: `fl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    meal,
    foodId: food.id,
    foodName: food.name,
    quantity: safeQty,
    unit: food.defaultUnit,
    kcal: Math.round(food.kcal * factor),
    protein: Number((food.protein * factor).toFixed(1)),
    carbs: Number((food.carbs * factor).toFixed(1)),
    fat: Number((food.fat * factor).toFixed(1)),
    saturatedFat: Number((food.saturatedFat * factor).toFixed(1)),
    fiber: Number((food.fiber * factor).toFixed(1)),
    createdAt: new Date().toISOString(),
  };
}

export interface DailyTotals {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  saturatedFat: number;
  fiber: number;
  waterMl: number;
}

export function computeDailyTotals(log: DailyNutritionLog | undefined): DailyTotals {
  if (!log) {
    return {
      kcal: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      saturatedFat: 0,
      fiber: 0,
      waterMl: 0,
    };
  }

  let kcal = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  let saturatedFat = 0;
  let fiber = 0;

  for (const e of log.entries) {
    kcal += e.kcal;
    protein += e.protein;
    carbs += e.carbs;
    fat += e.fat;
    saturatedFat += e.saturatedFat;
    fiber += e.fiber;
  }

  let waterMl = 0;
  for (const w of log.waterEntries) {
    waterMl += w.amountMl;
  }

  return {
    kcal: Math.round(kcal),
    protein: Number(protein.toFixed(1)),
    carbs: Number(carbs.toFixed(1)),
    fat: Number(fat.toFixed(1)),
    saturatedFat: Number(saturatedFat.toFixed(1)),
    fiber: Number(fiber.toFixed(1)),
    waterMl: Math.round(waterMl),
  };
}

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

// ============================================================================
// Journable-style Italian Quick-Entry Parser
// ============================================================================

export interface ParsedJournableDraft {
  draftId: string;
  rawText: string;
  queryText: string;
  quantity: number;
  unit: 'g' | 'ml';
  matchedFood: FoodItem | null;
  candidates: FoodItem[];
}

function normalizeItalianText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, ' ')
    .replace(/[^a-z0-9\s.,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreFoodMatch(queryNorm: string, food: FoodItem): number {
  if (!queryNorm) return 0;
  const nameNorm = normalizeItalianText(food.name);
  const aliasNorms = (food.aliases ?? []).map(normalizeItalianText);

  if (nameNorm === queryNorm || aliasNorms.includes(queryNorm)) {
    return 100;
  }

  // Exact prefix on alias or name
  for (const alias of aliasNorms) {
    if (alias.startsWith(queryNorm) || queryNorm.startsWith(alias)) {
      const lengthRatio = Math.min(alias.length, queryNorm.length) / Math.max(alias.length, queryNorm.length);
      if (lengthRatio >= 0.55) return 85 + Math.round(lengthRatio * 10);
    }
  }

  if (nameNorm.startsWith(queryNorm)) {
    return 82;
  }

  // Substring match
  if (aliasNorms.some((a) => a.includes(queryNorm) || queryNorm.includes(a))) {
    return 72;
  }
  if (nameNorm.includes(queryNorm)) {
    return 68;
  }

  // Token overlap
  const queryTokens = queryNorm.split(' ').filter((t) => t.length >= 2);
  if (queryTokens.length === 0) return 0;

  const haystack = `${nameNorm} ${aliasNorms.join(' ')}`;
  let matchedTokens = 0;
  for (const token of queryTokens) {
    if (haystack.includes(token)) {
      matchedTokens++;
    }
  }

  if (matchedTokens === 0) return 0;
  return Math.round((matchedTokens / queryTokens.length) * 60);
}

export const FOOD_MACRO_CATEGORIES: FoodMacroCategory[] = [
  'Carboidrati',
  'Proteine',
  'Grassi',
];

export function inferFoodMacroCategory(food: {
  protein: number;
  carbs: number;
  fat: number;
}): FoodMacroCategory {
  const pKcal = Math.max(0, food.protein) * 4;
  const cKcal = Math.max(0, food.carbs) * 4;
  const fKcal = Math.max(0, food.fat) * 9;
  if (fKcal >= pKcal && fKcal >= cKcal && fKcal > 0) return 'Grassi';
  if (pKcal >= cKcal && pKcal > 0) return 'Proteine';
  return 'Carboidrati';
}

export function searchFoods(
  query: string,
  catalog: FoodItem[],
  limit = 60,
  macroFilter: 'Tutti' | FoodMacroCategory = 'Tutti'
): FoodItem[] {
  const filteredCatalog =
    macroFilter === 'Tutti'
      ? catalog
      : catalog.filter((food) => food.macroCategory === macroFilter);

  const norm = normalizeItalianText(query);
  if (!norm) return filteredCatalog.slice(0, limit);

  return filteredCatalog
    .map((food) => ({ food, score: scoreFoodMatch(norm, food) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.food.name.localeCompare(b.food.name))
    .slice(0, limit)
    .map((item) => item.food);
}

/**
 * Parses Italian natural-language food input like:
 * "80g avena, 200ml latte, 30g whey"
 * "2 uova, 60 g pane integrale e 10g olio evo"
 * "1 banana + 150g yogurt greco"
 */
export function parseJournableInput(
  rawInput: string,
  catalog: FoodItem[]
): ParsedJournableDraft[] {
  const trimmed = rawInput.trim();
  if (!trimmed) return [];

  // Split by comma, semicolon, newline, '+', or " e " followed by a number
  const segments = trimmed
    .split(/(?:[,;+\n]+|\s+e\s+(?=\d))/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const drafts: ParsedJournableDraft[] = [];

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    let quantity: number | null = null;
    let explicitUnit: 'g' | 'ml' | 'kg' | 'l' | 'piece' | null = null;
    let foodQuery = seg;

    // Pattern 1: leading quantity + optional unit, e.g. "80g avena", "200 ml di latte", "2 uova", "1 cucchiaio olio"
    const leadMatch = seg.match(
      /^(\d+(?:[.,]\d+)?)\s*(kg|gr|g|ml|l|cucchiai[o]?|cucchiain[oi]?|fett[ae]|misurin[oi]|vasett[oi]|scatolette|scatoletta|pezzi|pezzo)?\s+(?:di\s+|d['’]\s*)?(.+)$/i
    );

    // Pattern 2: trailing quantity + unit, e.g. "avena 80g", "latte 200ml"
    const trailMatch = !leadMatch
      ? seg.match(/^(.+?)\s+(\d+(?:[.,]\d+)?)\s*(kg|gr|g|ml|l)?$/i)
      : null;

    if (leadMatch) {
      quantity = Number(leadMatch[1].replace(',', '.'));
      const unitRaw = (leadMatch[2] ?? '').toLowerCase();
      foodQuery = leadMatch[3].trim();
      if (unitRaw === 'g' || unitRaw === 'gr') explicitUnit = 'g';
      else if (unitRaw === 'ml') explicitUnit = 'ml';
      else if (unitRaw === 'kg') explicitUnit = 'kg';
      else if (unitRaw === 'l') explicitUnit = 'l';
      else explicitUnit = 'piece';
    } else if (trailMatch) {
      foodQuery = trailMatch[1].trim();
      quantity = Number(trailMatch[2].replace(',', '.'));
      const unitRaw = (trailMatch[3] ?? '').toLowerCase();
      if (unitRaw === 'g' || unitRaw === 'gr') explicitUnit = 'g';
      else if (unitRaw === 'ml') explicitUnit = 'ml';
      else if (unitRaw === 'kg') explicitUnit = 'kg';
      else if (unitRaw === 'l') explicitUnit = 'l';
      else explicitUnit = 'piece';
    }

    const queryNorm = normalizeItalianText(foodQuery);
    const ranked = catalog
      .map((food) => ({ food, score: scoreFoodMatch(queryNorm, food) }))
      .filter((r) => r.score >= 30)
      .sort((a, b) => b.score - a.score);

    const bestFood = ranked[0]?.food ?? null;
    const candidates = ranked.slice(0, 5).map((r) => r.food);

    let finalQty = 100;
    let finalUnit: 'g' | 'ml' = bestFood?.defaultUnit ?? 'g';

    if (quantity !== null && Number.isFinite(quantity) && quantity > 0) {
      if (explicitUnit === 'kg') {
        finalQty = Math.round(quantity * 1000);
        finalUnit = 'g';
      } else if (explicitUnit === 'l') {
        finalQty = Math.round(quantity * 1000);
        finalUnit = 'ml';
      } else if (explicitUnit === 'g' || explicitUnit === 'ml') {
        finalQty = Number(quantity.toFixed(1));
        finalUnit = bestFood?.defaultUnit ?? explicitUnit;
      } else if (explicitUnit === 'piece') {
        if (bestFood?.pieceGrams && quantity <= 12) {
          finalQty = Math.round(quantity * bestFood.pieceGrams);
        } else {
          finalQty = Number(quantity.toFixed(1));
        }
        finalUnit = bestFood?.defaultUnit ?? 'g';
      }
    } else if (bestFood?.pieceGrams) {
      finalQty = bestFood.pieceGrams;
      finalUnit = bestFood.defaultUnit;
    }

    drafts.push({
      draftId: `draft_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
      rawText: seg,
      queryText: foodQuery,
      quantity: finalQty,
      unit: finalUnit,
      matchedFood: bestFood,
      candidates,
    });
  }

  return drafts;
}

const LEGACY_FACTORIAL_ID_MAP: Record<string, string> = {
  ufficio: 'studio',
  cura_personale: 'pasti',
  guida: 'spostamenti',
  camminata: 'camminata_veloce',
  palestra: 'calisthenics',
  corsa_lenta: 'jogging',
  corsa_veloce: 'corsa',
  corsa_lunga: 'jogging',
  corsa_sprint: 'corsa',
  golf: 'golf_piedi',
  canottaggio: 'canottaggio_amatoriale',
};

function isLegacyDefaultFactorialSeed(activities: FactorialActivityEntry[]): boolean {
  if (activities.length !== DEFAULT_FACTORIAL_ACTIVITIES.length) return false;
  return DEFAULT_FACTORIAL_ACTIVITIES.every(
    (def, idx) =>
      activities[idx]?.activityId === def.activityId &&
      Math.abs((activities[idx]?.hours ?? -1) - def.hours) < 0.001
  );
}

function sanitizeFactorialActivities(rawList: unknown): FactorialActivityEntry[] {
  if (!Array.isArray(rawList)) {
    return [];
  }
  const validIds = new Set(FACTORIAL_ACTIVITIES.map((a) => a.id));
  const merged = new Map<string, number>();

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as Partial<FactorialActivityEntry>;
    if (typeof entry.activityId !== 'string' || typeof entry.hours !== 'number') continue;
    if (!Number.isFinite(entry.hours)) continue;
    const mappedId = LEGACY_FACTORIAL_ID_MAP[entry.activityId] ?? entry.activityId;
    if (!validIds.has(mappedId)) continue;
    const prevHours = merged.get(mappedId) ?? 0;
    merged.set(mappedId, Number((prevHours + Math.max(0, entry.hours)).toFixed(4)));
  }

  return Array.from(merged.entries()).map(([activityId, hours]) => ({
    activityId,
    hours,
  }));
}

export function sanitizeClientNutrition(raw: unknown): ClientNutritionState {
  const fallback = createInitialClientNutrition();
  if (!raw || typeof raw !== 'object') return fallback;

  const obj = raw as Partial<ClientNutritionState>;
  const rawTarget = (obj.targetConfig ?? {}) as Partial<NutritionTargetConfig>;

  const rawFactorial = sanitizeFactorialActivities(rawTarget.factorialActivities);
  const rawTotalHours = rawFactorial.reduce((sum, item) => sum + item.hours, 0);
  const customLafValue = sanitizeCustomLafValue(rawTarget.customLafValue);
  const hasSavedEnergyData =
    rawTotalHours > 0 || rawTarget.detMode === 'laf' || customLafValue !== null;

  let energyExpenditureCompleted: boolean;
  let factorialActivities: FactorialActivityEntry[];

  if (typeof obj.energyExpenditureCompleted === 'boolean') {
    energyExpenditureCompleted = obj.energyExpenditureCompleted && hasSavedEnergyData;
    factorialActivities = rawTotalHours > 0 ? rawFactorial : [];
  } else {
    // Retrocompatibility for legacy profiles saved before the flag existed:
    // Keep saved custom activities (or active factorial mode), but trigger one-time
    // client setup if empty or only the untouched legacy default seed under LAF mode.
    const hasCustomSavedHours =
      rawTotalHours > 0 &&
      (rawTarget.detMode === 'factorial' || !isLegacyDefaultFactorialSeed(rawFactorial));
    energyExpenditureCompleted = hasCustomSavedHours;
    factorialActivities = hasCustomSavedHours ? rawFactorial : [];
  }

  const targetConfig: NutritionTargetConfig = {
    bmrFormula:
      rawTarget.bmrFormula === 'harris' || rawTarget.bmrFormula === 'schofield'
        ? rawTarget.bmrFormula
        : 'mifflin',
    detMode:
      rawTarget.detMode === 'laf' || rawTarget.detMode === 'empirical'
        ? rawTarget.detMode
        : 'factorial',
    lafLevel: normalizeLafLevel(rawTarget.lafLevel),
    customLafValue,
    factorialActivities,
    empiricalWindowDays:
      rawTarget.empiricalWindowDays === 14 || rawTarget.empiricalWindowDays === 28
        ? rawTarget.empiricalWindowDays
        : undefined,
    empiricalTdeeKcal:
      typeof rawTarget.empiricalTdeeKcal === 'number' &&
      Number.isFinite(rawTarget.empiricalTdeeKcal) &&
      rawTarget.empiricalTdeeKcal > 0
        ? Math.round(rawTarget.empiricalTdeeKcal)
        : null,
    pregnancyStatus:
      rawTarget.pregnancyStatus === 'trimester_1' ||
      rawTarget.pregnancyStatus === 'trimester_2' ||
      rawTarget.pregnancyStatus === 'trimester_3'
        ? rawTarget.pregnancyStatus
        : 'none',
    calorieDeltaKcal:
      typeof rawTarget.calorieDeltaKcal === 'number' && Number.isFinite(rawTarget.calorieDeltaKcal)
        ? rawTarget.calorieDeltaKcal
        : 0,
    macroPreset:
      rawTarget.macroPreset === 'athlete' || rawTarget.macroPreset === 'custom'
        ? rawTarget.macroPreset
        : 'larn',
    larnCarbPercent:
      typeof rawTarget.larnCarbPercent === 'number' ? rawTarget.larnCarbPercent : 50,
    larnFatPercent:
      typeof rawTarget.larnFatPercent === 'number' ? rawTarget.larnFatPercent : 30,
    larnProteinGPerKg:
      typeof rawTarget.larnProteinGPerKg === 'number' ? rawTarget.larnProteinGPerKg : 0.9,
    athleteWeightBasis:
      rawTarget.athleteWeightBasis === 'actual' ||
      rawTarget.athleteWeightBasis === 'ffm' ||
      rawTarget.athleteWeightBasis === 'ideal24'
        ? rawTarget.athleteWeightBasis
        : 'auto',
    athleteVolume:
      rawTarget.athleteVolume === 'abilita' ||
      rawTarget.athleteVolume === 'moderato' ||
      rawTarget.athleteVolume === 'elevato' ||
      rawTarget.athleteVolume === 'molto_elevato'
        ? rawTarget.athleteVolume
        : 'basso',
    athleteCarbGPerKg:
      typeof rawTarget.athleteCarbGPerKg === 'number' ? rawTarget.athleteCarbGPerKg : 5.0,
    athleteProteinGPerKg:
      typeof rawTarget.athleteProteinGPerKg === 'number' ? rawTarget.athleteProteinGPerKg : 1.8,
    athleteFatMode: rawTarget.athleteFatMode === 'g_per_kg' ? 'g_per_kg' : 'percent',
    athleteFatPercent:
      typeof rawTarget.athleteFatPercent === 'number' ? rawTarget.athleteFatPercent : 25,
    athleteFatGPerKg:
      typeof rawTarget.athleteFatGPerKg === 'number' ? rawTarget.athleteFatGPerKg : 0.9,
    isManualTargetOverride: Boolean(rawTarget.isManualTargetOverride),
    targetKcal:
      typeof rawTarget.targetKcal === 'number' && rawTarget.targetKcal > 0
        ? Math.round(rawTarget.targetKcal)
        : 2000,
    targetProteinG:
      typeof rawTarget.targetProteinG === 'number' && rawTarget.targetProteinG >= 0
        ? Math.round(rawTarget.targetProteinG)
        : 120,
    targetCarbsG:
      typeof rawTarget.targetCarbsG === 'number' && rawTarget.targetCarbsG >= 0
        ? Math.round(rawTarget.targetCarbsG)
        : 230,
    targetFatG:
      typeof rawTarget.targetFatG === 'number' && rawTarget.targetFatG >= 0
        ? Math.round(rawTarget.targetFatG)
        : 67,
    targetFiberG:
      typeof rawTarget.targetFiberG === 'number' && rawTarget.targetFiberG >= 0
        ? Math.round(rawTarget.targetFiberG)
        : 29,
    targetSaturatedFatMaxG:
      typeof rawTarget.targetSaturatedFatMaxG === 'number' &&
      rawTarget.targetSaturatedFatMaxG >= 0
        ? Math.round(rawTarget.targetSaturatedFatMaxG)
        : 22,
    waterTargetMode:
      rawTarget.waterTargetMode === 'kcal_1' || rawTarget.waterTargetMode === 'manual'
        ? rawTarget.waterTargetMode
        : 'weight_35',
    manualWaterTargetMl:
      typeof rawTarget.manualWaterTargetMl === 'number' && rawTarget.manualWaterTargetMl > 0
        ? Math.round(rawTarget.manualWaterTargetMl)
        : 2500,
    updatedAt: typeof rawTarget.updatedAt === 'string' ? rawTarget.updatedAt : undefined,
  };

  const customFoods: FoodItem[] = Array.isArray(obj.customFoods)
    ? obj.customFoods
        .filter(
          (f): f is FoodItem =>
            Boolean(f) &&
            typeof f.id === 'string' &&
            typeof f.name === 'string' &&
            typeof f.kcal === 'number'
        )
        .map((f) => ({
          ...f,
          macroCategory:
            f.macroCategory === 'Carboidrati' ||
            f.macroCategory === 'Proteine' ||
            f.macroCategory === 'Grassi'
              ? f.macroCategory
              : inferFoodMacroCategory({
                  protein: Number(f.protein) || 0,
                  carbs: Number(f.carbs) || 0,
                  fat: Number(f.fat) || 0,
                }),
        }))
    : [];

  const dailyLogs: Record<string, DailyNutritionLog> = {};
  if (obj.dailyLogs && typeof obj.dailyLogs === 'object') {
    for (const [dateKey, rawLog] of Object.entries(obj.dailyLogs)) {
      if (!rawLog || typeof rawLog !== 'object') continue;
      const rawEntries = Array.isArray(rawLog.entries) ? rawLog.entries : [];
      dailyLogs[dateKey] = {
        date: typeof rawLog.date === 'string' ? rawLog.date : dateKey,
        entries: rawEntries
          .filter(
            (e): e is FoodLogEntry =>
              Boolean(e) && typeof e === 'object' && typeof e.foodName === 'string'
          )
          .map((e) => ({
            ...e,
            meal: normalizeMealType(e.meal),
          })),
        waterEntries: Array.isArray(rawLog.waterEntries) ? rawLog.waterEntries : [],
      };
    }
  }

  const sweatChecks: SweatLossRecord[] = Array.isArray(obj.sweatChecks)
    ? obj.sweatChecks.filter(
        (s): s is SweatLossRecord =>
          Boolean(s) && typeof s.id === 'string' && typeof s.sweatLossMl === 'number'
      )
    : [];

  const mealPlanGuides = sanitizeMealPlanGuides(obj.mealPlanGuides, obj.mealPlanGuide);

  const sportSessions: SportSessionRecord[] = Array.isArray(obj.sportSessions)
    ? (obj.sportSessions as unknown[])
        .filter((s): s is Partial<SportSessionRecord> => Boolean(s) && typeof s === 'object')
        .map((s) => {
          const catalogMatch =
            typeof s.activityId === 'string'
              ? MET_SPORTS_CATALOG.find((item) => item.id === s.activityId)
              : undefined;
          const id = typeof s.id === 'string' && s.id.trim() ? s.id.trim() : '';
          const date =
            typeof s.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.date)
              ? s.date
              : '';
          const activityId =
            typeof s.activityId === 'string' && s.activityId.trim()
              ? s.activityId.trim()
              : catalogMatch?.id ?? '';
          const rawName =
            typeof s.activityName === 'string' && s.activityName.trim()
              ? s.activityName
              : catalogMatch?.label ?? '';
          const activityName = cleanSportActivityLabel(rawName);
          const met =
            typeof s.met === 'number' && Number.isFinite(s.met) && s.met > 0
              ? s.met
              : catalogMatch?.moderato ?? 0;
          const minutes =
            typeof s.minutes === 'number' && Number.isFinite(s.minutes) && s.minutes > 0
              ? Math.round(s.minutes)
              : 0;
          if (!id || !date || !activityId || !activityName || !(met > 0) || !(minutes > 0)) {
            return null;
          }
          const intensity: MetIntensityLevel | undefined =
            s.intensity === 'leggero' ||
            s.intensity === 'moderato' ||
            s.intensity === 'intenso'
              ? s.intensity
              : undefined;
          const rec: SportSessionRecord = {
            id,
            date,
            activityId,
            activityName,
            met,
            minutes,
            ...(intensity ? { intensity } : {}),
            ...(typeof s.createdAt === 'string' ? { createdAt: s.createdAt } : {}),
          };
          return rec;
        })
        .filter((s): s is SportSessionRecord => s !== null)
    : [];

  return {
    targetConfig,
    customFoods,
    dailyLogs,
    sweatChecks,
    energySafety: sanitizeEnergySafetyState(obj.energySafety),
    mealPlanGuides,
    energyExpenditureCompleted,
    energyExpenditureUpdatedAt:
      typeof obj.energyExpenditureUpdatedAt === 'string'
        ? obj.energyExpenditureUpdatedAt
        : undefined,
    sportSessions,
  };
}
