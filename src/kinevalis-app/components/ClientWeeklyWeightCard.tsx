import React, { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Check, ChevronRight, Plus, Save } from 'lucide-react';
import type { ClientProfile, MeasurementRecord, ThemeMode } from '../types/anthropometry';
import { PROTOCOL_GUIDE_SECTIONS } from '../utils/anthropometryProtocol';
import { formatItalianDate, getTodayIsoDate, parseNumericInput } from '../utils/calculations';
import {
  buildClientWeeklyWeightRecord,
  getWeeklyWeightReminderState,
  resolveClientBodyCompositionSummary,
} from '../utils/clientWeight';
import {
  blockInvalidNumericKeyDown,
  exceedsNumericLimit,
  MAX_BODY_WEIGHT_KG,
  sanitizeDecimalInput,
  WEIGHT_MAX_ERROR,
} from '../utils/numericInput';
import { CustomDatePicker } from './CustomDatePicker';
import { AccordionCard } from './ui/AccordionCard';
import { ClientSkinfoldsProgressSection } from './ClientSkinfoldsProgressSection';

interface ClientWeeklyWeightCardProps {
  theme: ThemeMode;
  client: ClientProfile;
  todayIso: string;
  isPersonalProfile?: boolean;
  onSaveMeasurement: (record: MeasurementRecord) => void;
  onGoToHistory: () => void;
  onGoToFullEvaluation?: () => void;
}

const BODY_WEIGHT_PROTOCOL =
  PROTOCOL_GUIDE_SECTIONS.find((s) => s.id === 'peso') ?? PROTOCOL_GUIDE_SECTIONS[0];

export function ClientWeeklyWeightCard({
  theme,
  client,
  todayIso,
  isPersonalProfile = false,
  onSaveMeasurement,
  onGoToHistory,
  onGoToFullEvaluation,
}: ClientWeeklyWeightCardProps) {
  const [dateIso, setDateIso] = useState<string>(() => todayIso || getTodayIsoDate());
  const [weightInput, setWeightInput] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [allowExtraEntry, setAllowExtraEntry] = useState(false);

  useEffect(() => {
    setDateIso(todayIso || getTodayIsoDate());
    setWeightInput('');
    setError(null);
    setSavedFeedback(false);
    setAllowExtraEntry(false);
  }, [client.id]);

  useEffect(() => {
    setDateIso(todayIso || getTodayIsoDate());
  }, [todayIso]);

  const summary = useMemo(
    () => resolveClientBodyCompositionSummary(client),
    [client]
  );

  const reminder = useMemo(
    () => getWeeklyWeightReminderState(client.measurements, todayIso),
    [client.measurements, todayIso]
  );

  const savedDates = useMemo(
    () => client.measurements.map((m) => m.date),
    [client.measurements]
  );

  const effectiveHeightCm = useMemo(() => {
    if (summary.latestFullRecord && summary.latestFullRecord.heightCm > 0) {
      return summary.latestFullRecord.heightCm;
    }
    if (summary.latestRecord && summary.latestRecord.heightCm > 0) {
      return summary.latestRecord.heightCm;
    }
    const defHeight = Number(client.defaults.heightCm.replace(',', '.'));
    return Number.isFinite(defHeight) && defHeight > 0 ? defHeight : null;
  }, [summary.latestFullRecord, summary.latestRecord, client.defaults.heightCm]);

  const parsedWeight = parseNumericInput(weightInput);
  const weightExceedsMax = exceedsNumericLimit(weightInput, MAX_BODY_WEIGHT_KG);
  const previewBmi = useMemo(() => {
    if (
      parsedWeight === null ||
      parsedWeight <= 0 ||
      parsedWeight > MAX_BODY_WEIGHT_KG ||
      !effectiveHeightCm
    ) {
      return null;
    }
    const hM = effectiveHeightCm / 100;
    return Number((parsedWeight / (hM * hM)).toFixed(1));
  }, [parsedWeight, effectiveHeightCm]);

  const handleSaveWeeklyWeight = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const liveToday = getTodayIsoDate();
    if (!dateIso || dateIso > liveToday) {
      setError('Non è possibile selezionare una data futura.');
      return;
    }

    if (parsedWeight !== null && parsedWeight > MAX_BODY_WEIGHT_KG) {
      setError(WEIGHT_MAX_ERROR);
      return;
    }

    if (parsedWeight === null || parsedWeight < 20) {
      setError('Inserisci un peso valido tra 20 e 150 kg.');
      return;
    }

    const record = buildClientWeeklyWeightRecord({
      client,
      weightKg: parsedWeight,
      dateIso,
    });

    onSaveMeasurement(record);
    setWeightInput('');
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 2400);
  };

  const fullRec = summary.latestFullRecord;
  const showEntryForm =
    reminder.shouldShowWeeklyWeightEntry || (isPersonalProfile && allowExtraEntry);

  return (
    <div className="space-y-3.5">
      {/* Sunday-only Weekly Weight Reminder (local Sunday 00:00–23:59) */}
      {reminder.isSundayReminderActive && (
        <div
          role="status"
          className="rounded-xl bg-white dark:bg-[#111113] border border-[#2563EB]/40 dark:border-[#3B82F6]/40 px-4 py-3 flex items-start gap-2.5"
        >
          <CalendarClock
            strokeWidth={1.75}
            className="w-4 h-4 text-blue-700 dark:text-[#3B82F6] shrink-0 mt-0.5"
          />
          <div className="min-w-0">
            <div className="text-[12px] font-semibold text-blue-700 dark:text-[#3B82F6]">
              {reminder.headline}
            </div>
            <p className="text-[12px] text-slate-600 dark:text-[#8E8E93] mt-0.5 leading-relaxed">
              {reminder.detail}
            </p>
          </div>
        </div>
      )}

      {/* Personal Profile Confirmation when weekly weight is already logged */}
      {isPersonalProfile && !showEntryForm && (
        <section className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-800 dark:text-white">
              <Check strokeWidth={2} className="w-4 h-4 text-emerald-800 dark:text-[#10B981] shrink-0" />
              <span>Peso settimanale registrato</span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-[#8E8E93] mt-0.5">
              Hai già salvato una pesata per questa settimana. Puoi comunque aggiungerne un&apos;altra o avviare una valutazione completa.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAllowExtraEntry(true)}
              className="h-9 px-3 rounded-[10px] border border-slate-200/90 dark:border-[#222225] bg-[#F5F7FA] hover:bg-slate-200/80 dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] text-xs font-semibold text-slate-800 dark:text-white transition-colors cursor-pointer"
            >
              Aggiungi pesata
            </button>
            {onGoToFullEvaluation && (
              <button
                type="button"
                onClick={onGoToFullEvaluation}
                className="h-9 px-3 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Plus strokeWidth={1.75} className="w-3.5 h-3.5" />
                <span>Valutazione completa</span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* Dedicated Weekly Weight Entry Card */}
      {showEntryForm && (
        <section className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold tracking-tight text-slate-800 dark:text-white">
                Registra peso settimanale
              </h2>
              <p className="text-[11px] text-slate-600 dark:text-[#8E8E93] mt-0.5">
                {isPersonalProfile
                  ? 'Aggiorna peso e BMI mantenendo intatti FM%, FFM%, pliche e circonferenze'
                  : 'Aggiorna peso e BMI mantenendo intatti FM%, FFM%, pliche e indici del professionista'}
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveWeeklyWeight} noValidate className="p-4 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                  Data pesata
                </label>
                <CustomDatePicker
                  value={dateIso}
                  onChange={(nextIso) => {
                    setDateIso(nextIso);
                    setError(null);
                  }}
                  markedDates={savedDates}
                  accent="blue"
                  ariaLabel="Data pesata settimanale"
                  disableFutureDates
                />
              </div>

              <div>
                <label
                  htmlFor="client-weekly-weight-input"
                  className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1"
                >
                  Peso corporeo (kg)
                </label>
                <div className="relative">
                  <input
                    id="client-weekly-weight-input"
                    type="number"
                    min={0}
                    max={MAX_BODY_WEIGHT_KG}
                    step="0.1"
                    inputMode="decimal"
                    autoComplete="off"
                    value={weightInput}
                    onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                    onChange={(e) => {
                      const nextVal = sanitizeDecimalInput(e.target.value);
                      setWeightInput(nextVal);
                      if (exceedsNumericLimit(nextVal, MAX_BODY_WEIGHT_KG)) {
                        setError(WEIGHT_MAX_ERROR);
                      } else {
                        setError(null);
                      }
                    }}
                    placeholder={
                      summary.weightKg !== null ? summary.weightKg.toFixed(1) : 'Es. 72.4'
                    }
                    aria-invalid={weightExceedsMax}
                    className={`w-full h-10 pl-3 pr-10 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border text-[14px] font-semibold tabular-nums text-slate-800 dark:text-white placeholder:text-slate-400 placeholder:font-normal focus:outline-none transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                      weightExceedsMax
                        ? 'border-[#DC2626] dark:border-[#EF4444] bg-white dark:bg-[#111113]'
                        : 'border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-slate-800'
                    }`}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-600 dark:text-[#8E8E93] pointer-events-none">
                    kg
                  </span>
                </div>
                {weightExceedsMax && (
                  <p
                    role="alert"
                    className="mt-1 text-[11px] font-medium text-red-700 dark:text-[#EF4444]"
                  >
                    {WEIGHT_MAX_ERROR}
                  </p>
                )}
              </div>
            </div>

            {previewBmi !== null && (
              <div className="px-3 py-2 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-600 dark:text-[#8E8E93]">
                  BMI stimato (altezza {effectiveHeightCm} cm)
                </span>
                <span className="font-semibold tabular-nums text-blue-700 dark:text-[#3B82F6]">
                  {previewBmi.toFixed(1)} kg/m²
                </span>
              </div>
            )}

            {error && !weightExceedsMax && (
              <p
                role="alert"
                className="text-xs font-medium text-red-700 dark:text-[#EF4444]"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full h-10 px-4 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              {savedFeedback ? (
                <>
                  <Check strokeWidth={2} className="w-4 h-4" />
                  <span>Peso settimanale salvato</span>
                </>
              ) : (
                <>
                  <Save strokeWidth={1.75} className="w-4 h-4" />
                  <span>Salva peso settimanale</span>
                </>
              )}
            </button>
          </form>
        </section>
      )}

      {/* Compact Accordion: Body Weight Protocol Guide (always visible on Personal Profile) */}
      {(isPersonalProfile || reminder.shouldShowWeeklyWeightEntry || reminder.isSundayReminderActive) && (
        <AccordionCard
          title="Protocollo Peso Corporeo"
          subtitle="Linee guida per una pesata standardizzata"
          preview="6 regole"
          previewTone="blue"
        >
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-800 dark:text-white">
              {BODY_WEIGHT_PROTOCOL.title}
            </div>
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-[#8E8E93] leading-relaxed">
              {BODY_WEIGHT_PROTOCOL.bullets.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span
                    className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#2563EB] dark:bg-[#3B82F6] shrink-0"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </AccordionCard>
      )}

      {/* Anthropometry Summary from Full Evaluations */}
      <section className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold tracking-tight text-slate-800 dark:text-white">
              Antropometria
            </h2>
            <p className="text-[11px] text-slate-600 dark:text-[#8E8E93] tabular-nums mt-0.5">
              {isPersonalProfile
                ? summary.fullEvalDate
                  ? `Ultima valutazione completa: ${formatItalianDate(summary.fullEvalDate)}`
                  : 'Nessuna valutazione antropometrica completa ancora registrata'
                : summary.fullEvalDate
                ? `Ultima valutazione professionista: ${formatItalianDate(summary.fullEvalDate)}`
                : 'Dati clinici in sola lettura'}
            </p>
          </div>

          <button
            type="button"
            onClick={onGoToHistory}
            className="text-xs font-medium text-blue-700 dark:text-[#3B82F6] hover:opacity-80 inline-flex items-center gap-0.5 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Storico</span>
            <ChevronRight strokeWidth={1.75} className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-slate-200/80 dark:divide-[#222225]">
          <div className="p-3.5">
            <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">Peso</div>
            <div className="mt-1 text-lg font-semibold tabular-nums text-slate-800 dark:text-white">
              {summary.weightKg !== null ? `${summary.weightKg.toFixed(1)} kg` : '—'}
            </div>
            {summary.weightDate && (
              <div className="text-[10px] tabular-nums text-slate-600 dark:text-[#8E8E93] mt-0.5">
                {formatItalianDate(summary.weightDate)}
              </div>
            )}
          </div>

          <div className="p-3.5">
            <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">BMI</div>
            <div className="mt-1 text-lg font-semibold tabular-nums text-slate-800 dark:text-white">
              {summary.bmi !== null ? summary.bmi.toFixed(1) : '—'}
            </div>
            {summary.bmiLabel && (
              <div className="text-[10px] text-slate-600 dark:text-[#8E8E93] mt-0.5 truncate">
                {summary.bmiLabel}
              </div>
            )}
          </div>

          <div className="p-3.5">
            <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">FM%</div>
            <div className="mt-1 text-lg font-semibold tabular-nums text-blue-700 dark:text-[#3B82F6]">
              {summary.fmPercent !== null ? `${summary.fmPercent.toFixed(1)}%` : '—'}
            </div>
            {summary.sum8Isak !== null && (
              <div className="text-[10px] tabular-nums text-slate-600 dark:text-[#8E8E93] mt-0.5">
                Σ8 {summary.sum8Isak.toFixed(1)} mm
              </div>
            )}
          </div>

          <div className="p-3.5">
            <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">FFM%</div>
            <div className="mt-1 text-lg font-semibold tabular-nums text-slate-800 dark:text-white">
              {summary.ffmPercent !== null ? `${summary.ffmPercent.toFixed(1)}%` : '—'}
            </div>
            {summary.ffmKg !== null && (
              <div className="text-[10px] tabular-nums text-slate-600 dark:text-[#8E8E93] mt-0.5">
                {summary.ffmKg.toFixed(1)} kg
              </div>
            )}
          </div>
        </div>

        {fullRec && (fullRec.waistCm !== null || fullRec.hipCm !== null || fullRec.calculated.sum8Isak !== null) && (
          <div className="px-4 py-2.5 border-t border-slate-200/90 dark:border-[#222225] flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93]">
            {fullRec.waistCm !== null && (
              <span>
                Vita: <strong className="font-semibold text-slate-800 dark:text-white">{fullRec.waistCm} cm</strong>
              </span>
            )}
            {fullRec.hipCm !== null && (
              <span>
                Fianchi: <strong className="font-semibold text-slate-800 dark:text-white">{fullRec.hipCm} cm</strong>
              </span>
            )}
            {fullRec.calculated.whtr.value !== null && (
              <span>
                WHtR: <strong className="font-semibold text-slate-800 dark:text-white">{fullRec.calculated.whtr.value.toFixed(2)}</strong>
              </span>
            )}
            {fullRec.calculated.whr.value !== null && (
              <span>
                WHR: <strong className="font-semibold text-slate-800 dark:text-white">{fullRec.calculated.whr.value.toFixed(2)}</strong>
              </span>
            )}
          </div>
        )}
      </section>

      {/* Read-Only Skinfolds Values & Trend from Full Professional Evaluations */}
      <ClientSkinfoldsProgressSection client={client} theme={theme} />
    </div>
  );
}
