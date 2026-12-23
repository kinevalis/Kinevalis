import type { MeasurementRecord, Sex } from '../types/anthropometry';
import type {
  DailyNutritionLog,
  EnergyManagementConfig,
  EnergyPhase,
  EnergySafetyState,
  SafetyLevel,
  SubjectLevel,
  TdeeHistoryEntry,
  WeeklyWellnessEntry,
  WeeklyWellnessScores,
} from '../types/nutrition';

export const INITIAL_ENERGY_MANAGEMENT_CONFIG: EnergyManagementConfig = {
  phase: 'maintenance',
  subjectLevel: 'intermediate',
  phasePercent: 0,
  extremePhaseConfirmed: false,
  sedentaryBulkAcknowledged: false,
  manualTdeeKcal: null,
  manualTdeeDate: null,
  customRateMinPct: null,
  customRateMaxPct: null,
  eiSource: 'target',
  eeeDailyKcal: null,
  eeeOrigin: null,
};

export function createInitialEnergySafetyState(): EnergySafetyState {
  return {
    config: { ...INITIAL_ENERGY_MANAGEMENT_CONFIG },
    tdeeHistory: [],
    wellnessHistory: [],
  };
}

export function sanitizeEnergySafetyState(raw: unknown): EnergySafetyState {
  const fallback = createInitialEnergySafetyState();
  if (!raw || typeof raw !== 'object') return fallback;

  const obj = raw as Partial<EnergySafetyState>;
  const rc = (obj.config ?? {}) as Partial<EnergyManagementConfig>;

  const config: EnergyManagementConfig = {
    phase:
      rc.phase === 'cutting' || rc.phase === 'bulking' ? rc.phase : 'maintenance',
    subjectLevel:
      rc.subjectLevel === 'sedentary' || rc.subjectLevel === 'advanced'
        ? rc.subjectLevel
        : 'intermediate',
    phasePercent:
      typeof rc.phasePercent === 'number' && Number.isFinite(rc.phasePercent) && rc.phasePercent >= 0
        ? Math.min(50, Number(rc.phasePercent.toFixed(3)))
        : 0,
    extremePhaseConfirmed: Boolean(rc.extremePhaseConfirmed),
    sedentaryBulkAcknowledged: Boolean(rc.sedentaryBulkAcknowledged),
    manualTdeeKcal: null,
    manualTdeeDate: null,
    customRateMinPct:
      typeof rc.customRateMinPct === 'number' && Number.isFinite(rc.customRateMinPct) && rc.customRateMinPct >= 0
        ? rc.customRateMinPct
        : null,
    customRateMaxPct:
      typeof rc.customRateMaxPct === 'number' && Number.isFinite(rc.customRateMaxPct) && rc.customRateMaxPct >= 0
        ? rc.customRateMaxPct
        : null,
    eiSource: rc.eiSource === 'diary7d' ? 'diary7d' : 'target',
    eeeDailyKcal:
      typeof rc.eeeDailyKcal === 'number' && Number.isFinite(rc.eeeDailyKcal) && rc.eeeDailyKcal >= 0
        ? Math.round(rc.eeeDailyKcal)
        : null,
    eeeOrigin: rc.eeeOrigin === 'met' || rc.eeeOrigin === 'manual' ? rc.eeeOrigin : null,
  };

  const tdeeHistory: TdeeHistoryEntry[] = Array.isArray(obj.tdeeHistory)
    ? obj.tdeeHistory.filter(
        (t): t is TdeeHistoryEntry =>
          Boolean(t) &&
          typeof t.id === 'string' &&
          typeof t.date === 'string' &&
          typeof t.tdeeKcal === 'number'
      )
    : [];

  const wellnessHistory: WeeklyWellnessEntry[] = Array.isArray(obj.wellnessHistory)
    ? obj.wellnessHistory.filter(
        (w): w is WeeklyWellnessEntry =>
          Boolean(w) &&
          typeof w.id === 'string' &&
          typeof w.date === 'string' &&
          typeof w.averageScore === 'number' &&
          Boolean(w.scores) &&
          Boolean(w.flags)
      )
    : [];

  return {
    config,
    tdeeHistory,
    wellnessHistory,
  };
}

// ============================================================================
// Phase Classification (Cutting / Maintenance / Bulking)
// ============================================================================

export interface PhaseClassification {
  label: string;
  severity: 'normal' | 'warning' | 'blocked';
  warningMessage: string | null;
  requiresExplicitConfirmation: boolean;
  deltaKcal: number;
  targetKcal: number;
}

export function classifyPhaseAdjustment(params: {
  phase: EnergyPhase;
  percent: number;
  tdeeKcal: number;
}): PhaseClassification {
  const { phase, percent, tdeeKcal } = params;
  const safePct = Math.max(0, percent);
  const safeTdee = Math.max(0, tdeeKcal);

  if (phase === 'maintenance' || safePct === 0) {
    return {
      label: 'Normocalorica (0%)',
      severity: 'normal',
      warningMessage: null,
      requiresExplicitConfirmation: false,
      deltaKcal: 0,
      targetKcal: Math.round(safeTdee),
    };
  }

  if (phase === 'cutting') {
    const deltaKcal = -Math.round((safeTdee * safePct) / 100);
    const targetKcal = Math.max(800, Math.round(safeTdee + deltaKcal));

    if (safePct <= 5) {
      return {
        label: 'Molto leggero (0–5%)',
        severity: 'normal',
        warningMessage: null,
        requiresExplicitConfirmation: false,
        deltaKcal,
        targetKcal,
      };
    }
    if (safePct <= 10) {
      return {
        label: 'Leggero (5–10%)',
        severity: 'normal',
        warningMessage: null,
        requiresExplicitConfirmation: false,
        deltaKcal,
        targetKcal,
      };
    }
    if (safePct <= 15) {
      return {
        label: 'Moderato (10–15%)',
        severity: 'normal',
        warningMessage: null,
        requiresExplicitConfirmation: false,
        deltaKcal,
        targetKcal,
      };
    }
    if (safePct <= 20) {
      return {
        label: 'Elevato (15–20%)',
        severity: 'normal',
        warningMessage: null,
        requiresExplicitConfirmation: false,
        deltaKcal,
        targetKcal,
      };
    }
    if (safePct <= 25) {
      return {
        label: 'Molto elevato (20–25%)',
        severity: 'warning',
        warningMessage:
          'Attenzione: deficit superiore al 20% del TDEE. Monitorare massa magra, recupero ed Energy Availability.',
        requiresExplicitConfirmation: false,
        deltaKcal,
        targetKcal,
      };
    }
    return {
      label: 'Da rivalutare (>25%)',
      severity: 'blocked',
      warningMessage:
        'Deficit oltre il 25% del TDEE: conferma automatica bloccata. Richiesta conferma esplicita del professionista.',
      requiresExplicitConfirmation: true,
      deltaKcal,
      targetKcal,
    };
  }

  // Bulking
  const deltaKcal = Math.round((safeTdee * safePct) / 100);
  const targetKcal = Math.round(safeTdee + deltaKcal);

  if (safePct <= 3) {
    return {
      label: 'Molto leggero (0–3%)',
      severity: 'normal',
      warningMessage: null,
      requiresExplicitConfirmation: false,
      deltaKcal,
      targetKcal,
    };
  }
  if (safePct <= 5) {
    return {
      label: 'Leggero (3–5%)',
      severity: 'normal',
      warningMessage: null,
      requiresExplicitConfirmation: false,
      deltaKcal,
      targetKcal,
    };
  }
  if (safePct <= 10) {
    return {
      label: 'Moderato (5–10%)',
      severity: 'normal',
      warningMessage: null,
      requiresExplicitConfirmation: false,
      deltaKcal,
      targetKcal,
    };
  }
  if (safePct <= 15) {
    return {
      label: 'Elevato (10–15%)',
      severity: 'normal',
      warningMessage: null,
      requiresExplicitConfirmation: false,
      deltaKcal,
      targetKcal,
    };
  }
  if (safePct <= 20) {
    return {
      label: 'Molto elevato (15–20%)',
      severity: 'warning',
      warningMessage:
        'Attenzione: surplus superiore al 15% del TDEE. Maggiore rischio di accumulo di massa grassa.',
      requiresExplicitConfirmation: false,
      deltaKcal,
      targetKcal,
    };
  }
  return {
    label: 'Da rivalutare (>20%)',
    severity: 'blocked',
    warningMessage:
      'Surplus oltre il 20% del TDEE: conferma automatica bloccata. Richiesta conferma esplicita del professionista.',
    requiresExplicitConfirmation: true,
    deltaKcal,
    targetKcal,
  };
}

// ============================================================================
// Weight Rate of Change (% body weight / week) from Module 1 Measurements
// ============================================================================

export function getDefaultWeightRateRange(
  phase: EnergyPhase,
  level: SubjectLevel
): { minPct: number; maxPct: number } {
  if (phase === 'cutting') {
    return level === 'advanced'
      ? { minPct: 0.25, maxPct: 0.5 }
      : { minPct: 0.25, maxPct: 0.75 };
  }
  if (phase === 'bulking') {
    return level === 'advanced'
      ? { minPct: 0.05, maxPct: 0.15 }
      : { minPct: 0.1, maxPct: 0.25 };
  }
  return { minPct: 0, maxPct: 0.2 };
}

export interface WeightRateAnalysis {
  calculable: boolean;
  /** Signed weekly rate in % body weight / week (negative = weight loss, positive = weight gain) */
  weeklyPctChange: number | null;
  weeklyKgChange: number | null;
  spanDays: number | null;
  fromDate: string | null;
  toDate: string | null;
  /** True if loss exceeded target upper bound across 2+ weeks / recent intervals */
  exceededLossForTwoWeeks: boolean;
  comparisonStatus: 'in_target' | 'too_fast' | 'too_slow' | 'opposite' | 'unavailable';
  comparisonLabel: string;
}

function isoToDayNumber(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.floor(Date.UTC(y || 2000, (m || 1) - 1, d || 1) / 86400000);
}

export function analyzeWeightChangeRate(params: {
  measurements: MeasurementRecord[];
  phase: EnergyPhase;
  targetMinPct: number;
  targetMaxPct: number;
}): WeightRateAnalysis {
  const { measurements, phase, targetMinPct, targetMaxPct } = params;

  const measurementsWithWeight = measurements.filter(
    (m): m is MeasurementRecord & { weightKg: number } =>
      typeof m.weightKg === 'number' && Number.isFinite(m.weightKg) && m.weightKg > 0
  );

  if (measurementsWithWeight.length < 2) {
    return {
      calculable: false,
      weeklyPctChange: null,
      weeklyKgChange: null,
      spanDays: null,
      fromDate: null,
      toDate: null,
      exceededLossForTwoWeeks: false,
      comparisonStatus: 'unavailable',
      comparisonLabel: 'Non calcolabile (servono almeno 2 rilevazioni di peso)',
    };
  }

  // Deduplicate by date keeping latest record per date, sorted ascending by date
  const byDate = new Map<string, MeasurementRecord & { weightKg: number }>();
  const sortedAsc = [...measurementsWithWeight].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.createdAt.localeCompare(b.createdAt);
  });
  for (const m of sortedAsc) {
    byDate.set(m.date, m);
  }
  const uniqueAsc = Array.from(byDate.values());

  if (uniqueAsc.length < 2) {
    return {
      calculable: false,
      weeklyPctChange: null,
      weeklyKgChange: null,
      spanDays: null,
      fromDate: null,
      toDate: null,
      exceededLossForTwoWeeks: false,
      comparisonStatus: 'unavailable',
      comparisonLabel: 'Non calcolabile (rilevazioni nella stessa data)',
    };
  }

  const latest = uniqueAsc[uniqueAsc.length - 1];
  const latestDay = isoToDayNumber(latest.date);

  // Pick a baseline measurement between 7 and 42 days prior if available, else the previous measurement
  let baseline = uniqueAsc[uniqueAsc.length - 2];
  for (let i = uniqueAsc.length - 2; i >= 0; i--) {
    const diff = latestDay - isoToDayNumber(uniqueAsc[i].date);
    if (diff >= 14 && diff <= 42) {
      baseline = uniqueAsc[i];
      break;
    }
    if (diff >= 7 && diff <= 42) {
      baseline = uniqueAsc[i];
    }
  }

  const spanDays = latestDay - isoToDayNumber(baseline.date);
  if (spanDays < 3 || baseline.weightKg <= 0) {
    return {
      calculable: false,
      weeklyPctChange: null,
      weeklyKgChange: null,
      spanDays,
      fromDate: baseline.date,
      toDate: latest.date,
      exceededLossForTwoWeeks: false,
      comparisonStatus: 'unavailable',
      comparisonLabel: 'Non calcolabile (intervallo inferiore a 3 giorni)',
    };
  }

  const weeks = spanDays / 7;
  const deltaKg = latest.weightKg - baseline.weightKg;
  const weeklyKgChange = Number((deltaKg / weeks).toFixed(2));
  const weeklyPctChange = Number(((deltaKg / baseline.weightKg) * 100 / weeks).toFixed(2));

  // Check if excessive weight loss occurred across >= 14 days (2 weeks)
  let exceededLossForTwoWeeks = false;
  if (phase === 'cutting' && targetMaxPct > 0) {
    if (spanDays >= 14 && -weeklyPctChange > targetMaxPct) {
      exceededLossForTwoWeeks = true;
    } else if (uniqueAsc.length >= 3) {
      const m2 = uniqueAsc[uniqueAsc.length - 1];
      const m1 = uniqueAsc[uniqueAsc.length - 2];
      const m0 = uniqueAsc[uniqueAsc.length - 3];
      const d2 = isoToDayNumber(m2.date) - isoToDayNumber(m1.date);
      const d1 = isoToDayNumber(m1.date) - isoToDayNumber(m0.date);
      if (d2 >= 5 && d1 >= 5 && m1.weightKg > 0 && m0.weightKg > 0) {
        const loss2 = -(((m2.weightKg - m1.weightKg) / m1.weightKg) * 100) / (d2 / 7);
        const loss1 = -(((m1.weightKg - m0.weightKg) / m0.weightKg) * 100) / (d1 / 7);
        if (loss2 > targetMaxPct && loss1 > targetMaxPct) {
          exceededLossForTwoWeeks = true;
        }
      }
    }
  }

  let comparisonStatus: WeightRateAnalysis['comparisonStatus'] = 'in_target';
  let comparisonLabel = 'In linea con il target';

  if (phase === 'cutting') {
    const lossPct = -weeklyPctChange;
    if (lossPct < 0) {
      comparisonStatus = 'opposite';
      comparisonLabel = 'Peso in aumento rispetto alla fase Cutting';
    } else if (lossPct > targetMaxPct) {
      comparisonStatus = 'too_fast';
      comparisonLabel = `Calo più rapido del target (>${targetMaxPct.toFixed(2)}%/sett)`;
    } else if (lossPct < targetMinPct) {
      comparisonStatus = 'too_slow';
      comparisonLabel = `Calo più lento del target (<${targetMinPct.toFixed(2)}%/sett)`;
    } else {
      comparisonStatus = 'in_target';
      comparisonLabel = 'Velocità di calo nel range operativo';
    }
  } else if (phase === 'bulking') {
    const gainPct = weeklyPctChange;
    if (gainPct < 0) {
      comparisonStatus = 'opposite';
      comparisonLabel = 'Peso in calo rispetto alla fase Bulking';
    } else if (gainPct > targetMaxPct) {
      comparisonStatus = 'too_fast';
      comparisonLabel = `Aumento più rapido del target (>${targetMaxPct.toFixed(2)}%/sett)`;
    } else if (gainPct < targetMinPct) {
      comparisonStatus = 'too_slow';
      comparisonLabel = `Aumento più lento del target (<${targetMinPct.toFixed(2)}%/sett)`;
    } else {
      comparisonStatus = 'in_target';
      comparisonLabel = 'Velocità di incremento nel range operativo';
    }
  } else {
    const absPct = Math.abs(weeklyPctChange);
    if (absPct <= Math.max(0.25, targetMaxPct)) {
      comparisonStatus = 'in_target';
      comparisonLabel = 'Peso stabile (mantenimento)';
    } else {
      comparisonStatus = 'too_fast';
      comparisonLabel = `Oscillazione superiore a ±${Math.max(0.25, targetMaxPct).toFixed(2)}%/sett`;
    }
  }

  return {
    calculable: true,
    weeklyPctChange,
    weeklyKgChange,
    spanDays,
    fromDate: baseline.date,
    toDate: latest.date,
    exceededLossForTwoWeeks,
    comparisonStatus,
    comparisonLabel,
  };
}

// ============================================================================
// Energy Availability (EA) — IOC 2023 RED-S Orientative Framework
// ============================================================================

function shiftIsoDateLocal(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function calculateDiary7DayAverageKcal(
  dailyLogs: Record<string, DailyNutritionLog>,
  referenceIsoDate: string
): { averageKcal: number | null; loggedDaysCount: number } {
  let sum = 0;
  let count = 0;
  for (let i = 0; i < 7; i++) {
    const iso = shiftIsoDateLocal(referenceIsoDate, -i);
    const log = dailyLogs[iso];
    if (log && log.entries.length > 0) {
      const dayKcal = log.entries.reduce((acc, e) => acc + e.kcal, 0);
      sum += dayKcal;
      count++;
    }
  }
  return {
    averageKcal: count > 0 ? Math.round(sum / count) : null,
    loggedDaysCount: count,
  };
}

export type EaBand = 'reference' | 'monitoring' | 'attention' | 'high_attention';

export interface EnergyAvailabilityResult {
  calculable: boolean;
  value: number | null; // kcal / kg FFM / day
  band: EaBand | null;
  bandLabel: string;
  missingFields: string[];
}

export function calculateEnergyAvailability(params: {
  eiKcal: number | null;
  eeeKcal: number | null;
  ffmKg: number | null;
}): EnergyAvailabilityResult {
  const { eiKcal, eeeKcal, ffmKg } = params;
  const missingFields: string[] = [];

  if (eiKcal === null || !(eiKcal > 0)) missingFields.push('EI (apporto calorico)');
  if (eeeKcal === null || eeeKcal < 0) missingFields.push('EEE (dispendio da esercizio)');
  if (ffmKg === null || !(ffmKg > 0)) missingFields.push('FFM (massa magra da Antropometria)');

  if (missingFields.length > 0 || eiKcal === null || eeeKcal === null || ffmKg === null) {
    return {
      calculable: false,
      value: null,
      band: null,
      bandLabel: 'Non calcolabile (dati mancanti)',
      missingFields,
    };
  }

  const ea = Number(((eiKcal - eeeKcal) / ffmKg).toFixed(1));

  if (ea >= 45) {
    return {
      calculable: true,
      value: ea,
      band: 'reference',
      bandLabel: 'Riferimento (≥ 45)',
      missingFields: [],
    };
  }
  if (ea >= 40) {
    return {
      calculable: true,
      value: ea,
      band: 'monitoring',
      bandLabel: 'Monitoraggio (40–44,9)',
      missingFields: [],
    };
  }
  if (ea >= 30) {
    return {
      calculable: true,
      value: ea,
      band: 'attention',
      bandLabel: 'Attenzione (30–39,9)',
      missingFields: [],
    };
  }
  return {
    calculable: true,
    value: ea,
    band: 'high_attention',
    bandLabel: 'Elevata attenzione (< 30)',
    missingFields: [],
  };
}

// ============================================================================
// Weekly Wellness Helper & 3-Level Safety Engine
// ============================================================================

export function computeWellnessAverage(scores: WeeklyWellnessScores): number {
  const vals: number[] = [
    scores.sleep,
    scores.daytimeEnergy,
    scores.hungerSatiety,
    scores.moodIrritability,
    scores.muscleRecovery,
    scores.trainingPerformance,
    scores.injuryIllness,
  ];
  if (scores.libido !== null && Number.isFinite(scores.libido)) {
    vals.push(scores.libido);
  }
  const sum = vals.reduce((acc, v) => acc + v, 0);
  return Number((sum / vals.length).toFixed(2));
}

export type WellnessScoreBand = 'red' | 'yellow' | 'green';

/**
 * Classifies a Daily Wellness average score (1.00 - 5.00) after rounding to 2 decimals:
 * - 1.00 .. 2.49 (< 2.50)  -> red    (#DC2626 Light / #EF4444 Dark)
 * - 2.50 .. 3.74 (< 3.75)  -> yellow (#CA8A04 Light / #FACC15 Dark)
 * - 3.75 .. 5.00 (>= 3.75) -> green  (#16A34A Light / #22C55E Dark)
 */
export function getWellnessScoreBand(score: number): WellnessScoreBand {
  const rounded = Math.round(score * 100) / 100;
  if (rounded < 2.5) return 'red';
  if (rounded < 3.75) return 'yellow';
  return 'green';
}

export function getWellnessScoreTextClass(score: number): string {
  const band = getWellnessScoreBand(score);
  if (band === 'red') return 'text-[#DC2626] dark:text-[#EF4444]';
  if (band === 'yellow') return 'text-[#CA8A04] dark:text-[#FACC15]';
  return 'text-[#16A34A] dark:text-[#22C55E]';
}

export interface SafetyEvaluation {
  level: SafetyLevel;
  label: 'Regolare' | 'Attenzione' | 'Criticità';
  reasons: string[];
  blockAutoCalorieSuggestions: boolean;
  recommendation: string;
}

export function evaluateSafetyEngine(params: {
  sex: Sex;
  phase: EnergyPhase;
  phasePercent: number;
  ea: EnergyAvailabilityResult;
  weightRate: WeightRateAnalysis;
  wellnessHistory: WeeklyWellnessEntry[];
}): SafetyEvaluation {
  const { sex, phase, phasePercent, ea, weightRate, wellnessHistory } = params;

  // Deduplicate by calendar day (keeping the latest update per date), sorted newest first
  const sortedRaw = [...wellnessHistory].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.createdAt.localeCompare(a.createdAt);
  });

  const seenDates = new Set<string>();
  const dailyWellness: WeeklyWellnessEntry[] = [];
  for (const entry of sortedRaw) {
    if (!seenDates.has(entry.date)) {
      seenDates.add(entry.date);
      dailyWellness.push(entry);
    }
  }

  const latest = dailyWellness[0] ?? null;
  const prev1 = dailyWellness[1] ?? null;
  const prev2 = dailyWellness[2] ?? null;

  const redReasons: string[] = [];
  const yellowReasons: string[] = [];

  // --- RED (CRITICITÀ): Prioritariamente dai SINTOMI, mai da un singolo valore EA ---
  if (latest) {
    if (sex === 'F' && latest.flags.menstrualChanges) {
      redReasons.push(
        'Segnalate alterazioni del ciclo mestruale nell’ultima valutazione Daily Wellness.'
      );
    }
    if (latest.flags.restrictiveEating) {
      redReasons.push(
        'Segnalato rapporto difficile o restrittivo con il cibo.'
      );
    }

    // Marked & persistent psychophysical worsening evaluated from the 3rd consecutive day
    let triggeredPersistentRed = false;
    if (prev1 && prev2) {
      const threeLowAvg =
        latest.averageScore <= 2.4 &&
        prev1.averageScore <= 2.4 &&
        prev2.averageScore <= 2.4;
      const threePersistentFatigueWithLowScore =
        latest.flags.persistentFatigue &&
        prev1.flags.persistentFatigue &&
        prev2.flags.persistentFatigue &&
        latest.averageScore <= 2.8;

      if (threeLowAvg || threePersistentFatigueWithLowScore) {
        triggeredPersistentRed = true;
        redReasons.push(
          'Peggioramento psicofisico marcato e persistente su almeno 3 valutazioni giornaliere consecutive.'
        );
      }
    }

    if (!triggeredPersistentRed && latest.flags.persistentFatigue && latest.averageScore <= 2.0) {
      redReasons.push(
        'Quadro sintomatico marcato (stanchezza persistente e punteggio medio Daily Wellness ≤ 2,0).'
      );
    }
  }

  // --- YELLOW (ATTENZIONE): indicatori operativi, trend peso, EA < 30, calo persistente ---
  if (weightRate.exceededLossForTwoWeeks) {
    yellowReasons.push(
      'Perdita di peso superiore al target operativo per almeno 2 settimane.'
    );
  }

  if (ea.calculable && ea.value !== null && ea.value < 30) {
    yellowReasons.push(
      `Energy Availability stimata < 30 kcal/kg FFM/die (${ea.value.toFixed(1)}): fascia di elevata attenzione.`
    );
  }

  if (phase === 'cutting' && phasePercent > 20) {
    yellowReasons.push(
      `Deficit calorico impostato oltre il 20% del TDEE (${phasePercent.toFixed(1)}%).`
    );
  }

  if (phase === 'bulking' && phasePercent > 15) {
    yellowReasons.push(
      `Surplus calorico impostato oltre il 15% del TDEE (${phasePercent.toFixed(1)}%).`
    );
  }

  // Persistent indicator drops evaluated from the 3rd consecutive day
  if (latest && prev1 && prev2) {
    const persistentDrops: string[] = [];
    if (latest.scores.sleep <= 2 && prev1.scores.sleep <= 2 && prev2.scores.sleep <= 2) {
      persistentDrops.push('sonno');
    }
    if (
      latest.scores.muscleRecovery <= 2 &&
      prev1.scores.muscleRecovery <= 2 &&
      prev2.scores.muscleRecovery <= 2
    ) {
      persistentDrops.push('recupero muscolare');
    }
    if (
      latest.scores.trainingPerformance <= 2 &&
      prev1.scores.trainingPerformance <= 2 &&
      prev2.scores.trainingPerformance <= 2
    ) {
      persistentDrops.push('performance');
    }
    if (
      latest.scores.moodIrritability <= 2 &&
      prev1.scores.moodIrritability <= 2 &&
      prev2.scores.moodIrritability <= 2
    ) {
      persistentDrops.push('umore/irritabilità');
    }
    if (persistentDrops.length > 0) {
      yellowReasons.push(
        `Calo persistente (3 giorni consecutivi) su: ${persistentDrops.join(', ')}.`
      );
    }
  }

  if (latest) {
    if (latest.flags.persistentFatigue && redReasons.length === 0) {
      yellowReasons.push('Segnalata stanchezza persistente nell’ultima valutazione Daily Wellness.');
    }
    if (latest.scores.injuryIllness <= 2) {
      yellowReasons.push(
        'Punteggio basso su Infortuni / Malattie (≤ 2/5): rivalutare carico e introito.'
      );
    }
  }

  if (redReasons.length > 0) {
    return {
      level: 'red',
      label: 'Criticità',
      reasons: [...redReasons, ...yellowReasons],
      blockAutoCalorieSuggestions: true,
      recommendation:
        'Suggerimenti calorici automatici bloccati per sicurezza. Sospendere deficit aggressivi e consigliare una valutazione medico-sanitaria o specialistica.',
    };
  }

  if (yellowReasons.length > 0) {
    return {
      level: 'yellow',
      label: 'Attenzione',
      reasons: yellowReasons,
      blockAutoCalorieSuggestions: false,
      recommendation:
        'Rivalutare il margine energetico, il volume di allenamento e il recupero prima di proseguire o accentuare la fase attuale.',
    };
  }

  return {
    level: 'green',
    label: 'Regolare',
    reasons: ['Parametri energetici, andamento ponderale e benessere coerenti con la strategia attiva.'],
    blockAutoCalorieSuggestions: false,
    recommendation:
      'Nessuna criticità attiva. Proseguire con il monitoraggio giornaliero regolare.',
  };
}
