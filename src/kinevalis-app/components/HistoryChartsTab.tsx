import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Eye,
  Plus,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type {
  AppRole,
  ClientProfile,
  MeasurementRecord,
  ThemeMode,
} from '../types/anthropometry';
import {
  compareMeasurements,
  formatHoursCompact,
  getHydrationLabel,
  getMenstrualHormonalPhaseLabel,
  getProtocolStatusTextClass,
  STANDARDIZATION_MODE_META,
} from '../utils/anthropometryProtocol';
import {
  formatItalianDate,
  formatShortChartDate,
  getBadgeClasses,
  getTodayIsoDate,
} from '../utils/calculations';
import {
  getWeeklyWeightReminderState,
  hasValidWeight,
  isClientWeightMeasurement,
  resolveClientBodyCompositionSummary,
} from '../utils/clientWeight';
import { CustomSelect } from './ui/CustomSelect';
import { useKvoTheme } from '../context/KvoThemeContext';
import { AccordionCard } from './ui/AccordionCard';
import { ClientSkinfoldsProgressSection } from './ClientSkinfoldsProgressSection';

interface HistoryChartsTabProps {
  role: AppRole;
  theme: ThemeMode;
  client: ClientProfile;
  todayIso?: string;
  clientName: string;
  measurements: MeasurementRecord[];
  onEditMeasurement: (record: MeasurementRecord) => void;
  onDeleteMeasurement: (id: string) => void;
  onGoToNewMeasurement: () => void;
}

interface ChartPoint {
  id: string;
  dateLabel: string;
  fullDate: string;
  weightKg: number | null;
  sum8Isak: number | null;
  bmi: number | null;
  fmPercent: number | null;
  isClientWeight: boolean;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number | null;
    color?: string;
    dataKey?: string;
    payload?: ChartPoint;
  }>;
}

function DualChartTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const fullDate = payload[0]?.payload?.fullDate ?? '';
  const isClientWeight = Boolean(payload[0]?.payload?.isClientWeight);

  return (
    <div className="rounded-lg bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none px-3 py-2">
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] tabular-nums">
          {fullDate}
        </span>
        {isClientWeight && (
          <span className="text-[10px] font-semibold text-blue-700 dark:text-[#3B82F6]">
            Peso cliente
          </span>
        )}
      </div>
      <div className="space-y-0.5">
        {payload.map((entry) => {
          const val = entry.value;
          let unit = '';
          if (entry.dataKey === 'weightKg') unit = ' kg';
          if (entry.dataKey === 'sum8Isak') unit = ' mm';
          if (entry.dataKey === 'bmi') unit = ' kg/m²';
          if (entry.dataKey === 'fmPercent') unit = '%';

          return (
            <div
              key={entry.dataKey}
              className="flex items-center justify-between gap-4 text-[12px]"
            >
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-[#8E8E93]">
                <span
                  className="w-2 h-0.5 rounded-full shrink-0"
                  style={{ backgroundColor: entry.color }}
                />
                {entry.name}
              </span>
              <span className="font-semibold tabular-nums text-slate-800 dark:text-[#FFFFFF]">
                {typeof val === 'number' ? `${val.toFixed(1)}${unit}` : '—'}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function HistoryChartsTab({
  role,
  theme,
  client,
  todayIso,
  clientName,
  measurements,
  onEditMeasurement,
  onDeleteMeasurement,
  onGoToNewMeasurement,
}: HistoryChartsTabProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const { isKvoTheme, palette: kvoPalette } = useKvoTheme();
  const isDark = theme === 'dark';
  const isClientView = role === 'client';

  const summary = useMemo(
    () => resolveClientBodyCompositionSummary(client),
    [client]
  );

  const weeklyWeightState = useMemo(
    () => getWeeklyWeightReminderState(measurements, todayIso || getTodayIsoDate()),
    [measurements, todayIso]
  );

  const chartColors = useMemo(
    () =>
      isKvoTheme
        ? {
            grid: kvoPalette.cardBorder,
            tickText: kvoPalette.textSecondary,
            dotFill: kvoPalette.cardBg,
            primary: kvoPalette.valutazione,
            secondary: kvoPalette.textSecondary,
          }
        : {
            grid: isDark ? '#222225' : '#E2E8F0',
            tickText: isDark ? '#8E8E93' : '#475569',
            dotFill: isDark ? '#111113' : '#FFFFFF',
            primary: isDark ? '#3B82F6' : '#2563EB',
            secondary: isDark ? '#8E8E93' : '#475569',
          },
    [isDark, isKvoTheme, kvoPalette]
  );

  // Chronological ascending for charts (client_weight points integrate on Weight & BMI; null skinfolds/FM% connect cleanly)
  const chartData = useMemo<ChartPoint[]>(() => {
    const sorted = [...measurements].sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.createdAt.localeCompare(b.createdAt);
    });
    return sorted.map((m) => ({
      id: m.id,
      dateLabel: formatShortChartDate(m.date),
      fullDate: formatItalianDate(m.date),
      weightKg: m.weightKg,
      sum8Isak: m.calculated.sum8Isak,
      bmi: m.calculated.bmi.value,
      fmPercent: m.calculated.fmPercent,
      isClientWeight: isClientWeightMeasurement(m),
    }));
  }, [measurements]);

  // Reverse chronological (most recent first) for history list
  const sortedList = useMemo(() => {
    return [...measurements].sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [measurements]);

  const latest = sortedList[0] ?? null;
  const previous = sortedList[1] ?? null;

  const [compareBaseId, setCompareBaseId] = useState<string>(() => previous?.id ?? '');
  const [compareTargetId, setCompareTargetId] = useState<string>(() => latest?.id ?? '');

  useEffect(() => {
    const validIds = new Set(sortedList.map((m) => m.id));
    if (sortedList.length < 2) {
      setCompareBaseId('');
      setCompareTargetId('');
      return;
    }
    setCompareTargetId((prev) => (prev && validIds.has(prev) ? prev : sortedList[0].id));
    setCompareBaseId((prev) => (prev && validIds.has(prev) ? prev : sortedList[1].id));
  }, [sortedList]);

  const latestVsPreviousComparison = useMemo(() => {
    if (isClientView || !latest || !previous) return null;
    if (isClientWeightMeasurement(latest) || isClientWeightMeasurement(previous)) {
      return null;
    }
    return compareMeasurements(previous, latest);
  }, [isClientView, latest, previous]);

  const compareBaseRecord = useMemo(
    () => sortedList.find((m) => m.id === compareBaseId) ?? previous,
    [sortedList, compareBaseId, previous]
  );

  const compareTargetRecord = useMemo(
    () => sortedList.find((m) => m.id === compareTargetId) ?? latest,
    [sortedList, compareTargetId, latest]
  );

  const activeComparison = useMemo(() => {
    if (!compareBaseRecord || !compareTargetRecord || compareBaseRecord.id === compareTargetRecord.id) {
      return null;
    }
    return compareMeasurements(compareBaseRecord, compareTargetRecord);
  }, [compareBaseRecord, compareTargetRecord]);

  const isDefaultComparison =
    Boolean(previous && latest) &&
    compareBaseRecord?.id === previous?.id &&
    compareTargetRecord?.id === latest?.id;

  const recordsWithWeight = useMemo(
    () => sortedList.filter(hasValidWeight),
    [sortedList]
  );

  const weightDelta =
    recordsWithWeight.length >= 2
      ? Number((recordsWithWeight[0].weightKg - recordsWithWeight[1].weightKg).toFixed(1))
      : null;

  const formatSigned = (diff: number, unit: string) =>
    `${diff > 0 ? '+' : ''}${diff.toFixed(1)} ${unit}`;

  const formatBoolItalian = (val: boolean | null | undefined): string => {
    if (val === true) return 'Sì';
    if (val === false) return 'No';
    return 'Non indicato';
  };

  if (measurements.length === 0) {
    return (
      <div className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none px-5 py-10 text-center max-w-lg mx-auto">
        <TrendingUp
          className="w-6 h-6 text-slate-600 dark:text-[#8E8E93] mx-auto mb-3"
          strokeWidth={1.75}
        />
        <h2 className="text-[15px] font-semibold text-slate-800 dark:text-[#FFFFFF]">
          {isClientView
            ? `Nessun dato registrato per ${clientName}`
            : `Nessuna valutazione per ${clientName}`}
        </h2>
        <p className="text-[12px] text-slate-600 dark:text-[#8E8E93] mt-1.5 max-w-xs mx-auto leading-relaxed">
          {isClientView
            ? 'Registra il tuo peso settimanale o attendi la prima valutazione del professionista.'
            : 'Salva la prima misurazione per visualizzare grafici e archivio antropometrico.'}
        </p>
        <button
          type="button"
          onClick={onGoToNewMeasurement}
          className="mt-5 inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-semibold text-[13px] transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" strokeWidth={1.75} />
          <span>{isClientView ? 'Registra peso settimanale' : 'Aggiungi Valutazione'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {/* Top Essential Summary: 3 Key Metrics + Quick Action */}
      {latest && (
        <section className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden">
          <div className="grid grid-cols-3 divide-x divide-slate-200/80 dark:divide-[#222225]">
            <div className="p-3.5 sm:p-4">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] truncate">
                  Peso attuale
                </span>
                {!isClientView && summary.weightIsFromClient && (
                  <span className="text-[10px] font-semibold text-blue-700 dark:text-[#3B82F6] shrink-0">
                    Peso cliente
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-[20px] sm:text-[22px] font-semibold tabular-nums tracking-tight leading-none text-slate-800 dark:text-[#FFFFFF]">
                  {summary.weightKg !== null ? summary.weightKg.toFixed(1) : '—'}
                </span>
                <span className="text-[11px] text-slate-600 dark:text-[#8E8E93]">kg</span>
              </div>
              <div
                className={`text-[11px] mt-1 tabular-nums truncate ${
                  weightDelta !== null && weightDelta < 0
                    ? 'text-emerald-800 dark:text-[#10B981] font-medium'
                    : 'text-slate-600 dark:text-[#8E8E93]'
                }`}
              >
                {weightDelta !== null
                  ? formatSigned(weightDelta, 'kg')
                  : summary.weightKg === null
                  ? 'Solo da cliente'
                  : 'Prima misura'}
              </div>
            </div>

            <div className="p-3.5 sm:p-4">
              <div className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
                Massa grassa
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-[20px] sm:text-[22px] font-semibold tabular-nums tracking-tight leading-none text-blue-700 dark:text-[#3B82F6]">
                  {summary.fmPercent !== null ? summary.fmPercent.toFixed(1) : '—'}
                </span>
                <span className="text-[11px] text-slate-600 dark:text-[#8E8E93]">%</span>
              </div>
              <div className="text-[11px] text-slate-600 dark:text-[#8E8E93] mt-1 tabular-nums truncate">
                {summary.sum8Isak !== null
                  ? `Σ8 ${summary.sum8Isak.toFixed(1)} mm`
                  : summary.filledIsakCount > 0
                  ? `${summary.filledIsakCount}/8 ISAK`
                  : '—'}
              </div>
            </div>

            <div className="p-3.5 sm:p-4">
              <div className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
                {isClientView ? 'BMI' : 'BMI & BMR'}
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-[20px] sm:text-[22px] font-semibold tabular-nums tracking-tight leading-none text-slate-800 dark:text-[#FFFFFF]">
                  {summary.bmi !== null ? summary.bmi.toFixed(1) : '—'}
                </span>
              </div>
              <div className="text-[11px] text-slate-600 dark:text-[#8E8E93] mt-1 tabular-nums truncate">
                {!isClientView && summary.bmrKcal !== null
                  ? `BMR ${summary.bmrKcal}`
                  : summary.bmiLabel ?? '—'}
              </div>
            </div>
          </div>

          <div className="px-4 py-2.5 border-t border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-2">
            <span className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93] truncate">
              Ultima misura: {formatItalianDate(latest.date)}
              {summary.ffmKg !== null ? ` · FFM ${summary.ffmKg.toFixed(1)} kg` : ''}
              {!isClientView && latest.protocolEvaluation
                ? ` · ${latest.protocolEvaluation.shortLabel}`
                : ''}
            </span>
            {(!isClientView || weeklyWeightState.shouldShowWeeklyWeightEntry) && (
              <button
                type="button"
                onClick={onGoToNewMeasurement}
                className="inline-flex items-center gap-1 text-[12px] font-semibold text-blue-700 dark:text-[#3B82F6] hover:opacity-80 transition-opacity cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                <span>{isClientView ? 'Registra peso' : 'Nuova'}</span>
              </button>
            )}
          </div>

          {!isClientView &&
            latestVsPreviousComparison &&
            latestVsPreviousComparison.compatibilityWarnings.length > 0 && (
              <div className="px-4 py-2 border-t border-slate-200/90 dark:border-[#222225] bg-slate-100/75 dark:bg-[#1C1C1E]/50 flex items-start gap-2 text-[11px] leading-snug text-amber-800 dark:text-[#F59E0B]">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>
                  Variazione rispetto alla precedente calcolata con condizioni pre-test o protocollo
                  non omogenei ({latestVsPreviousComparison.compatibilityWarnings.length}{' '}
                  {latestVsPreviousComparison.compatibilityWarnings.length === 1
                    ? 'differenza'
                    : 'differenze'}
                  ). Apri “Confronto Valutazioni” per i dettagli.
                </span>
              </div>
            )}
        </section>
      )}

      {/* Client View Dedicated Read-Only Skinfolds Progress Accordion (Filtered to Full Professional Evaluations) */}
      {isClientView && (
        <ClientSkinfoldsProgressSection client={client} theme={theme} asAccordion />
      )}

      {/* Accordion 0: Confronto Valutazioni (Operator View only — contains clinical Pre-Test & WHO/NIH comparability) */}
      {!isClientView && sortedList.length >= 2 && compareBaseRecord && compareTargetRecord && (
        <AccordionCard
          title="Confronto Valutazioni"
          subtitle="Automatico con precedente o selezione libera di due date"
          preview={
            activeComparison
              ? activeComparison.compatibilityWarnings.length > 0
                ? `${activeComparison.compatibilityWarnings.length} ${
                    activeComparison.compatibilityWarnings.length === 1 ? 'avviso' : 'avvisi'
                  }`
                : 'Condizioni omogenee'
              : 'Seleziona 2 date'
          }
          previewTone={
            activeComparison
              ? activeComparison.compatibilityWarnings.length > 0
                ? 'amber'
                : 'emerald'
              : 'neutral'
          }
        >
          <div className="space-y-3.5">
            {/* Free Date Selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="compare-base"
                  className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1"
                >
                  Riferimento (A)
                </label>
                <CustomSelect
                  id="compare-base"
                  value={compareBaseRecord.id}
                  onChange={(val) => setCompareBaseId(val)}
                  ariaLabel="Seleziona rilevazione di riferimento"
                  size="md"
                  className="tabular-nums"
                  options={sortedList.map((m) => ({
                    value: m.id,
                    label: `${formatItalianDate(m.date)} · ${
                      m.weightKg !== null ? `${m.weightKg.toFixed(1)} kg` : 'Peso —'
                    }${m.waistProtocol ? ` · ${m.waistProtocol}` : ''}`,
                  }))}
                />
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <label
                    htmlFor="compare-target"
                    className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]"
                  >
                    Confronto (B)
                  </label>
                  {!isDefaultComparison && previous && latest && (
                    <button
                      type="button"
                      onClick={() => {
                        setCompareBaseId(previous.id);
                        setCompareTargetId(latest.id);
                      }}
                      className="text-[11px] font-medium text-blue-700 dark:text-[#3B82F6] hover:underline underline-offset-2 cursor-pointer"
                    >
                      Ultima vs Prec.
                    </button>
                  )}
                </div>
                <CustomSelect
                  id="compare-target"
                  value={compareTargetRecord.id}
                  onChange={(val) => setCompareTargetId(val)}
                  ariaLabel="Seleziona rilevazione di confronto"
                  size="md"
                  className="tabular-nums"
                  options={sortedList.map((m) => ({
                    value: m.id,
                    label: `${formatItalianDate(m.date)} · ${
                      m.weightKg !== null ? `${m.weightKg.toFixed(1)} kg` : 'Peso —'
                    }${m.waistProtocol ? ` · ${m.waistProtocol}` : ''}`,
                  }))}
                />
              </div>
            </div>

            {!activeComparison ? (
              <p className="text-[12px] text-slate-600 dark:text-[#8E8E93]">
                Seleziona due rilevazioni differenti per confrontare variazioni e condizioni
                pre-test.
              </p>
            ) : (
              <>
                {/* Interval & Context Summary */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-[#8E8E93] tabular-nums">
                  <span>
                    {formatItalianDate(compareBaseRecord.date)} →{' '}
                    {formatItalianDate(compareTargetRecord.date)}
                  </span>
                  <span>
                    Intervallo:{' '}
                    <strong className="font-semibold text-slate-800 dark:text-white">
                      {Math.abs(activeComparison.daysBetween)}{' '}
                      {Math.abs(activeComparison.daysBetween) === 1 ? 'giorno' : 'giorni'}
                    </strong>
                  </span>
                </div>

                {/* Numeric Deltas Grid (Never blocked) */}
                <div className="grid grid-cols-2 sm:grid-cols-3 border border-slate-200/90 dark:border-[#222225] rounded-[10px] overflow-hidden">
                  {[
                    {
                      label: 'Peso',
                      a:
                        compareBaseRecord.weightKg !== null
                          ? compareBaseRecord.weightKg.toFixed(1)
                          : '—',
                      b:
                        compareTargetRecord.weightKg !== null
                          ? compareTargetRecord.weightKg.toFixed(1)
                          : '—',
                      delta: activeComparison.deltas.weightKg,
                      unit: 'kg',
                    },
                    {
                      label: 'Vita',
                      a: compareBaseRecord.waistCm !== null ? compareBaseRecord.waistCm.toFixed(1) : '—',
                      b: compareTargetRecord.waistCm !== null ? compareTargetRecord.waistCm.toFixed(1) : '—',
                      delta: activeComparison.deltas.waistCm,
                      unit: 'cm',
                    },
                    {
                      label: 'Σ8SKF',
                      a:
                        compareBaseRecord.calculated.sum8Isak !== null
                          ? compareBaseRecord.calculated.sum8Isak.toFixed(1)
                          : '—',
                      b:
                        compareTargetRecord.calculated.sum8Isak !== null
                          ? compareTargetRecord.calculated.sum8Isak.toFixed(1)
                          : '—',
                      delta: activeComparison.deltas.sum8Isak,
                      unit: 'mm',
                    },
                    {
                      label: 'FM%',
                      a:
                        compareBaseRecord.calculated.fmPercent !== null
                          ? compareBaseRecord.calculated.fmPercent.toFixed(1)
                          : '—',
                      b:
                        compareTargetRecord.calculated.fmPercent !== null
                          ? compareTargetRecord.calculated.fmPercent.toFixed(1)
                          : '—',
                      delta: activeComparison.deltas.fmPercent,
                      unit: '%',
                    },
                    {
                      label: 'FFM',
                      a:
                        compareBaseRecord.calculated.ffmKg !== null
                          ? compareBaseRecord.calculated.ffmKg.toFixed(1)
                          : '—',
                      b:
                        compareTargetRecord.calculated.ffmKg !== null
                          ? compareTargetRecord.calculated.ffmKg.toFixed(1)
                          : '—',
                      delta: activeComparison.deltas.ffmKg,
                      unit: 'kg',
                    },
                    {
                      label: 'BMI',
                      a:
                        compareBaseRecord.calculated.bmi.value !== null
                          ? compareBaseRecord.calculated.bmi.value.toFixed(1)
                          : '—',
                      b:
                        compareTargetRecord.calculated.bmi.value !== null
                          ? compareTargetRecord.calculated.bmi.value.toFixed(1)
                          : '—',
                      delta: activeComparison.deltas.bmi,
                      unit: '',
                    },
                  ].map((item, idx) => (
                    <div
                      key={item.label}
                      className={`px-3 py-2.5 border-slate-200/90 dark:border-[#222225] ${
                        idx % 2 === 0 ? 'border-r sm:border-r' : 'sm:border-r'
                      } ${idx % 3 === 2 ? 'sm:border-r-0' : ''} ${
                        idx < 4 ? 'border-b' : ''
                      } ${idx >= 3 ? 'sm:border-b-0' : 'sm:border-b'}`}
                    >
                      <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                        {item.label}
                      </div>
                      <div className="mt-0.5 text-[14px] font-semibold tabular-nums text-slate-800 dark:text-white">
                        {item.delta !== null
                          ? `${item.delta > 0 ? '+' : ''}${item.delta.toFixed(1)}${
                              item.unit ? ` ${item.unit}` : ''
                            }`
                          : '—'}
                      </div>
                      <div className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93]">
                        {item.a} → {item.b}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Methodological Comparability Alert (Non-blocking) */}
                {activeComparison.compatibilityWarnings.length > 0 ? (
                  <div className="rounded-[10px] border border-[#F59E0B]/50 dark:border-[#F59E0B]/40 bg-slate-100/75 dark:bg-[#1C1C1E]/50 p-3 space-y-2">
                    <div className="flex items-center gap-1.5 text-[12px] font-semibold text-amber-800 dark:text-[#F59E0B]">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                      <span>Differenze di contesto nel confronto</span>
                    </div>
                    <ul className="space-y-1 text-[11px] leading-relaxed text-slate-800 dark:text-[#E5E5EA]">
                      {activeComparison.compatibilityWarnings.map((warn) => (
                        <li key={warn} className="flex items-start gap-1.5">
                          <span
                            className="mt-1.5 w-1 h-1 rounded-full bg-[#B45309] dark:bg-[#F59E0B] shrink-0"
                            aria-hidden="true"
                          />
                          <span>{warn}</span>
                        </li>
                      ))}
                    </ul>
                    {activeComparison.guidanceNote && (
                      <p className="pt-1.5 border-t border-slate-200/90 dark:border-[#222225] text-[11px] leading-relaxed text-slate-600 dark:text-[#8E8E93]">
                        {activeComparison.guidanceNote}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-[11px] text-emerald-800 dark:text-[#10B981]">
                    Condizioni pre-test e protocollo circonferenza vita coerenti tra le due
                    valutazioni.
                  </p>
                )}
              </>
            )}
          </div>
        </AccordionCard>
      )}

      {/* Accordion 1: Chart Peso vs Somma 8 Pliche */}
      <AccordionCard
        title="Grafico Peso vs Somma 8 Pliche"
        subtitle="Peso corporeo (kg) e Σ8SKF (mm)"
        preview={
          summary.weightKg !== null || summary.sum8Isak !== null
            ? `${summary.weightKg !== null ? `${summary.weightKg.toFixed(1)} kg` : '—'} · ${
                summary.sum8Isak !== null ? `${summary.sum8Isak.toFixed(1)} mm` : '—'
              }`
            : '—'
        }
        previewTone="blue"
      >
        <div className="flex items-center justify-end gap-3 text-[11px] text-slate-600 dark:text-[#8E8E93] mb-3">
          <span className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-0.5 rounded-full"
              style={{ backgroundColor: chartColors.primary }}
            />
            Peso
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-0.5 rounded-full"
              style={{ backgroundColor: chartColors.secondary }}
            />
            Σ8SKF
          </span>
        </div>

        <div className="h-52 sm:h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 2, left: -16, bottom: 2 }}>
              <defs>
                <linearGradient id="anthroWeightGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={chartColors.primary} stopOpacity={0.12} />
                  <stop offset="100%" stopColor={chartColors.primary} stopOpacity={0} />
                </linearGradient>
                <linearGradient id="anthroSum8Grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={chartColors.secondary} stopOpacity={0.08} />
                  <stop offset="100%" stopColor={chartColors.secondary} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={chartColors.grid} strokeWidth={1} vertical={false} />
              <XAxis
                dataKey="dateLabel"
                tick={{ fill: chartColors.tickText, fontSize: 11 }}
                axisLine={{ stroke: chartColors.grid }}
                tickLine={false}
              />
              <YAxis
                yAxisId="left"
                tick={{ fill: chartColors.tickText, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                domain={['auto', 'auto']}
                width={42}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fill: chartColors.tickText, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                domain={['auto', 'auto']}
                width={42}
              />
              <Tooltip content={<DualChartTooltip />} />
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="weightKg"
                name="Peso"
                stroke={chartColors.primary}
                strokeWidth={2}
                fill="url(#anthroWeightGrad)"
                dot={{
                  r: 3,
                  fill: chartColors.dotFill,
                  stroke: chartColors.primary,
                  strokeWidth: 1.75,
                }}
                activeDot={{
                  r: 4.5,
                  fill: chartColors.primary,
                  stroke: chartColors.dotFill,
                  strokeWidth: 2,
                }}
                connectNulls
              />
              <Area
                yAxisId="right"
                type="monotone"
                dataKey="sum8Isak"
                name="Σ8SKF"
                stroke={chartColors.secondary}
                strokeWidth={2}
                fill="url(#anthroSum8Grad)"
                dot={{
                  r: 3,
                  fill: chartColors.dotFill,
                  stroke: chartColors.secondary,
                  strokeWidth: 1.75,
                }}
                activeDot={{
                  r: 4.5,
                  fill: chartColors.secondary,
                  stroke: chartColors.dotFill,
                  strokeWidth: 2,
                }}
                connectNulls
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        {chartData.length === 1 && (
          <p className="text-[11px] text-slate-600 dark:text-[#8E8E93] mt-2">
            Aggiungi una seconda rilevazione per visualizzare la curva di tendenza.
          </p>
        )}
      </AccordionCard>

      {/* Accordion 2: Chart FM% vs BMI */}
      <AccordionCard
        title="Grafico Massa Grassa (FM%) vs BMI"
        subtitle="Percentuale adiposa e indice di massa corporea"
        preview={
          summary.fmPercent !== null || summary.bmi !== null
            ? `FM ${
                summary.fmPercent !== null ? `${summary.fmPercent.toFixed(1)}%` : '—'
              } · BMI ${summary.bmi !== null ? summary.bmi.toFixed(1) : '—'}`
            : '—'
        }
      >
        <div className="flex items-center justify-end gap-3 text-[11px] text-slate-600 dark:text-[#8E8E93] mb-3">
          <span className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-0.5 rounded-full"
              style={{ backgroundColor: chartColors.primary }}
            />
            FM%
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-0.5 rounded-full"
              style={{ backgroundColor: chartColors.secondary }}
            />
            BMI
          </span>
        </div>

        <div className="h-52 sm:h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 2, left: -16, bottom: 2 }}>
              <defs>
                <linearGradient id="anthroFmGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={chartColors.primary} stopOpacity={0.12} />
                  <stop offset="100%" stopColor={chartColors.primary} stopOpacity={0} />
                </linearGradient>
                <linearGradient id="anthroBmiGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={chartColors.secondary} stopOpacity={0.08} />
                  <stop offset="100%" stopColor={chartColors.secondary} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={chartColors.grid} strokeWidth={1} vertical={false} />
              <XAxis
                dataKey="dateLabel"
                tick={{ fill: chartColors.tickText, fontSize: 11 }}
                axisLine={{ stroke: chartColors.grid }}
                tickLine={false}
              />
              <YAxis
                yAxisId="left"
                tick={{ fill: chartColors.tickText, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                domain={['auto', 'auto']}
                width={42}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fill: chartColors.tickText, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                domain={['auto', 'auto']}
                width={42}
              />
              <Tooltip content={<DualChartTooltip />} />
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="fmPercent"
                name="FM%"
                stroke={chartColors.primary}
                strokeWidth={2}
                fill="url(#anthroFmGrad)"
                dot={{
                  r: 3,
                  fill: chartColors.dotFill,
                  stroke: chartColors.primary,
                  strokeWidth: 1.75,
                }}
                activeDot={{
                  r: 4.5,
                  fill: chartColors.primary,
                  stroke: chartColors.dotFill,
                  strokeWidth: 2,
                }}
                connectNulls
              />
              <Area
                yAxisId="right"
                type="monotone"
                dataKey="bmi"
                name="BMI"
                stroke={chartColors.secondary}
                strokeWidth={2}
                fill="url(#anthroBmiGrad)"
                dot={{
                  r: 3,
                  fill: chartColors.dotFill,
                  stroke: chartColors.secondary,
                  strokeWidth: 1.75,
                }}
                activeDot={{
                  r: 4.5,
                  fill: chartColors.secondary,
                  stroke: chartColors.dotFill,
                  strokeWidth: 2,
                }}
                connectNulls
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        {chartData.length === 1 && (
          <p className="text-[11px] text-slate-600 dark:text-[#8E8E93] mt-2">
            Aggiungi una seconda rilevazione per visualizzare la curva di tendenza.
          </p>
        )}
      </AccordionCard>

      {/* Accordion 3: Archivio Valutazioni / Progressi */}
      <AccordionCard
        title={isClientView ? 'Archivio Progressi' : 'Archivio Valutazioni'}
        subtitle={
          isClientView
            ? 'Valutazioni del professionista in sola lettura e pesi settimanali registrati'
            : 'Dettagli plicometria in sola lettura, pesi cliente ed eliminazione'
        }
        preview={`${measurements.length} ${measurements.length === 1 ? 'misura' : 'misure'}`}
        noPadding
      >
        <div className="divide-y divide-slate-200/80 dark:divide-[#222225]">
          {sortedList.map((rec) => {
            const isExpanded = expandedId === rec.id;
            const isConfirmingDelete = confirmDeleteId === rec.id;
            const isClientWeight = isClientWeightMeasurement(rec);
            const canInspectRow = !isClientView && !isClientWeight;
            const canDeleteRow = !isClientView || isClientWeight;

            return (
              <div key={rec.id}>
                <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : rec.id)}
                    className="flex-1 min-w-0 text-left flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] font-semibold text-slate-800 dark:text-[#FFFFFF] tabular-nums">
                        <span>{formatItalianDate(rec.date)}</span>
                        {isClientWeight && (
                          <span className="px-1.5 py-0.5 rounded-md border border-[#2563EB]/30 dark:border-[#3B82F6]/35 bg-[#2563EB]/10 dark:bg-[#3B82F6]/15 text-[10px] font-semibold text-blue-700 dark:text-[#3B82F6]">
                            Peso cliente
                          </span>
                        )}
                        {!isClientView && !isClientWeight && rec.preTest?.assessmentTime && (
                          <span className="text-[11px] font-normal text-slate-600 dark:text-[#8E8E93]">
                            {rec.preTest.assessmentTime}
                          </span>
                        )}
                        {!isClientWeight && (
                          <>
                            <span className="text-[#E5E5EA] dark:text-[#222225]" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-[12px] font-normal text-slate-600 dark:text-[#8E8E93]">
                              {rec.sex === 'M' ? 'Uomo' : 'Donna'}, {rec.age} anni
                            </span>
                          </>
                        )}
                        {!isClientView && !isClientWeight && rec.protocolEvaluation && (
                          <>
                            <span className="text-[#E5E5EA] dark:text-[#222225]" aria-hidden="true">
                              ·
                            </span>
                            <span
                              className={`text-[11px] font-medium ${getProtocolStatusTextClass(
                                rec.protocolEvaluation.status
                              )}`}
                            >
                              {rec.protocolEvaluation.shortLabel}
                            </span>
                          </>
                        )}
                        {!isClientView && !isClientWeight && rec.waistProtocol && (
                          <>
                            <span className="text-[#E5E5EA] dark:text-[#222225]" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-[11px] font-medium text-blue-700 dark:text-[#3B82F6]">
                              Vita {rec.waistProtocol}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-slate-600 dark:text-[#8E8E93] tabular-nums">
                        <span>
                          <strong className="font-semibold text-slate-800 dark:text-[#FFFFFF]">
                            {rec.weightKg !== null ? rec.weightKg.toFixed(1) : '—'}
                          </strong>{' '}
                          kg
                        </span>
                        <span className="text-[#E5E5EA] dark:text-[#222225]">·</span>
                        <span>
                          BMI{' '}
                          <strong className="font-semibold text-slate-800 dark:text-[#FFFFFF]">
                            {rec.calculated.bmi.value?.toFixed(1) ?? '—'}
                          </strong>
                        </span>
                        {rec.calculated.sum8Isak !== null && (
                          <>
                            <span className="text-[#E5E5EA] dark:text-[#222225]">·</span>
                            <span>
                              Σ8{' '}
                              <strong className="font-semibold text-slate-800 dark:text-[#FFFFFF]">
                                {rec.calculated.sum8Isak.toFixed(1)}
                              </strong>{' '}
                              mm
                            </span>
                          </>
                        )}
                        {rec.calculated.fmPercent !== null && (
                          <>
                            <span className="text-[#E5E5EA] dark:text-[#222225]">·</span>
                            <span>
                              FM{' '}
                              <strong className="font-semibold text-blue-700 dark:text-[#3B82F6]">
                                {rec.calculated.fmPercent.toFixed(1)}%
                              </strong>
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-[11px] font-medium whitespace-nowrap ${getBadgeClasses(
                          rec.calculated.bmi.severity
                        )}`}
                      >
                        {rec.calculated.bmi.label}
                      </span>
                      <span className="text-slate-600 dark:text-[#8E8E93]">
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" strokeWidth={1.75} />
                        ) : (
                          <ChevronDown className="w-4 h-4" strokeWidth={1.75} />
                        )}
                      </span>
                    </div>
                  </button>

                  {/* Row Actions */}
                  {(canInspectRow || canDeleteRow) && (
                    <div className="shrink-0 flex items-center gap-1.5 self-end sm:self-center">
                      {isConfirmingDelete ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteMeasurement(rec.id);
                              setConfirmDeleteId(null);
                            }}
                            className="h-8 px-3 rounded-[8px] bg-[#DC2626] hover:bg-[#B91C1C] dark:bg-[#EF4444] dark:hover:bg-[#DC2626] text-white text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                          >
                            Elimina
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="h-8 px-2.5 rounded-[8px] bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-800 dark:text-[#FFFFFF] text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer"
                          >
                            Annulla
                          </button>
                        </>
                      ) : (
                        <>
                          {canInspectRow && (
                            <button
                              type="button"
                              onClick={() => onEditMeasurement(rec)}
                              aria-label={`Visualizza valutazione del ${formatItalianDate(rec.date)}`}
                              className="h-8 px-2.5 rounded-[8px] border border-slate-200/90 dark:border-[#222225] text-slate-800 dark:text-[#FFFFFF] hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                              <span>Visualizza</span>
                            </button>
                          )}
                          {canDeleteRow && (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(rec.id)}
                              aria-label={`Elimina misura del ${formatItalianDate(rec.date)}`}
                              title="Elimina"
                              className="h-8 w-8 rounded-[8px] text-slate-600 dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Expanded Flat Details Drawer */}
                {isExpanded && (
                  <div className="bg-slate-100/75 dark:bg-[#000000]/50 border-t border-slate-200/90 dark:border-[#222225]">
                    {isClientWeight ? (
                      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-slate-600 dark:text-[#8E8E93]">
                        <span>
                          Peso settimanale inserito dal cliente (
                          {rec.weightKg !== null ? `${rec.weightKg.toFixed(1)} kg` : '—'} · BMI{' '}
                          {rec.calculated.bmi.value?.toFixed(1) ?? '—'} su statura {rec.heightCm}{' '}
                          cm).
                        </span>
                        <span className="text-[11px] text-blue-700 dark:text-[#3B82F6] font-medium">
                          FM%, FFM% e pliche invariati
                        </span>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-slate-200/90 dark:border-[#222225]">
                          <div className="px-4 py-2.5 border-r border-b sm:border-b-0 border-slate-200/90 dark:border-[#222225]">
                            <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                              Alt. / Vita / Fianchi
                            </div>
                            <div className="text-[12px] font-medium tabular-nums text-slate-800 dark:text-[#FFFFFF] mt-0.5">
                              {rec.heightCm} · {rec.waistCm ?? '—'} · {rec.hipCm ?? '—'} cm
                            </div>
                          </div>

                          <div className="px-4 py-2.5 border-b sm:border-b-0 sm:border-r border-slate-200/90 dark:border-[#222225]">
                            <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                              Rischio addominale
                            </div>
                            <div
                              className={`text-[12px] font-medium mt-0.5 ${getBadgeClasses(
                                rec.calculated.waistRisk.severity
                              )}`}
                            >
                              {rec.calculated.waistRisk.label}
                            </div>
                          </div>

                          <div className="px-4 py-2.5 border-r border-slate-200/90 dark:border-[#222225]">
                            <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                              WHtR · WHR
                            </div>
                            <div className="text-[12px] font-medium tabular-nums text-slate-800 dark:text-[#FFFFFF] mt-0.5">
                              {rec.calculated.whtr.value?.toFixed(2) ?? '—'} ·{' '}
                              {rec.calculated.whr.value?.toFixed(2) ?? '—'}
                            </div>
                          </div>

                          <div className="px-4 py-2.5">
                            <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                              {isClientView ? 'FM / FFM' : 'FM / FFM / BMR'}
                            </div>
                            <div className="text-[12px] font-medium tabular-nums text-slate-800 dark:text-[#FFFFFF] mt-0.5">
                              {rec.calculated.fmKg !== null ? `${rec.calculated.fmKg}` : '—'} /{' '}
                              {rec.calculated.ffmKg !== null ? `${rec.calculated.ffmKg}` : '—'} kg
                              {!isClientView &&
                                ` · ${
                                  rec.calculated.bmrKcal !== null
                                    ? `${rec.calculated.bmrKcal} kcal`
                                    : '—'
                                }`}
                            </div>
                          </div>
                        </div>

                        {/* Skinfolds Breakdown (Read-only display for both Operator and Client) */}
                        <div
                          className={`px-4 py-3 ${
                            !isClientView ? 'border-b border-slate-200/90 dark:border-[#222225]' : ''
                          }`}
                        >
                          <div className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-2">
                            Plicometria (mm)
                          </div>
                          <div className="grid grid-cols-3 sm:grid-cols-5 gap-x-4 gap-y-1.5 text-[12px]">
                            {[
                              { label: 'Tricipite', val: rec.skinfolds.tricipite },
                              { label: 'Bicipite', val: rec.skinfolds.bicipite },
                              { label: 'Sottoscap.', val: rec.skinfolds.sottoscapolare },
                              { label: 'Cresta Il.', val: rec.skinfolds.crestaIliaca },
                              { label: 'Spinale Il.', val: rec.skinfolds.spinaleIliaca },
                              { label: 'Addome', val: rec.skinfolds.addome },
                              { label: 'Coscia ant.', val: rec.skinfolds.cosciaAnteriore },
                              { label: 'Polpaccio m.', val: rec.skinfolds.polpaccioMediale },
                              { label: 'Petto (JP3)', val: rec.skinfolds.petto },
                            ].map((sf) => (
                              <div
                                key={sf.label}
                                className="flex items-center justify-between gap-1 py-0.5 border-b border-slate-200/70 dark:border-[#222225]/70"
                              >
                                <span className="text-slate-600 dark:text-[#8E8E93] truncate">
                                  {sf.label}
                                </span>
                                <span className="font-medium tabular-nums text-slate-800 dark:text-[#FFFFFF]">
                                  {sf.val !== null ? sf.val.toFixed(1) : '—'}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Protocol & Pre-Test Conditions Breakdown (Operator View ONLY) */}
                        {!isClientView && (
                          <div className="px-4 py-3 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
                                Protocollo & Condizioni Pre-Test
                              </span>
                              {rec.protocolEvaluation && (
                                <span
                                  className={`text-[11px] font-semibold ${getProtocolStatusTextClass(
                                    rec.protocolEvaluation.status
                                  )}`}
                                >
                                  {rec.protocolEvaluation.statusLabel}
                                </span>
                              )}
                            </div>

                            {!rec.standardizationMode && !rec.waistProtocol && !rec.preTest ? (
                              <p className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                                Rilevazione precedente all’introduzione del protocollo pre-test.
                                Puoi integrare il contesto cliccando su Modifica.
                              </p>
                            ) : (
                              <>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1.5 text-[11px]">
                                  <div className="flex items-center justify-between gap-2 py-0.5 border-b border-slate-200/70 dark:border-[#222225]/70">
                                    <span className="text-slate-600 dark:text-[#8E8E93]">
                                      Modalità
                                    </span>
                                    <span className="font-medium text-slate-800 dark:text-white">
                                      {rec.standardizationMode
                                        ? STANDARDIZATION_MODE_META[rec.standardizationMode].label
                                        : '—'}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 py-0.5 border-b border-slate-200/70 dark:border-[#222225]/70">
                                    <span className="text-slate-600 dark:text-[#8E8E93]">
                                      Protocollo vita
                                    </span>
                                    <span className="font-medium text-blue-700 dark:text-[#3B82F6]">
                                      {rec.waistProtocol ?? '—'}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 py-0.5 border-b border-slate-200/70 dark:border-[#222225]/70">
                                    <span className="text-slate-600 dark:text-[#8E8E93]">Orario</span>
                                    <span className="font-medium tabular-nums text-slate-800 dark:text-white">
                                      {rec.preTest?.assessmentTime || '—'}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 py-0.5 border-b border-slate-200/70 dark:border-[#222225]/70">
                                    <span className="text-slate-600 dark:text-[#8E8E93]">
                                      Ultimo pasto
                                    </span>
                                    <span className="font-medium tabular-nums text-slate-800 dark:text-white">
                                      {rec.preTest?.lastMealTime
                                        ? `${rec.preTest.lastMealTime}${
                                            rec.preTest.hoursSinceLastMeal !== null
                                              ? ` (${formatHoursCompact(
                                                  rec.preTest.hoursSinceLastMeal
                                                )})`
                                              : ''
                                          }`
                                        : '—'}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 py-0.5 border-b border-slate-200/70 dark:border-[#222225]/70">
                                    <span className="text-slate-600 dark:text-[#8E8E93]">
                                      Idratazione
                                    </span>
                                    <span className="font-medium text-slate-800 dark:text-white">
                                      {rec.preTest
                                        ? getHydrationLabel(rec.preTest.hydrationStatus)
                                        : '—'}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 py-0.5 border-b border-slate-200/70 dark:border-[#222225]/70">
                                    <span className="text-slate-600 dark:text-[#8E8E93]">
                                      Vescica svuotata
                                    </span>
                                    <span className="font-medium text-slate-800 dark:text-white">
                                      {formatBoolItalian(rec.preTest?.bladderEmptied)}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 py-0.5 border-b border-slate-200/70 dark:border-[#222225]/70">
                                    <span className="text-slate-600 dark:text-[#8E8E93]">
                                      Liquidi abbondanti
                                    </span>
                                    <span className="font-medium text-slate-800 dark:text-white">
                                      {formatBoolItalian(rec.preTest?.recentLargeFluids)}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 py-0.5 border-b border-slate-200/70 dark:border-[#222225]/70">
                                    <span className="text-slate-600 dark:text-[#8E8E93]">
                                      Allenamento 24h
                                    </span>
                                    <span className="font-medium text-slate-800 dark:text-white">
                                      {formatBoolItalian(rec.preTest?.trainingLast24h)}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 py-0.5 border-b border-slate-200/70 dark:border-[#222225]/70">
                                    <span className="text-slate-600 dark:text-[#8E8E93]">
                                      Sauna / calore
                                    </span>
                                    <span className="font-medium text-slate-800 dark:text-white">
                                      {formatBoolItalian(rec.preTest?.recentHeatOrSauna)}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 py-0.5 border-b border-slate-200/70 dark:border-[#222225]/70 sm:col-span-2">
                                    <span className="text-slate-600 dark:text-[#8E8E93]">
                                      Attività fisica intensa immediata
                                    </span>
                                    <span className="font-medium text-slate-800 dark:text-white">
                                      {formatBoolItalian(rec.preTest?.intensePreTestActivity)}
                                    </span>
                                  </div>
                                  {rec.sex === 'F' &&
                                    rec.preTest?.menstrualHormonalPhase &&
                                    rec.preTest.menstrualHormonalPhase !== 'unspecified' && (
                                      <div className="flex items-center justify-between gap-2 py-0.5 border-b border-slate-200/70 dark:border-[#222225]/70 col-span-2 sm:col-span-3">
                                        <span className="text-slate-600 dark:text-[#8E8E93]">
                                          Fase ciclo / Contesto ormonale
                                        </span>
                                        <span className="font-medium text-slate-800 dark:text-white">
                                          {getMenstrualHormonalPhaseLabel(
                                            rec.preTest.menstrualHormonalPhase
                                          )}
                                        </span>
                                      </div>
                                    )}
                                </div>

                                {rec.protocolEvaluation &&
                                  rec.protocolEvaluation.warnings.length > 0 && (
                                    <div className="pt-1 space-y-1">
                                      <div className="text-[11px] font-medium text-amber-800 dark:text-[#F59E0B]">
                                        Avvisi registrati ({rec.protocolEvaluation.warnings.length})
                                      </div>
                                      <ul className="space-y-1 text-[11px] text-slate-600 dark:text-[#8E8E93]">
                                        {rec.protocolEvaluation.warnings.map((w) => (
                                          <li key={w.id}>
                                            <span className="font-medium text-slate-800 dark:text-white">
                                              {w.title}:
                                            </span>{' '}
                                            {w.detail}
                                          </li>
                                        ))}
                                      </ul>
                                    </div>
                                  )}

                                {rec.preTest?.notes && (
                                  <div className="pt-1 text-[11px] leading-relaxed text-slate-600 dark:text-[#8E8E93]">
                                    <span className="font-medium text-slate-800 dark:text-white">
                                      Note:
                                    </span>{' '}
                                    {rec.preTest.notes}
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </AccordionCard>
    </div>
  );
}
