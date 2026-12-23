import React, { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Check, ChevronRight, Save } from 'lucide-react';
import type { ClientProfile, MeasurementRecord, ThemeMode } from '../types/anthropometry';
import { PROTOCOL_GUIDE_SECTIONS } from '../utils/anthropometryProtocol';
import { formatItalianDate, getTodayIsoDate, parseNumericInput } from '../utils/calculations';
import {
  buildClientWeeklyWeightRecord,
  getWeeklyWeightReminderState,
  resolveClientBodyCompositionSummary,
} from '../utils/clientWeight';
import { blockInvalidNumericKeyDown, sanitizeDecimalInput } from '../utils/numericInput';
import { CustomDatePicker } from './CustomDatePicker';
import { AccordionCard } from './ui/AccordionCard';
import { ClientSkinfoldsProgressSection } from './ClientSkinfoldsProgressSection';

interface ClientWeeklyWeightCardProps {
  theme: ThemeMode;
  client: ClientProfile;
  todayIso: string;
  onSaveMeasurement: (record: MeasurementRecord) => void;
  onGoToHistory: () => void;
}

const BODY_WEIGHT_PROTOCOL =
  PROTOCOL_GUIDE_SECTIONS.find((s) => s.id === 'peso') ?? PROTOCOL_GUIDE_SECTIONS[0];

export function ClientWeeklyWeightCard({
  theme,
  client,
  todayIso,
  onSaveMeasurement,
  onGoToHistory,
}: ClientWeeklyWeightCardProps) {
  const [dateIso, setDateIso] = useState<string>(() => todayIso || getTodayIsoDate());
  const [weightInput, setWeightInput] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = useState(false);

  useEffect(() => {
    setDateIso(todayIso || getTodayIsoDate());
    setWeightInput('');
    setError(null);
    setSavedFeedback(false);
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
  const previewBmi = useMemo(() => {
    if (parsedWeight === null || parsedWeight <= 0 || !effectiveHeightCm) return null;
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

    if (parsedWeight === null || parsedWeight < 20 || parsedWeight > 300) {
      setError('Inserisci un peso valido tra 20 e 300 kg.');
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
            className="w-4 h-4 text-[#2563EB] dark:text-[#3B82F6] shrink-0 mt-0.5"
          />
          <div className="min-w-0">
            <div className="text-[12px] font-semibold text-[#2563EB] dark:text-[#3B82F6]">
              {reminder.headline}
            </div>
            <p className="text-[12px] text-[#6E6E73] dark:text-[#8E8E93] mt-0.5 leading-relaxed">
              {reminder.detail}
            </p>
          </div>
        </div>
      )}

      {/* Dedicated Client Weekly Weight Entry Card — hidden once saved for current Mon–Sun week */}
      {reminder.shouldShowWeeklyWeightEntry && (
        <section className="rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E5E5EA] dark:border-[#222225] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold tracking-tight text-[#111113] dark:text-white">
                Registra peso settimanale
              </h2>
              <p className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93] mt-0.5">
                Aggiorna peso e BMI mantenendo intatti FM%, FFM%, pliche e indici del professionista
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveWeeklyWeight} className="p-4 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93] mb-1">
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
                  className="block text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93] mb-1"
                >
                  Peso corporeo (kg)
                </label>
                <div className="relative">
                  <input
                    id="client-weekly-weight-input"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={weightInput}
                    onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                    onChange={(e) => {
                      setWeightInput(sanitizeDecimalInput(e.target.value, 300, weightInput));
                      setError(null);
                    }}
                    placeholder={
                      summary.weightKg !== null ? summary.weightKg.toFixed(1) : 'Es. 72.4'
                    }
                    className="w-full h-10 pl-3 pr-10 rounded-[10px] bg-[#F2F2F7] dark:bg-[#1C1C1E] border border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-[#111113] text-[14px] font-semibold tabular-nums text-[#111113] dark:text-white placeholder:text-[#8E8E93] placeholder:font-normal focus:outline-none transition-colors"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#6E6E73] dark:text-[#8E8E93] pointer-events-none">
                    kg
                  </span>
                </div>
              </div>
            </div>

            {previewBmi !== null && (
              <div className="px-3 py-2 rounded-[10px] bg-[#F5F5F7] dark:bg-[#1C1C1E] flex items-center justify-between gap-2 text-xs">
                <span className="text-[#6E6E73] dark:text-[#8E8E93]">
                  BMI stimato (altezza {effectiveHeightCm} cm)
                </span>
                <span className="font-semibold tabular-nums text-[#2563EB] dark:text-[#3B82F6]">
                  {previewBmi.toFixed(1)} kg/m²
                </span>
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="text-xs font-medium text-[#DC2626] dark:text-[#EF4444]"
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

      {/* Compact Accordion: Body Weight Protocol Guide (shown when entry is open or on Sunday reminder) */}
      {(reminder.shouldShowWeeklyWeightEntry || reminder.isSundayReminderActive) && (
        <AccordionCard
          title="Protocollo Peso Corporeo"
          subtitle="Linee guida per una pesata standardizzata"
          preview="6 regole"
          previewTone="blue"
        >
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#111113] dark:text-white">
              {BODY_WEIGHT_PROTOCOL.title}
            </div>
            <ul className="space-y-1.5 text-xs text-[#6E6E73] dark:text-[#8E8E93] leading-relaxed">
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

      {/* Read-Only Anthropometry Summary from Operator Evaluations */}
      <section className="rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E5E5EA] dark:border-[#222225] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold tracking-tight text-[#111113] dark:text-white">
              Antropometria
            </h2>
            <p className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93] tabular-nums mt-0.5">
              {summary.fullEvalDate
                ? `Ultima valutazione professionista: ${formatItalianDate(summary.fullEvalDate)}`
                : 'Dati clinici in sola lettura'}
            </p>
          </div>

          <button
            type="button"
            onClick={onGoToHistory}
            className="text-xs font-medium text-[#2563EB] dark:text-[#3B82F6] hover:opacity-80 inline-flex items-center gap-0.5 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Storico</span>
            <ChevronRight strokeWidth={1.75} className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-[#E5E5EA] dark:divide-[#222225]">
          <div className="p-3.5">
            <div className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">Peso</div>
            <div className="mt-1 text-lg font-semibold tabular-nums text-[#111113] dark:text-white">
              {summary.weightKg !== null ? `${summary.weightKg.toFixed(1)} kg` : '—'}
            </div>
            {summary.weightDate && (
              <div className="text-[10px] tabular-nums text-[#6E6E73] dark:text-[#8E8E93] mt-0.5">
                {formatItalianDate(summary.weightDate)}
              </div>
            )}
          </div>

          <div className="p-3.5">
            <div className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">BMI</div>
            <div className="mt-1 text-lg font-semibold tabular-nums text-[#111113] dark:text-white">
              {summary.bmi !== null ? summary.bmi.toFixed(1) : '—'}
            </div>
            {summary.bmiLabel && (
              <div className="text-[10px] text-[#6E6E73] dark:text-[#8E8E93] mt-0.5 truncate">
                {summary.bmiLabel}
              </div>
            )}
          </div>

          <div className="p-3.5">
            <div className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">FM%</div>
            <div className="mt-1 text-lg font-semibold tabular-nums text-[#2563EB] dark:text-[#3B82F6]">
              {summary.fmPercent !== null ? `${summary.fmPercent.toFixed(1)}%` : '—'}
            </div>
            {summary.sum8Isak !== null && (
              <div className="text-[10px] tabular-nums text-[#6E6E73] dark:text-[#8E8E93] mt-0.5">
                Σ8 {summary.sum8Isak.toFixed(1)} mm
              </div>
            )}
          </div>

          <div className="p-3.5">
            <div className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">FFM%</div>
            <div className="mt-1 text-lg font-semibold tabular-nums text-[#111113] dark:text-white">
              {summary.ffmPercent !== null ? `${summary.ffmPercent.toFixed(1)}%` : '—'}
            </div>
            {summary.ffmKg !== null && (
              <div className="text-[10px] tabular-nums text-[#6E6E73] dark:text-[#8E8E93] mt-0.5">
                {summary.ffmKg.toFixed(1)} kg
              </div>
            )}
          </div>
        </div>

        {fullRec && (fullRec.waistCm !== null || fullRec.hipCm !== null || fullRec.calculated.sum8Isak !== null) && (
          <div className="px-4 py-2.5 border-t border-[#E5E5EA] dark:border-[#222225] flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] tabular-nums text-[#6E6E73] dark:text-[#8E8E93]">
            {fullRec.waistCm !== null && (
              <span>
                Vita: <strong className="font-semibold text-[#111113] dark:text-white">{fullRec.waistCm} cm</strong>
              </span>
            )}
            {fullRec.hipCm !== null && (
              <span>
                Fianchi: <strong className="font-semibold text-[#111113] dark:text-white">{fullRec.hipCm} cm</strong>
              </span>
            )}
            {fullRec.calculated.whtr.value !== null && (
              <span>
                WHtR: <strong className="font-semibold text-[#111113] dark:text-white">{fullRec.calculated.whtr.value.toFixed(2)}</strong>
              </span>
            )}
            {fullRec.calculated.whr.value !== null && (
              <span>
                WHR: <strong className="font-semibold text-[#111113] dark:text-white">{fullRec.calculated.whr.value.toFixed(2)}</strong>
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
