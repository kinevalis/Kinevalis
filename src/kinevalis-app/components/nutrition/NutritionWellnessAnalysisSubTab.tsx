import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Info,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ClientProfile, ThemeMode } from '../../types/anthropometry';
import type {
  ClientNutritionState,
  EiSourceMode,
  EnergyManagementConfig,
} from '../../types/nutrition';
import { formatItalianDate, getTodayIsoDate } from '../../utils/calculations';
import {
  blockInvalidNumericKeyDown,
  sanitizeIntegerInput,
} from '../../utils/numericInput';
import {
  calculateDiary7DayAverageKcal,
  getWellnessScoreTextClass,
  type EnergyAvailabilityResult,
  type SafetyEvaluation,
} from '../../utils/energyManagement';
import {
  computeDailyTotals,
  getLatestClientBiometrics,
  shiftIsoDate,
} from '../../utils/nutrition';
import { AccordionCard, type PreviewTone } from '../ui/AccordionCard';
import { useKvoTheme } from '../../context/KvoThemeContext';

interface NutritionWellnessAnalysisSubTabProps {
  theme: ThemeMode;
  client: ClientProfile;
  safetyEval: SafetyEvaluation;
  currentEa: EnergyAvailabilityResult;
  onUpdateNutrition: (updater: (prev: ClientNutritionState) => ClientNutritionState) => void;
}

export function NutritionWellnessAnalysisSubTab({
  theme,
  client,
  safetyEval,
  currentEa,
  onUpdateNutrition,
}: NutritionWellnessAnalysisSubTabProps) {
  const biometrics = useMemo(() => getLatestClientBiometrics(client), [client]);
  const cfg = client.nutrition.targetConfig;
  const eCfg = client.nutrition.energySafety.config;
  const wellnessHistory = client.nutrition.energySafety.wellnessHistory;

  // EA EEE input draft
  const [eeeDraft, setEeeDraft] = useState<string>(
    eCfg.eeeDailyKcal !== null ? String(eCfg.eeeDailyKcal) : ''
  );

  // Charts toggles
  const [chartDays, setChartDays] = useState<14 | 30>(14);
  const [wellnessChartMetric, setWellnessChartMetric] = useState<'wellness' | 'ea'>('wellness');

  const diary7d = useMemo(
    () => calculateDiary7DayAverageKcal(client.nutrition.dailyLogs, getTodayIsoDate()),
    [client.nutrition.dailyLogs]
  );

  const activeEiKcal =
    eCfg.eiSource === 'diary7d'
      ? diary7d.averageKcal
      : cfg.targetKcal > 0
      ? cfg.targetKcal
      : null;

  const updateEnergyConfig = (patch: Partial<EnergyManagementConfig>) => {
    onUpdateNutrition((prev) => ({
      ...prev,
      energySafety: {
        ...prev.energySafety,
        config: {
          ...prev.energySafety.config,
          ...patch,
        },
      },
    }));
  };

  // EA EEE handlers
  const handleChangeEeeInput = (raw: string) => {
    const cleaned = sanitizeIntegerInput(raw, 6000, eeeDraft);
    setEeeDraft(cleaned);
    if (cleaned === '') {
      updateEnergyConfig({ eeeDailyKcal: null, eeeOrigin: null });
    } else {
      updateEnergyConfig({ eeeDailyKcal: Number(cleaned), eeeOrigin: 'manual' });
    }
  };

  // Daily Wellness history (compiled from Home, analyzed and managed here)
  const sortedHistoryDesc = useMemo(
    () =>
      [...wellnessHistory].sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.createdAt.localeCompare(a.createdAt);
      }),
    [wellnessHistory]
  );

  const handleDeleteEvaluation = (id: string) => {
    onUpdateNutrition((prev) => ({
      ...prev,
      energySafety: {
        ...prev.energySafety,
        wellnessHistory: prev.energySafety.wellnessHistory.filter((w) => w.id !== id),
      },
    }));
  };

  // Chart data: caloric adherence
  const adherenceChartData = useMemo(() => {
    const endDate = getTodayIsoDate();
    const rows: Array<{
      date: string;
      shortLabel: string;
      kcal: number | null;
    }> = [];
    for (let i = chartDays - 1; i >= 0; i--) {
      const iso = shiftIsoDate(endDate, -i);
      const log = client.nutrition.dailyLogs[iso];
      const hasEntries = Boolean(log && log.entries.length > 0);
      const dayTotals = computeDailyTotals(log);
      const [, m, d] = iso.split('-');
      rows.push({
        date: iso,
        shortLabel: `${d}/${m}`,
        kcal: hasEntries ? dayTotals.kcal : null,
      });
    }
    return rows;
  }, [client.nutrition.dailyLogs, chartDays]);

  const loggedDays = useMemo(
    () =>
      adherenceChartData.filter(
        (d): d is { date: string; shortLabel: string; kcal: number } => d.kcal !== null
      ),
    [adherenceChartData]
  );

  const avgKcal = useMemo(() => {
    if (loggedDays.length === 0) return null;
    const sum = loggedDays.reduce((acc, d) => acc + d.kcal, 0);
    return Math.round(sum / loggedDays.length);
  }, [loggedDays]);

  const daysWithin10Pct = useMemo(() => {
    if (loggedDays.length === 0 || cfg.targetKcal <= 0) return 0;
    return loggedDays.filter(
      (d) => Math.abs(d.kcal - cfg.targetKcal) / cfg.targetKcal <= 0.1
    ).length;
  }, [loggedDays, cfg.targetKcal]);

  // Chart data: Daily Wellness & EA
  const wellnessChartData = useMemo(() => {
    const asc = [...sortedHistoryDesc].reverse().slice(-16);
    return asc.map((item) => {
      const [, m, d] = item.date.split('-');
      return {
        id: item.id,
        date: item.date,
        shortLabel: `${d}/${m}`,
        averageScore: item.averageScore,
        eaSnapshot: item.eaSnapshot,
      };
    });
  }, [sortedHistoryDesc]);

  const hasEaSnapshots = useMemo(
    () => wellnessChartData.some((d) => d.eaSnapshot !== null),
    [wellnessChartData]
  );

  const { isKvoTheme, palette: kvoPalette } = useKvoTheme();
  const emeraldStroke = isKvoTheme
    ? kvoPalette.nutrizione
    : theme === 'dark'
    ? '#10B981'
    : '#059669';
  const gridStroke = isKvoTheme
    ? kvoPalette.cardBorder
    : theme === 'dark'
    ? '#222225'
    : '#CBD5E1';
  const axisTickColor = isKvoTheme
    ? kvoPalette.textSecondary
    : theme === 'dark'
    ? '#8E8E93'
    : '#475569';
  const refLineColor = isKvoTheme
    ? kvoPalette.textSecondary
    : theme === 'dark'
    ? '#8E8E93'
    : '#475569';
  const tooltipStyle = {
    backgroundColor: isKvoTheme
      ? kvoPalette.cardBg
      : theme === 'dark'
      ? '#111113'
      : '#FFFFFF',
    borderColor: isKvoTheme
      ? kvoPalette.cardBorder
      : theme === 'dark'
      ? '#222225'
      : '#CBD5E1',
    borderRadius: '10px',
    fontSize: '12px',
    color: isKvoTheme
      ? kvoPalette.textPrimary
      : theme === 'dark'
      ? '#FFFFFF'
      : '#1E293B',
  };

  const statusBadgeClasses =
    safetyEval.level === 'red'
      ? 'text-red-700 dark:text-[#EF4444] bg-[#EF4444]/10 border-[#EF4444]/30'
      : safetyEval.level === 'yellow'
      ? 'text-amber-800 dark:text-[#F59E0B] bg-[#F59E0B]/10 border-[#F59E0B]/30'
      : 'text-emerald-800 dark:text-[#10B981] bg-[#059669]/10 dark:bg-[#10B981]/15 border-[#059669]/30 dark:border-[#10B981]/30';

  const StatusIcon =
    safetyEval.level === 'red'
      ? ShieldAlert
      : safetyEval.level === 'yellow'
      ? AlertTriangle
      : ShieldCheck;

  // Accordion previews
  const eaPreview =
    currentEa.calculable && currentEa.value !== null
      ? `EA: ${currentEa.value.toFixed(1)}`
      : 'Dati mancanti';
  const eaPreviewTone: PreviewTone =
    currentEa.band === 'reference'
      ? 'emerald'
      : currentEa.band === 'high_attention'
      ? 'red'
      : currentEa.band === 'attention'
      ? 'amber'
      : 'neutral';

  const historyPreview =
    avgKcal !== null
      ? `Media ${avgKcal.toLocaleString('it-IT')} kcal`
      : sortedHistoryDesc.length > 0
      ? `${sortedHistoryDesc.length} schede`
      : 'Nessun dato';

  return (
    <div className="space-y-3.5 sm:space-y-4">
      {/* Top Essential Block: Compact Safety Engine Status Summary */}
      <section
        aria-label="Stato Safety Engine"
        className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden"
      >
        <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-semibold tracking-tight text-slate-800 dark:text-white">
              Safety Engine
            </div>
            <p className="text-[11px] text-slate-600 dark:text-[#8E8E93] mt-0.5">
              {safetyEval.recommendation}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold shrink-0 ${statusBadgeClasses}`}
          >
            <StatusIcon strokeWidth={1.75} className="w-3.5 h-3.5 shrink-0" />
            <span>{safetyEval.label}</span>
          </span>
        </div>

        {safetyEval.level !== 'green' && (
          <div className="px-4 py-2.5 border-t border-slate-200/90 dark:border-[#222225] bg-slate-100/75 dark:bg-[#1C1C1E]/50 space-y-1">
            {safetyEval.reasons.map((reason, idx) => (
              <div
                key={`${idx}_${reason.slice(0, 12)}`}
                className="text-xs text-slate-800 dark:text-white flex items-start gap-2"
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${
                    safetyEval.level === 'red' ? 'bg-[#EF4444]' : 'bg-[#F59E0B]'
                  }`}
                />
                <span>{reason}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Accordion 1: Energy Availability (EA) */}
      <AccordionCard
        title="Energy Availability (EA)"
        subtitle="EA = (EI − EEE) / FFM · Consenso IOC 2023 RED-S"
        preview={eaPreview}
        previewTone={eaPreviewTone}
      >
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600 dark:text-[#8E8E93]">
              Sorgente apporto calorico (EI)
            </span>
            <div className="flex items-center gap-1 p-0.5 rounded-[9px] bg-slate-100/90 dark:bg-[#1C1C1E]">
              {(
                [
                  { id: 'target', label: 'EI: Target' },
                  { id: 'diary7d', label: 'EI: Diario 7g' },
                ] as Array<{ id: EiSourceMode; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateEnergyConfig({ eiSource: opt.id })}
                  className={`h-8 px-2.5 rounded-[7px] text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    eCfg.eiSource === opt.id
                      ? 'bg-white dark:bg-[#2C2C2E] text-slate-800 dark:text-white font-semibold'
                      : 'text-slate-600 dark:text-[#8E8E93]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225]">
              <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-[#8E8E93]">
                <span>EI (Apporto)</span>
                <span>{eCfg.eiSource === 'diary7d' ? 'Misurato' : 'Manuale'}</span>
              </div>
              <div className="text-sm font-semibold tabular-nums text-slate-800 dark:text-white mt-1">
                {activeEiKcal !== null
                  ? `${activeEiKcal.toLocaleString('it-IT')} kcal/die`
                  : 'Dati mancanti'}
              </div>
              <div className="text-[10px] text-slate-600 dark:text-[#8E8E93] mt-0.5">
                {eCfg.eiSource === 'diary7d'
                  ? diary7d.loggedDaysCount > 0
                    ? `Media su ${diary7d.loggedDaysCount}/7 gg nel Diario`
                    : 'Nessun pasto registrato negli ultimi 7 gg'
                  : 'Da Target Kcal attivo'}
              </div>
            </div>

            <div className="p-3 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225]">
              <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-[#8E8E93]">
                <span>FFM (Massa magra)</span>
                <span>{biometrics.ffmKg !== null ? 'Stimato' : 'Mancante'}</span>
              </div>
              <div className="text-sm font-semibold tabular-nums text-slate-800 dark:text-white mt-1">
                {biometrics.ffmKg !== null
                  ? `${biometrics.ffmKg.toFixed(1)} kg`
                  : 'Non disponibile'}
              </div>
              <div className="text-[10px] text-slate-600 dark:text-[#8E8E93] mt-0.5">
                {biometrics.ffmKg !== null
                  ? 'Da plicometria Antropometria'
                  : 'Compila le pliche in Rilevazione'}
              </div>
            </div>

            <div className="p-3 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-[#8E8E93]">
                <span>EEE (Esercizio/die)</span>
                <span>
                  {eCfg.eeeDailyKcal !== null
                    ? eCfg.eeeOrigin === 'met'
                      ? 'Stimato'
                      : 'Manuale'
                    : 'Mancante'}
                </span>
              </div>
              <div>
                <input
                  type="text"
                  inputMode="numeric"
                  value={eeeDraft}
                  onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                  onChange={(e) => handleChangeEeeInput(e.target.value)}
                  placeholder="kcal/die"
                  aria-label="Dispendio da esercizio EEE in kcal al giorno"
                  className="w-full h-8 px-2.5 rounded-[8px] bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none text-xs font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
                />
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-[10px] border border-slate-200/90 dark:border-[#222225] flex flex-wrap items-center justify-between gap-3">
            {currentEa.calculable && currentEa.value !== null ? (
              <>
                <div>
                  <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                    Energy Availability stimata
                  </div>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <span className="text-2xl font-semibold tabular-nums text-slate-800 dark:text-white">
                      {currentEa.value.toFixed(1)}
                    </span>
                    <span className="text-xs text-slate-600 dark:text-[#8E8E93]">
                      kcal/kg FFM/die
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                    Fascia orientativa
                  </div>
                  <div
                    className={`text-xs sm:text-sm font-semibold mt-0.5 ${
                      currentEa.band === 'reference'
                        ? 'text-emerald-800 dark:text-[#10B981]'
                        : currentEa.band === 'high_attention'
                        ? 'text-red-700 dark:text-[#EF4444]'
                        : currentEa.band === 'attention'
                        ? 'text-[#D97706] dark:text-[#F59E0B]'
                        : 'text-slate-800 dark:text-white'
                    }`}
                  >
                    {currentEa.bandLabel}
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-0.5">
                <div className="text-sm font-semibold text-slate-800 dark:text-white">
                  Non calcolabile (dati mancanti)
                </div>
                <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                  Mancano: {currentEa.missingFields.join(' · ')}.
                </div>
              </div>
            )}
          </div>

          <div className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93] flex flex-wrap gap-x-3 gap-y-1">
            <span>≥ 45 riferimento</span>
            <span>· 40–44,9 monitoraggio</span>
            <span>· 30–39,9 attenzione</span>
            <span>· &lt; 30 elevata attenzione</span>
          </div>

          <div className="px-3 py-2.5 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] flex items-start gap-2 text-[11px] text-slate-600 dark:text-[#8E8E93] leading-relaxed">
            <Info strokeWidth={1.75} className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              Nota scientifica (consenso IOC 2023 RED-S): la Energy Availability è un
              indicatore orientativo e non diagnostica RED-S da sola; va sempre interpretata
              insieme a sintomi clinici e benessere psicofisico.
            </span>
          </div>
        </div>
      </AccordionCard>

      {/* Accordion 2: Storico & Grafici Nutrizione */}
      <AccordionCard
        title="Storico & Grafici Nutrizione"
        subtitle="Aderenza calorica, andamento Daily Wellness/EA e archivio"
        preview={historyPreview}
        noPadding
      >
        {/* Part A: Caloric Adherence Chart */}
        <div className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs sm:text-[13px] font-semibold text-slate-800 dark:text-white">
                Aderenza calorica giornaliera
              </h3>
              <p className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93]">
                {avgKcal !== null
                  ? `Media: ${avgKcal.toLocaleString('it-IT')} kcal · Entro ±10% target: ${daysWithin10Pct}/${loggedDays.length} gg`
                  : `Target attivo: ${cfg.targetKcal.toLocaleString('it-IT')} kcal/die`}
              </p>
            </div>
            <div className="flex items-center gap-1 p-0.5 rounded-[9px] bg-slate-100/90 dark:bg-[#1C1C1E]">
              {([14, 30] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setChartDays(d)}
                  className={`h-8 px-2.5 rounded-[7px] text-[11px] font-medium transition-colors cursor-pointer ${
                    chartDays === d
                      ? 'bg-white dark:bg-[#2C2C2E] text-slate-800 dark:text-white font-semibold'
                      : 'text-slate-600 dark:text-[#8E8E93]'
                  }`}
                >
                  {d} gg
                </button>
              ))}
            </div>
          </div>

          {loggedDays.length === 0 ? (
            <div className="h-40 flex items-center justify-center text-xs text-slate-600 dark:text-[#8E8E93] text-center px-4">
              Nessun pasto registrato dal cliente nel Diario alimentare negli ultimi {chartDays}{' '}
              giorni.
            </div>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={adherenceChartData}
                  margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
                >
                  <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="shortLabel"
                    tick={{ fontSize: 11, fill: axisTickColor }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={18}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: axisTickColor }}
                    axisLine={false}
                    tickLine={false}
                    domain={[
                      0,
                      (dataMax: number) =>
                        Math.max(
                          Math.ceil(cfg.targetKcal * 1.15),
                          Math.ceil(dataMax * 1.1)
                        ),
                    ]}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value: unknown) => [
                      value !== null && value !== undefined
                        ? `${Number(value).toLocaleString('it-IT')} kcal`
                        : 'Non registrato',
                      'Assunte',
                    ]}
                    labelFormatter={(_label, payload) => {
                      const iso = payload?.[0]?.payload?.date;
                      return iso ? formatItalianDate(iso) : '';
                    }}
                  />
                  <ReferenceLine
                    y={cfg.targetKcal}
                    stroke={refLineColor}
                    strokeDasharray="5 5"
                    strokeWidth={1.25}
                    label={{
                      value: `Target ${cfg.targetKcal}`,
                      position: 'insideTopRight',
                      fill: axisTickColor,
                      fontSize: 10,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="kcal"
                    stroke={emeraldStroke}
                    strokeWidth={2}
                    dot={{ r: 3, fill: emeraldStroke, strokeWidth: 0 }}
                    activeDot={{ r: 4.5, fill: emeraldStroke, strokeWidth: 0 }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Part B: Daily Wellness & EA Trend Chart */}
        <div className="p-4 border-t border-slate-200/90 dark:border-[#222225] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs sm:text-[13px] font-semibold text-slate-800 dark:text-white">
                Andamento Daily Wellness &amp; EA
              </h3>
              <p className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93]">
                {sortedHistoryDesc.length > 0
                  ? `${sortedHistoryDesc.length} ${
                      sortedHistoryDesc.length === 1 ? 'valutazione' : 'valutazioni'
                    }`
                  : 'Nessuna valutazione registrata'}
              </p>
            </div>
            <div className="flex items-center gap-1 p-0.5 rounded-[9px] bg-slate-100/90 dark:bg-[#1C1C1E]">
              <button
                type="button"
                onClick={() => setWellnessChartMetric('wellness')}
                className={`h-8 px-2.5 rounded-[7px] text-[11px] font-medium transition-colors cursor-pointer ${
                  wellnessChartMetric === 'wellness'
                    ? 'bg-white dark:bg-[#2C2C2E] text-slate-800 dark:text-white font-semibold'
                    : 'text-slate-600 dark:text-[#8E8E93]'
                }`}
              >
                Wellness (1–5)
              </button>
              <button
                type="button"
                onClick={() => setWellnessChartMetric('ea')}
                className={`h-8 px-2.5 rounded-[7px] text-[11px] font-medium transition-colors cursor-pointer ${
                  wellnessChartMetric === 'ea'
                    ? 'bg-white dark:bg-[#2C2C2E] text-slate-800 dark:text-white font-semibold'
                    : 'text-slate-600 dark:text-[#8E8E93]'
                }`}
              >
                EA (kcal/kg)
              </button>
            </div>
          </div>

          {wellnessChartData.length === 0 ? (
            <div className="h-36 flex items-center justify-center text-xs text-slate-600 dark:text-[#8E8E93] text-center px-4">
              Compila il Questionario &quot;Daily Wellness&quot; dalla schermata Home per tracciare
              il trend nel tempo.
            </div>
          ) : wellnessChartMetric === 'ea' && !hasEaSnapshots ? (
            <div className="h-36 flex items-center justify-center text-xs text-slate-600 dark:text-[#8E8E93] text-center px-4">
              Nessuno snapshot EA disponibile: compila FFM ed EEE prima di salvare una scheda
              Daily Wellness.
            </div>
          ) : (
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={wellnessChartData}
                  margin={{ top: 10, right: 12, left: -16, bottom: 4 }}
                >
                  <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="shortLabel"
                    tick={{ fontSize: 11, fill: axisTickColor }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={18}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: axisTickColor }}
                    axisLine={false}
                    tickLine={false}
                    domain={
                      wellnessChartMetric === 'wellness'
                        ? [1, 5]
                        : [0, (dataMax: number) => Math.max(55, Math.ceil(dataMax * 1.15))]
                    }
                    ticks={wellnessChartMetric === 'wellness' ? [1, 2, 3, 4, 5] : undefined}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value: unknown) => {
                      if (value === null || value === undefined) {
                        return ['N/D', wellnessChartMetric === 'wellness' ? 'Wellness' : 'EA'];
                      }
                      return wellnessChartMetric === 'wellness'
                        ? [`${Number(value).toFixed(2)} / 5`, 'Media Wellness']
                        : [`${Number(value).toFixed(1)} kcal/kg FFM`, 'EA'];
                    }}
                    labelFormatter={(_label, payload) => {
                      const iso = payload?.[0]?.payload?.date;
                      return iso ? formatItalianDate(iso) : '';
                    }}
                  />
                  {wellnessChartMetric === 'wellness' ? (
                    <ReferenceLine
                      y={3}
                      stroke={refLineColor}
                      strokeDasharray="4 4"
                      strokeWidth={1}
                    />
                  ) : (
                    <>
                      <ReferenceLine
                        y={45}
                        stroke={emeraldStroke}
                        strokeDasharray="4 4"
                        strokeWidth={1}
                      />
                      <ReferenceLine
                        y={30}
                        stroke="#F59E0B"
                        strokeDasharray="4 4"
                        strokeWidth={1}
                      />
                    </>
                  )}
                  <Line
                    type="monotone"
                    dataKey={wellnessChartMetric === 'wellness' ? 'averageScore' : 'eaSnapshot'}
                    stroke={emeraldStroke}
                    strokeWidth={2}
                    dot={{ r: 3, fill: emeraldStroke, strokeWidth: 0 }}
                    activeDot={{ r: 4.5, fill: emeraldStroke, strokeWidth: 0 }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Part C: Chronological Daily Wellness Archive */}
        {sortedHistoryDesc.length > 0 && (
          <div className="border-t border-slate-200/90 dark:border-[#222225] divide-y divide-slate-200/80 dark:divide-[#222225]">
            {sortedHistoryDesc.map((entry) => {
              const activeFlags: string[] = [];
              if (entry.flags.menstrualChanges) activeFlags.push('Alterazioni ciclo');
              if (entry.flags.persistentFatigue) activeFlags.push('Stanchezza persistente');
              if (entry.flags.restrictiveEating) activeFlags.push('Rapporto restrittivo cibo');

              return (
                <div
                  key={entry.id}
                  className="px-4 py-3 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs">
                      <span className="font-semibold text-slate-800 dark:text-white tabular-nums">
                        {formatItalianDate(entry.date)}
                      </span>
                      <span
                        className={`font-semibold tabular-nums ${getWellnessScoreTextClass(
                          entry.averageScore
                        )}`}
                      >
                        Media {entry.averageScore.toFixed(2)} / 5
                      </span>
                      <span className="tabular-nums text-slate-600 dark:text-[#8E8E93]">
                        {entry.eaSnapshot !== null
                          ? `EA ${entry.eaSnapshot.toFixed(1)}`
                          : 'EA N/D'}
                      </span>
                    </div>

                    <div className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93]">
                      Sonno {entry.scores.sleep} · Energia {entry.scores.daytimeEnergy} · Fame{' '}
                      {entry.scores.hungerSatiety} · Umore {entry.scores.moodIrritability} · Recupero{' '}
                      {entry.scores.muscleRecovery} · Perf. {entry.scores.trainingPerformance} · Infort.{' '}
                      {entry.scores.injuryIllness}
                      {entry.scores.libido !== null ? ` · Libido ${entry.scores.libido}` : ''}
                    </div>

                    {activeFlags.length > 0 && (
                      <div className="text-[11px] font-medium text-red-700 dark:text-[#EF4444]">
                        Segnali clinici: {activeFlags.join(' · ')}
                      </div>
                    )}

                    {entry.notes && (
                      <p className="text-[11px] text-slate-600 dark:text-[#8E8E93] leading-relaxed">
                        Note: {entry.notes}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteEvaluation(entry.id)}
                    aria-label={`Elimina valutazione del ${formatItalianDate(entry.date)}`}
                    className="h-8 w-8 rounded-[8px] flex items-center justify-center text-slate-600 dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] transition-colors shrink-0 cursor-pointer"
                  >
                    <Trash2 strokeWidth={1.75} className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </AccordionCard>
    </div>
  );
}
