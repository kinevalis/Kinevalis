import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Check, ClipboardCheck, Lock, Plus, RotateCcw, Save } from 'lucide-react';
import { CustomDatePicker } from './CustomDatePicker';
import { AccordionCard } from './ui/AccordionCard';
import {
  blockInvalidNumericKeyDown,
  HEIGHT_MAX_ERROR,
  MAX_BODY_WEIGHT_KG,
  MAX_HEIGHT_CM,
  sanitizeDecimalInput,
  sanitizeIntegerInput,
  WEIGHT_MAX_ERROR,
} from '../utils/numericInput';
import { resolveClientAge, resolveClientHeightCm } from '../utils/birthDate';
import { hasValidWeight, isClientWeightMeasurement } from '../utils/clientWeight';
import type {
  CalculatedMetrics,
  MeasurementFormState,
  MeasurementPreTestData,
  MeasurementRecord,
  MenstrualHormonalPhase,
  ProfileDefaults,
  Sex,
  SkinfoldInputs,
  StandardizationMode,
  WaistProtocol,
} from '../types/anthropometry';
import {
  calculateHoursSinceLastMeal,
  createDefaultPreTest,
  evaluateAnthropometryProtocol,
  formatHoursCompact,
  getCurrentTimeHHMM,
  getDefaultWaistProtocolForClient,
  getPreviousMeasurementForContext,
  getProtocolStatusTextClass,
  PROTOCOL_GUIDE_SECTIONS,
  STANDARDIZATION_MODE_META,
  WAIST_PROTOCOL_META,
  type ProtocolGuideArea,
} from '../utils/anthropometryProtocol';
import {
  calculateMetrics,
  formatItalianDate,
  getBadgeClasses,
  getTodayIsoDate,
  parseNumericInput,
  parseSkinfoldInputs,
} from '../utils/calculations';

interface ConfirmedPreTestSession {
  nonce: number;
  date: string;
  preTest: MeasurementPreTestData;
}

interface NewMeasurementTabProps {
  clientId: string;
  birthDate?: string;
  todayIso?: string;
  defaults: ProfileDefaults;
  measurements: MeasurementRecord[];
  editingRecord: MeasurementRecord | null;
  confirmedPreTest?: ConfirmedPreTestSession | null;
  onSaveMeasurement: (record: MeasurementRecord) => void;
  onUpdateMeasurement: (record: MeasurementRecord) => void;
  onCancelEdit: () => void;
  onUpdateDefaults: (defaults: ProfileDefaults) => void;
  onGoToHistory: () => void;
  onRequestNewEvaluation?: (preferredDate?: string) => void;
}

const EMPTY_SKINFOLDS: SkinfoldInputs = {
  tricipite: '',
  bicipite: '',
  sottoscapolare: '',
  crestaIliaca: '',
  spinaleIliaca: '',
  addome: '',
  cosciaAnteriore: '',
  polpaccioMediale: '',
  petto: '',
};

interface SkinfoldFieldMeta {
  key: keyof SkinfoldInputs;
  label: string;
  jp3For?: Sex[];
  isIsak: boolean;
}

const SKINFOLD_FIELDS: SkinfoldFieldMeta[] = [
  { key: 'tricipite', label: 'Tricipite', jp3For: ['F'], isIsak: true },
  { key: 'bicipite', label: 'Bicipite', isIsak: true },
  { key: 'sottoscapolare', label: 'Sottoscapolare', isIsak: true },
  { key: 'crestaIliaca', label: 'Cresta Iliaca', isIsak: true },
  { key: 'spinaleIliaca', label: 'Spinale Iliaca', jp3For: ['F'], isIsak: true },
  { key: 'addome', label: 'Addome', jp3For: ['M'], isIsak: true },
  { key: 'cosciaAnteriore', label: 'Coscia anteriore', jp3For: ['M', 'F'], isIsak: true },
  { key: 'polpaccioMediale', label: 'Polpaccio mediale', isIsak: true },
  { key: 'petto', label: 'Petto (JP3 Uomo)', jp3For: ['M'], isIsak: false },
];

function numToStr(val: number | null | undefined): string {
  return typeof val === 'number' && Number.isFinite(val) ? String(val) : '';
}

function buildFormFromDefaults(params: {
  sex: Sex;
  ageStr: string;
  heightStr: string;
  weightStr: string;
  defaultWaistProtocol: WaistProtocol;
}): MeasurementFormState {
  return {
    date: getTodayIsoDate(),
    sex: params.sex,
    age: params.ageStr,
    weightKg: params.weightStr,
    heightCm: params.heightStr,
    waistCm: '',
    hipCm: '',
    skinfolds: { ...EMPTY_SKINFOLDS },
    standardizationMode: 'standardized',
    waistProtocol: params.defaultWaistProtocol,
    preTest: createDefaultPreTest(getCurrentTimeHHMM()),
  };
}

function buildFormFromRecord(
  record: MeasurementRecord,
  fallbackWaistProtocol: WaistProtocol
): MeasurementFormState {
  const basePreTest = record.preTest
    ? {
        ...record.preTest,
        menstrualHormonalPhase: record.preTest.menstrualHormonalPhase ?? 'unspecified',
        hoursSinceLastMeal:
          record.preTest.hoursSinceLastMeal !== null
            ? record.preTest.hoursSinceLastMeal
            : calculateHoursSinceLastMeal(
                record.preTest.assessmentTime,
                record.preTest.lastMealTime
              ),
      }
    : createDefaultPreTest('');

  return {
    date: record.date,
    sex: record.sex,
    age: numToStr(record.age),
    weightKg: numToStr(record.weightKg),
    heightCm: numToStr(record.heightCm),
    waistCm: numToStr(record.waistCm),
    hipCm: numToStr(record.hipCm),
    skinfolds: {
      tricipite: numToStr(record.skinfolds.tricipite),
      bicipite: numToStr(record.skinfolds.bicipite),
      sottoscapolare: numToStr(record.skinfolds.sottoscapolare),
      crestaIliaca: numToStr(record.skinfolds.crestaIliaca),
      spinaleIliaca: numToStr(record.skinfolds.spinaleIliaca),
      addome: numToStr(record.skinfolds.addome),
      cosciaAnteriore: numToStr(record.skinfolds.cosciaAnteriore),
      polpaccioMediale: numToStr(record.skinfolds.polpaccioMediale),
      petto: numToStr(record.skinfolds.petto),
    },
    standardizationMode: record.standardizationMode ?? 'standardized',
    waistProtocol: record.waistProtocol ?? fallbackWaistProtocol,
    preTest: basePreTest,
  };
}


function NumericField({
  id,
  label,
  unit,
  value,
  onChange,
  placeholder,
  highlightTag,
  metaTag,
  helperNote,
  integerOnly = false,
  disabled = false,
  max,
  step,
}: {
  id: string;
  label: string;
  unit: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  highlightTag?: string;
  metaTag?: string;
  helperNote?: string;
  integerOnly?: boolean;
  disabled?: boolean;
  max?: number;
  step?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-1.5">
        <label
          htmlFor={id}
          className="text-[12px] font-medium text-[#6E6E73] dark:text-[#8E8E93] truncate"
        >
          {label}
        </label>
        {highlightTag ? (
          <span className="text-[10px] font-semibold uppercase tracking-wide text-[#2563EB] dark:text-[#3B82F6] shrink-0">
            {highlightTag}
          </span>
        ) : metaTag ? (
          <span className="text-[10px] font-medium text-[#6E6E73] dark:text-[#8E8E93] shrink-0">
            {metaTag}
          </span>
        ) : null}
      </div>
      <div className="relative flex items-center">
        <input
          id={id}
          type={max !== undefined ? 'number' : 'text'}
          min={max !== undefined ? 0 : undefined}
          max={max}
          step={step}
          inputMode={integerOnly ? 'numeric' : 'decimal'}
          autoComplete="off"
          value={value}
          disabled={disabled}
          readOnly={disabled}
          onKeyDown={(e) => {
            if (disabled) return;
            blockInvalidNumericKeyDown(e, !integerOnly);
          }}
          onChange={(e) => {
            if (disabled) return;
            onChange(
              integerOnly
                ? sanitizeIntegerInput(e.target.value)
                : sanitizeDecimalInput(e.target.value)
            );
          }}
          placeholder={placeholder ?? (disabled ? '—' : '0.0')}
          className={`w-full h-10 rounded-[10px] px-3 pr-10 text-[15px] font-medium tabular-nums transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
            disabled
              ? 'bg-[#F5F5F7] dark:bg-[#161618] border border-[#E5E5EA] dark:border-[#222225] text-[#111113]/80 dark:text-[#FFFFFF]/85 placeholder:text-[#6E6E73]/65 dark:placeholder:text-[#8E8E93]/60 cursor-not-allowed select-text'
              : 'bg-[#F2F2F7] dark:bg-[#1C1C1E] border border-transparent text-[#111113] dark:text-[#FFFFFF] placeholder:text-[#6E6E73]/50 dark:placeholder:text-[#8E8E93]/45 focus:outline-none focus:bg-white dark:focus:bg-[#111113] focus:border-[#2563EB] dark:focus:border-[#3B82F6]'
          }`}
        />
        <span className="pointer-events-none absolute right-2.5 text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">
          {unit}
        </span>
      </div>
      {helperNote && (
        <span className="text-[10px] leading-snug text-[#6E6E73] dark:text-[#8E8E93]">
          {helperNote}
        </span>
      )}
    </div>
  );
}

function AnthropometricIndicesGrid({
  metrics,
  sex,
}: {
  metrics: CalculatedMetrics;
  sex: Sex;
}) {
  return (
    <div>
      <div className="px-4 py-2 border-b border-[#E5E5EA] dark:border-[#222225] flex items-center justify-between text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">
        <span>Calcolo live dai dati base</span>
        <span>Soglie {sex === 'M' ? 'Uomo' : 'Donna'}</span>
      </div>

      <div className="grid grid-cols-2">
        {/* BMI */}
        <div className="p-3.5 sm:p-4 border-r border-b border-[#E5E5EA] dark:border-[#222225] flex flex-col justify-between gap-1.5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">BMI</span>
            <span className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93] tabular-nums">
              kg/m²
            </span>
          </div>
          <div className="text-[22px] font-semibold tabular-nums tracking-tight leading-none text-[#111113] dark:text-[#FFFFFF]">
            {metrics.bmi.value !== null ? metrics.bmi.value.toFixed(1) : '—'}
          </div>
          <div className={`text-[11px] font-medium truncate ${getBadgeClasses(metrics.bmi.severity)}`}>
            {metrics.bmi.label}
          </div>
        </div>

        {/* Rischio Circonferenza Addominale */}
        <div className="p-3.5 sm:p-4 border-b border-[#E5E5EA] dark:border-[#222225] flex flex-col justify-between gap-1.5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93] truncate">
              Rischio addom.
            </span>
            <span className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93] tabular-nums">cm</span>
          </div>
          <div className="text-[22px] font-semibold tabular-nums tracking-tight leading-none text-[#111113] dark:text-[#FFFFFF]">
            {metrics.waistRisk.value !== null ? metrics.waistRisk.value.toFixed(1) : '—'}
          </div>
          <div
            className={`text-[11px] font-medium truncate ${getBadgeClasses(
              metrics.waistRisk.severity
            )}`}
          >
            {metrics.waistRisk.label}
          </div>
        </div>

        {/* WHtR */}
        <div className="p-3.5 sm:p-4 border-r border-[#E5E5EA] dark:border-[#222225] flex flex-col justify-between gap-1.5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">WHtR</span>
            <span className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">Vita / Alt.</span>
          </div>
          <div className="text-[22px] font-semibold tabular-nums tracking-tight leading-none text-[#111113] dark:text-[#FFFFFF]">
            {metrics.whtr.value !== null ? metrics.whtr.value.toFixed(2) : '—'}
          </div>
          <div className={`text-[11px] font-medium truncate ${getBadgeClasses(metrics.whtr.severity)}`}>
            {metrics.whtr.label}
          </div>
        </div>

        {/* WHR */}
        <div className="p-3.5 sm:p-4 flex flex-col justify-between gap-1.5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">WHR</span>
            <span className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">Vita / Fian.</span>
          </div>
          <div className="text-[22px] font-semibold tabular-nums tracking-tight leading-none text-[#111113] dark:text-[#FFFFFF]">
            {metrics.whr.value !== null ? metrics.whr.value.toFixed(2) : '—'}
          </div>
          <div className={`text-[11px] font-medium truncate ${getBadgeClasses(metrics.whr.severity)}`}>
            {metrics.whr.label}
          </div>
        </div>
      </div>
    </div>
  );
}

function BodyCompositionGrid({
  metrics,
  sex,
}: {
  metrics: CalculatedMetrics;
  sex: Sex;
}) {
  const jp3FormulaHint =
    sex === 'M'
      ? 'Petto + Addome + Coscia ant. + Età'
      : 'Tricipite + Spinale Iliaca + Coscia ant. + Età';

  return (
    <div>
      {/* Top Pair: Σ8SKF & FM% */}
      <div className="grid grid-cols-2 border-b border-[#E5E5EA] dark:border-[#222225]">
        <div className="p-3.5 sm:p-4 border-r border-[#E5E5EA] dark:border-[#222225]">
          <div className="text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">
            Somma 8 pliche
          </div>
          <div className="mt-1.5 flex items-baseline gap-1">
            <span className="text-[22px] font-semibold tabular-nums tracking-tight leading-none text-[#111113] dark:text-[#FFFFFF]">
              {metrics.sum8Isak !== null ? metrics.sum8Isak.toFixed(1) : '—'}
            </span>
            <span className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">mm</span>
          </div>
          <div className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93] mt-1">
            Σ8SKF ({metrics.filledIsakCount}/8 ISAK)
          </div>
        </div>

        <div className="p-3.5 sm:p-4">
          <div className="text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">
            Massa grassa
          </div>
          <div className="mt-1.5 flex items-baseline gap-1">
            <span className="text-[22px] font-semibold tabular-nums tracking-tight leading-none text-[#2563EB] dark:text-[#3B82F6]">
              {metrics.fmPercent !== null ? metrics.fmPercent.toFixed(1) : '—'}
            </span>
            <span className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">%</span>
          </div>
          <div className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93] mt-1">
            JP3 + Siri
          </div>
        </div>
      </div>

      {/* Bottom Trio: FM kg, FFM kg, BMR */}
      <div className="grid grid-cols-3 divide-x divide-[#E5E5EA] dark:divide-[#222225]">
        <div className="px-3.5 py-3">
          <div className="text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">FM</div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-[16px] font-semibold tabular-nums text-[#111113] dark:text-[#FFFFFF]">
              {metrics.fmKg !== null ? metrics.fmKg.toFixed(1) : '—'}
            </span>
            <span className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">kg</span>
          </div>
        </div>

        <div className="px-3.5 py-3">
          <div className="text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">FFM</div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-[16px] font-semibold tabular-nums text-[#111113] dark:text-[#FFFFFF]">
              {metrics.ffmKg !== null ? metrics.ffmKg.toFixed(1) : '—'}
            </span>
            <span className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">kg</span>
          </div>
        </div>

        <div className="px-3.5 py-3">
          <div className="text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">BMR</div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-[16px] font-semibold tabular-nums text-[#111113] dark:text-[#FFFFFF]">
              {metrics.bmrKcal !== null ? metrics.bmrKcal : '—'}
            </span>
            <span className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">kcal</span>
          </div>
        </div>
      </div>

      <div className="px-4 py-2.5 border-t border-[#E5E5EA] dark:border-[#222225] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">
        <span>
          JP3 ({sex === 'M' ? 'Uomo' : 'Donna'}): {jp3FormulaHint}
        </span>
        {metrics.bodyDensity !== null && (
          <span className="tabular-nums text-[#111113] dark:text-[#FFFFFF]">
            DB {metrics.bodyDensity.toFixed(4)} g/cm³
          </span>
        )}
      </div>
    </div>
  );
}

export function NewMeasurementTab({
  clientId,
  birthDate,
  todayIso,
  defaults,
  measurements,
  editingRecord,
  confirmedPreTest,
  onSaveMeasurement,
  onCancelEdit,
  onUpdateDefaults,
  onGoToHistory,
  onRequestNewEvaluation,
}: NewMeasurementTabProps) {
  const inheritedWaistProtocol = useMemo(
    () => getDefaultWaistProtocolForClient(measurements),
    [measurements]
  );

  // Centralized live anagrafica values (Age auto-updates from birthDate; Height from anagrafica)
  const liveAgeNum = useMemo(
    () => resolveClientAge({ birthDate, defaults, measurements }),
    [birthDate, defaults, measurements, todayIso]
  );
  const liveHeightNum = useMemo(
    () => resolveClientHeightCm({ defaults, measurements }),
    [defaults, measurements]
  );

  // Latest valid weight record (chronologically newest record with positive numeric weight)
  const latestValidWeightRecord = useMemo(() => {
    const sorted = [...measurements].sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.createdAt.localeCompare(a.createdAt);
    });
    return sorted.find(hasValidWeight) ?? null;
  }, [measurements]);

  const latestClientWeightRecord = useMemo(() => {
    return latestValidWeightRecord && isClientWeightMeasurement(latestValidWeightRecord)
      ? latestValidWeightRecord
      : null;
  }, [latestValidWeightRecord]);

  const liveAgeStr = liveAgeNum !== null ? String(liveAgeNum) : '';
  const liveHeightStr = liveHeightNum !== null ? String(liveHeightNum) : '';
  const liveWeightStr =
    latestValidWeightRecord !== null ? latestValidWeightRecord.weightKg.toFixed(1) : '';

  const [lockedRecord, setLockedRecord] = useState<MeasurementRecord | null>(
    () => editingRecord
  );
  const [form, setForm] = useState<MeasurementFormState>(() => {
    if (editingRecord) {
      return buildFormFromRecord(editingRecord, inheritedWaistProtocol);
    }
    const base = buildFormFromDefaults({
      sex: defaults.sex,
      ageStr: liveAgeStr,
      heightStr: liveHeightStr,
      weightStr: liveWeightStr,
      defaultWaistProtocol: inheritedWaistProtocol,
    });
    if (confirmedPreTest) {
      return {
        ...base,
        date: confirmedPreTest.date,
        preTest: confirmedPreTest.preTest,
      };
    }
    return base;
  });
  const [guideArea, setGuideArea] = useState<ProtocolGuideArea>('peso');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  useEffect(() => {
    setErrorMsg(null);
    setSavedMessage(null);
    if (editingRecord) {
      setLockedRecord(editingRecord);
      setForm(buildFormFromRecord(editingRecord, inheritedWaistProtocol));
    } else {
      setLockedRecord(null);
      const base = buildFormFromDefaults({
        sex: defaults.sex,
        ageStr: liveAgeStr,
        heightStr: liveHeightStr,
        weightStr: liveWeightStr,
        defaultWaistProtocol: inheritedWaistProtocol,
      });
      setForm(
        confirmedPreTest
          ? {
              ...base,
              date: confirmedPreTest.date,
              preTest: confirmedPreTest.preTest,
            }
          : base
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingRecord?.id, clientId, confirmedPreTest?.nonce]);

  // Keep draft Age, Height, and Client Weight continuously synced whenever not viewing a locked historical record
  useEffect(() => {
    if (lockedRecord) return;
    setForm((prev) => ({
      ...prev,
      sex: defaults.sex,
      age: liveAgeStr,
      heightCm: liveHeightStr,
      weightKg: liveWeightStr,
    }));
  }, [defaults.sex, liveAgeStr, liveHeightStr, liveWeightStr, lockedRecord]);

  const isLocked = lockedRecord !== null;

  const parsedValues = useMemo(() => {
    return {
      age: parseNumericInput(form.age),
      weightKg: parseNumericInput(form.weightKg),
      heightCm: parseNumericInput(form.heightCm),
      waistCm: parseNumericInput(form.waistCm),
      hipCm: parseNumericInput(form.hipCm),
      skinfolds: parseSkinfoldInputs(form.skinfolds),
    };
  }, [form]);

  const metrics = useMemo(() => {
    return calculateMetrics({
      sex: form.sex,
      age: parsedValues.age,
      weightKg: parsedValues.weightKg,
      heightCm: parsedValues.heightCm,
      waistCm: parsedValues.waistCm,
      hipCm: parsedValues.hipCm,
      skinfolds: parsedValues.skinfolds,
    });
  }, [form.sex, parsedValues]);

  const previousMeasurement = useMemo(
    () => getPreviousMeasurementForContext(measurements, form.date, lockedRecord?.id),
    [measurements, form.date, lockedRecord?.id]
  );

  const liveHoursSinceLastMeal = useMemo(
    () =>
      calculateHoursSinceLastMeal(
        form.preTest.assessmentTime,
        form.preTest.lastMealTime
      ),
    [form.preTest.assessmentTime, form.preTest.lastMealTime]
  );

  const normalizedPreTest = useMemo<MeasurementPreTestData>(
    () => ({
      ...form.preTest,
      hoursSinceLastMeal: liveHoursSinceLastMeal,
    }),
    [form.preTest, liveHoursSinceLastMeal]
  );

  const protocolEvaluation = useMemo(
    () =>
      evaluateAnthropometryProtocol({
        mode: form.standardizationMode,
        waistProtocol: form.waistProtocol,
        preTest: normalizedPreTest,
        previousMeasurement,
      }),
    [form.standardizationMode, form.waistProtocol, normalizedPreTest, previousMeasurement]
  );

  const updateField = <K extends keyof Omit<MeasurementFormState, 'skinfolds' | 'preTest'>>(
    key: K,
    value: MeasurementFormState[K]
  ) => {
    // Age, Height (from anagrafica) and Weight (from Client View only) are permanently locked in Operator Valutazione
    if (key === 'age' || key === 'heightCm' || key === 'weightKg') {
      return;
    }
    if (
      isLocked &&
      (key === 'sex' || key === 'waistCm' || key === 'hipCm')
    ) {
      return;
    }
    setErrorMsg(null);
    setSavedMessage(null);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const updateSkinfold = (key: keyof SkinfoldInputs, value: string) => {
    if (isLocked) return;
    setErrorMsg(null);
    setSavedMessage(null);
    setForm((prev) => ({
      ...prev,
      skinfolds: {
        ...prev.skinfolds,
        [key]: value,
      },
    }));
  };

  const handleStartNewEvaluation = () => {
    if (onRequestNewEvaluation) {
      onRequestNewEvaluation();
      return;
    }
    setErrorMsg(null);
    setSavedMessage(null);
    setLockedRecord(null);
    onCancelEdit();
    setForm(
      buildFormFromDefaults({
        sex: defaults.sex,
        ageStr: liveAgeStr,
        heightStr: liveHeightStr,
        weightStr: liveWeightStr,
        defaultWaistProtocol: inheritedWaistProtocol,
      })
    );
  };

  const handleReset = () => {
    if (isLocked) return;
    setErrorMsg(null);
    setSavedMessage(null);
    setForm((prev) => ({
      ...prev,
      age: liveAgeStr,
      heightCm: liveHeightStr,
      weightKg: liveWeightStr,
      waistCm: '',
      hipCm: '',
      skinfolds: { ...EMPTY_SKINFOLDS },
      standardizationMode: 'standardized',
      waistProtocol: inheritedWaistProtocol,
    }));
  };

  const handleDateChange = (nextDate: string) => {
    const todayLocalIso = getTodayIsoDate();
    if (!nextDate || nextDate > todayLocalIso) {
      setErrorMsg('Non è possibile selezionare una data successiva a oggi.');
      return;
    }

    const existingFullOnDate = [...measurements]
      .filter((m) => !isClientWeightMeasurement(m) && m.date === nextDate)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

    if (existingFullOnDate) {
      setErrorMsg(null);
      setSavedMessage(null);
      setLockedRecord(existingFullOnDate);
      setForm(buildFormFromRecord(existingFullOnDate, inheritedWaistProtocol));
      return;
    }

    if (isLocked) {
      if (onRequestNewEvaluation) {
        onRequestNewEvaluation(nextDate);
        return;
      }
      setErrorMsg(null);
      setSavedMessage(null);
      setLockedRecord(null);
      onCancelEdit();
      setForm({
        ...buildFormFromDefaults({
          sex: defaults.sex,
          ageStr: liveAgeStr,
          heightStr: liveHeightStr,
          weightStr: liveWeightStr,
          defaultWaistProtocol: inheritedWaistProtocol,
        }),
        date: nextDate,
      });
      return;
    }

    updateField('date', nextDate);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) return;

    const todayLocalIso = getTodayIsoDate();
    if (!form.date) {
      setErrorMsg('Inserisci una data valida per la rilevazione.');
      return;
    }
    if (form.date > todayLocalIso) {
      setErrorMsg('Non è possibile salvare una rilevazione con una data successiva a oggi.');
      return;
    }
    if (parsedValues.age === null) {
      setErrorMsg(
        'Data di nascita o età mancante in anagrafica: aggiornala da Profilo & Fit Check.'
      );
      return;
    }
    if (parsedValues.heightCm === null) {
      setErrorMsg(
        'Altezza mancante in anagrafica: aggiornala da Profilo & Fit Check.'
      );
      return;
    }
    if (parsedValues.heightCm > MAX_HEIGHT_CM) {
      setErrorMsg(`${HEIGHT_MAX_ERROR}. Aggiornala da Profilo & Fit Check.`);
      return;
    }
    if (
      parsedValues.weightKg !== null &&
      parsedValues.weightKg > MAX_BODY_WEIGHT_KG
    ) {
      setErrorMsg(WEIGHT_MAX_ERROR);
      return;
    }

    const cleanedHormonalPhase: MenstrualHormonalPhase | undefined =
      form.sex === 'F' &&
      normalizedPreTest.menstrualHormonalPhase &&
      normalizedPreTest.menstrualHormonalPhase !== 'unspecified'
        ? normalizedPreTest.menstrualHormonalPhase
        : undefined;

    const finalPreTest: MeasurementPreTestData = {
      ...normalizedPreTest,
      menstrualHormonalPhase: cleanedHormonalPhase,
      notes: normalizedPreTest.notes.trim(),
    };

    const finalEvaluation = evaluateAnthropometryProtocol({
      mode: form.standardizationMode,
      waistProtocol: form.waistProtocol,
      preTest: finalPreTest,
      previousMeasurement,
    });

    const record: MeasurementRecord = {
      id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      date: form.date,
      createdAt: new Date().toISOString(),
      source: 'operator_full',
      sex: form.sex,
      age: parsedValues.age,
      weightKg: parsedValues.weightKg,
      heightCm: parsedValues.heightCm,
      waistCm: parsedValues.waistCm,
      hipCm: parsedValues.hipCm,
      skinfolds: parsedValues.skinfolds,
      calculated: metrics,
      standardizationMode: form.standardizationMode,
      waistProtocol: form.waistProtocol,
      preTest: finalPreTest,
      protocolEvaluation: finalEvaluation,
    };

    onSaveMeasurement(record);
    if (form.sex !== defaults.sex) {
      onUpdateDefaults({
        ...defaults,
        sex: form.sex,
      });
    }

    setErrorMsg(null);
    setLockedRecord(record);
    setSavedMessage(
      parsedValues.weightKg === null
        ? `Valutazione del ${formatItalianDate(record.date)} salvata senza peso. BMI e indici ponderali si aggiorneranno al primo peso del cliente.`
        : `Valutazione del ${formatItalianDate(record.date)} salvata. Dati base e Plicometria ISAK sono ora bloccati in sola lettura.`
    );
  };

  const activeGuideSection =
    PROTOCOL_GUIDE_SECTIONS.find((s) => s.id === guideArea) ?? PROTOCOL_GUIDE_SECTIONS[0];

  const preTestMetaParts = useMemo(() => {
    const parts: string[] = [];
    if (form.preTest.assessmentTime) {
      parts.push(`Ore ${form.preTest.assessmentTime}`);
    }
    if (liveHoursSinceLastMeal !== null) {
      parts.push(`Digiuno ${formatHoursCompact(liveHoursSinceLastMeal)}`);
    }
    if (form.preTest.notes.trim()) {
      parts.push('Con note');
    }
    return parts;
  }, [form.preTest.assessmentTime, form.preTest.notes, liveHoursSinceLastMeal]);

  const skinfoldsPreview =
    metrics.sum8Isak !== null
      ? `${metrics.filledIsakCount}/8 · ${metrics.sum8Isak.toFixed(1)} mm`
      : `${metrics.filledIsakCount}/8 ISAK`;

  const indicesPreview = `BMI ${metrics.bmi.value?.toFixed(1) ?? '—'} · WHtR ${
    metrics.whtr.value?.toFixed(2) ?? '—'
  }`;

  const bodyCompPreview = `FM ${
    metrics.fmPercent !== null ? `${metrics.fmPercent.toFixed(1)}%` : '—'
  } · BMR ${metrics.bmrKcal ?? '—'}`;

  const savedMeasurementDates = useMemo(
    () => new Set(measurements.map((m) => m.date)),
    [measurements]
  );

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
      {/* Top Essential Strip: 3 Live Metrics + Date/Reset or Nuova valutazione Controls */}
      <section className="rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] overflow-visible">
        <div className="px-4 py-2.5 border-b border-[#E5E5EA] dark:border-[#222225] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CustomDatePicker
              value={form.date}
              onChange={handleDateChange}
              ariaLabel="Data rilevazione"
              accent="blue"
              markedDates={savedMeasurementDates}
              disableFutureDates
            />
            {!isLocked && (
              <button
                type="button"
                onClick={handleReset}
                aria-label="Pulisci campi della sessione"
                title="Pulisci campi"
                className="h-9 w-9 rounded-[10px] bg-[#F2F2F7] dark:bg-[#1C1C1E] text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-[#FFFFFF] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" strokeWidth={1.75} />
              </button>
            )}
          </div>

          {isLocked ? (
            <button
              type="button"
              onClick={handleStartNewEvaluation}
              className="h-9 px-3.5 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-semibold text-[12px] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2} />
              <span>Nuova valutazione</span>
            </button>
          ) : (
            <button
              type="submit"
              className="h-9 px-3.5 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-semibold text-[12px] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <Save className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Salva</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 divide-x divide-[#E5E5EA] dark:divide-[#222225]">
          <div className="px-3.5 py-3">
            <div className="text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">Peso</div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-[18px] sm:text-[20px] font-semibold tabular-nums tracking-tight leading-none text-[#111113] dark:text-[#FFFFFF]">
                {parsedValues.weightKg !== null ? parsedValues.weightKg.toFixed(1) : '—'}
              </span>
              <span className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">kg</span>
            </div>
          </div>

          <div className="px-3.5 py-3">
            <div className="text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">BMI</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-[18px] sm:text-[20px] font-semibold tabular-nums tracking-tight leading-none text-[#111113] dark:text-[#FFFFFF]">
                {metrics.bmi.value !== null ? metrics.bmi.value.toFixed(1) : '—'}
              </span>
            </div>
          </div>

          <div className="px-3.5 py-3">
            <div className="text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">
              Massa grassa
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-[18px] sm:text-[20px] font-semibold tabular-nums tracking-tight leading-none text-[#2563EB] dark:text-[#3B82F6]">
                {metrics.fmPercent !== null ? metrics.fmPercent.toFixed(1) : '—'}
              </span>
              <span className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">%</span>
            </div>
          </div>
        </div>

        {latestClientWeightRecord && (
          <div className="px-4 py-2 border-t border-[#E5E5EA] dark:border-[#222225] bg-[#F5F5F7]/60 dark:bg-[#1C1C1E]/40 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
            <span className="text-[#6E6E73] dark:text-[#8E8E93]">
              Ultimo peso cliente:{' '}
              <strong className="font-semibold text-[#111113] dark:text-white">
                {latestClientWeightRecord.weightKg.toFixed(1)} kg
              </strong>{' '}
              ({formatItalianDate(latestClientWeightRecord.date)})
            </span>
            <span className="font-medium text-[#2563EB] dark:text-[#3B82F6]">
              Peso cliente attivo
            </span>
          </div>
        )}
      </section>

      {/* Locked Evaluation Status Banner */}
      {isLocked && lockedRecord && !savedMessage && (
        <div
          role="status"
          className="rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] p-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2 min-w-0 flex-1 text-[13px] font-medium leading-relaxed text-[#111113] dark:text-[#FFFFFF]">
            <Lock className="w-4 h-4 mt-0.5 text-[#2563EB] dark:text-[#3B82F6] shrink-0" strokeWidth={1.75} />
            <span className="break-words">
              Valutazione del {formatItalianDate(lockedRecord.date)} · Salvata in sola lettura
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
            <button
              type="button"
              onClick={onGoToHistory}
              className="text-xs font-medium text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              Storico
            </button>
            <button
              type="button"
              onClick={handleStartNewEvaluation}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] dark:text-[#3B82F6] hover:opacity-80 transition-opacity whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
              <span>Nuova valutazione</span>
            </button>
          </div>
        </div>
      )}

      {/* Saved Feedback Banner */}
      {savedMessage && (
        <div
          role="status"
          className="rounded-xl bg-white dark:bg-[#111113] border border-[#10B981]/40 p-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2 min-w-0 flex-1 text-[13px] font-medium leading-relaxed text-[#111113] dark:text-[#FFFFFF]">
            <Check className="w-4 h-4 mt-0.5 text-[#10B981] shrink-0" strokeWidth={2} />
            <span className="break-words">{savedMessage}</span>
          </div>
          <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
            <button
              type="button"
              onClick={onGoToHistory}
              className="text-xs font-medium text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-white whitespace-nowrap cursor-pointer"
            >
              Vai a Storico
            </button>
            <button
              type="button"
              onClick={handleStartNewEvaluation}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] dark:text-[#3B82F6] hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
              <span>Nuova valutazione</span>
            </button>
          </div>
        </div>
      )}

      {/* Validation Error Banner */}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-white dark:bg-[#111113] border border-[#DC2626]/40 dark:border-[#EF4444]/40 px-4 py-3 text-[13px] font-medium text-[#DC2626] dark:text-[#EF4444]"
        >
          {errorMsg}
        </div>
      )}

      {/* Accordion: Guida Protocollo di Misurazione (Closed by default) */}
      <AccordionCard
        title="Guida Protocollo di Misurazione"
        subtitle="Standardizzazione ISAK · Peso, Pliche, Circonferenze"
        preview={STANDARDIZATION_MODE_META[form.standardizationMode].label}
        previewTone={form.standardizationMode === 'standardized' ? 'blue' : 'neutral'}
      >
        <div className="space-y-3">
          <div
            role="tablist"
            aria-label="Aree del protocollo di misurazione"
            className="grid grid-cols-3 gap-1 p-1 rounded-[10px] bg-[#F2F2F7] dark:bg-[#1C1C1E]"
          >
            {PROTOCOL_GUIDE_SECTIONS.map((sec) => {
              const active = guideArea === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setGuideArea(sec.id)}
                  className={`h-9 px-2 rounded-[8px] text-[12px] transition-colors whitespace-nowrap truncate cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#2C2C2E] text-[#2563EB] dark:text-[#3B82F6] font-semibold'
                      : 'text-[#6E6E73] dark:text-[#8E8E93] font-medium hover:text-[#111113] dark:hover:text-white'
                  }`}
                >
                  <span className="sm:hidden">{sec.shortLabel}</span>
                  <span className="hidden sm:inline">{sec.label}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-2">
            <h3 className="text-[12px] font-semibold text-[#111113] dark:text-white">
              {activeGuideSection.title}
            </h3>
            <ul className="space-y-1.5 text-[12px] leading-relaxed text-[#111113] dark:text-[#E5E5EA]">
              {activeGuideSection.bullets.map((bullet) => (
                <li key={bullet} className="flex items-start gap-2">
                  <span
                    className="mt-1.5 w-1 h-1 rounded-full bg-[#2563EB] dark:bg-[#3B82F6] shrink-0"
                    aria-hidden="true"
                  />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
            {activeGuideSection.note && (
              <p className="pt-2 border-t border-[#E5E5EA] dark:border-[#222225] text-[11px] leading-relaxed text-[#6E6E73] dark:text-[#8E8E93]">
                Nota: {activeGuideSection.note}
              </p>
            )}
          </div>
        </div>
      </AccordionCard>

      {/* Compact Selector Card: Modalità di Standardizzazione & Protocollo Vita */}
      <section className="rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] p-3.5 sm:p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* Modalità di standardizzazione */}
          <div>
            <div className="flex items-baseline justify-between gap-2 mb-1.5">
              <span className="text-[12px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">
                Modalità rilevazione
              </span>
            </div>
            <div className="grid grid-cols-2 gap-0.5 p-0.5 rounded-[10px] bg-[#F2F2F7] dark:bg-[#1C1C1E]">
              {(['standardized', 'flexible'] as StandardizationMode[]).map((mode) => {
                const active = form.standardizationMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => updateField('standardizationMode', mode)}
                    className={`h-9 rounded-[8px] text-[12px] sm:text-[13px] transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#2C2C2E] text-[#2563EB] dark:text-[#3B82F6] font-semibold'
                        : 'text-[#6E6E73] dark:text-[#8E8E93] font-medium hover:text-[#111113] dark:hover:text-white'
                    }`}
                  >
                    {STANDARDIZATION_MODE_META[mode].label}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] leading-snug text-[#6E6E73] dark:text-[#8E8E93]">
              {STANDARDIZATION_MODE_META[form.standardizationMode].description}
            </p>
          </div>

          {/* Protocollo Circonferenza Vita */}
          <div>
            <div className="flex items-baseline justify-between gap-2 mb-1.5">
              <span className="text-[12px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">
                Protocollo circonferenza vita
              </span>
              {previousMeasurement?.waistProtocol &&
                previousMeasurement.waistProtocol !== form.waistProtocol && (
                  <span className="text-[11px] font-medium text-[#B45309] dark:text-[#F59E0B] whitespace-nowrap">
                    Prec.: {previousMeasurement.waistProtocol}
                  </span>
                )}
            </div>
            <div className="grid grid-cols-2 gap-0.5 p-0.5 rounded-[10px] bg-[#F2F2F7] dark:bg-[#1C1C1E]">
              {(['WHO', 'NIH'] as WaistProtocol[]).map((proto) => {
                const active = form.waistProtocol === proto;
                return (
                  <button
                    key={proto}
                    type="button"
                    onClick={() => updateField('waistProtocol', proto)}
                    className={`h-9 rounded-[8px] text-[12px] sm:text-[13px] transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#2C2C2E] text-[#2563EB] dark:text-[#3B82F6] font-semibold'
                        : 'text-[#6E6E73] dark:text-[#8E8E93] font-medium hover:text-[#111113] dark:hover:text-white'
                    }`}
                  >
                    {WAIST_PROTOCOL_META[proto].label}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] leading-snug text-[#6E6E73] dark:text-[#8E8E93]">
              {WAIST_PROTOCOL_META[form.waistProtocol].landmark}
            </p>
          </div>
        </div>
      </section>

      {/* Compact Read-Only Pre-Test Micro-Summary (Questionnaire completed via modal) */}
      <section className="rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <ClipboardCheck
            className="w-4 h-4 text-[#2563EB] dark:text-[#3B82F6] shrink-0"
            strokeWidth={1.85}
          />
          <div className="min-w-0">
            <div className="text-[12px] sm:text-[13px] font-semibold text-[#111113] dark:text-white leading-tight">
              Questionario Pre-Test
            </div>
            <div className="mt-0.5 text-[11px] text-[#6E6E73] dark:text-[#8E8E93] tabular-nums truncate">
              {preTestMetaParts.length > 0
                ? `${
                    form.preTest.strictlyCompliant
                      ? '100% conforme'
                      : isLocked
                      ? 'Registrato'
                      : 'Verificato'
                  } · ${preTestMetaParts.join(' · ')}`
                : form.preTest.strictlyCompliant
                ? '100% conforme prima della seduta'
                : isLocked
                ? 'Registrato nella seduta'
                : 'Verificato prima della seduta'}
            </div>
          </div>
        </div>
        <span
          className={`text-[12px] font-semibold shrink-0 ${getProtocolStatusTextClass(
            protocolEvaluation.status
          )}`}
        >
          {protocolEvaluation.statusLabel}
        </span>
      </section>

      {/* Discreet Live Quality & Warnings Panel (shown only when explainable warnings exist; never blocks saving) */}
      {protocolEvaluation.warnings.length > 0 && (
        <section
          aria-live="polite"
          className="rounded-xl bg-white dark:bg-[#111113] border border-[#F59E0B]/50 dark:border-[#F59E0B]/40 p-3.5 sm:p-4 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle
                className="w-4 h-4 text-[#B45309] dark:text-[#F59E0B] shrink-0"
                strokeWidth={1.75}
              />
              <span className="text-[12px] sm:text-[13px] font-semibold text-[#111113] dark:text-white truncate">
                {protocolEvaluation.statusLabel}
              </span>
            </div>
            <span className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93] shrink-0">
              Salvataggio sempre consentito
            </span>
          </div>

          <ul className="divide-y divide-[#E5E5EA] dark:divide-[#222225]">
            {protocolEvaluation.warnings.map((w) => (
              <li key={w.id} className="py-2 first:pt-0 last:pb-0">
                <div className="text-[12px] font-semibold text-[#B45309] dark:text-[#F59E0B]">
                  {w.title}
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#6E6E73] dark:text-[#8E8E93]">
                  {w.detail}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Core Input Card: Dati Base (Always Visible) */}
      <section className="rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E5E5EA] dark:border-[#222225] flex items-center justify-between gap-2">
          <h2 className="text-[13px] font-semibold tracking-tight text-[#111113] dark:text-[#FFFFFF]">
            Dati base
          </h2>
          {isLocked ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#E5E5EA] dark:border-[#222225] bg-[#F5F5F7] dark:bg-[#1C1C1E] text-[10px] font-semibold text-[#6E6E73] dark:text-[#8E8E93] shrink-0">
              <Lock className="w-3 h-3" strokeWidth={1.75} />
              <span>Salvato • Non modificabile</span>
            </span>
          ) : (
            <span className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">
              Misure e circonferenze
            </span>
          )}
        </div>

        <div className="p-4 space-y-4">
          {/* Sex Segmented Selector */}
          <div>
            <span className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#8E8E93] mb-1.5">
              Sesso
            </span>
            <div className="grid grid-cols-2 gap-0.5 p-0.5 rounded-[10px] bg-[#F2F2F7] dark:bg-[#1C1C1E]">
              <button
                type="button"
                disabled={isLocked}
                onClick={() => updateField('sex', 'M')}
                className={`h-9 rounded-[8px] text-[13px] font-medium transition-colors whitespace-nowrap ${
                  isLocked ? 'cursor-not-allowed' : 'cursor-pointer'
                } ${
                  form.sex === 'M'
                    ? 'bg-white dark:bg-[#2C2C2E] text-[#2563EB] dark:text-[#3B82F6] font-semibold'
                    : 'text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-[#FFFFFF] disabled:opacity-55'
                }`}
              >
                Uomo (M)
              </button>
              <button
                type="button"
                disabled={isLocked}
                onClick={() => updateField('sex', 'F')}
                className={`h-9 rounded-[8px] text-[13px] font-medium transition-colors whitespace-nowrap ${
                  isLocked ? 'cursor-not-allowed' : 'cursor-pointer'
                } ${
                  form.sex === 'F'
                    ? 'bg-white dark:bg-[#2C2C2E] text-[#2563EB] dark:text-[#3B82F6] font-semibold'
                    : 'text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-[#FFFFFF] disabled:opacity-55'
                }`}
              >
                Donna (F)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 items-start">
            <NumericField
              id="age"
              label="Età"
              unit="anni"
              value={form.age}
              onChange={() => {}}
              placeholder="—"
              metaTag="Da anagrafica"
              integerOnly
              disabled
            />
            <NumericField
              id="weight"
              label="Peso"
              unit="kg"
              value={form.weightKg}
              onChange={() => {}}
              placeholder="—"
              max={MAX_BODY_WEIGHT_KG}
              step="0.1"
              highlightTag={
                !isLocked && latestClientWeightRecord !== null ? 'Peso cliente' : undefined
              }
              metaTag={
                isLocked || latestClientWeightRecord === null ? 'Solo cliente' : undefined
              }
              helperNote={!form.weightKg ? 'Aggiornato solo dal cliente' : undefined}
              disabled
            />
            <NumericField
              id="height"
              label="Altezza"
              unit="cm"
              value={form.heightCm}
              onChange={() => {}}
              placeholder="—"
              max={MAX_HEIGHT_CM}
              step="0.1"
              metaTag="Da anagrafica"
              disabled
            />
            <NumericField
              id="waist"
              label="Girovita"
              unit="cm"
              value={form.waistCm}
              onChange={(v) => updateField('waistCm', v)}
              placeholder="82.0"
              highlightTag={form.waistProtocol}
              disabled={isLocked}
            />
            <NumericField
              id="hip"
              label="Fianchi"
              unit="cm"
              value={form.hipCm}
              onChange={(v) => updateField('hipCm', v)}
              placeholder="96.0"
              disabled={isLocked}
            />
          </div>
        </div>
      </section>

      {/* Accordion 1: Plicometria ISAK (Closed by default) */}
      <AccordionCard
        title="Plicometria ISAK (mm)"
        subtitle={
          isLocked
            ? 'Salvato • Non modificabile · 8 siti ISAK + Petto (JP3)'
            : '8 siti ISAK + Petto (JP3)'
        }
        preview={skinfoldsPreview}
        previewTone={metrics.filledIsakCount > 0 ? 'blue' : 'neutral'}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
          <p className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">
            I siti con etichetta{' '}
            <span className="text-[#2563EB] dark:text-[#3B82F6] font-semibold">JP3</span>{' '}
            alimentano il calcolo della densità corporea ({form.sex === 'M' ? 'Uomo' : 'Donna'}).
          </p>
          {isLocked && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#E5E5EA] dark:border-[#222225] bg-[#F5F5F7] dark:bg-[#1C1C1E] text-[10px] font-semibold text-[#6E6E73] dark:text-[#8E8E93] shrink-0">
              <Lock className="w-3 h-3" strokeWidth={1.75} />
              <span>Salvato • Non modificabile</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {SKINFOLD_FIELDS.map((field) => {
            const isJp3Active = field.jp3For?.includes(form.sex);
            return (
              <NumericField
                key={field.key}
                id={`sf-${field.key}`}
                label={field.label}
                unit="mm"
                value={form.skinfolds[field.key]}
                onChange={(v) => updateSkinfold(field.key, v)}
                placeholder="—"
                highlightTag={isJp3Active ? 'JP3' : undefined}
                disabled={isLocked}
              />
            );
          })}
        </div>
      </AccordionCard>

      {/* Accordion 2: Indici Antropometrici (Closed by default) */}
      <AccordionCard
        title="Indici antropometrici"
        subtitle="BMI, rischio addominale, WHtR, WHR"
        preview={indicesPreview}
        noPadding
      >
        <AnthropometricIndicesGrid metrics={metrics} sex={form.sex} />
      </AccordionCard>

      {/* Accordion 3: Composizione Corporea & BMR (Closed by default) */}
      <AccordionCard
        title="Composizione corporea & BMR"
        subtitle="Σ8SKF, FM%, FM/FFM e metabolismo basale"
        preview={bodyCompPreview}
        previewTone={metrics.fmPercent !== null ? 'blue' : 'neutral'}
        noPadding
      >
        <BodyCompositionGrid metrics={metrics} sex={form.sex} />
      </AccordionCard>

      {/* Primary Save or New Evaluation CTA */}
      {isLocked ? (
        <button
          type="button"
          onClick={handleStartNewEvaluation}
          className="w-full h-11 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-semibold text-[14px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" strokeWidth={2} />
          <span>Nuova valutazione</span>
        </button>
      ) : (
        <button
          type="submit"
          className="w-full h-11 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-semibold text-[14px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Save className="w-4 h-4" strokeWidth={1.75} />
          <span>Salva Valutazione</span>
        </button>
      )}
    </form>
  );
}
