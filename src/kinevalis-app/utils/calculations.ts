import type {
  BadgeSeverity,
  CalculatedMetrics,
  ClassifiedMetric,
  Sex,
  SkinfoldInputs,
  SkinfoldValues,
} from '../types/anthropometry';

export function parseNumericInput(raw: string): number | null {
  if (!raw || !raw.trim()) return null;
  const normalized = raw.replace(',', '.').trim();
  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0) return null;
  return value;
}

export function parseSkinfoldInputs(inputs: SkinfoldInputs): SkinfoldValues {
  return {
    tricipite: parseNumericInput(inputs.tricipite),
    bicipite: parseNumericInput(inputs.bicipite),
    sottoscapolare: parseNumericInput(inputs.sottoscapolare),
    crestaIliaca: parseNumericInput(inputs.crestaIliaca),
    spinaleIliaca: parseNumericInput(inputs.spinaleIliaca),
    addome: parseNumericInput(inputs.addome),
    cosciaAnteriore: parseNumericInput(inputs.cosciaAnteriore),
    polpaccioMediale: parseNumericInput(inputs.polpaccioMediale),
    petto: parseNumericInput(inputs.petto),
  };
}

export function classifyBmi(weightKg: number | null, heightCm: number | null): ClassifiedMetric {
  if (weightKg === null || heightCm === null || heightCm <= 0) {
    return { value: null, label: 'In attesa', severity: 'neutral' };
  }
  const heightM = heightCm / 100;
  const rawBmi = weightKg / (heightM * heightM);
  const bmi = Number(rawBmi.toFixed(1));

  if (bmi < 16) {
    return { value: bmi, label: 'PEM 3° grado', severity: 'red' };
  }
  if (bmi <= 16.9) {
    return { value: bmi, label: 'PEM 2° grado', severity: 'orange' };
  }
  if (bmi <= 18.4) {
    return { value: bmi, label: 'PEM 1° grado', severity: 'amber' };
  }
  if (bmi <= 24.9) {
    return { value: bmi, label: 'Normale', severity: 'green' };
  }
  if (bmi <= 29.9) {
    return { value: bmi, label: 'Obesità 1° grado', severity: 'amber' };
  }
  if (bmi <= 40.0) {
    return { value: bmi, label: 'Obesità 2° grado', severity: 'orange' };
  }
  return { value: bmi, label: 'Obesità 3° grado', severity: 'red' };
}

export function classifyWaistRisk(waistCm: number | null, sex: Sex): ClassifiedMetric {
  if (waistCm === null) {
    return { value: null, label: 'In attesa', severity: 'neutral' };
  }
  const rounded = Number(waistCm.toFixed(1));

  if (sex === 'M') {
    if (rounded > 120) return { value: rounded, label: 'Molto Elevato', severity: 'red' };
    if (rounded > 102) return { value: rounded, label: 'Elevato', severity: 'orange' };
    if (rounded > 92) return { value: rounded, label: 'Moderato', severity: 'amber' };
    return { value: rounded, label: 'Nella norma', severity: 'green' };
  } else {
    if (rounded > 110) return { value: rounded, label: 'Molto Elevato', severity: 'red' };
    if (rounded > 88) return { value: rounded, label: 'Elevato', severity: 'orange' };
    if (rounded > 80) return { value: rounded, label: 'Moderato', severity: 'amber' };
    return { value: rounded, label: 'Nella norma', severity: 'green' };
  }
}

export function classifyWhtr(waistCm: number | null, heightCm: number | null): ClassifiedMetric {
  if (waistCm === null || heightCm === null || heightCm <= 0) {
    return { value: null, label: 'In attesa', severity: 'neutral' };
  }
  const rawWhtr = waistCm / heightCm;
  const whtr = Number(rawWhtr.toFixed(2));

  if (rawWhtr < 0.5) {
    return { value: whtr, label: 'Ottimale (< 0.5)', severity: 'green' };
  }
  return { value: whtr, label: 'A Rischio (>= 0.5)', severity: 'red' };
}

export function classifyWhr(waistCm: number | null, hipCm: number | null, sex: Sex): ClassifiedMetric {
  if (waistCm === null || hipCm === null || hipCm <= 0) {
    return { value: null, label: 'In attesa', severity: 'neutral' };
  }
  const rawWhr = waistCm / hipCm;
  const whr = Number(rawWhr.toFixed(2));

  if (sex === 'M') {
    if (whr < 0.94) return { value: whr, label: 'Ginoide', severity: 'sky' };
    if (whr <= 0.99) return { value: whr, label: 'Misto', severity: 'amber' };
    return { value: whr, label: 'Androide', severity: 'red' };
  } else {
    if (whr < 0.78) return { value: whr, label: 'Ginoide', severity: 'sky' };
    if (whr <= 0.84) return { value: whr, label: 'Misto', severity: 'amber' };
    return { value: whr, label: 'Androide', severity: 'red' };
  }
}

export function calculateMetrics(params: {
  sex: Sex;
  age: number | null;
  weightKg: number | null;
  heightCm: number | null;
  waistCm: number | null;
  hipCm: number | null;
  skinfolds: SkinfoldValues;
}): CalculatedMetrics {
  const { sex, age, weightKg, heightCm, waistCm, hipCm, skinfolds } = params;

  const bmi = classifyBmi(weightKg, heightCm);
  const waistRisk = classifyWaistRisk(waistCm, sex);
  const whtr = classifyWhtr(waistCm, heightCm);
  const whr = classifyWhr(waistCm, hipCm, sex);

  // 8 pliche ISAK (escluso Petto, che serve per Jackson-Pollock uomo)
  const isakValues = [
    skinfolds.tricipite,
    skinfolds.bicipite,
    skinfolds.sottoscapolare,
    skinfolds.crestaIliaca,
    skinfolds.spinaleIliaca,
    skinfolds.addome,
    skinfolds.cosciaAnteriore,
    skinfolds.polpaccioMediale,
  ];
  const validIsak = isakValues.filter((v): v is number => v !== null);
  const filledIsakCount = validIsak.length;
  const sum8Isak =
    filledIsakCount > 0 ? Number(validIsak.reduce((acc, v) => acc + v, 0).toFixed(1)) : null;

  // Jackson-Pollock 3 pliche + Siri + Katch-McArdle
  let jp3Sum: number | null = null;
  let bodyDensity: number | null = null;
  let fmPercent: number | null = null;
  let fmKg: number | null = null;
  let ffmKg: number | null = null;
  let bmrKcal: number | null = null;

  if (sex === 'M') {
    if (
      skinfolds.petto !== null &&
      skinfolds.addome !== null &&
      skinfolds.cosciaAnteriore !== null
    ) {
      jp3Sum = Number((skinfolds.petto + skinfolds.addome + skinfolds.cosciaAnteriore).toFixed(1));
      if (age !== null) {
        const s = jp3Sum;
        const db = 1.10938 - 0.0008267 * s + 0.0000016 * s * s - 0.0002574 * age;
        if (db > 0.8 && db < 1.3) {
          bodyDensity = Number(db.toFixed(5));
          const rawFmPct = 495 / db - 450;
          fmPercent = Number(rawFmPct.toFixed(1));
        }
      }
    }
  } else {
    if (
      skinfolds.tricipite !== null &&
      skinfolds.spinaleIliaca !== null &&
      skinfolds.cosciaAnteriore !== null
    ) {
      jp3Sum = Number(
        (skinfolds.tricipite + skinfolds.spinaleIliaca + skinfolds.cosciaAnteriore).toFixed(1)
      );
      if (age !== null) {
        const s = jp3Sum;
        const db = 1.0994921 - 0.0009929 * s + 0.0000023 * s * s - 0.0001392 * age;
        if (db > 0.8 && db < 1.3) {
          bodyDensity = Number(db.toFixed(5));
          const rawFmPct = 495 / db - 450;
          fmPercent = Number(rawFmPct.toFixed(1));
        }
      }
    }
  }

  if (fmPercent !== null && weightKg !== null) {
    const rawFmKg = weightKg * (fmPercent / 100);
    const rawFfmKg = weightKg - rawFmKg;
    const rawBmr = 370 + 21.6 * rawFfmKg;

    fmKg = Number(rawFmKg.toFixed(1));
    ffmKg = Number(rawFfmKg.toFixed(1));
    bmrKcal = Math.round(rawBmr);
  }

  return {
    bmi,
    waistRisk,
    whtr,
    whr,
    sum8Isak,
    filledIsakCount,
    jp3Sum,
    bodyDensity,
    fmPercent,
    fmKg,
    ffmKg,
    bmrKcal,
  };
}

export function getBadgeClasses(severity: BadgeSeverity): string {
  switch (severity) {
    case 'green':
      return 'text-emerald-700 dark:text-[#10B981]';
    case 'amber':
      return 'text-amber-600 dark:text-amber-400';
    case 'orange':
      return 'text-orange-800 dark:text-[#F97316]';
    case 'red':
      return 'text-red-700 dark:text-[#EF4444]';
    case 'sky':
      return 'text-blue-700 dark:text-[#3B82F6]';
    default:
      return 'text-slate-600 dark:text-[#8E8E93]';
  }
}

export function formatItalianDate(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [year, month, day] = parts;
  return `${day}/${month}/${year}`;
}

export function formatShortChartDate(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [, month, day] = parts;
  return `${day}/${month}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
