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
  CalendarPlus,
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  Play,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import type { AppRole, ThemeMode } from '../../types/anthropometry';
import type {
  MuscleGroup,
  ScheduledWorkout,
  WorkoutRoutine,
  WorkoutSessionRecord,
} from '../../types/training';
import {
  formatDurationHuman,
  formatExerciseDisciplineSummary,
  getRoutinePrimaryCategory,
  getRunningPrescriptionText,
  getSessionCategories,
  getSetBadgeLabel,
  getTrainingCategoryMeta,
  normalizeTrainingCategory,
} from '../../utils/training';
import {
  formatItalianDate,
  formatShortChartDate,
} from '../../utils/calculations';
import { AccordionCard } from '../ui/AccordionCard';
import { CustomSelect } from '../ui/CustomSelect';
import { WorkoutCalendarCard } from './WorkoutCalendarCard';
import { useKvoTheme } from '../../context/KvoThemeContext';
import {
  buildRunningMetricChips,
  getRunningSourceLabel,
  normalizeRunningFields,
} from '../../utils/runningMetrics';

interface TrainingHistorySubTabProps {
  role: AppRole;
  canRunLive: boolean;
  theme: ThemeMode;
  sessions: WorkoutSessionRecord[];
  routines: WorkoutRoutine[];
  scheduledWorkouts: ScheduledWorkout[];
  onUpdateSession: (updated: WorkoutSessionRecord) => void;
  onDeleteSession: (sessionId: string) => void;
  onScheduleWorkout: (routine: WorkoutRoutine, dateIso: string) => void;
  onUnscheduleWorkout: (scheduleId: string) => void;
  onStartFromScheduledWorkout: (scheduled: ScheduledWorkout, routine: WorkoutRoutine) => void;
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
    <div className="rounded-lg bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none px-3 py-2">
      <div className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1 tabular-nums">
        {fullDate}
      </div>
      <div className="space-y-0.5">
        {payload.map((entry) => (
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
  canRunLive,
  theme,
  sessions,
  routines,
  scheduledWorkouts,
  onScheduleWorkout,
  onUnscheduleWorkout,
  onStartFromScheduledWorkout,
  onGoToRoutines,
}: TrainingHistorySubTabProps) {
  const isClient = role === 'client';
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [routineToScheduleId, setRoutineToScheduleId] = useState<string>(
    routines[0]?.id ?? ''
  );

  useEffect(() => {
    if (routines.length === 0) {
      setRoutineToScheduleId('');
    } else if (!routines.some((r) => r.id === routineToScheduleId)) {
      setRoutineToScheduleId(routines[0].id);
    }
  }, [routines, routineToScheduleId]);

  const { isKvoTheme, palette: kvoPalette } = useKvoTheme();
  const isDark = theme === 'dark';

  const chartColors = useMemo(
    () =>
      isKvoTheme
        ? {
            grid: kvoPalette.cardBorder,
            tickText: kvoPalette.textSecondary,
            dotFill: kvoPalette.cardBg,
            oneRm: kvoPalette.allenamento,
            volume: kvoPalette.textSecondary,
          }
        : {
            grid: isDark ? '#222225' : '#E2E8F0',
            tickText: isDark ? '#8E8E93' : '#475569',
            dotFill: isDark ? '#111113' : '#FFFFFF',
            oneRm: isDark ? '#F97316' : '#EA580C',
            volume: isDark ? '#8E8E93' : '#475569',
          },
    [isDark, isKvoTheme, kvoPalette]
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

  const selectedDateScheduled = useMemo(() => {
    if (!selectedDate) return [];
    return scheduledWorkouts.filter((sw) => sw.date === selectedDate);
  }, [scheduledWorkouts, selectedDate]);

  const pendingScheduledCount = useMemo(
    () => scheduledWorkouts.filter((sw) => !sw.completed).length,
    [scheduledWorkouts]
  );

  const latestSession = sortedDesc[0] ?? null;

  const handleConfirmScheduleOnSelectedDate = () => {
    if (isClient || !selectedDate || !routineToScheduleId) return;
    const targetRoutine = routines.find((r) => r.id === routineToScheduleId);
    if (!targetRoutine) return;
    onScheduleWorkout(targetRoutine, selectedDate);
  };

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
    const sessionCategories = getSessionCategories(sess);

    return (
      <div key={sess.id}>
        <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => setExpandedId(isExpanded ? null : sess.id)}
            className="flex-1 min-w-0 text-left flex items-center justify-between gap-3 cursor-pointer"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-sm font-semibold text-slate-800 dark:text-[#FFFFFF] leading-snug break-words">
                  {sess.name}
                </span>
                {sessionCategories.map((catId) => {
                  const catMeta = getTrainingCategoryMeta(catId);
                  return (
                    <span
                      key={catId}
                      className={`rounded-[6px] border px-1.5 py-0.5 text-[10px] font-semibold leading-none inline-flex items-center gap-1 shrink-0 ${catMeta.badgeClass}`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${catMeta.dotClass}`}
                        aria-hidden="true"
                      />
                      <span>{catMeta.shortLabel}</span>
                    </span>
                  );
                })}
                {sessionPrCount > 0 && (
                  <span
                    title={`${sessionPrCount} record personale 1RM in questa sessione`}
                    className="text-[10px] font-semibold uppercase tracking-wide text-orange-800 dark:text-[#F97316] shrink-0"
                  >
                    {sessionPrCount > 1 ? `${sessionPrCount} PR` : 'PR'}
                  </span>
                )}
                <span className="text-[#E5E5EA] dark:text-[#222225]" aria-hidden="true">
                  ·
                </span>
                <span className="text-[12px] tabular-nums text-slate-600 dark:text-[#8E8E93]">
                  {formatItalianDate(sess.date)}
                </span>
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] tabular-nums text-slate-600 dark:text-[#8E8E93]">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" strokeWidth={1.75} />
                  {formatDurationHuman(sess.durationSeconds)}
                </span>
                {(() => {
                  const firstCorsaLog = sess.exercises.find(
                    (e) => normalizeTrainingCategory(e.category) === 'corsa' && e.runningLog
                  )?.runningLog;
                  const runNorm = firstCorsaLog ? normalizeRunningFields(firstCorsaLog) : null;
                  if (runNorm && (runNorm.distanceKm || runNorm.paceMinPerKm)) {
                    return (
                      <>
                        {runNorm.distanceKm && (
                          <>
                            <span className="text-[#E5E5EA] dark:text-[#222225]" aria-hidden="true">
                              ·
                            </span>
                            <span>
                              <strong className="font-semibold text-emerald-700 dark:text-[#10B981]">
                                {runNorm.distanceKm}
                              </strong>{' '}
                              km
                            </span>
                          </>
                        )}
                        {runNorm.paceMinPerKm && (
                          <>
                            <span className="text-[#E5E5EA] dark:text-[#222225]" aria-hidden="true">
                              ·
                            </span>
                            <span>
                              <strong className="font-semibold text-slate-800 dark:text-[#FFFFFF]">
                                {runNorm.paceMinPerKm}
                              </strong>{' '}
                              /km
                            </span>
                          </>
                        )}
                        {runNorm.avgHrBpm && (
                          <>
                            <span className="text-[#E5E5EA] dark:text-[#222225]" aria-hidden="true">
                              ·
                            </span>
                            <span>
                              <strong className="font-semibold text-slate-800 dark:text-[#FFFFFF]">
                                {runNorm.avgHrBpm}
                              </strong>{' '}
                              bpm
                            </span>
                          </>
                        )}
                      </>
                    );
                  }
                  return (
                    <>
                      <span className="text-[#E5E5EA] dark:text-[#222225]" aria-hidden="true">
                        ·
                      </span>
                      <span>
                        <strong className="font-semibold text-slate-800 dark:text-[#FFFFFF]">
                          {sess.summary.totalTonnageKg.toLocaleString('it-IT')}
                        </strong>{' '}
                        kg
                      </span>
                      <span className="text-[#E5E5EA] dark:text-[#222225]" aria-hidden="true">
                        ·
                      </span>
                      <span>
                        <strong className="font-semibold text-slate-800 dark:text-[#FFFFFF]">
                          {sess.summary.totalWorkingSets}
                        </strong>{' '}
                        serie all.
                      </span>
                    </>
                  );
                })()}
              </div>
            </div>

            <span className="text-slate-600 dark:text-[#8E8E93] shrink-0">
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
          <div className="bg-slate-100/75 dark:bg-[#000000]/50 border-t border-slate-200/90 dark:border-[#222225] divide-y divide-slate-200/80 dark:divide-[#222225]">
            {muscleEntries.length > 0 && (
              <div className="px-4 py-3 space-y-2">
                <div className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
                  Serie allenanti per distretto (escluse W)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                  {muscleEntries
                    .sort((a, b) => b[1] - a[1])
                    .map(([muscle, count]) => (
                      <div key={muscle} className="space-y-1">
                        <div className="flex items-center justify-between text-[12px]">
                          <span className="text-slate-800 dark:text-[#FFFFFF]">{muscle}</span>
                          <span className="tabular-nums font-semibold text-slate-800 dark:text-[#FFFFFF]">
                            {count}
                          </span>
                        </div>
                        <div className="h-[3px] w-full rounded-full bg-slate-200 dark:bg-[#222225] overflow-hidden">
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
              const cat = normalizeTrainingCategory(ex.category);
              const catMeta = getTrainingCategoryMeta(cat);
              const metric = sess.summary.exerciseMetrics[idx];
              const bestAllTime = max1RMByExercise.get(ex.name.trim().toLowerCase());
              const isPR =
                (cat === 'forza' || cat === 'potenza') &&
                metric?.bestEstimated1RM !== null &&
                metric?.bestEstimated1RM !== undefined &&
                metric.bestEstimated1RM > 0 &&
                bestAllTime !== undefined &&
                metric.bestEstimated1RM === bestAllTime;

              const disciplineSummary = formatExerciseDisciplineSummary(ex);
              const completedRoundsCount = ex.sets.filter((s) => s.completed).length;

              return (
                <div key={ex.id} className="px-4 py-3 space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[13.5px] font-semibold text-slate-800 dark:text-[#FFFFFF] leading-snug break-words">
                          {ex.name}
                        </span>
                        <span
                          className={`rounded-[6px] border px-1.5 py-0.5 text-[10px] font-semibold leading-none whitespace-nowrap shrink-0 ${catMeta.badgeClass}`}
                        >
                          {catMeta.shortLabel}
                        </span>
                        {isPR && (
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-orange-800 dark:text-[#F97316] shrink-0">
                            PR
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-[#8E8E93] leading-relaxed mt-0.5">
                        {cat === 'forza' ? (
                          <>
                            {ex.muscleGroup}
                            {ex.tut ? ` · TUT ${ex.tut}` : ''}
                          </>
                        ) : cat === 'corsa' ? (
                          'Prescrizione corsa / endurance'
                        ) : (
                          disciplineSummary
                        )}
                      </div>
                    </div>

                    {(cat === 'forza' || (cat === 'potenza' && !ex.isBodyweight)) && (
                      <div className="flex items-center gap-2.5 text-[11px] tabular-nums">
                        {metric?.bestEstimated1RM !== null &&
                          metric?.bestEstimated1RM !== undefined && (
                            <span
                              className={`font-semibold ${
                                isPR
                                  ? 'text-orange-800 dark:text-[#F97316]'
                                  : 'text-slate-800 dark:text-[#FFFFFF]'
                              }`}
                            >
                              1RM ~{metric.bestEstimated1RM.toFixed(1)} kg
                            </span>
                          )}
                        <span className="text-slate-600 dark:text-[#8E8E93]">
                          Vol. {(metric?.volumeKg ?? 0).toLocaleString('it-IT')} kg
                        </span>
                      </div>
                    )}
                  </div>

                  {ex.notes && (
                    <p className="text-[11px] text-slate-600 dark:text-[#8E8E93] italic">
                      {ex.notes}
                    </p>
                  )}

                  {cat === 'circuit' ? (
                    <div className="space-y-1 text-[12px]">
                      <div className="text-slate-800 dark:text-[#FFFFFF] font-medium tabular-nums">
                        Giri completati: {completedRoundsCount}/{ex.sets.length}
                      </div>
                      {ex.circuitConfig?.stations && ex.circuitConfig.stations.length > 0 && (
                        <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                          Stazioni: {ex.circuitConfig.stations.join(' · ')}
                        </div>
                      )}
                    </div>
                  ) : cat === 'corsa' ? (() => {
                    const logChips = buildRunningMetricChips(ex.runningLog);
                    const targetChips = buildRunningMetricChips(ex.runningConfig);
                    const sourceLabel = getRunningSourceLabel(ex.runningLog?.source);
                    return (
                      <div className="space-y-2">
                        {getRunningPrescriptionText(ex.runningConfig) && (
                          <div className="rounded-lg bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none px-3 py-2 text-[12px] leading-relaxed text-slate-800 dark:text-[#FFFFFF] whitespace-pre-line">
                            {getRunningPrescriptionText(ex.runningConfig)}
                          </div>
                        )}
                        {targetChips.length > 0 && logChips.length === 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {targetChips.map((chip) => (
                              <span
                                key={`t-${chip.label}`}
                                className="inline-flex items-center gap-1 rounded-[6px] bg-white dark:bg-[#111113] border border-slate-200/80 dark:border-[#2C2C2E] px-2 py-0.5 text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93]"
                              >
                                <span>Target {chip.label}:</span>
                                <strong className="font-semibold text-slate-800 dark:text-white">
                                  {chip.value}
                                </strong>
                              </span>
                            ))}
                          </div>
                        )}
                        {logChips.length > 0 && (
                          <div className="rounded-lg bg-white dark:bg-[#111113] border border-emerald-200/80 dark:border-[#10B981]/25 p-2.5 space-y-2">
                            {sourceLabel && (
                              <div className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-[#10B981]">
                                {sourceLabel}
                                {ex.runningLog?.sourceActivityName
                                  ? ` · ${ex.runningLog.sourceActivityName}`
                                  : ''}
                              </div>
                            )}
                            <div className="flex flex-wrap gap-1.5">
                              {logChips.map((chip) => (
                                <span
                                  key={chip.label}
                                  className="inline-flex items-center gap-1 rounded-[6px] bg-[#F5F7FA] dark:bg-[#18181B] border border-slate-200/80 dark:border-[#2C2C2E] px-2 py-1 text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93]"
                                >
                                  <span>{chip.label}:</span>
                                  <strong className="font-semibold text-slate-900 dark:text-white">
                                    {chip.value}
                                  </strong>
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })() : cat === 'mobilita' ? (
                    <div className="text-[12px] tabular-nums text-slate-800 dark:text-[#FFFFFF]">
                      Serie completate: <strong>{completedRoundsCount}/{ex.sets.length}</strong>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-[12px] tabular-nums">
                      {ex.sets.map((s, sIdx) => {
                        const label = getSetBadgeLabel(ex.sets, sIdx);
                        return (
                          <div
                            key={s.id}
                            className={`py-1 border-b border-slate-200/70 dark:border-[#222225]/70 flex items-center justify-between gap-2 ${
                              s.completed ? '' : 'opacity-45'
                            }`}
                          >
                            <span
                              className={`font-semibold w-5 ${
                                s.type === 'warmup'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : s.type === 'failure'
                                  ? 'text-red-700 dark:text-[#EF4444]'
                                  : 'text-slate-600 dark:text-[#8E8E93]'
                              }`}
                            >
                              {label}
                            </span>
                            <span className="text-slate-800 dark:text-[#FFFFFF] font-medium flex-1">
                              {cat === 'potenza' && ex.isBodyweight
                                ? `Corpo libero × ${s.reps || ex.targetReps || '0'}`
                                : `${s.weightKg || '0'} kg × ${s.reps || '0'}`}
                            </span>
                            <span className="text-slate-600 dark:text-[#8E8E93] text-[11px]">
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
                  )}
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
      {/* Top Essential Summary: 3 Key Metrics (when at least 1 completed session exists) */}
      {latestSession && (
        <section className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden">
          <div className="grid grid-cols-3 divide-x divide-slate-200/80 dark:divide-[#222225]">
            <div className="p-3.5 sm:p-4">
              <div className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
                Sessioni
              </div>
              <div className="mt-1 text-[20px] sm:text-[22px] font-semibold tabular-nums tracking-tight leading-none text-slate-800 dark:text-[#FFFFFF]">
                {sessions.length}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-[#8E8E93] mt-1 tabular-nums truncate">
                {formatItalianDate(latestSession.date)}
              </div>
            </div>

            <div className="p-3.5 sm:p-4">
              <div className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
                Tonnellaggio
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-[20px] sm:text-[22px] font-semibold tabular-nums tracking-tight leading-none text-orange-800 dark:text-[#F97316]">
                  {latestSession.summary.totalTonnageKg.toLocaleString('it-IT')}
                </span>
                <span className="text-[11px] text-slate-600 dark:text-[#8E8E93]">kg</span>
              </div>
              <div className="text-[11px] text-slate-600 dark:text-[#8E8E93] mt-1 truncate">
                Ultima seduta
              </div>
            </div>

            <div className="p-3.5 sm:p-4">
              <div className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
                Serie all.
              </div>
              <div className="mt-1 text-[20px] sm:text-[22px] font-semibold tabular-nums tracking-tight leading-none text-slate-800 dark:text-[#FFFFFF]">
                {latestSession.summary.totalWorkingSets}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-[#8E8E93] mt-1 tabular-nums truncate">
                {formatDurationHuman(latestSession.durationSeconds)}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Accordion 1: Calendario Allenamenti & Programmazione (Open by default) */}
      <AccordionCard
        title="Calendario Allenamenti"
        subtitle={
          isClient
            ? 'Tocca un giorno per consultare le sedute assegnate e completate'
            : 'Tocca un giorno per programmare una scheda o consultare le sedute'
        }
        preview={
          selectedDate
            ? formatItalianDate(selectedDate)
            : pendingScheduledCount > 0
            ? `${pendingScheduledCount} in programma`
            : `${sessions.length} ${sessions.length === 1 ? 'seduta' : 'sedute'}`
        }
        previewTone={selectedDate || pendingScheduledCount > 0 ? 'orange' : 'neutral'}
        defaultOpen
      >
        <div className="space-y-3">
          <WorkoutCalendarCard
            sessions={sessions}
            scheduledWorkouts={scheduledWorkouts}
            selectedDate={selectedDate}
            onSelectDate={(iso) => {
              setSelectedDate(iso);
            }}
          />

          {/* Selected Day Detail & Quick Scheduler */}
          {selectedDate && (
            <div className="rounded-xl bg-slate-100/75 dark:bg-[#0D0D0F] border border-slate-300 dark:border-[#2C2C2E] overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-[13px] font-semibold text-slate-800 dark:text-[#FFFFFF] leading-snug">
                    Giorno{' '}
                    <span className="tabular-nums">{formatItalianDate(selectedDate)}</span>
                  </h3>
                  <p className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                    {selectedDateScheduled.length === 0 && selectedDateSessions.length === 0
                      ? 'Nessuna seduta in questa data'
                      : `${selectedDateScheduled.filter((s) => !s.completed).length} programmate · ${
                          selectedDateSessions.length +
                          selectedDateScheduled.filter((s) => s.completed && !s.sessionId).length
                        } completate`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDate(null)}
                  aria-label="Chiudi dettaglio giorno"
                  className="h-8 px-2.5 rounded-lg border border-slate-200/90 dark:border-[#2C2C2E] bg-white dark:bg-[#111113] inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Chiudi</span>
                </button>
              </div>

              {/* Scheduled Workouts on Selected Date */}
              {selectedDateScheduled.length > 0 && (
                <div className="p-3.5 space-y-2.5 border-b border-slate-200/90 dark:border-[#222225]">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-[#8E8E93]">
                    Schede programmate
                  </div>
                  <div className="space-y-2">
                    {selectedDateScheduled.map((sw) => {
                      const catMeta = getTrainingCategoryMeta(sw.category);
                      const matchingRoutine = routines.find((r) => r.id === sw.workoutId);
                      const linkedSession = sw.sessionId
                        ? sessions.find((s) => s.id === sw.sessionId)
                        : undefined;
                      const recordedDurationSeconds =
                        sw.durationSeconds ?? linkedSession?.durationSeconds;
                      return (
                        <div
                          key={sw.id}
                          className={`rounded-xl border p-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between ${catMeta.cardClass}`}
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-semibold text-slate-800 dark:text-white leading-snug break-words">
                                {sw.workoutTitle}
                              </span>
                              <span
                                className={`rounded-[6px] border px-1.5 py-0.5 text-[10px] font-semibold leading-none inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${catMeta.badgeClass}`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${catMeta.dotClass}`}
                                  aria-hidden="true"
                                />
                                <span>{catMeta.shortLabel}</span>
                              </span>
                              <span
                                className={`rounded-[6px] border px-1.5 py-0.5 text-[10px] font-semibold leading-none whitespace-nowrap shrink-0 ${
                                  sw.completed
                                    ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                                    : 'bg-white/70 dark:bg-[#111113]/80 text-slate-600 dark:text-[#A1A1AA] border-slate-300 dark:border-[#3A3A3C]'
                                }`}
                              >
                                {sw.completed ? 'Completata' : 'Programmata'}
                              </span>
                              {sw.completed && recordedDurationSeconds ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium tabular-nums text-slate-600 dark:text-[#A1A1AA]">
                                  <Clock className="w-3 h-3" strokeWidth={1.75} />
                                  {formatDurationHuman(recordedDurationSeconds)}
                                </span>
                              ) : null}
                            </div>
                            {!sw.completed && (!canRunLive || !matchingRoutine) && (
                              <p className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                                Si completa automaticamente al termine dell&apos;Allenamento Live cronometrato.
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {canRunLive && !sw.completed && matchingRoutine && (
                              <button
                                type="button"
                                onClick={() => onStartFromScheduledWorkout(sw, matchingRoutine)}
                                className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${catMeta.buttonClass}`}
                              >
                                <Play className="w-3 h-3 fill-current shrink-0" />
                                <span>Avvia Allenamento Live</span>
                              </button>
                            )}
                            {!isClient && (
                              <button
                                type="button"
                                onClick={() => onUnscheduleWorkout(sw.id)}
                                aria-label={`Rimuovi ${sw.workoutTitle} dal calendario`}
                                title="Rimuovi dal calendario"
                                className="h-8 w-8 rounded-lg bg-white/80 dark:bg-[#111113]/90 border border-slate-200/90 dark:border-[#2C2C2E] text-slate-600 dark:text-[#A1A1AA] hover:text-[#DC2626] dark:hover:text-[#EF4444] flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Completed Sessions on Selected Date */}
              {selectedDateSessions.length > 0 && (
                <div className="border-b border-slate-200/90 dark:border-[#222225]">
                  <div className="px-4 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-[#8E8E93]">
                    Sessioni concluse
                  </div>
                  <div className="divide-y divide-slate-200/80 dark:divide-[#222225]">
                    {selectedDateSessions.map((sess) => renderSessionRow(sess))}
                  </div>
                </div>
              )}

              {/* Schedule a Routine onto Selected Date (Operator Only) */}
              {!isClient && (
                <div className="p-3.5 space-y-2">
                  <div className="text-xs font-semibold text-slate-800 dark:text-white">
                    Programma una scheda per il {formatItalianDate(selectedDate)}
                  </div>
                  {routines.length > 0 ? (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <CustomSelect
                        value={routineToScheduleId}
                        onChange={setRoutineToScheduleId}
                        ariaLabel="Seleziona scheda da programmare"
                        size="sm"
                        className="flex-1 min-w-0"
                        options={routines.map((rt) => {
                          const meta = getTrainingCategoryMeta(getRoutinePrimaryCategory(rt));
                          return {
                            value: rt.id,
                            label: rt.name,
                            dotHex: meta.hex,
                          };
                        })}
                      />
                      <button
                        type="button"
                        onClick={handleConfirmScheduleOnSelectedDate}
                        disabled={!routineToScheduleId}
                        className="h-9 px-3.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#F97316] dark:hover:bg-[#EA580C] disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <CalendarPlus className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                        <span>Programma</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600 dark:text-[#8E8E93]">
                      <span>Crea o assegna prima una scheda per poterla programmare nel calendario.</span>
                      <button
                        type="button"
                        onClick={onGoToRoutines}
                        className="h-8 px-3 rounded-lg bg-[#EA580C] dark:bg-[#F97316] text-white text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Dumbbell className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>Vai alle Schede</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </AccordionCard>

      {sessions.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none px-5 py-8 text-center">
          <TrendingUp
            className="w-6 h-6 text-slate-600 dark:text-[#8E8E93] mx-auto mb-2.5"
            strokeWidth={1.75}
          />
          <h2 className="text-[15px] font-semibold text-slate-800 dark:text-[#FFFFFF]">
            Nessuna seduta ancora completata
          </h2>
          <p className="text-xs text-slate-600 dark:text-[#8E8E93] mt-1.5 max-w-sm mx-auto leading-relaxed">
            {isClient
              ? 'Consulta sul calendario qui sopra le sedute assegnate dal tuo Operatore. Appena completi la prima sessione Live, qui compariranno tonnellaggio, archivio e progressione 1RM.'
              : 'Puoi già pianificare le sedute del cliente sul calendario qui sopra. Le sessioni completate appariranno automaticamente con serie, carichi e progressione 1RM.'}
          </p>
          <button
            type="button"
            onClick={onGoToRoutines}
            className="mt-4 h-9 px-4 rounded-[10px] bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#F97316] dark:hover:bg-[#EA580C] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Dumbbell className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Vai alle Schede</span>
          </button>
        </div>
      ) : (
        <>

      {/* Accordion 2: Progressione 1RM Epley & Volume (Closed by Default) */}
      <AccordionCard
        title="Progressione 1RM & Volume"
        subtitle="Forza stimata (Epley) e tonnellaggio per esercizio"
        preview={selectedExercise || 'Seleziona'}
        previewTone="orange"
      >
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <CustomSelect
              value={selectedExercise}
              onChange={(val) => setSelectedExercise(val)}
              ariaLabel="Seleziona esercizio per grafico progressione"
              size="sm"
              disabled={availableExercises.length === 0}
              placeholder="Nessun esercizio con serie allenanti"
              className="w-full sm:w-[240px]"
              options={availableExercises.map((name) => ({
                value: name,
                label: name,
              }))}
            />

            <div className="flex items-center gap-3 text-[11px] text-slate-600 dark:text-[#8E8E93]">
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
            <div className="h-40 rounded-lg bg-[#F5F7FA] dark:bg-[#000000] border border-slate-200/90 dark:border-[#222225] flex items-center justify-center text-[12px] text-slate-600 dark:text-[#8E8E93] px-4 text-center">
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
                <p className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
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
        <div className="divide-y divide-slate-200/80 dark:divide-[#222225]">
          {sortedDesc.map((sess) => renderSessionRow(sess))}
        </div>
      </AccordionCard>
        </>
      )}
    </div>
  );
}
