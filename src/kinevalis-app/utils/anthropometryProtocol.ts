import type {
  HydrationStatus,
  MeasurementPreTestData,
  MeasurementRecord,
  MenstrualHormonalPhase,
  ProtocolEvaluation,
  ProtocolQualityStatus,
  ProtocolWarning,
  StandardizationMode,
  WaistProtocol,
} from '../types/anthropometry';

export type ProtocolGuideArea = 'peso' | 'plicometrie' | 'circonferenze';

export interface ProtocolGuideSection {
  id: ProtocolGuideArea;
  label: string;
  shortLabel: string;
  title: string;
  bullets: string[];
  note?: string;
}

export const PROTOCOL_GUIDE_SECTIONS: ProtocolGuideSection[] = [
  {
    id: 'peso',
    label: 'Peso corporeo',
    shortLabel: 'Peso',
    title: 'Standardizzazione del Peso Corporeo',
    bullets: [
      'Preferire la rilevazione al mattino per ridurre la variabilità circadiana.',
      'Digiuno da 8–12 ore (condizione ideale: 12 ore).',
      'Vescica svuotata prima di salire sulla bilancia.',
      'Normale stato di idratazione: evitare grandi volumi di liquidi subito prima.',
      'Abbigliamento minimo e costante tra le valutazioni, senza scarpe.',
      'Stessa bilancia calibrata posizionata su superficie rigida e piana.',
    ],
  },
  {
    id: 'plicometrie',
    label: 'Plicometrie',
    shortLabel: 'Pliche',
    title: 'Standardizzazione delle Plicometrie (ISAK)',
    bullets: [
      'Preferire la rilevazione al mattino e in condizioni ripetibili.',
      'Normale stato di idratazione.',
      'Evitare allenamenti immediati, sauna, doccia calda o sudorazione eccessiva.',
      'Cute asciutta e pulita, priva di creme o oli.',
      'Stesso plicometro, stesso protocollo anatomico di repere e stesso operatore.',
    ],
    note: 'Il digiuno non è obbligatorio per la sola plicometria, ma è consigliabile mantenere orario e condizioni pre-test simili nei controlli successivi.',
  },
  {
    id: 'circonferenze',
    label: 'Circonferenze',
    shortLabel: 'Circonferenze',
    title: 'Standardizzazione delle Circonferenze',
    bullets: [
      'Preferire la rilevazione al mattino.',
      'Digiuno per la circonferenza vita: evitare pasti abbondanti o gonfiore post-prandiale.',
      'Normale stato di idratazione.',
      'Postura eretta e rilassata, peso distribuito su entrambi i piedi.',
      'Stesso metro anelastico appoggiato alla cute senza comprimere i tessuti.',
      'Lettura della circonferenza vita a fine normale espirazione.',
    ],
  },
];

export const STANDARDIZATION_MODE_META: Record<
  StandardizationMode,
  { label: string; description: string }
> = {
  standardized: {
    label: 'Standardizzato',
    description: 'Indicato per valutazioni iniziali e confronti longitudinali rigorosi.',
  },
  flexible: {
    label: 'Flessibile',
    description:
      'Registra il contesto reale quando non è possibile rispettare tutte le condizioni ideali.',
  },
};

export const WAIST_PROTOCOL_META: Record<
  WaistProtocol,
  { label: string; shortDesc: string; landmark: string }
> = {
  WHO: {
    label: 'WHO',
    shortDesc: 'Punto intermedio costa–cresta',
    landmark: 'Punto intermedio tra l’ultima costa palpabile e la cresta iliaca.',
  },
  NIH: {
    label: 'NIH',
    shortDesc: 'Bordo superiore cresta iliaca',
    landmark: 'Bordo superiore della cresta iliaca.',
  },
};

export const HYDRATION_OPTIONS: Array<{ id: HydrationStatus; label: string }> = [
  { id: 'normal', label: 'Normale' },
  { id: 'low', label: 'Insufficiente' },
  { id: 'high', label: 'Elevato' },
  { id: 'unknown', label: 'Non noto' },
];

export const MENSTRUAL_HORMONAL_PHASE_OPTIONS: Array<{
  id: MenstrualHormonalPhase;
  label: string;
}> = [
  { id: 'unspecified', label: 'Non specificata' },
  { id: 'follicular', label: 'Follicolare' },
  { id: 'ovulation', label: 'Ovulazione' },
  { id: 'luteal_premenstrual', label: 'Luteale o pre-mestruale' },
  { id: 'hormonal_contraceptive', label: 'Contraccettivo ormonale' },
  { id: 'amenorrhea_irregular', label: 'Amenorrea o irregolarità' },
  { id: 'menopause', label: 'Menopausa' },
];

const VALID_MENSTRUAL_PHASES = new Set<MenstrualHormonalPhase>(
  MENSTRUAL_HORMONAL_PHASE_OPTIONS.map((o) => o.id)
);

export function getMenstrualHormonalPhaseLabel(
  phase: MenstrualHormonalPhase | undefined
): string {
  const found = MENSTRUAL_HORMONAL_PHASE_OPTIONS.find((o) => o.id === phase);
  return found ? found.label : 'Non specificata';
}

export const FASTING_THRESHOLD_HOURS = 8;
export const TIME_SHIFT_WARNING_HOURS = 3;

export function getCurrentTimeHHMM(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function isValidHHMM(value: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(value)) return false;
  const [h, m] = value.split(':').map(Number);
  return h >= 0 && h <= 23 && m >= 0 && m <= 59;
}

export function parseTimeToMinutes(value: string): number | null {
  if (!isValidHHMM(value)) return null;
  const [h, m] = value.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Computes elapsed hours between last meal time and assessment time.
 * If lastMealTime is later in the day than assessmentTime (e.g., 20:30 dinner -> 08:30 assessment),
 * assumes the meal occurred the previous evening (overnight wrap).
 */
export function calculateHoursSinceLastMeal(
  assessmentTime: string,
  lastMealTime: string
): number | null {
  const assessMin = parseTimeToMinutes(assessmentTime);
  const mealMin = parseTimeToMinutes(lastMealTime);
  if (assessMin === null || mealMin === null) return null;

  let diffMin = assessMin - mealMin;
  if (diffMin < 0) {
    diffMin += 24 * 60;
  }
  return Number((diffMin / 60).toFixed(1));
}

export function getClockDiffHours(timeA: string, timeB: string): number | null {
  const minA = parseTimeToMinutes(timeA);
  const minB = parseTimeToMinutes(timeB);
  if (minA === null || minB === null) return null;
  const rawDiff = Math.abs(minA - minB);
  const shortest = Math.min(rawDiff, 24 * 60 - rawDiff);
  return Number((shortest / 60).toFixed(1));
}

export function formatHoursCompact(hours: number): string {
  return Number.isInteger(hours) ? `${hours} h` : `${hours.toFixed(1)} h`;
}

export function createDefaultPreTest(assessmentTime?: string): MeasurementPreTestData {
  return {
    assessmentTime: assessmentTime ?? getCurrentTimeHHMM(),
    lastMealTime: '',
    hoursSinceLastMeal: null,
    recentLargeFluids: null,
    hydrationStatus: 'normal',
    bladderEmptied: null,
    trainingLast24h: null,
    recentHeatOrSauna: null,
    intensePreTestActivity: null,
    menstrualHormonalPhase: 'unspecified',
    notes: '',
  };
}

export function getDefaultWaistProtocolForClient(
  measurements: MeasurementRecord[]
): WaistProtocol {
  if (!measurements || measurements.length === 0) return 'WHO';
  const sorted = [...measurements].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.createdAt.localeCompare(a.createdAt);
  });
  for (const m of sorted) {
    if (m.waistProtocol === 'WHO' || m.waistProtocol === 'NIH') {
      return m.waistProtocol;
    }
  }
  return 'WHO';
}

export function getPreviousMeasurementForContext(
  measurements: MeasurementRecord[],
  currentDate: string,
  excludeId?: string
): MeasurementRecord | null {
  if (!measurements || measurements.length === 0) return null;
  const candidates = measurements
    .filter((m) => m.id !== excludeId && m.source !== 'client_weight')
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.createdAt.localeCompare(a.createdAt);
    });

  if (candidates.length === 0) return null;

  const priorOrSame = candidates.find((m) => m.date <= currentDate);
  return priorOrSame ?? candidates[0];
}

export function evaluateAnthropometryProtocol(params: {
  mode: StandardizationMode;
  waistProtocol: WaistProtocol;
  preTest: MeasurementPreTestData;
  previousMeasurement?: MeasurementRecord | null;
}): ProtocolEvaluation {
  const { mode, waistProtocol, preTest, previousMeasurement } = params;
  const warnings: ProtocolWarning[] = [];

  const hoursSinceMeal =
    preTest.hoursSinceLastMeal !== null
      ? preTest.hoursSinceLastMeal
      : calculateHoursSinceLastMeal(preTest.assessmentTime, preTest.lastMealTime);

  if (hoursSinceMeal !== null && hoursSinceMeal < FASTING_THRESHOLD_HOURS) {
    warnings.push({
      id: 'recent_meal',
      title: `Pasto recente (${formatHoursCompact(hoursSinceMeal)} fa)`,
      detail: `Meno di ${FASTING_THRESHOLD_HOURS} ore dall’ultimo pasto: possibile impatto transitorio su peso corporeo e circonferenza vita. La sola plicometria non richiede digiuno.`,
      affectedAreas: ['peso', 'circonferenze'],
    });
  }

  if (preTest.recentLargeFluids === true) {
    warnings.push({
      id: 'recent_fluids',
      title: 'Liquidi abbondanti prima del test',
      detail:
        'L’assunzione recente di grandi volumi di liquidi può influenzare temporaneamente peso corporeo e circonferenza vita.',
      affectedAreas: ['peso', 'circonferenze'],
    });
  }

  if (preTest.bladderEmptied === false) {
    warnings.push({
      id: 'bladder_not_emptied',
      title: 'Vescica non svuotata',
      detail:
        'Può introdurre una lieve variazione temporanea sul peso corporeo rilevato.',
      affectedAreas: ['peso'],
    });
  }

  if (preTest.hydrationStatus === 'low' || preTest.hydrationStatus === 'high') {
    warnings.push({
      id: 'abnormal_hydration',
      title:
        preTest.hydrationStatus === 'low'
          ? 'Idratazione percepita insufficiente'
          : 'Idratazione percepita elevata',
      detail:
        'Uno stato di idratazione non abituale può influenzare peso corporeo, volumi e comprimibilità dei tessuti in plicometria.',
      affectedAreas: ['peso', 'plicometria', 'circonferenze'],
    });
  }

  if (preTest.intensePreTestActivity === true) {
    warnings.push({
      id: 'intense_pre_activity',
      title: 'Attività fisica intensa subito prima',
      detail:
        'Iperemia muscolare, sudorazione e spostamento acuto dei fluidi possono interferire con peso, circonferenze e pliche.',
      affectedAreas: ['peso', 'plicometria', 'circonferenze'],
    });
  }

  if (preTest.recentHeatOrSauna === true) {
    warnings.push({
      id: 'recent_heat',
      title: 'Sauna o forte esposizione al calore',
      detail:
        'Vasodilatazione cutanea, sudorazione e variazione acuta dei fluidi possono ridurre la ripetibilità di peso e plicometrie.',
      affectedAreas: ['peso', 'plicometria'],
    });
  }

  if (preTest.trainingLast24h === true) {
    warnings.push({
      id: 'training_24h',
      title: 'Allenamento nelle precedenti 24h',
      detail:
        'Oscillazioni di glicogeno e ritenzione idrica post-allenamento possono produrre variazioni fisiologiche temporanee.',
      affectedAreas: ['peso', 'circonferenze'],
    });
  }

  if (previousMeasurement) {
    const prevTime = previousMeasurement.preTest?.assessmentTime ?? '';
    const diffHours =
      prevTime && preTest.assessmentTime
        ? getClockDiffHours(prevTime, preTest.assessmentTime)
        : null;
    if (diffHours !== null && diffHours >= TIME_SHIFT_WARNING_HOURS) {
      warnings.push({
        id: 'time_shift_vs_previous',
        title: `Orario diverso dalla precedente (${prevTime} → ${preTest.assessmentTime})`,
        detail: `Scostamento di ${formatHoursCompact(diffHours)} rispetto alla valutazione precedente: tenere conto delle naturali oscillazioni circadiane di peso e vita.`,
        affectedAreas: ['confronto', 'peso', 'circonferenze'],
      });
    }

    if (
      previousMeasurement.waistProtocol &&
      previousMeasurement.waistProtocol !== waistProtocol
    ) {
      warnings.push({
        id: 'waist_protocol_changed',
        title: `Cambio protocollo vita (${previousMeasurement.waistProtocol} → ${waistProtocol})`,
        detail:
          'Il punto anatomico di rilevazione della circonferenza vita è diverso dalla valutazione precedente: i valori di vita, WHtR e WHR non sono direttamente sovrapponibili.',
        affectedAreas: ['confronto', 'circonferenze'],
      });
    }
  }

  let status: ProtocolQualityStatus = 'standardized';
  let statusLabel = 'Condizioni Standardizzate';
  let shortLabel = 'Standardizzata';

  if (warnings.length > 0) {
    status = 'interference';
    statusLabel = 'Possibili Fattori di Interferenza';
    shortLabel = 'Interferenze';
  } else if (mode === 'flexible' || preTest.hydrationStatus === 'unknown') {
    status = 'non_standardized';
    statusLabel = 'Condizioni Non Standardizzate';
    shortLabel = mode === 'flexible' ? 'Flessibile' : 'Non standardizzata';
  }

  return {
    status,
    statusLabel,
    shortLabel,
    warnings,
  };
}

export type PreTestRequirementId =
  | 'date_time'
  | 'fasting'
  | 'hydration'
  | 'bladder_emptied'
  | 'recent_large_fluids'
  | 'training_24h'
  | 'recent_heat_sauna'
  | 'intense_pre_activity';

export type PreTestRequirementStatus = 'compliant' | 'missing' | 'non_compliant';

export interface PreTestRequirementCheck {
  id: PreTestRequirementId;
  label: string;
  expectedLabel: string;
  status: PreTestRequirementStatus;
}

export interface PreTestStrictComplianceResult {
  allPreTestCompliant: boolean;
  compliantCount: number;
  totalCount: number;
  missingCount: number;
  nonCompliantCount: number;
  checks: Record<PreTestRequirementId, PreTestRequirementCheck>;
  orderedChecks: PreTestRequirementCheck[];
}

/**
 * Evaluates strict 100% methodological compliance across every mandatory requirement
 * of the Questionario Pre-Test. No requirement may be missing or non-compliant.
 */
export function evaluatePreTestStrictCompliance(params: {
  date: string;
  todayIso: string;
  assessmentTime: string;
  lastMealTime: string;
  hydrationStatus: HydrationStatus | null;
  bladderEmptied: boolean | null;
  recentLargeFluids: boolean | null;
  trainingLast24h: boolean | null;
  recentHeatOrSauna: boolean | null;
  intensePreTestActivity: boolean | null;
}): PreTestStrictComplianceResult {
  const {
    date,
    todayIso,
    assessmentTime,
    lastMealTime,
    hydrationStatus,
    bladderEmptied,
    recentLargeFluids,
    trainingLast24h,
    recentHeatOrSauna,
    intensePreTestActivity,
  } = params;

  const isDateValid = Boolean(date) && /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= todayIso;
  const isTimeValid = isValidHHMM(assessmentTime);
  const dateTimeStatus: PreTestRequirementStatus =
    isDateValid && isTimeValid
      ? 'compliant'
      : Boolean(date) && date > todayIso
      ? 'non_compliant'
      : 'missing';

  const hoursSinceLastMeal = calculateHoursSinceLastMeal(assessmentTime, lastMealTime);
  const fastingStatus: PreTestRequirementStatus = !isValidHHMM(lastMealTime)
    ? 'missing'
    : hoursSinceLastMeal !== null && hoursSinceLastMeal >= FASTING_THRESHOLD_HOURS
    ? 'compliant'
    : 'non_compliant';

  const hydrationCheckStatus: PreTestRequirementStatus =
    hydrationStatus === null
      ? 'missing'
      : hydrationStatus === 'normal'
      ? 'compliant'
      : 'non_compliant';

  const evalBoolCheck = (
    value: boolean | null,
    acceptableValue: boolean
  ): PreTestRequirementStatus => {
    if (value === null) return 'missing';
    return value === acceptableValue ? 'compliant' : 'non_compliant';
  };

  const orderedChecks: PreTestRequirementCheck[] = [
    {
      id: 'date_time',
      label: 'Data e orario valutazione',
      expectedLabel: 'Data ≤ oggi e orario valido',
      status: dateTimeStatus,
    },
    {
      id: 'fasting',
      label: 'Digiuno pre-test',
      expectedLabel: `≥ ${FASTING_THRESHOLD_HOURS} h dall’ultimo pasto`,
      status: fastingStatus,
    },
    {
      id: 'hydration',
      label: 'Stato di idratazione percepito',
      expectedLabel: 'Normale',
      status: hydrationCheckStatus,
    },
    {
      id: 'bladder_emptied',
      label: 'Vescica svuotata prima della pesata',
      expectedLabel: 'Sì',
      status: evalBoolCheck(bladderEmptied, true),
    },
    {
      id: 'recent_large_fluids',
      label: 'Assunzione recente di liquidi abbondanti',
      expectedLabel: 'No',
      status: evalBoolCheck(recentLargeFluids, false),
    },
    {
      id: 'training_24h',
      label: 'Allenamento nelle precedenti 24 ore',
      expectedLabel: 'No',
      status: evalBoolCheck(trainingLast24h, false),
    },
    {
      id: 'recent_heat_sauna',
      label: 'Sauna o forte esposizione al calore',
      expectedLabel: 'No',
      status: evalBoolCheck(recentHeatOrSauna, false),
    },
    {
      id: 'intense_pre_activity',
      label: 'Attività fisica intensa subito prima',
      expectedLabel: 'No',
      status: evalBoolCheck(intensePreTestActivity, false),
    },
  ];

  const checks = orderedChecks.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<PreTestRequirementId, PreTestRequirementCheck>
  );

  const compliantCount = orderedChecks.filter((c) => c.status === 'compliant').length;
  const missingCount = orderedChecks.filter((c) => c.status === 'missing').length;
  const nonCompliantCount = orderedChecks.filter((c) => c.status === 'non_compliant').length;
  const totalCount = orderedChecks.length;

  return {
    allPreTestCompliant: compliantCount === totalCount,
    compliantCount,
    totalCount,
    missingCount,
    nonCompliantCount,
    checks,
    orderedChecks,
  };
}

export function getProtocolStatusTextClass(status: ProtocolQualityStatus): string {
  if (status === 'standardized') {
    return 'text-emerald-800 dark:text-[#10B981]';
  }
  if (status === 'interference') {
    return 'text-amber-800 dark:text-[#F59E0B]';
  }
  return 'text-slate-600 dark:text-[#8E8E93]';
}

export function getHydrationLabel(status: HydrationStatus): string {
  const found = HYDRATION_OPTIONS.find((o) => o.id === status);
  return found ? found.label : 'Non noto';
}

export interface MeasurementComparisonResult {
  daysBetween: number;
  deltas: {
    weightKg: number | null;
    waistCm: number | null;
    hipCm: number | null;
    sum8Isak: number | null;
    fmPercent: number | null;
    ffmKg: number | null;
    bmi: number | null;
  };
  compatibilityWarnings: string[];
  guidanceNote: string | null;
}

function diffOrNull(a: number | null | undefined, b: number | null | undefined): number | null {
  if (typeof a !== 'number' || typeof b !== 'number') return null;
  return Number((b - a).toFixed(1));
}

/**
 * Compares two measurement records (baseRecord -> targetRecord) without ever blocking
 * numeric deltas, while surfacing neutral methodological alerts when pre-test context differs.
 */
export function compareMeasurements(
  baseRecord: MeasurementRecord,
  targetRecord: MeasurementRecord
): MeasurementComparisonResult {
  const d1 = new Date(`${baseRecord.date}T00:00:00`).getTime();
  const d2 = new Date(`${targetRecord.date}T00:00:00`).getTime();
  const daysBetween =
    Number.isFinite(d1) && Number.isFinite(d2)
      ? Math.round((d2 - d1) / (1000 * 60 * 60 * 24))
      : 0;

  const deltas = {
    weightKg: diffOrNull(baseRecord.weightKg, targetRecord.weightKg),
    waistCm: diffOrNull(baseRecord.waistCm, targetRecord.waistCm),
    hipCm: diffOrNull(baseRecord.hipCm, targetRecord.hipCm),
    sum8Isak: diffOrNull(baseRecord.calculated.sum8Isak, targetRecord.calculated.sum8Isak),
    fmPercent: diffOrNull(baseRecord.calculated.fmPercent, targetRecord.calculated.fmPercent),
    ffmKg: diffOrNull(baseRecord.calculated.ffmKg, targetRecord.calculated.ffmKg),
    bmi: diffOrNull(baseRecord.calculated.bmi.value, targetRecord.calculated.bmi.value),
  };

  const compatibilityWarnings: string[] = [];

  // 1. Waist protocol mismatch
  if (
    baseRecord.waistProtocol &&
    targetRecord.waistProtocol &&
    baseRecord.waistProtocol !== targetRecord.waistProtocol
  ) {
    compatibilityWarnings.push(
      `Protocollo circonferenza vita diverso (${baseRecord.waistProtocol} vs ${targetRecord.waistProtocol}): i punti anatomici non coincidono.`
    );
  }

  // 2. Time-of-day shift
  const timeA = baseRecord.preTest?.assessmentTime ?? '';
  const timeB = targetRecord.preTest?.assessmentTime ?? '';
  const clockDiff = timeA && timeB ? getClockDiffHours(timeA, timeB) : null;
  if (clockDiff !== null && clockDiff >= TIME_SHIFT_WARNING_HOURS) {
    compatibilityWarnings.push(
      `Orario di rilevazione diverso (${timeA} vs ${timeB}, scostamento di ${formatHoursCompact(clockDiff)}).`
    );
  }

  // 3. Standardization mode mismatch
  if (
    baseRecord.standardizationMode &&
    targetRecord.standardizationMode &&
    baseRecord.standardizationMode !== targetRecord.standardizationMode
  ) {
    compatibilityWarnings.push(
      `Modalità di standardizzazione diversa (${STANDARDIZATION_MODE_META[baseRecord.standardizationMode].label} vs ${STANDARDIZATION_MODE_META[targetRecord.standardizationMode].label}).`
    );
  }

  // 4. Fasting state mismatch (<8h vs >=8h)
  const mealA = baseRecord.preTest?.hoursSinceLastMeal ?? null;
  const mealB = targetRecord.preTest?.hoursSinceLastMeal ?? null;
  const recentA = mealA !== null && mealA < FASTING_THRESHOLD_HOURS;
  const recentB = mealB !== null && mealB < FASTING_THRESHOLD_HOURS;
  if (recentA !== recentB) {
    compatibilityWarnings.push(
      'Condizione di digiuno diversa tra le due valutazioni (pasto entro 8 ore in una delle due sedute).'
    );
  } else if (recentA && recentB) {
    compatibilityWarnings.push(
      'Entrambe le valutazioni sono state eseguite a meno di 8 ore dall’ultimo pasto.'
    );
  }

  // 5. Interference flags on either record (hydration, intense activity, sauna, fluids, bladder, training 24h)
  const describeInterferences = (rec: MeasurementRecord): string[] => {
    const pt = rec.preTest;
    if (!pt) return [];
    const list: string[] = [];
    if (pt.recentLargeFluids === true) list.push('liquidi abbondanti');
    if (pt.bladderEmptied === false) list.push('vescica non svuotata');
    if (pt.hydrationStatus === 'low') list.push('idratazione insufficiente');
    if (pt.hydrationStatus === 'high') list.push('idratazione elevata');
    if (pt.intensePreTestActivity === true) list.push('attività intensa pre-test');
    if (pt.recentHeatOrSauna === true) list.push('sauna/calore');
    if (pt.trainingLast24h === true) list.push('allenamento <24h');
    return list;
  };

  const intA = describeInterferences(baseRecord);
  const intB = describeInterferences(targetRecord);
  if (intA.length > 0 || intB.length > 0) {
    const uniqueFactors = Array.from(new Set([...intA, ...intB]));
    compatibilityWarnings.push(
      `Fattori pre-test registrati in almeno una valutazione: ${uniqueFactors.join(', ')}.`
    );
  }

  // 6. Optional female menstrual/hormonal phase context (purely informational)
  if (baseRecord.sex === 'F' && targetRecord.sex === 'F') {
    const phaseA = baseRecord.preTest?.menstrualHormonalPhase;
    const phaseB = targetRecord.preTest?.menstrualHormonalPhase;
    const hasA = Boolean(phaseA && phaseA !== 'unspecified');
    const hasB = Boolean(phaseB && phaseB !== 'unspecified');
    if (hasA && hasB && phaseA !== phaseB) {
      compatibilityWarnings.push(
        `Fase ciclo / contesto ormonale diverso (${getMenstrualHormonalPhaseLabel(
          phaseA
        )} vs ${getMenstrualHormonalPhaseLabel(
          phaseB
        )}): tenere conto di possibili oscillazioni fisiologiche di peso e circonferenze.`
      );
    } else if (phaseA === 'luteal_premenstrual' || phaseB === 'luteal_premenstrual') {
      compatibilityWarnings.push(
        'Almeno una valutazione è stata eseguita in fase luteale o pre-mestruale: possibile lieve ritenzione idrica transitoria su peso e circonferenze.'
      );
    }
  }

  // 7. Legacy record without pre-test metadata
  const hasContextA = Boolean(baseRecord.preTest || baseRecord.standardizationMode);
  const hasContextB = Boolean(targetRecord.preTest || targetRecord.standardizationMode);
  if (hasContextA !== hasContextB) {
    compatibilityWarnings.push(
      'Una delle due rilevazioni precede l’introduzione del protocollo pre-test: condizioni non completamente verificabili.'
    );
  }

  const guidanceNote =
    compatibilityWarnings.length > 0
      ? 'Il confronto numerico resta attivo: valuta le differenze distinguendo tra variabilità biologica legata alle condizioni pre-test e reale variazione della composizione corporea.'
      : null;

  return {
    daysBetween,
    deltas,
    compatibilityWarnings,
    guidanceNote,
  };
}

/**
 * Sanitizes optional protocol fields when loading from localStorage or JSON backups,
 * preserving full backward compatibility with legacy MeasurementRecord entries.
 */
export function sanitizeMeasurementProtocolFields(raw: Partial<MeasurementRecord>): Pick<
  MeasurementRecord,
  'standardizationMode' | 'waistProtocol' | 'preTest' | 'protocolEvaluation'
> {
  const standardizationMode: StandardizationMode | undefined =
    raw.standardizationMode === 'standardized' || raw.standardizationMode === 'flexible'
      ? raw.standardizationMode
      : undefined;

  const waistProtocol: WaistProtocol | undefined =
    raw.waistProtocol === 'WHO' || raw.waistProtocol === 'NIH'
      ? raw.waistProtocol
      : undefined;

  let preTest: MeasurementPreTestData | undefined;
  if (raw.preTest && typeof raw.preTest === 'object') {
    const pt = raw.preTest as Partial<MeasurementPreTestData>;
    const assessmentTime =
      typeof pt.assessmentTime === 'string' && isValidHHMM(pt.assessmentTime)
        ? pt.assessmentTime
        : '';
    const lastMealTime =
      typeof pt.lastMealTime === 'string' && isValidHHMM(pt.lastMealTime)
        ? pt.lastMealTime
        : '';
    const hoursSinceLastMeal =
      typeof pt.hoursSinceLastMeal === 'number' && Number.isFinite(pt.hoursSinceLastMeal)
        ? Number(Math.max(0, pt.hoursSinceLastMeal).toFixed(1))
        : calculateHoursSinceLastMeal(assessmentTime, lastMealTime);

    const hydrationStatus: HydrationStatus =
      pt.hydrationStatus === 'normal' ||
      pt.hydrationStatus === 'low' ||
      pt.hydrationStatus === 'high' ||
      pt.hydrationStatus === 'unknown'
        ? pt.hydrationStatus
        : 'unknown';

    preTest = {
      assessmentTime,
      lastMealTime,
      hoursSinceLastMeal,
      recentLargeFluids:
        typeof pt.recentLargeFluids === 'boolean' ? pt.recentLargeFluids : null,
      hydrationStatus,
      bladderEmptied: typeof pt.bladderEmptied === 'boolean' ? pt.bladderEmptied : null,
      trainingLast24h: typeof pt.trainingLast24h === 'boolean' ? pt.trainingLast24h : null,
      recentHeatOrSauna:
        typeof pt.recentHeatOrSauna === 'boolean' ? pt.recentHeatOrSauna : null,
      intensePreTestActivity:
        typeof pt.intensePreTestActivity === 'boolean' ? pt.intensePreTestActivity : null,
      ...(pt.menstrualHormonalPhase &&
      VALID_MENSTRUAL_PHASES.has(pt.menstrualHormonalPhase)
        ? { menstrualHormonalPhase: pt.menstrualHormonalPhase }
        : {}),
      ...(typeof pt.strictlyCompliant === 'boolean'
        ? { strictlyCompliant: pt.strictlyCompliant }
        : {}),
      notes: typeof pt.notes === 'string' ? pt.notes : '',
    };
  }

  let protocolEvaluation: ProtocolEvaluation | undefined;
  if (raw.protocolEvaluation && typeof raw.protocolEvaluation === 'object') {
    const pe = raw.protocolEvaluation as Partial<ProtocolEvaluation>;
    if (
      pe.status === 'standardized' ||
      pe.status === 'non_standardized' ||
      pe.status === 'interference'
    ) {
      const validWarnings: ProtocolWarning[] = Array.isArray(pe.warnings)
        ? pe.warnings.filter(
            (w): w is ProtocolWarning =>
              Boolean(w) &&
              typeof w.id === 'string' &&
              typeof w.title === 'string' &&
              typeof w.detail === 'string'
          )
        : [];
      protocolEvaluation = {
        status: pe.status,
        statusLabel:
          typeof pe.statusLabel === 'string' && pe.statusLabel
            ? pe.statusLabel
            : pe.status === 'standardized'
            ? 'Condizioni Standardizzate'
            : pe.status === 'interference'
            ? 'Possibili Fattori di Interferenza'
            : 'Condizioni Non Standardizzate',
        shortLabel:
          typeof pe.shortLabel === 'string' && pe.shortLabel
            ? pe.shortLabel
            : pe.status === 'standardized'
            ? 'Standardizzata'
            : pe.status === 'interference'
            ? 'Interferenze'
            : 'Flessibile',
        warnings: validWarnings,
      };
    }
  } else if (standardizationMode && waistProtocol && preTest) {
    protocolEvaluation = evaluateAnthropometryProtocol({
      mode: standardizationMode,
      waistProtocol,
      preTest,
    });
  }

  return {
    ...(standardizationMode ? { standardizationMode } : {}),
    ...(waistProtocol ? { waistProtocol } : {}),
    ...(preTest ? { preTest } : {}),
    ...(protocolEvaluation ? { protocolEvaluation } : {}),
  };
}
