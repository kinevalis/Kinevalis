import type { MeasurementRecord } from '../types/anthropometry';
import type { DailyNutritionLog, EmpiricalWindowDays } from '../types/nutrition';
import { getTodayIsoDate } from './calculations';
import { hasValidWeight } from './clientWeight';

export const EMPIRICAL_KCAL_PER_KG = 7700;
export const EMPIRICAL_MIN_DAYS = 14;
export const EMPIRICAL_MIN_VALID_DAY_KCAL = 500;
export const EMPIRICAL_MIN_ADHERENCE_RATIO = 0.7;
export const EMPIRICAL_HIGH_RELIABILITY_MIN_DAYS = 21;
export const EMPIRICAL_HIGH_RELIABILITY_MIN_WEIGHINS = 3;
export const EMPIRICAL_HIGH_RELIABILITY_MIN_ADHERENCE = 0.85;
export const EMPIRICAL_DEVIATION_WARNING_RATIO = 0.3;

export type EmpiricalReliabilityLevel = 'high' | 'medium';

export interface EmpiricalTdeeResult {
  windowDays: EmpiricalWindowDays;
  isValid: boolean;
  /** Weigh-in stats within the window */
  weightCount: number;
  initialWeightKg: number | null;
  finalWeightKg: number | null;
  initialDate: string | null;
  finalDate: string | null;
  deltaDays: number;
  weightDeltaKg: number | null;
  hasEnoughWeights: boolean;
  /** Food diary stats */
  validDiaryDays: number;
  expectedDiaryDays: number;
  adherencePct: number;
  hasEnoughAdherence: boolean;
  averageIntakeKcal: number | null;
  /** Calculated empirical TDEE */
  empiricalTdeeKcal: number | null;
  reliability: EmpiricalReliabilityLevel | null;
  reliabilityLabel: string | null;
  /** Comparison against theoretical DET (LAF or Factorial) */
  deltaVsTheoreticalKcal: number | null;
  /** True if TDEE < BMR or deviates by > ±30% from theoretical DET */
  hasHighDeviationWarning: boolean;
  deviationWarningMessage: string | null;
}

function parseLocalNoon(iso: string): Date | null {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isInteger(n))) return null;
  const [y, m, d] = parts;
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

function formatLocalDate(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftLocalIsoDate(iso: string, deltaDays: number): string {
  const dt = parseLocalNoon(iso) ?? new Date();
  dt.setDate(dt.getDate() + deltaDays);
  return formatLocalDate(dt);
}

function diffLocalDays(startIso: string, endIso: string): number {
  const start = parseLocalNoon(startIso);
  const end = parseLocalNoon(endIso);
  if (!start || !end) return 0;
  return Math.round((end.getTime() - start.getTime()) / 86_400_000);
}

function getDailyLogTotalKcal(log: DailyNutritionLog | undefined): number {
  if (!log || !Array.isArray(log.entries) || log.entries.length === 0) return 0;
  let sum = 0;
  for (const entry of log.entries) {
    if (typeof entry.kcal === 'number' && Number.isFinite(entry.kcal) && entry.kcal > 0) {
      sum += entry.kcal;
    }
  }
  return Math.round(sum);
}

/**
 * Computes Empirical TDEE (real energy expenditure) from the client's historical weigh-ins
 * (`client_weight` and full operator records with weight) and food diary logs within a local
 * 14-day or 28-day window.
 *
 * Formula: TDEE_empirical = round(avgIntakeKcal - ((W_final - W_initial) * 7700) / deltaDays)
 */
export function calculateEmpiricalTdee(params: {
  measurements: MeasurementRecord[];
  dailyLogs: Record<string, DailyNutritionLog>;
  windowDays: EmpiricalWindowDays;
  todayIso?: string;
  bmrKcal?: number | null;
  theoreticalDetKcal?: number | null;
}): EmpiricalTdeeResult {
  const {
    measurements,
    dailyLogs,
    windowDays,
    todayIso = getTodayIsoDate(),
    bmrKcal = null,
    theoreticalDetKcal = null,
  } = params;

  const startWindowIso = shiftLocalIsoDate(todayIso, -windowDays);

  // 1. Collect all valid weigh-ins inside [today - windowDays, today], keeping latest per calendar date
  const validInWindow = measurements
    .filter(
      (m): m is MeasurementRecord & { weightKg: number } =>
        hasValidWeight(m) &&
        typeof m.date === 'string' &&
        m.date >= startWindowIso &&
        m.date <= todayIso
    )
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.createdAt.localeCompare(b.createdAt);
    });

  const byDate = new Map<string, MeasurementRecord & { weightKg: number }>();
  for (const record of validInWindow) {
    byDate.set(record.date, record);
  }
  const uniqueWeights = Array.from(byDate.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  const weightCount = uniqueWeights.length;
  const firstWeight = uniqueWeights[0] ?? null;
  const lastWeight = uniqueWeights[uniqueWeights.length - 1] ?? null;
  const initialWeightKg = firstWeight ? Number(firstWeight.weightKg.toFixed(1)) : null;
  const finalWeightKg = lastWeight ? Number(lastWeight.weightKg.toFixed(1)) : null;
  const initialDate = firstWeight?.date ?? null;
  const finalDate = lastWeight?.date ?? null;
  const deltaDays =
    initialDate && finalDate ? Math.max(0, diffLocalDays(initialDate, finalDate)) : 0;
  const weightDeltaKg =
    initialWeightKg !== null && finalWeightKg !== null && weightCount >= 2
      ? Number((finalWeightKg - initialWeightKg).toFixed(2))
      : null;

  const hasEnoughWeights = weightCount >= 2 && deltaDays >= EMPIRICAL_MIN_DAYS;

  // 2. Collect valid diary days (>= 500 kcal)
  const validDiaryKcalList: number[] = [];
  let expectedDiaryDays: number = windowDays;

  if (hasEnoughWeights && initialDate && finalDate) {
    // Evaluate diary days spanning [initialDate, finalDate]
    const spanLengthInclusive = deltaDays + 1;
    for (let offset = 0; offset < spanLengthInclusive; offset++) {
      const dayIso = shiftLocalIsoDate(initialDate, offset);
      const dayKcal = getDailyLogTotalKcal(dailyLogs[dayIso]);
      if (dayKcal >= EMPIRICAL_MIN_VALID_DAY_KCAL) {
        validDiaryKcalList.push(dayKcal);
      }
    }
    // Denominator is deltaDays (accounts cleanly for morning weigh-in on finalDate not yet logged)
    // unless every inclusive day including both endpoints was logged.
    expectedDiaryDays = Math.max(deltaDays, validDiaryKcalList.length);
  } else {
    // Waiting state checklist: count valid diary days in the selected windowDays
    const checklistStart = shiftLocalIsoDate(todayIso, -(windowDays - 1));
    for (let offset = 0; offset < windowDays; offset++) {
      const dayIso = shiftLocalIsoDate(checklistStart, offset);
      const dayKcal = getDailyLogTotalKcal(dailyLogs[dayIso]);
      if (dayKcal >= EMPIRICAL_MIN_VALID_DAY_KCAL) {
        validDiaryKcalList.push(dayKcal);
      }
    }
    expectedDiaryDays = windowDays;
  }

  const validDiaryDays = validDiaryKcalList.length;
  const adherenceRatio =
    expectedDiaryDays > 0 ? Math.min(1, validDiaryDays / expectedDiaryDays) : 0;
  const adherencePct = Math.round(adherenceRatio * 100);
  const hasEnoughAdherence = adherenceRatio >= EMPIRICAL_MIN_ADHERENCE_RATIO;

  const averageIntakeKcal =
    validDiaryDays > 0
      ? Math.round(
          validDiaryKcalList.reduce((acc, kcal) => acc + kcal, 0) / validDiaryDays
        )
      : null;

  // 3. Validity gate & energy formula
  if (
    !hasEnoughWeights ||
    !hasEnoughAdherence ||
    averageIntakeKcal === null ||
    weightDeltaKg === null ||
    deltaDays <= 0
  ) {
    return {
      windowDays,
      isValid: false,
      weightCount,
      initialWeightKg,
      finalWeightKg,
      initialDate,
      finalDate,
      deltaDays,
      weightDeltaKg,
      hasEnoughWeights,
      validDiaryDays,
      expectedDiaryDays,
      adherencePct,
      hasEnoughAdherence,
      averageIntakeKcal,
      empiricalTdeeKcal: null,
      reliability: null,
      reliabilityLabel: null,
      deltaVsTheoreticalKcal: null,
      hasHighDeviationWarning: false,
      deviationWarningMessage: null,
    };
  }

  const rawEmpirical = Math.round(
    averageIntakeKcal - (weightDeltaKg * EMPIRICAL_KCAL_PER_KG) / deltaDays
  );

  // Guard against nonsensical non-positive energy expenditure
  if (!Number.isFinite(rawEmpirical) || rawEmpirical <= 0) {
    return {
      windowDays,
      isValid: false,
      weightCount,
      initialWeightKg,
      finalWeightKg,
      initialDate,
      finalDate,
      deltaDays,
      weightDeltaKg,
      hasEnoughWeights,
      validDiaryDays,
      expectedDiaryDays,
      adherencePct,
      hasEnoughAdherence,
      averageIntakeKcal,
      empiricalTdeeKcal: null,
      reliability: null,
      reliabilityLabel: null,
      deltaVsTheoreticalKcal: null,
      hasHighDeviationWarning: false,
      deviationWarningMessage: null,
    };
  }

  const reliability: EmpiricalReliabilityLevel =
    deltaDays >= EMPIRICAL_HIGH_RELIABILITY_MIN_DAYS &&
    weightCount >= EMPIRICAL_HIGH_RELIABILITY_MIN_WEIGHINS &&
    adherenceRatio >= EMPIRICAL_HIGH_RELIABILITY_MIN_ADHERENCE
      ? 'high'
      : 'medium';

  const reliabilityLabel =
    reliability === 'high' ? 'Affidabilità Alta' : 'Affidabilità Media';

  const deltaVsTheoreticalKcal =
    theoreticalDetKcal !== null && theoreticalDetKcal > 0
      ? rawEmpirical - theoreticalDetKcal
      : null;

  const belowBmr = bmrKcal !== null && bmrKcal > 0 && rawEmpirical < bmrKcal;
  const exceedsTheoreticalDeviation =
    theoreticalDetKcal !== null &&
    theoreticalDetKcal > 0 &&
    Math.abs(rawEmpirical - theoreticalDetKcal) / theoreticalDetKcal >
      EMPIRICAL_DEVIATION_WARNING_RATIO;

  const hasHighDeviationWarning = belowBmr || exceedsTheoreticalDeviation;
  const deviationWarningMessage = hasHighDeviationWarning
    ? 'Scostamento elevato rispetto alla stima teorica: verifica aderenza del diario alimentare o fluttuazioni idriche prima di applicare'
    : null;

  return {
    windowDays,
    isValid: true,
    weightCount,
    initialWeightKg,
    finalWeightKg,
    initialDate,
    finalDate,
    deltaDays,
    weightDeltaKg,
    hasEnoughWeights,
    validDiaryDays,
    expectedDiaryDays,
    adherencePct,
    hasEnoughAdherence,
    averageIntakeKcal,
    empiricalTdeeKcal: rawEmpirical,
    reliability,
    reliabilityLabel,
    deltaVsTheoreticalKcal,
    hasHighDeviationWarning,
    deviationWarningMessage,
  };
}
