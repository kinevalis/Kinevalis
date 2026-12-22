import type { ClientProfile } from '../types/anthropometry';

export const BIRTH_YEAR_MIN = 1926;
export const BIRTH_YEAR_MAX = 2026;

export const ITALIAN_MONTHS: ReadonlyArray<{
  value: number;
  label: string;
  shortLabel: string;
}> = [
  { value: 1, label: 'Gennaio', shortLabel: 'Gen' },
  { value: 2, label: 'Febbraio', shortLabel: 'Feb' },
  { value: 3, label: 'Marzo', shortLabel: 'Mar' },
  { value: 4, label: 'Aprile', shortLabel: 'Apr' },
  { value: 5, label: 'Maggio', shortLabel: 'Mag' },
  { value: 6, label: 'Giugno', shortLabel: 'Giu' },
  { value: 7, label: 'Luglio', shortLabel: 'Lug' },
  { value: 8, label: 'Agosto', shortLabel: 'Ago' },
  { value: 9, label: 'Settembre', shortLabel: 'Set' },
  { value: 10, label: 'Ottobre', shortLabel: 'Ott' },
  { value: 11, label: 'Novembre', shortLabel: 'Nov' },
  { value: 12, label: 'Dicembre', shortLabel: 'Dic' },
];

export interface BirthDateParts {
  year: number;
  month: number;
  day: number;
}

/**
 * Returns local calendar year, month (1–12), and day (1–31) from the device clock.
 * Never uses UTC toISOString() to avoid timezone day-shift bugs.
 */
export function getLocalDateParts(referenceDate: Date = new Date()): BirthDateParts {
  return {
    year: referenceDate.getFullYear(),
    month: referenceDate.getMonth() + 1,
    day: referenceDate.getDate(),
  };
}

/**
 * Returns real number of calendar days for a given year & 1-indexed month (leap-year aware).
 */
export function getDaysInMonth(year: number, month: number): number {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return 31;
  }
  return new Date(year, month, 0).getDate();
}

export function formatBirthDateIso(year: number, month: number, day: number): string {
  const y = String(year).padStart(4, '0');
  const m = String(month).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseBirthDateParts(iso: string | null | undefined): BirthDateParts | null {
  if (!iso || typeof iso !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }
  return { year, month, day };
}

/**
 * Validates that an ISO birth date is within 1926–2026, corresponds to a real calendar day
 * (including leap years), and is not later than the device's local today date.
 */
export function isValidBirthDateIso(
  iso: string | null | undefined,
  referenceDate: Date = new Date()
): boolean {
  const parts = parseBirthDateParts(iso);
  if (!parts) return false;
  const { year, month, day } = parts;
  if (year < BIRTH_YEAR_MIN || year > BIRTH_YEAR_MAX) return false;
  if (month < 1 || month > 12) return false;
  const maxDay = getDaysInMonth(year, month);
  if (day < 1 || day > maxDay) return false;

  const today = getLocalDateParts(referenceDate);
  if (year > today.year) return false;
  if (year === today.year && month > today.month) return false;
  if (year === today.year && month === today.month && day > today.day) return false;
  return true;
}

/**
 * Calculates exact completed years of age from a YYYY-MM-DD birth date using local device
 * calendar arithmetic (checking whether this year's birthday has already occurred).
 */
export function calculateAgeFromBirthDate(
  birthDateIso: string | null | undefined,
  referenceDate: Date = new Date()
): number | null {
  if (!isValidBirthDateIso(birthDateIso, referenceDate)) return null;
  const parts = parseBirthDateParts(birthDateIso);
  if (!parts) return null;

  const today = getLocalDateParts(referenceDate);
  let age = today.year - parts.year;
  const hasHadBirthdayThisYear =
    today.month > parts.month || (today.month === parts.month && today.day >= parts.day);
  if (!hasHadBirthdayThisYear) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

/**
 * Resolves the client's current age centrally:
 * 1. Live calculated age from `client.birthDate` (auto-updates every year)
 * 2. Retrocompatible fallback to legacy `client.defaults.age`
 * 3. Retrocompatible fallback to latest saved evaluation's `age`
 */
export function resolveClientAge(
  client: Pick<ClientProfile, 'birthDate' | 'defaults' | 'measurements'>,
  referenceDate: Date = new Date()
): number | null {
  const fromBirthDate = calculateAgeFromBirthDate(client.birthDate, referenceDate);
  if (fromBirthDate !== null) return fromBirthDate;

  const defaultAgeNum = Number(client.defaults.age.replace(',', '.').trim());
  if (Number.isFinite(defaultAgeNum) && defaultAgeNum > 0) {
    return Math.floor(defaultAgeNum);
  }

  if (client.measurements.length > 0) {
    const sorted = [...client.measurements].sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.createdAt.localeCompare(a.createdAt);
    });
    const latestFull = sorted.find((m) => m.source !== 'client_weight') ?? sorted[0];
    if (latestFull && typeof latestFull.age === 'number' && Number.isFinite(latestFull.age) && latestFull.age > 0) {
      return Math.floor(latestFull.age);
    }
  }

  return null;
}

/**
 * Resolves the client's height (cm) centrally, prioritizing client anagrafica (`defaults.heightCm`),
 * with retrocompatible fallback to the latest full evaluation or any measurement.
 */
export function resolveClientHeightCm(
  client: Pick<ClientProfile, 'defaults' | 'measurements'>
): number | null {
  const defaultHeight = Number(client.defaults.heightCm.replace(',', '.').trim());
  if (Number.isFinite(defaultHeight) && defaultHeight > 0) {
    return defaultHeight;
  }

  if (client.measurements.length > 0) {
    const sorted = [...client.measurements].sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.createdAt.localeCompare(a.createdAt);
    });
    const latestFull = sorted.find((m) => m.source !== 'client_weight' && m.heightCm > 0);
    if (latestFull) return latestFull.heightCm;
    const latestAny = sorted.find((m) => m.heightCm > 0);
    if (latestAny) return latestAny.heightCm;
  }

  return null;
}
