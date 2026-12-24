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
import { ChevronDown, ChevronUp } from 'lucide-react';
import type {
  ClientProfile,
  MeasurementRecord,
  SkinfoldValues,
  ThemeMode,
} from '../types/anthropometry';
import { formatItalianDate, formatShortChartDate } from '../utils/calculations';
import { isFullOperatorMeasurement } from '../utils/clientWeight';
import { AccordionCard } from './ui/AccordionCard';
import { CustomSelect } from './ui/CustomSelect';
import { useKvoTheme } from '../context/KvoThemeContext';

interface ClientSkinfoldsProgressSectionProps {
  client: ClientProfile;
  theme: ThemeMode;
  asAccordion?: boolean;
}

type SkinfoldKey = keyof SkinfoldValues;

const SKINFOLD_SITE_DEFS: ReadonlyArray<{ key: SkinfoldKey; label: string }> = [
  { key: 'tricipite', label: 'Tricipite' },
  { key: 'bicipite', label: 'Bicipite' },
  { key: 'sottoscapolare', label: 'Sottoscapolare' },
  { key: 'crestaIliaca', label: 'Cresta iliaca' },
  { key: 'spinaleIliaca', label: 'Spinale iliaca' },
  { key: 'addome', label: 'Addome' },
  { key: 'cosciaAnteriore', label: 'Coscia anteriore' },
  { key: 'polpaccioMediale', label: 'Polpaccio mediale' },
  { key: 'petto', label: 'Petto' },
];

type ChartMetricKey = 'sum' | SkinfoldKey;

interface SkinfoldTrendPoint {
  id: string;
  dateLabel: string;
  fullDate: string;
  valueMm: number | null;
  deltaMm: number | null;
}

interface SkinfoldTooltipProps {
  active?: boolean;
  metricLabel: string;
  payload?: Array<{
    payload?: SkinfoldTrendPoint;
  }>;
}

function formatMm(val: number): string {
  return val.toFixed(1).replace('.', ',');
}

function formatSignedMm(diff: number): string {
  const rounded = Number(diff.toFixed(1));
  if (rounded === 0) return '0,0 mm';
  const sign = rounded > 0 ? '+' : '-';
  return `${sign}${Math.abs(rounded).toFixed(1).replace('.', ',')} mm`;
}

function getDeltaToneClass(diff: number): string {
  const rounded = Number(diff.toFixed(1));
  if (rounded < 0) return 'text-emerald-800 dark:text-[#10B981]';
  if (rounded > 0) return 'text-red-700 dark:text-[#EF4444]';
  return 'text-slate-600 dark:text-[#8E8E93]';
}

function getMeasuredSiteEntries(
  record: MeasurementRecord
): Array<{ key: SkinfoldKey; label: string; value: number }> {
  const entries: Array<{ key: SkinfoldKey; label: string; value: number }> = [];
  for (const site of SKINFOLD_SITE_DEFS) {
    const val = record.skinfolds[site.key];
    if (val !== null && Number.isFinite(val) && val > 0) {
      entries.push({ key: site.key, label: site.label, value: val });
    }
  }
  return entries;
}

function getRecordSkinfoldSum(record: MeasurementRecord): {
  value: number | null;
  label: string;
  count: number;
} {
  if (record.calculated.sum8Isak !== null && Number.isFinite(record.calculated.sum8Isak)) {
    return {
      value: record.calculated.sum8Isak,
      label: 'Somma 8 pliche',
      count: 8,
    };
  }
  const measured = getMeasuredSiteEntries(record);
  if (measured.length === 0) {
    return { value: null, label: 'Somma pliche', count: 0 };
  }
  const sum = measured.reduce((acc, item) => acc + item.value, 0);
  return {
    value: Number(sum.toFixed(1)),
    label: measured.length === 1 ? 'Plica rilevata' : `Somma ${measured.length} pliche`,
    count: measured.length,
  };
}

function computeSumDelta(
  current: MeasurementRecord,
  previous: MeasurementRecord | null
): number | null {
  if (!previous) return null;

  // Prefer official 8-site sum when both evaluations have it
  if (
    current.calculated.sum8Isak !== null &&
    Number.isFinite(current.calculated.sum8Isak) &&
    previous.calculated.sum8Isak !== null &&
    Number.isFinite(previous.calculated.sum8Isak)
  ) {
    return Number((current.calculated.sum8Isak - previous.calculated.sum8Isak).toFixed(1));
  }

  // Otherwise compare only overlapping measured sites so deltas stay apples-to-apples
  let curCommon = 0;
  let prevCommon = 0;
  let commonCount = 0;
  for (const site of SKINFOLD_SITE_DEFS) {
    const cVal = current.skinfolds[site.key];
    const pVal = previous.skinfolds[site.key];
    if (
      cVal !== null &&
      Number.isFinite(cVal) &&
      cVal > 0 &&
      pVal !== null &&
      Number.isFinite(pVal) &&
      pVal > 0
    ) {
      curCommon += cVal;
      prevCommon += pVal;
      commonCount += 1;
    }
  }

  if (commonCount === 0) return null;
  return Number((curCommon - prevCommon).toFixed(1));
}

function SkinfoldTrendTooltip({ active, payload, metricLabel }: SkinfoldTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  return (
    <div className="rounded-lg bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none px-3 py-2">
      <div className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] tabular-nums mb-1">
        {pt.fullDate}
      </div>
      <div className="flex items-center justify-between gap-4 text-[12px]">
        <span className="text-slate-600 dark:text-[#8E8E93]">{metricLabel}</span>
        <span className="font-semibold tabular-nums text-slate-800 dark:text-white">
          {pt.valueMm !== null ? `${formatMm(pt.valueMm)} mm` : '—'}
        </span>
      </div>
      {pt.deltaMm !== null && (
        <div className="flex items-center justify-between gap-4 text-[11px] mt-0.5">
          <span className="text-slate-600 dark:text-[#8E8E93]">vs prec.</span>
          <span className={`font-semibold tabular-nums ${getDeltaToneClass(pt.deltaMm)}`}>
            {formatSignedMm(pt.deltaMm)}
          </span>
        </div>
      )}
    </div>
  );
}

export function ClientSkinfoldsProgressSection({
  client,
  theme,
  asAccordion = false,
}: ClientSkinfoldsProgressSectionProps) {
  const [selectedMetric, setSelectedMetric] = useState<ChartMetricKey>('sum');
  const [trendOpen, setTrendOpen] = useState(false);

  const { isKvoTheme, palette: kvoPalette } = useKvoTheme();
  const isDark = theme === 'dark';

  const chartColors = useMemo(
    () =>
      isKvoTheme
        ? {
            grid: kvoPalette.cardBorder,
            tickText: kvoPalette.textSecondary,
            dotFill: kvoPalette.cardBg,
            primary: kvoPalette.valutazione,
          }
        : {
            grid: isDark ? '#222225' : '#E2E8F0',
            tickText: isDark ? '#8E8E93' : '#475569',
            dotFill: isDark ? '#111113' : '#FFFFFF',
            primary: isDark ? '#3B82F6' : '#2563EB',
          },
    [isDark, isKvoTheme, kvoPalette]
  );

  // Strictly filter ONLY full operator evaluations that contain at least one skinfold value
  // (completely ignores client weekly weight entries `source: 'client_weight'`)
  const fullSkinfoldEvaluationsDesc = useMemo<MeasurementRecord[]>(() => {
    return [...client.measurements]
      .filter((m) => isFullOperatorMeasurement(m) && getMeasuredSiteEntries(m).length > 0)
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [client.measurements]);

  const latestEval = fullSkinfoldEvaluationsDesc[0] ?? null;
  const previousEval = fullSkinfoldEvaluationsDesc[1] ?? null;

  const latestMeasuredSites = useMemo(
    () => (latestEval ? getMeasuredSiteEntries(latestEval) : []),
    [latestEval]
  );

  const latestSum = useMemo(
    () => (latestEval ? getRecordSkinfoldSum(latestEval) : { value: null, label: 'Somma pliche', count: 0 }),
    [latestEval]
  );

  const latestSumDelta = useMemo(
    () => (latestEval ? computeSumDelta(latestEval, previousEval) : null),
    [latestEval, previousEval]
  );

  // Available chart options: Sum + all sites present in at least one full evaluation
  const availableMetricOptions = useMemo<Array<{ key: ChartMetricKey; label: string }>>(() => {
    const presentSiteKeys = new Set<SkinfoldKey>();
    for (const rec of fullSkinfoldEvaluationsDesc) {
      for (const site of SKINFOLD_SITE_DEFS) {
        const val = rec.skinfolds[site.key];
        if (val !== null && Number.isFinite(val) && val > 0) {
          presentSiteKeys.add(site.key);
        }
      }
    }

    const opts: Array<{ key: ChartMetricKey; label: string }> = [
      { key: 'sum', label: latestSum.label },
    ];

    for (const site of SKINFOLD_SITE_DEFS) {
      if (presentSiteKeys.has(site.key)) {
        opts.push({ key: site.key, label: site.label });
      }
    }
    return opts;
  }, [fullSkinfoldEvaluationsDesc, latestSum.label]);

  useEffect(() => {
    if (!availableMetricOptions.some((o) => o.key === selectedMetric)) {
      setSelectedMetric('sum');
    }
  }, [availableMetricOptions, selectedMetric]);

  const selectedMetricLabel =
    availableMetricOptions.find((o) => o.key === selectedMetric)?.label ?? 'Somma pliche';

  // Chronological ascending chart data from full evaluations only
  const trendData = useMemo<SkinfoldTrendPoint[]>(() => {
    const asc = [...fullSkinfoldEvaluationsDesc].reverse();
    const points: SkinfoldTrendPoint[] = [];
    let lastValidVal: number | null = null;
    let lastValidRec: MeasurementRecord | null = null;

    for (const rec of asc) {
      const valueMm =
        selectedMetric === 'sum'
          ? getRecordSkinfoldSum(rec).value
          : rec.skinfolds[selectedMetric] !== null &&
            Number.isFinite(rec.skinfolds[selectedMetric]) &&
            (rec.skinfolds[selectedMetric] as number) > 0
          ? rec.skinfolds[selectedMetric]
          : null;

      if (valueMm === null) continue;

      const deltaMm =
        selectedMetric === 'sum'
          ? computeSumDelta(rec, lastValidRec)
          : lastValidVal !== null
          ? Number((valueMm - lastValidVal).toFixed(1))
          : null;

      points.push({
        id: rec.id,
        dateLabel: formatShortChartDate(rec.date),
        fullDate: formatItalianDate(rec.date),
        valueMm,
        deltaMm,
      });

      lastValidVal = valueMm;
      lastValidRec = rec;
    }

    return points;
  }, [fullSkinfoldEvaluationsDesc, selectedMetric]);

  // Empty state if the professional hasn't recorded skinfolds yet
  if (!latestEval) {
    if (asAccordion) {
      return (
        <AccordionCard
          title="Pliche & Andamento"
          subtitle="Valori in mm dalle valutazioni del professionista (sola lettura)"
          preview="Nessun dato"
        >
          <p className="text-[12px] text-slate-600 dark:text-[#8E8E93] leading-relaxed">
            Nessuna plica rilevata dal professionista. I valori in millimetri e l&apos;andamento
            nel tempo appariranno qui dopo la prima valutazione completa.
          </p>
        </AccordionCard>
      );
    }

    return (
      <section className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200/90 dark:border-[#222225]">
          <h2 className="text-sm font-semibold tracking-tight text-slate-800 dark:text-white">
            Pliche
          </h2>
          <p className="text-[11px] text-slate-600 dark:text-[#8E8E93] mt-0.5">
            Valori in sola lettura dalle valutazioni del professionista
          </p>
        </div>
        <div className="px-4 py-4 text-xs text-slate-600 dark:text-[#8E8E93] leading-relaxed">
          Nessuna plica ancora rilevata. Dopo la prossima valutazione completa del professionista
          potrai monitorare qui i valori in mm e le variazioni nel tempo.
        </div>
      </section>
    );
  }

  const renderTrendAndHistoryBody = () => (
    <div className="space-y-3.5">
      {/* Metric Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={`skinfold-metric-${asAccordion ? 'acc' : 'card'}`}
          className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]"
        >
          Parametro nel grafico
        </label>
        <CustomSelect<ChartMetricKey>
          id={`skinfold-metric-${asAccordion ? 'acc' : 'card'}`}
          value={selectedMetric}
          onChange={(val) => setSelectedMetric(val)}
          ariaLabel="Seleziona parametro plicometrico nel grafico"
          size="xs"
          minMenuWidth={180}
          className="w-[180px]"
          options={availableMetricOptions.map((opt) => ({
            value: opt.key,
            label: opt.label,
          }))}
        />
      </div>

      {/* Recharts Trend Line (Full Operator Evaluations Only) */}
      {trendData.length > 0 && (
        <div className="space-y-1.5">
          <div className="h-48 sm:h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 6, left: -16, bottom: 2 }}>
                <defs>
                  <linearGradient
                    id={`clientSkinfoldGrad_${asAccordion ? 'acc' : 'card'}`}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor={chartColors.primary} stopOpacity={0.14} />
                    <stop offset="100%" stopColor={chartColors.primary} stopOpacity={0} />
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
                  tick={{ fill: chartColors.tickText, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  domain={['auto', 'auto']}
                  width={44}
                />
                <Tooltip content={<SkinfoldTrendTooltip metricLabel={selectedMetricLabel} />} />
                <Area
                  type="monotone"
                  dataKey="valueMm"
                  name={selectedMetricLabel}
                  stroke={chartColors.primary}
                  strokeWidth={2}
                  fill={`url(#clientSkinfoldGrad_${asAccordion ? 'acc' : 'card'})`}
                  dot={{
                    r: 3.5,
                    fill: chartColors.dotFill,
                    stroke: chartColors.primary,
                    strokeWidth: 1.75,
                  }}
                  activeDot={{
                    r: 5,
                    fill: chartColors.primary,
                    stroke: chartColors.dotFill,
                    strokeWidth: 2,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          {trendData.length === 1 && (
            <p className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
              Il grafico di andamento si completerà dalla seconda valutazione con pliche.
            </p>
          )}
        </div>
      )}

      {/* Chronological Evaluation Comparison History (Full Operator Evaluations Only) */}
      <div className="rounded-lg border border-slate-200/90 dark:border-[#222225] overflow-hidden">
        <div className="px-3 py-2 bg-slate-100/75 dark:bg-[#1C1C1E]/60 border-b border-slate-200/90 dark:border-[#222225] flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
          <span>Storico valutazioni ({selectedMetricLabel})</span>
          <span>Valore · Δ prec.</span>
        </div>
        <div className="divide-y divide-slate-200/80 dark:divide-[#222225]">
          {[...trendData].reverse().map((pt) => (
            <div
              key={pt.id}
              className="px-3 py-2 flex items-center justify-between gap-2 text-[12px] tabular-nums"
            >
              <span className="text-slate-800 dark:text-white font-medium">{pt.fullDate}</span>
              <div className="flex items-center gap-2.5 shrink-0">
                <span className="font-semibold text-slate-800 dark:text-white">
                  {pt.valueMm !== null ? `${formatMm(pt.valueMm)} mm` : '—'}
                </span>
                <span
                  className={`text-[11px] font-semibold min-w-[62px] text-right ${
                    pt.deltaMm !== null
                      ? getDeltaToneClass(pt.deltaMm)
                      : 'text-slate-600 dark:text-[#8E8E93]'
                  }`}
                >
                  {pt.deltaMm !== null ? formatSignedMm(pt.deltaMm) : 'Base'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderSitesGrid = () => (
    <div className="space-y-3">
      {/* Sum Highlight Row */}
      {latestSum.value !== null && (
        <div className="px-4 py-3.5 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium text-slate-600 dark:text-[#8E8E93] leading-snug">
              {latestSum.label}
            </div>
            <div className="text-xs tabular-nums text-slate-600 dark:text-[#8E8E93] leading-relaxed mt-0.5">
              Valutazione del {formatItalianDate(latestEval.date)}
              {previousEval ? ` vs ${formatItalianDate(previousEval.date)}` : ''}
            </div>
          </div>

          <div className="sm:text-right shrink-0 tabular-nums">
            <div className="text-lg font-semibold tracking-tight text-blue-700 dark:text-[#3B82F6] leading-none">
              {formatMm(latestSum.value)} <span className="text-xs font-medium">mm</span>
            </div>
            {latestSumDelta !== null && (
              <div className={`text-xs font-semibold mt-1 ${getDeltaToneClass(latestSumDelta)}`}>
                {formatSignedMm(latestSumDelta)}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Individual Measured Skinfold Sites Grid (Read-Only) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {latestMeasuredSites.map((site) => {
          const prevVal = previousEval?.skinfolds[site.key] ?? null;
          const siteDelta =
            prevVal !== null && Number.isFinite(prevVal) && prevVal > 0
              ? Number((site.value - prevVal).toFixed(1))
              : null;

          return (
            <div
              key={site.key}
              className="rounded-[10px] border border-slate-200/90 dark:border-[#222225] bg-white dark:bg-[#111113] px-3 py-2.5"
            >
              <div className="text-xs font-medium text-slate-600 dark:text-[#8E8E93] leading-snug break-words">
                {site.label}
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-1.5 tabular-nums">
                <span className="text-[14px] font-semibold text-slate-800 dark:text-white">
                  {formatMm(site.value)}
                  <span className="text-[10px] font-normal text-slate-600 dark:text-[#8E8E93] ml-0.5">
                    mm
                  </span>
                </span>
                {siteDelta !== null && (
                  <span className={`text-[11px] font-semibold ${getDeltaToneClass(siteDelta)}`}>
                    {formatSignedMm(siteDelta)}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  if (asAccordion) {
    return (
      <AccordionCard
        title="Pliche & Andamento"
        subtitle="Valori in mm e variazioni dalle valutazioni del professionista"
        preview={
          latestSum.value !== null
            ? `${formatMm(latestSum.value)} mm${
                latestSumDelta !== null ? ` (${formatSignedMm(latestSumDelta)})` : ''
              }`
            : `${latestMeasuredSites.length} pliche`
        }
        previewTone="blue"
      >
        <div className="space-y-4">
          {renderSitesGrid()}
          <div className="pt-3 border-t border-slate-200/90 dark:border-[#222225]">
            {renderTrendAndHistoryBody()}
          </div>
        </div>
      </AccordionCard>
    );
  }

  return (
    <section
      aria-label="Pliche in sola lettura"
      className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold tracking-tight text-slate-800 dark:text-white">
            Pliche
          </h2>
          <p className="text-[11px] text-slate-600 dark:text-[#8E8E93] tabular-nums mt-0.5">
            Valutazione del {formatItalianDate(latestEval.date)} ·{' '}
            {fullSkinfoldEvaluationsDesc.length}{' '}
            {fullSkinfoldEvaluationsDesc.length === 1 ? 'valutazione' : 'valutazioni'}
          </p>
        </div>

        {latestSumDelta !== null && (
          <span
            className={`text-xs font-semibold tabular-nums shrink-0 ${getDeltaToneClass(
              latestSumDelta
            )}`}
          >
            {formatSignedMm(latestSumDelta)}
          </span>
        )}
      </div>

      <div className="p-4">{renderSitesGrid()}</div>

      {/* Expandable Chart & Chronological History (Closed by Default) */}
      <div className="border-t border-slate-200/90 dark:border-[#222225]">
        <button
          type="button"
          onClick={() => setTrendOpen((prev) => !prev)}
          aria-expanded={trendOpen}
          className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E]/50 transition-colors cursor-pointer"
        >
          <span className="text-xs font-medium text-blue-700 dark:text-[#3B82F6]">
            Andamento pliche nel tempo (grafico e storico)
          </span>
          {trendOpen ? (
            <ChevronUp
              strokeWidth={1.75}
              className="w-4 h-4 text-slate-600 dark:text-[#8E8E93] shrink-0"
            />
          ) : (
            <ChevronDown
              strokeWidth={1.75}
              className="w-4 h-4 text-slate-600 dark:text-[#8E8E93] shrink-0"
            />
          )}
        </button>

        {trendOpen && (
          <div className="px-4 pb-4 pt-3 border-t border-slate-200/90 dark:border-[#222225]">
            {renderTrendAndHistoryBody()}
          </div>
        )}
      </div>
    </section>
  );
}
