import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ArrowRight, Check, CheckCircle2, ClipboardCheck, X } from 'lucide-react';
import { CustomDatePicker } from './CustomDatePicker';
import type {
  HydrationStatus,
  MeasurementPreTestData,
  MeasurementRecord,
  MenstrualHormonalPhase,
  Sex,
  WaistProtocol,
} from '../types/anthropometry';
import {
  calculateHoursSinceLastMeal,
  evaluateAnthropometryProtocol,
  evaluatePreTestStrictCompliance,
  FASTING_THRESHOLD_HOURS,
  formatHoursCompact,
  getCurrentTimeHHMM,
  getPreviousMeasurementForContext,
  HYDRATION_OPTIONS,
  MENSTRUAL_HORMONAL_PHASE_OPTIONS,
  type PreTestRequirementStatus,
} from '../utils/anthropometryProtocol';
import { getTodayIsoDate } from '../utils/calculations';

export interface PreTestConfirmationPayload {
  date: string;
  preTest: MeasurementPreTestData;
}

interface PreTestModalProps {
  open: boolean;
  sex: Sex;
  initialDate?: string;
  measurements: MeasurementRecord[];
  waistProtocol: WaistProtocol;
  onSkip: () => void;
  onConfirm: (payload: PreTestConfirmationPayload) => void;
}

interface ModalPreTestDraft {
  assessmentTime: string;
  lastMealTime: string;
  hydrationStatus: HydrationStatus | null;
  bladderEmptied: boolean | null;
  recentLargeFluids: boolean | null;
  trainingLast24h: boolean | null;
  recentHeatOrSauna: boolean | null;
  intensePreTestActivity: boolean | null;
  menstrualHormonalPhase: MenstrualHormonalPhase;
  notes: string;
}

function createInitialDraft(): ModalPreTestDraft {
  return {
    assessmentTime: getCurrentTimeHHMM(),
    lastMealTime: '',
    hydrationStatus: null,
    bladderEmptied: null,
    recentLargeFluids: null,
    trainingLast24h: null,
    recentHeatOrSauna: null,
    intensePreTestActivity: null,
    menstrualHormonalPhase: 'unspecified',
    notes: '',
  };
}

function YesNoToggleRow({
  label,
  value,
  acceptableValue,
  status,
  onChange,
}: {
  label: string;
  value: boolean | null;
  acceptableValue: boolean;
  status: PreTestRequirementStatus;
  onChange: (next: boolean | null) => void;
}) {
  const isNonCompliant = status === 'non_compliant';
  const isCompliant = status === 'compliant';
  const expectedText = acceptableValue ? 'Sì' : 'No';

  const yesButtonClass =
    value === true
      ? acceptableValue === true
        ? 'bg-white dark:bg-[#2C2C2E] text-blue-700 dark:text-[#3B82F6] font-semibold'
        : 'bg-white dark:bg-[#2C2C2E] text-amber-800 dark:text-[#F59E0B] font-semibold'
      : 'text-slate-600 dark:text-[#8E8E93] font-medium hover:text-slate-900 dark:hover:text-white';

  const noButtonClass =
    value === false
      ? acceptableValue === false
        ? 'bg-white dark:bg-[#2C2C2E] text-blue-700 dark:text-[#3B82F6] font-semibold'
        : 'bg-white dark:bg-[#2C2C2E] text-amber-800 dark:text-[#F59E0B] font-semibold'
      : 'text-slate-600 dark:text-[#8E8E93] font-medium hover:text-slate-900 dark:hover:text-white';

  return (
    <div
      className={`py-2.5 flex items-center justify-between gap-3 transition-colors ${
        isNonCompliant ? 'bg-[#F59E0B]/[0.04] dark:bg-[#F59E0B]/[0.06] -mx-2 px-2 rounded-lg' : ''
      }`}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-[12px] sm:text-[13px] text-slate-800 dark:text-[#FFFFFF] leading-snug">
            {label}
          </span>
          {isCompliant && (
            <Check
              className="w-3.5 h-3.5 text-emerald-800 dark:text-[#10B981] shrink-0"
              strokeWidth={2.25}
              aria-hidden="true"
            />
          )}
        </div>
        {isNonCompliant ? (
          <span className="block mt-0.5 text-[11px] font-medium text-amber-800 dark:text-[#F59E0B]">
            Non conforme · Richiesto: {expectedText}
          </span>
        ) : !isCompliant ? (
          <span className="block mt-0.5 text-[11px] text-slate-500 dark:text-[#6E6E73]">
            Da verificare · Atteso: {expectedText}
          </span>
        ) : null}
      </div>

      <div
        className={`grid grid-cols-2 gap-1 p-0.5 rounded-[8px] shrink-0 w-24 border ${
          isNonCompliant
            ? 'bg-slate-100/90 dark:bg-[#1C1C1E] border-[#F59E0B]/55 dark:border-[#F59E0B]/45'
            : 'bg-slate-100/90 dark:bg-[#1C1C1E] border-transparent'
        }`}
      >
        <button
          type="button"
          onClick={() => onChange(value === true ? null : true)}
          aria-pressed={value === true}
          className={`h-8 rounded-[6px] text-[12px] transition-colors cursor-pointer ${yesButtonClass}`}
        >
          Sì
        </button>
        <button
          type="button"
          onClick={() => onChange(value === false ? null : false)}
          aria-pressed={value === false}
          className={`h-8 rounded-[6px] text-[12px] transition-colors cursor-pointer ${noButtonClass}`}
        >
          No
        </button>
      </div>
    </div>
  );
}

export function PreTestModal({
  open,
  sex,
  initialDate,
  measurements,
  waistProtocol,
  onSkip,
  onConfirm,
}: PreTestModalProps) {
  const [date, setDate] = useState<string>(() => {
    const today = getTodayIsoDate();
    if (initialDate && initialDate <= today) return initialDate;
    return today;
  });
  const [draft, setDraft] = useState<ModalPreTestDraft>(() => createInitialDraft());
  const [dateError, setDateError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const today = getTodayIsoDate();
    setDate(initialDate && initialDate <= today ? initialDate : today);
    setDraft(createInitialDraft());
    setDateError(null);
  }, [open, initialDate]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  const savedMeasurementDates = useMemo(
    () => new Set(measurements.map((m) => m.date)),
    [measurements]
  );

  const previousMeasurement = useMemo(
    () => getPreviousMeasurementForContext(measurements, date),
    [measurements, date]
  );

  const liveHoursSinceLastMeal = useMemo(
    () => calculateHoursSinceLastMeal(draft.assessmentTime, draft.lastMealTime),
    [draft.assessmentTime, draft.lastMealTime]
  );

  const todayIso = getTodayIsoDate();

  const compliance = useMemo(
    () =>
      evaluatePreTestStrictCompliance({
        date,
        todayIso,
        assessmentTime: draft.assessmentTime,
        lastMealTime: draft.lastMealTime,
        hydrationStatus: draft.hydrationStatus,
        bladderEmptied: draft.bladderEmptied,
        recentLargeFluids: draft.recentLargeFluids,
        trainingLast24h: draft.trainingLast24h,
        recentHeatOrSauna: draft.recentHeatOrSauna,
        intensePreTestActivity: draft.intensePreTestActivity,
      }),
    [date, todayIso, draft]
  );

  const allPreTestCompliant = compliance.allPreTestCompliant;

  const normalizedPreTestForProtocol = useMemo<MeasurementPreTestData>(
    () => ({
      assessmentTime: draft.assessmentTime,
      lastMealTime: draft.lastMealTime,
      hoursSinceLastMeal: liveHoursSinceLastMeal,
      hydrationStatus: draft.hydrationStatus ?? 'unknown',
      bladderEmptied: draft.bladderEmptied,
      recentLargeFluids: draft.recentLargeFluids,
      trainingLast24h: draft.trainingLast24h,
      recentHeatOrSauna: draft.recentHeatOrSauna,
      intensePreTestActivity: draft.intensePreTestActivity,
      menstrualHormonalPhase: draft.menstrualHormonalPhase,
      strictlyCompliant: allPreTestCompliant,
      notes: draft.notes,
    }),
    [draft, liveHoursSinceLastMeal, allPreTestCompliant]
  );

  const protocolEvaluation = useMemo(
    () =>
      evaluateAnthropometryProtocol({
        mode: 'standardized',
        waistProtocol,
        preTest: normalizedPreTestForProtocol,
        previousMeasurement,
      }),
    [waistProtocol, normalizedPreTestForProtocol, previousMeasurement]
  );

  if (!open) return null;

  const updateDraft = <K extends keyof ModalPreTestDraft>(
    key: K,
    value: ModalPreTestDraft[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleDateChange = (nextDate: string) => {
    const todayLocalIso = getTodayIsoDate();
    if (!nextDate || nextDate > todayLocalIso) {
      setDateError('Non è possibile selezionare una data successiva a oggi.');
      return;
    }
    setDateError(null);
    setDate(nextDate);
  };

  const handleConfirm = () => {
    // Strict methodological gate: never allow proceeding unless 100% of requirements are compliant
    if (!allPreTestCompliant) return;

    const todayLocalIso = getTodayIsoDate();
    if (!date || date > todayLocalIso) return;

    const cleanedHormonalPhase: MenstrualHormonalPhase | undefined =
      sex === 'F' &&
      draft.menstrualHormonalPhase &&
      draft.menstrualHormonalPhase !== 'unspecified'
        ? draft.menstrualHormonalPhase
        : undefined;

    const finalPreTest: MeasurementPreTestData = {
      assessmentTime: draft.assessmentTime,
      lastMealTime: draft.lastMealTime,
      hoursSinceLastMeal: liveHoursSinceLastMeal,
      hydrationStatus: 'normal',
      bladderEmptied: true,
      recentLargeFluids: false,
      trainingLast24h: false,
      recentHeatOrSauna: false,
      intensePreTestActivity: false,
      menstrualHormonalPhase: cleanedHormonalPhase,
      strictlyCompliant: true,
      notes: draft.notes.trim(),
    };

    onConfirm({
      date,
      preTest: finalPreTest,
    });
  };

  const progressPct = Math.round((compliance.compliantCount / compliance.totalCount) * 100);
  const hasNonCompliant = compliance.nonCompliantCount > 0;

  const counterColorClass = allPreTestCompliant
    ? 'text-emerald-800 dark:text-[#10B981]'
    : hasNonCompliant
    ? 'text-amber-800 dark:text-[#F59E0B]'
    : 'text-slate-600 dark:text-[#8E8E93]';

  const progressBarClass = allPreTestCompliant
    ? 'bg-[#059669] dark:bg-[#10B981]'
    : hasNonCompliant
    ? 'bg-[#D97706] dark:bg-[#F59E0B]'
    : 'bg-[#2563EB] dark:bg-[#3B82F6]';

  const fastingCheck = compliance.checks.fasting;
  const hydrationCheck = compliance.checks.hydration;
  const dateTimeCheck = compliance.checks.date_time;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pretest-modal-title"
        className="w-full max-w-xl max-h-[92dvh] rounded-t-2xl sm:rounded-2xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Header with Compact Compliance Counter */}
        <div className="shrink-0 border-b border-slate-200/90 dark:border-[#222225]">
          <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-[10px] bg-[#2563EB]/10 dark:bg-[#3B82F6]/15 text-blue-700 dark:text-[#3B82F6] flex items-center justify-center shrink-0">
                <ClipboardCheck className="w-4 h-4" strokeWidth={1.9} />
              </div>
              <div className="min-w-0">
                <h2
                  id="pretest-modal-title"
                  className="text-[15px] sm:text-[16px] font-semibold tracking-tight text-slate-800 dark:text-white truncate"
                >
                  Questionario Pre-Test
                </h2>
                <p className="text-[11px] text-slate-600 dark:text-[#8E8E93] truncate">
                  Verifica metodologica obbligatoria
                </p>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className={`text-[12px] font-semibold tabular-nums ${counterColorClass}`}>
                {compliance.compliantCount} / {compliance.totalCount}{' '}
                <span className="hidden sm:inline">requisiti </span>conformi
              </div>
            </div>
          </div>

          {/* Slim Methodological Progress Bar */}
          <div className="h-[2px] w-full bg-slate-200 dark:bg-[#222225] overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${progressBarClass}`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Scrollable Questionnaire Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
          {dateError && (
            <div
              role="alert"
              className="rounded-xl bg-white dark:bg-[#111113] border border-[#DC2626]/40 dark:border-[#EF4444]/40 px-3.5 py-2.5 text-[12px] font-medium text-red-700 dark:text-[#EF4444]"
            >
              {dateError}
            </div>
          )}

          {/* Date, Assessment Time & Last Meal Time */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-slate-600 dark:text-[#8E8E93]">
                Data valutazione
              </span>
              <CustomDatePicker
                value={date}
                onChange={handleDateChange}
                ariaLabel="Data valutazione pre-test"
                accent="blue"
                markedDates={savedMeasurementDates}
                disableFutureDates
              />
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-1.5">
                <label
                  htmlFor="modal-pretest-time"
                  className="text-[12px] font-medium text-slate-600 dark:text-[#8E8E93]"
                >
                  Orario valutazione
                </label>
                {dateTimeCheck.status === 'compliant' ? (
                  <Check
                    className="w-3.5 h-3.5 text-emerald-800 dark:text-[#10B981] shrink-0"
                    strokeWidth={2.25}
                    aria-hidden="true"
                  />
                ) : (
                  <span className="text-[10px] font-medium text-amber-800 dark:text-[#F59E0B]">
                    Richiesto
                  </span>
                )}
              </div>
              <input
                id="modal-pretest-time"
                type="time"
                value={draft.assessmentTime}
                onChange={(e) => updateDraft('assessmentTime', e.target.value)}
                className={`w-full h-10 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border px-3 text-[14px] font-medium tabular-nums text-slate-800 dark:text-[#FFFFFF] focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-[#2563EB] dark:focus:border-[#3B82F6] transition-colors ${
                  dateTimeCheck.status !== 'compliant'
                    ? 'border-[#F59E0B]/60 dark:border-[#F59E0B]/50'
                    : 'border-transparent'
                }`}
              />
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor="modal-pretest-last-meal"
                  className="text-[12px] font-medium text-slate-600 dark:text-[#8E8E93]"
                >
                  Ultimo pasto
                </label>
                {fastingCheck.status === 'compliant' && liveHoursSinceLastMeal !== null ? (
                  <span className="text-[11px] font-semibold tabular-nums text-emerald-800 dark:text-[#10B981]">
                    {formatHoursCompact(liveHoursSinceLastMeal)} fa
                  </span>
                ) : fastingCheck.status === 'non_compliant' && liveHoursSinceLastMeal !== null ? (
                  <span className="text-[11px] font-semibold tabular-nums text-amber-800 dark:text-[#F59E0B]">
                    {formatHoursCompact(liveHoursSinceLastMeal)} · &lt; {FASTING_THRESHOLD_HOURS} h
                  </span>
                ) : (
                  <span className="text-[10px] font-medium text-slate-500 dark:text-[#6E6E73] tabular-nums">
                    Richiesto ≥ {FASTING_THRESHOLD_HOURS} h
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  id="modal-pretest-last-meal"
                  type="time"
                  value={draft.lastMealTime}
                  onChange={(e) => updateDraft('lastMealTime', e.target.value)}
                  className={`flex-1 min-w-0 h-10 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border px-3 text-[14px] font-medium tabular-nums text-slate-800 dark:text-[#FFFFFF] focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-[#2563EB] dark:focus:border-[#3B82F6] transition-colors ${
                    fastingCheck.status === 'non_compliant'
                      ? 'border-[#F59E0B]/65 dark:border-[#F59E0B]/55'
                      : 'border-transparent'
                  }`}
                />
                {draft.lastMealTime && (
                  <button
                    type="button"
                    onClick={() => updateDraft('lastMealTime', '')}
                    aria-label="Cancella orario ultimo pasto"
                    className="h-10 w-9 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                )}
              </div>
              {fastingCheck.status === 'non_compliant' && (
                <span className="text-[11px] font-medium text-amber-800 dark:text-[#F59E0B]">
                  Non conforme · Richiesto digiuno ≥ {FASTING_THRESHOLD_HOURS} h
                </span>
              )}
            </div>
          </div>

          {/* Perceived Hydration Status */}
          <div>
            <div className="flex items-baseline justify-between gap-2 mb-1.5">
              <span className="text-[12px] font-medium text-slate-600 dark:text-[#8E8E93]">
                Stato di idratazione percepito
              </span>
              {hydrationCheck.status === 'compliant' ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 dark:text-[#10B981]">
                  <Check className="w-3.5 h-3.5" strokeWidth={2.25} />
                  <span>Conforme</span>
                </span>
              ) : hydrationCheck.status === 'non_compliant' ? (
                <span className="text-[11px] font-medium text-amber-800 dark:text-[#F59E0B]">
                  Non conforme · Richiesto: Normale
                </span>
              ) : (
                <span className="text-[11px] text-slate-500 dark:text-[#6E6E73]">
                  Da verificare · Atteso: Normale
                </span>
              )}
            </div>
            <div
              className={`grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border ${
                hydrationCheck.status === 'non_compliant'
                  ? 'border-[#F59E0B]/60 dark:border-[#F59E0B]/50'
                  : 'border-transparent'
              }`}
            >
              {HYDRATION_OPTIONS.map((opt) => {
                const active = draft.hydrationStatus === opt.id;
                const isSelectedNonCompliant = active && opt.id !== 'normal';
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateDraft('hydrationStatus', opt.id as HydrationStatus)}
                    className={`h-9 rounded-[8px] text-[12px] transition-colors whitespace-nowrap cursor-pointer ${
                      isSelectedNonCompliant
                        ? 'bg-white dark:bg-[#2C2C2E] text-amber-800 dark:text-[#F59E0B] font-semibold'
                        : active
                        ? 'bg-white dark:bg-[#2C2C2E] text-blue-700 dark:text-[#3B82F6] font-semibold'
                        : 'text-slate-600 dark:text-[#8E8E93] font-medium hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mandatory Yes/No Checklist with Explicit Methodological Conditions */}
          <div className="border-t border-b border-slate-200/90 dark:border-[#222225] divide-y divide-slate-200/80 dark:divide-[#222225]">
            <YesNoToggleRow
              label="Vescica svuotata prima della pesata"
              value={draft.bladderEmptied}
              acceptableValue={true}
              status={compliance.checks.bladder_emptied.status}
              onChange={(v) => updateDraft('bladderEmptied', v)}
            />
            <YesNoToggleRow
              label="Assunzione recente di liquidi abbondanti"
              value={draft.recentLargeFluids}
              acceptableValue={false}
              status={compliance.checks.recent_large_fluids.status}
              onChange={(v) => updateDraft('recentLargeFluids', v)}
            />
            <YesNoToggleRow
              label="Allenamento nelle precedenti 24 ore"
              value={draft.trainingLast24h}
              acceptableValue={false}
              status={compliance.checks.training_24h.status}
              onChange={(v) => updateDraft('trainingLast24h', v)}
            />
            <YesNoToggleRow
              label="Sauna o forte esposizione al calore nelle ore precedenti"
              value={draft.recentHeatOrSauna}
              acceptableValue={false}
              status={compliance.checks.recent_heat_sauna.status}
              onChange={(v) => updateDraft('recentHeatOrSauna', v)}
            />
            <YesNoToggleRow
              label="Attività fisica intensa subito prima della misurazione"
              value={draft.intensePreTestActivity}
              acceptableValue={false}
              status={compliance.checks.intense_pre_activity.status}
              onChange={(v) => updateDraft('intensePreTestActivity', v)}
            />
          </div>

          {/* Optional Female Menstrual / Hormonal Context Selector */}
          {sex === 'F' && (
            <div>
              <div className="flex items-baseline justify-between gap-2 mb-1.5">
                <span className="text-[12px] font-medium text-slate-600 dark:text-[#8E8E93]">
                  Fase ciclo mestruale / Contesto ormonale (opzionale)
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 p-1 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E]">
                {MENSTRUAL_HORMONAL_PHASE_OPTIONS.map((opt) => {
                  const active = draft.menstrualHormonalPhase === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateDraft('menstrualHormonalPhase', opt.id)}
                      className={`min-h-[36px] px-2 py-1 rounded-[8px] text-[11px] sm:text-[12px] leading-tight transition-colors cursor-pointer ${
                        active
                          ? 'bg-white dark:bg-[#2C2C2E] text-blue-700 dark:text-[#3B82F6] font-semibold'
                          : 'text-slate-600 dark:text-[#8E8E93] font-medium hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[11px] leading-snug text-slate-600 dark:text-[#8E8E93]">
                Utile nello storico per contestualizzare eventuali oscillazioni fisiologiche di
                peso e circonferenze.
              </p>
            </div>
          )}

          {/* Practitioner Notes (Optional) */}
          <div>
            <label
              htmlFor="modal-pretest-notes"
              className="block text-[12px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1.5"
            >
              Note del professionista (opzionale)
            </label>
            <textarea
              id="modal-pretest-notes"
              rows={2}
              value={draft.notes}
              onChange={(e) => updateDraft('notes', e.target.value)}
              placeholder="Es. Stesso operatore, condizioni ambientali stabili..."
              className="w-full rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent px-3 py-2 text-[13px] text-slate-800 dark:text-[#FFFFFF] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/55 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-[#2563EB] dark:focus:border-[#3B82F6] transition-colors resize-none"
            />
          </div>

          {/* Contextual Protocol Warnings (when any non-compliant factor or historical shift exists) */}
          {protocolEvaluation.warnings.length > 0 && (
            <div className="rounded-xl border border-[#F59E0B]/45 dark:border-[#F59E0B]/35 bg-slate-100/75 dark:bg-[#1C1C1E]/55 p-3.5 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-800 dark:text-[#F59E0B]">
                Fattori rilevati ({protocolEvaluation.warnings.length})
              </div>
              <ul className="space-y-1.5">
                {protocolEvaluation.warnings.map((w) => (
                  <li key={w.id} className="flex items-start gap-2">
                    <AlertCircle
                      className="w-3.5 h-3.5 mt-0.5 text-amber-800 dark:text-[#F59E0B] shrink-0"
                      strokeWidth={1.8}
                    />
                    <div className="min-w-0">
                      <div className="text-[12px] font-semibold text-slate-800 dark:text-white leading-snug">
                        {w.title}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600 dark:text-[#8E8E93]">
                        {w.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Sticky Footer — Essential Compliance Notice + Strictly Two Actions (Salta & Avanti) */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-slate-200/90 dark:border-[#222225] bg-slate-100/75 dark:bg-[#0A0A0C] space-y-3 shrink-0 pb-safe">
          <div
            role="status"
            aria-live="polite"
            className={`flex items-center gap-2 text-[12px] leading-snug ${
              allPreTestCompliant
                ? 'text-emerald-800 dark:text-[#10B981] font-medium'
                : hasNonCompliant
                ? 'text-amber-800 dark:text-[#F59E0B] font-medium'
                : 'text-slate-600 dark:text-[#8E8E93]'
            }`}
          >
            {allPreTestCompliant ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={2} />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.85} />
            )}
            <span>
              {allPreTestCompliant
                ? 'Tutti i requisiti Pre-Test sono conformi. Puoi procedere alla valutazione.'
                : 'Tutti i requisiti devono essere conformi per procedere con la valutazione.'}
            </span>
          </div>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onSkip}
              className="h-10 px-4 rounded-[10px] bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none text-[13px] font-semibold text-slate-800 dark:text-white hover:bg-slate-200/70 dark:hover:bg-[#1C1C1E] transition-colors cursor-pointer"
            >
              Salta
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={!allPreTestCompliant}
              aria-disabled={!allPreTestCompliant}
              className={`h-10 px-5 rounded-[10px] text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors ${
                allPreTestCompliant
                  ? 'bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white cursor-pointer'
                  : 'bg-slate-200 dark:bg-[#1C1C1E] text-slate-500 dark:text-[#636366] border border-slate-300 dark:border-[#2C2C2E] cursor-not-allowed'
              }`}
            >
              <span>Avanti</span>
              <ArrowRight className="w-4 h-4" strokeWidth={2} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
