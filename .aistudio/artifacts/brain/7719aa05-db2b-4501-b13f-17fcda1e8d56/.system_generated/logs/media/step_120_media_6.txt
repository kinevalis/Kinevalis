import type {
  ClientProfile,
  MeasurementRecord,
  SkinfoldValues,
} from '../types/anthropometry';
import { resolveClientAge, resolveClientHeightCm } from './birthDate';
import { calculateMetrics, classifyBmi, getTodayIsoDate } from './calculations';

export function isClientWeightMeasurement(record: MeasurementRecord): boolean {
  return record.source === 'client_weight';
}

export function isFullOperatorMeasurement(record: MeasurementRecord): boolean {
  return record.source !== 'client_weight';
}

export function hasValidWeight(
  record: MeasurementRecord
): record is MeasurementRecord & { weightKg: number } {
  return (
    typeof record.weightKg === 'number' &&
    Number.isFinite(record.weightKg) &&
    record.weightKg > 0
  );
}

const EMPTY_SKINFOLD_VALUES: SkinfoldValues = {
  tricipite: null,
  bicipite: null,
  sottoscapolare: null,
  crestaIliaca: null,
  spinaleIliaca: null,
  addome: null,
  cosciaAnteriore: null,
  polpaccioMediale: null,
  petto: null,
};

export interface ResolvedBodyCompositionSummary {
  /** Most recent record of any source */
  latestRecord: MeasurementRecord | null;
  /** Most recent record containing a valid positive weight (typically from client_weight) */
  latestWeightRecord: (MeasurementRecord & { weightKg: number }) | null;
  /** Most recent full operator evaluation (provides clinical FM%, FFM%, skinfolds, circumferences) */
  latestFullRecord: MeasurementRecord | null;
  sex: ClientProfile['defaults']['sex'];
  age: number | null;
  heightCm: number | null;
  weightKg: number | null;
  weightDate: string | null;
  weightIsFromClient: boolean;
  bmi: number | null;
  bmiLabel: string | null;
  fmPercent: number | null;
  ffmPercent: number | null;
  ffmKg: number | null;
  sum8Isak: number | null;
  filledIsakCount: number;
  bmrKcal: number | null;
  fullEvalDate: string | null;
}

/**
 * Single shared source of truth resolving the client's current weight & BMI from the
 * chronologically most recent record containing a valid weight (`client_weight` or legacy
 * operator record), while keeping age synced to `birthDate`, height anchored to anagrafica,
 * and FM%/skinfolds/clinical indices anchored to the latest full Operator evaluation.
 */
export function resolveClientBodyCompositionSummary(
  client: ClientProfile
): ResolvedBodyCompositionSummary {
  const sorted = [...client.measurements].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.createdAt.localeCompare(a.createdAt);
  });

  const latestRecord = sorted[0] ?? null;
  const latestWeightRecord = sorted.find(hasValidWeight) ?? null;

  // Prefer the latest full operator measurement with clinical data; fall back to newest full operator record.
  const latestFullRecord =
    sorted.find(
      (m) =>
        isFullOperatorMeasurement(m) &&
        (m.calculated.fmPercent !== null ||
          m.calculated.ffmKg !== null ||
          m.calculated.sum8Isak !== null ||
          m.waistCm !== null)
    ) ??
    sorted.find((m) => isFullOperatorMeasurement(m)) ??
    null;

  const resolvedAge = resolveClientAge(client);
  const resolvedHeightCm = resolveClientHeightCm(client);

  if (!latestRecord) {
    return {
      latestRecord: null,
      latestWeightRecord: null,
      latestFullRecord: null,
      sex: client.defaults.sex,
      age: resolvedAge,
      heightCm: resolvedHeightCm,
      weightKg: null,
      weightDate: null,
      weightIsFromClient: false,
      bmi: null,
      bmiLabel: null,
      fmPercent: null,
      ffmPercent: null,
      ffmKg: null,
      sum8Isak: null,
      filledIsakCount: 0,
      bmrKcal: null,
      fullEvalDate: null,
    };
  }

  const weightKg = latestWeightRecord ? latestWeightRecord.weightKg : null;
  const sex = latestFullRecord?.sex ?? latestRecord.sex ?? client.defaults.sex;
  const effectiveHeightCm = resolvedHeightCm ?? 0;

  const bmiClassified = classifyBmi(
    weightKg,
    effectiveHeightCm > 0 ? effectiveHeightCm : null
  );
  const bmi = bmiClassified.value;
  const bmiLabel = bmi !== null ? bmiClassified.label : null;

  // Clinical body composition (FM%, Σ8SKF) preserved from latest full operator evaluation
  const clinicalSource = latestFullRecord ?? latestRecord;
  const fmPercent =
    clinicalSource.calculated.fmPercent !== null &&
    Number.isFinite(clinicalSource.calculated.fmPercent)
      ? clinicalSource.calculated.fmPercent
      : null;

  let ffmPercent: number | null = null;
  if (fmPercent !== null) {
    ffmPercent = Math.max(0, Math.min(100, 100 - fmPercent));
  } else if (
    clinicalSource.calculated.ffmKg !== null &&
    Number.isFinite(clinicalSource.calculated.ffmKg) &&
    hasValidWeight(clinicalSource)
  ) {
    ffmPercent = Math.max(
      0,
      Math.min(100, (clinicalSource.calculated.ffmKg / clinicalSource.weightKg) * 100)
    );
  }

  // Live FFM kg & BMR: automatically recalculate as soon as client provides/updates weight
  let ffmKg: number | null = null;
  if (fmPercent !== null && weightKg !== null) {
    ffmKg = Number((weightKg * (1 - fmPercent / 100)).toFixed(1));
  } else if (
    clinicalSource.calculated.ffmKg !== null &&
    Number.isFinite(clinicalSource.calculated.ffmKg)
  ) {
    ffmKg = clinicalSource.calculated.ffmKg;
  }

  const bmrKcal =
    ffmKg !== null && ffmKg > 0
      ? Math.round(370 + 21.6 * ffmKg)
      : latestWeightRecord?.calculated.bmrKcal ?? clinicalSource.calculated.bmrKcal;

  return {
    latestRecord,
    latestWeightRecord,
    latestFullRecord,
    sex,
    age: resolvedAge,
    heightCm: effectiveHeightCm > 0 ? effectiveHeightCm : null,
    weightKg,
    weightDate: latestWeightRecord ? latestWeightRecord.date : null,
    weightIsFromClient: latestWeightRecord ? isClientWeightMeasurement(latestWeightRecord) : false,
    bmi,
    bmiLabel,
    fmPercent,
    ffmPercent,
    ffmKg,
    sum8Isak: clinicalSource.calculated.sum8Isak,
    filledIsakCount: clinicalSource.calculated.filledIsakCount,
    bmrKcal,
    fullEvalDate: latestFullRecord ? latestFullRecord.date : null,
  };
}

/**
 * Returns YYYY-MM-DD of the Monday starting the local calendar week containing `isoDate`.
 */
export function getLocalWeekMondayIso(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  const dt =
    parts.length === 3 && parts.every((n) => Number.isInteger(n))
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date();
  const day = dt.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diffToMonday);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface WeeklyWeightReminderState {
  isSunday: boolean;
  isSundayReminderActive: boolean;
  weekMondayIso: string;
  hasClientWeightThisWeek: boolean;
  shouldShowWeeklyWeightEntry: boolean;
  headline: string;
  detail: string;
}

/**
 * Evaluates the Client View weekly weight state using the device's local calendar week
 * (Monday 00:00 – Sunday 23:59, never UTC `toISOString()`):
 * - `hasClientWeightThisWeek`: true if a `source: 'client_weight'` entry exists from Monday to today.
 * - `shouldShowWeeklyWeightEntry`: hides the entry card/CTA once saved until next Monday 00:00.
 * - `isSundayReminderActive`: active exclusively on local Sunday (`getDay() === 0`, 00:00–23:59).
 */
export function getWeeklyWeightReminderState(
  measurements: MeasurementRecord[],
  todayIso: string
): WeeklyWeightReminderState {
  const safeToday = todayIso || getTodayIsoDate();
  const weekMondayIso = getLocalWeekMondayIso(safeToday);

  const parts = safeToday.split('-').map(Number);
  const dt =
    parts.length === 3 && parts.every((n) => Number.isInteger(n))
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date();
  const isSunday = dt.getDay() === 0;

  const hasClientWeightThisWeek = measurements.some(
    (m) =>
      isClientWeightMeasurement(m) &&
      m.date >= weekMondayIso &&
      m.date <= safeToday &&
      hasValidWeight(m)
  );

  return {
    isSunday,
    isSundayReminderActive: isSunday,
    weekMondayIso,
    hasClientWeightThisWeek,
    shouldShowWeeklyWeightEntry: !hasClientWeightThisWeek,
    headline: 'Promemoria peso settimanale',
    detail:
      'Promemoria: domani mattina (lunedì) registra il peso settimanale seguendo il protocollo.',
  };
}

/**
 * Builds a client-entered weekly weight MeasurementRecord (`source: 'client_weight'`),
 * inheriting sex, live age from birthDate, and anagrafica heightCm so BMI is recalculated
 * immediately while skinfolds and circumferences remain untouched.
 */
export function buildClientWeeklyWeightRecord(params: {
  client: ClientProfile;
  weightKg: number;
  dateIso: string;
}): MeasurementRecord {
  const { client, weightKg, dateIso } = params;
  const sorted = [...client.measurements].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.createdAt.localeCompare(a.createdAt);
  });
  const latestAny = sorted[0] ?? null;
  const latestFull = sorted.find((m) => isFullOperatorMeasurement(m)) ?? null;

  const sex = latestFull?.sex ?? latestAny?.sex ?? client.defaults.sex;
  const age = resolveClientAge(client) ?? 30;
  const heightCm = resolveClientHeightCm(client) ?? 170;

  const cleanWeight = Number(weightKg.toFixed(1));
  const calculated = calculateMetrics({
    sex,
    age,
    weightKg: cleanWeight,
    heightCm,
    waistCm: null,
    hipCm: null,
    skinfolds: { ...EMPTY_SKINFOLD_VALUES },
  });

  return {
    id: `mw_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    date: dateIso,
    createdAt: new Date().toISOString(),
    source: 'client_weight',
    sex,
    age,
    weightKg: cleanWeight,
    heightCm,
    waistCm: null,
    hipCm: null,
    skinfolds: { ...EMPTY_SKINFOLD_VALUES },
    calculated,
  };
}
