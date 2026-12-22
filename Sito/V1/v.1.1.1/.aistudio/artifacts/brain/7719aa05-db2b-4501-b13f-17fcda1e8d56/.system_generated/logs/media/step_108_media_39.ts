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
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  RotateCcw,
  TrendingUp,
} from 'lucide-react';
import type { AppRole, ThemeMode } from '../../types/anthropometry';
import type { MuscleGroup, WorkoutSessionRecord } from '../../types/training';
import {
  formatDurationHuman,
  getSetBadgeLabel,
} from '../../utils/training';
import {
  formatItalianDate,
  formatShortChartDate,
} from '../../utils/calculations';
import { AccordionCard } from '../ui/AccordionCard';
import { WorkoutCalendarCard } from './WorkoutCalendarCard';

interface TrainingHistorySubTabProps {
  role: AppRole;
  theme: ThemeMode;
  sessions: WorkoutSessionRecord[];
  onUpdateSession: (updated: WorkoutSessionRecord) => void;
  onDeleteSession: (sessionId: string) => void;
  onGoToRoutines: () => void;
}

interface ExerciseTrendPoint {
  sessionId: string;
  dateLabel: string;
  fullDate: string;
  estimated1RM: number | null;
  volumeKg: number;
}

interface TrendTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number | null;
    color?: string;
    dataKey?: string;
    payload?: ExerciseTrendPoint;
  }>;
}

function ExerciseTrendTooltip({ active, payload }: TrendTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const fullDate = payload[0]?.payload?.fullDate ?? '';

  return (
    <div className="rounded-lg bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] px-3 py-2">
      <div className="text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93] mb-1 tabular-nums">
        {fullDate}
      </div>
      <div className="space-y-0.5">
        {payload.map((entry) => (
          <div
            key={entry.dataKey}
            className="flex items-center justify-between gap-4 text-[12px]"
          >
            <span className="flex items-center gap-1.5 text-[#6E6E73] dark:text-[#8E8E93]">
              <span
                className="w-2 h-0.5 rounded-full shrink-0"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-semibold tabular-nums text-[#111113] dark:text-[#FFFFFF]">
              {typeof entry.value === 'number'
                ? `${
                    entry.dataKey === 'volumeKg'
                      ? Math.round(entry.value).toLocaleString('it-IT')
                      : entry.value.toFixed(1)
                  } kg`
                : '—'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TrainingHistorySubTab({
  role,
  theme,
  sessions,
  onUpdateSession,
  onDeleteSession,
  onGoToRoutines,
}: TrainingHistorySubTabProps) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const isDark = theme === 'dark';

  const chartColors = useMemo(
    () => ({
      grid: isDark ? '#222225' : '#E5E5EA',
      tickText: isDark ? '#8E8E93' : '#6E6E73',
      dotFill: isDark ? '#111113' : '#FFFFFF',
      oneRm: isDark ? '#F97316' : '#EA580C',
      volume: isDark ? '#8E8E93' : '#6E6E73',
    }),
    [isDark]
  );

  const sortedDesc = useMemo(() => {
    return [...sessions].sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.finishedAt.localeCompare(a.finishedAt);
    });
  }, [sessions]);

  const max1RMByExercise = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sessions) {
      for (const m of s.summary.exerciseMetrics) {
        if (m.bestEstimated1RM !== null && m.bestEstimated1RM > 0) {
          const key = m.exerciseName.trim().toLowerCase();
          const prev = map.get(key) ?? 0;
          if (m.bestEstimated1RM > prev) {
            map.set(key, m.bestEstimated1RM);
          }
        }
      }
    }
    return map;
  }, [sessions]);

  const availableExercises = useMemo(() => {
    const names = new Set<string>();
    for (const s of sortedDesc) {
      for (const m of s.summary.exerciseMetrics) {
        if (m.workingSets > 0 || m.volumeKg > 0) {
          names.add(m.exerciseName);
        }
      }
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'it'));
  }, [sortedDesc]);

  const [selectedExercise, setSelectedExercise] = useState<string>(
    availableExercises[0] ?? ''
  );

  useEffect(() => {
    if (availableExercises.length === 0) {
      setSelectedExercise('');
    } else if (!availableExercises.includes(selectedExercise)) {
      setSelectedExercise(availableExercises[0]);
    }
  }, [availableExercises, selectedExercise]);

  const progressionData = useMemo<ExerciseTrendPoint[]>(() => {
    if (!selectedExercise) return [];
    const targetLower = selectedExercise.trim().toLowerCase();

    const asc = [...sessions].sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.finishedAt.localeCompare(b.finishedAt);
    });

    const points: ExerciseTrendPoint[] = [];
    for (const sess of asc) {
      const match = sess.summary.exerciseMetrics.find(
        (m) => m.exerciseName.trim().toLowerCase() === targetLower
      );
      if (match && (match.bestEstimated1RM !== null || match.volumeKg > 0)) {
        points.push({
          sessionId: sess.id,
          dateLabel: formatShortChartDate(sess.date),
          fullDate: formatItalianDate(sess.date),
          estimated1RM: match.bestEstimated1RM,
          volumeKg: match.volumeKg,
        });
      }
    }
    return points;
  }, [sessions, selectedExercise]);

  const selectedDateSessions = useMemo(() => {
    if (!selectedDate) return [];
    return sortedDesc.filter((s) => s.date === selectedDate);
  }, [sortedDesc, selectedDate]);

  useEffect(() => {
    if (selectedDate && !sessions.some((s) => s.date === selectedDate)) {
      setSelectedDate(null);
    }
  }, [selectedDate, sessions]);

  if (sessions.length === 0) {
    return (
      <div className="rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] px-5 py-10 text-center max-w-lg mx-auto">
        <TrendingUp
          className="w-6 h-6 text-[#6E6E73] dark:text-[#8E8E93] mx-auto mb-3"
          strokeWidth={1.75}
        />
        <h2 className="text-[15px] font-semibold text-[#111113] dark:text-[#FFFFFF]">
          Nessun allenamento concluso
        </h2>
        <p className="text-[12px] text-[#6E6E73] dark:text-[#8E8E93] mt-1.5 max-w-xs mx-auto leading-relaxed">
          {role === 'client'
            ? 'Completa e salva la prima sessione per visualizzare calendario, tonnellaggio e progressione del 1RM stimato.'
            : 'Le sessioni completate dal cliente compariranno qui in sola lettura con serie, carichi, RPE/RIR e progressione 1RM.'}
        </p>
        <button
          type="button"
          onClick={onGoToRoutines}
          className="mt-5 h-10 px-4 rounded-[10px] bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#F97316] dark:hover:bg-[#EA580C] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Dumbbell className="w-4 h-4" strokeWidth={1.75} />
          <span>Vai alle Schede</span>
        </button>
      </div>
    );
  }

  const latestSession = sortedDesc[0];

  const renderSessionRow = (sess: WorkoutSessionRecord) => {
    const isExpanded = expandedId === sess.id;
    const muscleEntries = Object.entries(sess.summary.workingSetsByMuscle) as Array<
      [MuscleGroup, number]
    >;
    const maxMuscleSets = Math.max(1, ...muscleEntries.map(([, v]) => v));
    const sessionPrCount = sess.summary.exerciseMetrics.filter((m) => {
      if (m.bestEstimated1RM === null || m.bestEstimated1RM <= 0) return false;
      const bestAllTime = max1RMByExercise.get(m.exerciseName.trim().toLowerCase());
      return bestAllTime !== undefined && m.bestEstimated1RM === bestAllTime;
    }).length;

    return (
      <div key={sess.id}>
        <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => setExpandedId(isExpanded ? null : sess.id)}
            className="flex-1 min-w-0 text-left flex items-center justify-between gap-3 cursor-pointer"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[14px] font-semibold text-[#111113] dark:text-[#FFFFFF] truncate">
                  {sess.name}
                </span>
                {sessionPrCount > 0 && (
                  <span
                    title={`${sessionPrCount} record personale 1RM in questa sessione`}
                    className="text-[10px] font-semibold uppercase tracking-wide text-[#EA580C] dark:text-[#F97316] shrink-0"
                  >
                    {sessionPrCount > 1 ? `${sessionPrCount} PR` : 'PR'}
                  </span>
                )}
                <span className="text-[#E5E5EA] dark:text-[#222225]" aria-hidden="true">
                  ·
                </span>
                <span className="text-[12px] tabular-nums text-[#6E6E73] dark:text-[#8E8E93]">
                  {formatItalianDate(sess.date)}
                </span>
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] tabular-nums text-[#6E6E73] dark:text-[#8E8E93]">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" strokeWidth={1.75} />
                  {formatDurationHuman(sess.durationSeconds)}
                </span>
                <span className="text-[#E5E5EA] dark:text-[#222225]" aria-hidden="true">
                  ·
                </span>
                <span>
                  <strong className="font-semibold text-[#111113] dark:text-[#FFFFFF]">
                    {sess.summary.totalTonnageKg.toLocaleString('it-IT')}
                  </strong>{' '}
                  kg
                </span>
                <span className="text-[#E5E5EA] dark:text-[#222225]" aria-hidden="true">
                  ·
                </span>
                <span>
                  <strong className="font-semibold text-[#111113] dark:text-[#FFFFFF]">
                    {sess.summary.totalWorkingSets}
                  </strong>{' '}
                  serie all.
                </span>
              </div>
            </div>

            <span className="text-[#6E6E73] dark:text-[#8E8E93] shrink-0">
              {isExpanded ? (
                <ChevronUp className="w-4 h-4" strokeWidth={1.75} />
              ) : (
                <ChevronDown className="w-4 h-4" strokeWidth={1.75} />
              )}
            </span>
          </button>
        </div>

        {/* Expanded Flat Session Breakdown */}
        {isExpanded && (
          <div className="bg-[#F5F5F7]/70 dark:bg-[#000000]/50 border-t border-[#E5E5EA] dark:border-[#222225] divide-y divide-[#E5E5EA] dark:divide-[#222225]">
            {muscleEntries.length > 0 && (
              <div className="px-4 py-3 space-y-2">
                <div className="text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">
                  Serie allenanti per distretto (escluse W)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                  {muscleEntries
                    .sort((a, b) => b[1] - a[1])
                    .map(([muscle, count]) => (
                      <div key={muscle} className="space-y-1">
                        <div className="flex items-center justify-between text-[12px]">
                          <span className="text-[#111113] dark:text-[#FFFFFF]">{muscle}</span>
                          <span className="tabular-nums font-semibold text-[#111113] dark:text-[#FFFFFF]">
                            {count}
                          </span>
                        </div>
                        <div className="h-[3px] w-full rounded-full bg-[#E5E5EA] dark:bg-[#222225] overflow-hidden">
                          <div
                            className="h-full bg-[#EA580C] dark:bg-[#F97316]"
                            style={{ width: `${(count / maxMuscleSets) * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {sess.exercises.map((ex, idx) => {
              const metric = sess.summary.exerciseMetrics[idx];
              const bestAllTime = max1RMByExercise.get(ex.name.trim().toLowerCase());
              const isPR =
                metric?.bestEstimated1RM !== null &&
                metric?.bestEstimated1RM !== undefined &&
                metric.bestEstimated1RM > 0 &&
                bestAllTime !== undefined &&
                metric.bestEstimated1RM === bestAllTime;

              return (
                <div key={ex.id} className="px-4 py-3 space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[13px] font-semibold text-[#111113] dark:text-[#FFFFFF]">
                          {ex.name}
                        </span>
                        {isPR && (
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-[#EA580C] dark:text-[#F97316]">
                            PR
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">
                        {ex.muscleGroup}
                        {ex.tut ? ` · TUT ${ex.tut}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 text-[11px] tabular-nums">
                      {metric?.bestEstimated1RM !== null &&
                        metric?.bestEstimated1RM !== undefined && (
                          <span
                            className={`font-semibold ${
                              isPR
                                ? 'text-[#EA580C] dark:text-[#F97316]'
                                : 'text-[#111113] dark:text-[#FFFFFF]'
                            }`}
                          >
                            1RM ~{metric.bestEstimated1RM.toFixed(1)} kg
                          </span>
                        )}
                      <span className="text-[#6E6E73] dark:text-[#8E8E93]">
                        Vol. {(metric?.volumeKg ?? 0).toLocaleString('it-IT')} kg
                      </span>
                    </div>
                  </div>

                  {ex.notes && (
                    <p className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93] italic">
                      {ex.notes}
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-[12px] tabular-nums">
                    {ex.sets.map((s, sIdx) => {
                      const label = getSetBadgeLabel(ex.sets, sIdx);
                      return (
                        <div
                          key={s.id}
                          className={`py-1 border-b border-[#E5E5EA]/70 dark:border-[#222225]/70 flex items-center justify-between gap-2 ${
                            s.completed ? '' : 'opacity-45'
                          }`}
                        >
                          <span
                            className={`font-semibold w-5 ${
                              s.type === 'warmup'
                                ? 'text-amber-600 dark:text-amber-400'
                                : s.type === 'failure'
                                ? 'text-[#DC2626] dark:text-[#EF4444]'
                                : 'text-[#6E6E73] dark:text-[#8E8E93]'
                            }`}
                          >
                            {label}
                          </span>
                          <span className="text-[#111113] dark:text-[#FFFFFF] font-medium flex-1">
                            {s.weightKg || '0'} kg × {s.reps || '0'}
                          </span>
                          <span className="text-[#6E6E73] dark:text-[#8E8E93] text-[11px]">
                            {s.rpe
                              ? `RPE ${s.rpe}`
                              : s.rir
                              ? `RIR ${s.rir}`
                              : '—'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3.5">
      {/* Top Essential Summary: 3 Key Metrics */}
      <section className="rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] overflow-hidden">
        <div className="grid grid-cols-3 divide-x divide-[#E5E5EA] dark:divide-[#222225]">
          <div className="p-3.5 sm:p-4">
            <div className="text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">
              Sessioni
            </div>
            <div className="mt-1 text-[20px] sm:text-[22px] font-semibold tabular-nums tracking-tight leading-none text-[#111113] dark:text-[#FFFFFF]">
              {sessions.length}
            </div>
            <div className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93] mt-1 tabular-nums truncate">
              {formatItalianDate(latestSession.date)}
            </div>
          </div>

          <div className="p-3.5 sm:p-4">
            <div className="text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">
              Tonnellaggio
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-[20px] sm:text-[22px] font-semibold tabular-nums tracking-tight leading-none text-[#EA580C] dark:text-[#F97316]">
                {latestSession.summary.totalTonnageKg.toLocaleString('it-IT')}
              </span>
              <span className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">kg</span>
            </div>
            <div className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93] mt-1 truncate">
              Ultima seduta
            </div>
          </div>

          <div className="p-3.5 sm:p-4">
            <div className="text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">
              Serie all.
            </div>
            <div className="mt-1 text-[20px] sm:text-[22px] font-semibold tabular-nums tracking-tight leading-none text-[#111113] dark:text-[#FFFFFF]">
              {latestSession.summary.totalWorkingSets}
            </div>
            <div className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93] mt-1 tabular-nums truncate">
              {formatDurationHuman(latestSession.durationSeconds)}
            </div>
          </div>
        </div>
      </section>

      {/* Accordion 1: Calendario Allenamenti (Closed by Default) */}
      <AccordionCard
        title="Calendario Allenamenti"
        subtitle="Filtra le sedute per giorno del mese"
        preview={selectedDate ? formatItalianDate(selectedDate) : `${sessions.length} sedute`}
        previewTone={selectedDate ? 'orange' : 'neutral'}
      >
        <div className="space-y-3">
          <WorkoutCalendarCard
            sessions={sessions}
            selectedDate={selectedDate}
            onSelectDate={(iso) => {
              setSelectedDate(iso);
            }}
          />

          {selectedDate && selectedDateSessions.length > 0 && (
            <div className="rounded-xl bg-[#F5F5F7]/60 dark:bg-[#000000]/40 border border-[#EA580C]/45 dark:border-[#F97316]/45 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[#E5E5EA] dark:border-[#222225] flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[12px] font-semibold text-[#111113] dark:text-[#FFFFFF]">
                  {selectedDateSessions.length === 1 ? 'Sessione del' : 'Sessioni del'}{' '}
                  <span className="tabular-nums">{formatItalianDate(selectedDate)}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedDate(null)}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-[#EA580C] dark:text-[#F97316] hover:opacity-80 transition-opacity cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Azzera filtro</span>
                </button>
              </div>
              <div className="divide-y divide-[#E5E5EA] dark:divide-[#222225]">
                {selectedDateSessions.map((sess) => renderSessionRow(sess))}
              </div>
            </div>
          )}
        </div>
      </AccordionCard>

      {/* Accordion 2: Progressione 1RM Epley & Volume (Closed by Default) */}
      <AccordionCard
        title="Progressione 1RM & Volume"
        subtitle="Forza stimata (Epley) e tonnellaggio per esercizio"
        preview={selectedExercise || 'Seleziona'}
        previewTone="orange"
      >
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <select
              value={selectedExercise}
              onChange={(e) => setSelectedExercise(e.target.value)}
              aria-label="Seleziona esercizio per grafico progressione"
              className="h-9 rounded-[10px] bg-[#F2F2F7] dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] px-2.5 text-[12px] font-medium text-[#111113] dark:text-[#FFFFFF] focus:outline-none max-w-full sm:max-w-[240px]"
            >
              {availableExercises.length === 0 ? (
                <option value="">Nessun esercizio con serie allenanti</option>
              ) : (
                availableExercises.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))
              )}
            </select>

            <div className="flex items-center gap-3 text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">
              <span className="flex items-center gap-1.5">
                <span
                  className="w-2.5 h-0.5 rounded-full"
                  style={{ backgroundColor: chartColors.oneRm }}
                />
                1RM
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  className="w-2.5 h-0.5 rounded-full"
                  style={{ backgroundColor: chartColors.volume }}
                />
                Volume
              </span>
            </div>
          </div>

          {progressionData.length === 0 ? (
            <div className="h-40 rounded-lg bg-[#F5F5F7] dark:bg-[#000000] border border-[#E5E5EA] dark:border-[#222225] flex items-center justify-center text-[12px] text-[#6E6E73] dark:text-[#8E8E93] px-4 text-center">
              Nessun dato di carico allenante registrato per questo esercizio.
            </div>
          ) : (
            <>
              <div className="h-52 sm:h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={progressionData}
                    margin={{ top: 8, right: 4, left: -12, bottom: 2 }}
                  >
                    <defs>
                      <linearGradient id="trainOneRmGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={chartColors.oneRm} stopOpacity={0.12} />
                        <stop offset="100%" stopColor={chartColors.oneRm} stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="trainVolGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={chartColors.volume} stopOpacity={0.08} />
                        <stop offset="100%" stopColor={chartColors.volume} stopOpacity={0} />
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
                      width={44}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      tick={{ fill: chartColors.tickText, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      domain={['auto', 'auto']}
                      width={50}
                    />
                    <Tooltip content={<ExerciseTrendTooltip />} />
                    <Area
                      yAxisId="left"
                      type="monotone"
                      dataKey="estimated1RM"
                      name="1RM Stimato"
                      stroke={chartColors.oneRm}
                      strokeWidth={2}
                      fill="url(#trainOneRmGrad)"
                      dot={{
                        r: 3,
                        fill: chartColors.dotFill,
                        stroke: chartColors.oneRm,
                        strokeWidth: 1.75,
                      }}
                      activeDot={{
                        r: 4.5,
                        fill: chartColors.oneRm,
                        stroke: chartColors.dotFill,
                        strokeWidth: 2,
                      }}
                      connectNulls
                    />
                    <Area
                      yAxisId="right"
                      type="monotone"
                      dataKey="volumeKg"
                      name="Volume"
                      stroke={chartColors.volume}
                      strokeWidth={2}
                      fill="url(#trainVolGrad)"
                      dot={{
                        r: 3,
                        fill: chartColors.dotFill,
                        stroke: chartColors.volume,
                        strokeWidth: 1.75,
                      }}
                      activeDot={{
                        r: 4.5,
                        fill: chartColors.volume,
                        stroke: chartColors.dotFill,
                        strokeWidth: 2,
                      }}
                      connectNulls
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              {progressionData.length === 1 && (
                <p className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">
                  Registra almeno 2 sessioni con “{selectedExercise}” per visualizzare la curva di
                  progressione.
                </p>
              )}
            </>
          )}
        </div>
      </AccordionCard>

      {/* Accordion 3: Archivio Sessioni Concluse (Closed by Default) */}
      <AccordionCard
        title="Archivio Sessioni Concluse"
        subtitle="Dettagli serie, carichi, RPE/RIR e PR 1RM"
        preview={`${sessions.length} ${sessions.length === 1 ? 'seduta' : 'sedute'}`}
        noPadding
      >
        <div className="divide-y divide-[#E5E5EA] dark:divide-[#222225]">
          {sortedDesc.map((sess) => renderSessionRow(sess))}
        </div>
      </AccordionCard>
    </div>
  );
}
