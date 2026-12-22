import React, { useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Play, Plus, Scale } from 'lucide-react';
import type { AppRole, ClientProfile } from '../types/anthropometry';
import type { ClientNutritionState } from '../types/nutrition';
import type { WorkoutRoutine } from '../types/training';
import { formatItalianDate, getTodayIsoDate } from '../utils/calculations';
import {
  getWeeklyWeightReminderState,
  resolveClientBodyCompositionSummary,
} from '../utils/clientWeight';
import {
  computeDailyTotals,
  getEffectiveWaterTargetMl,
  getLatestClientBiometrics,
} from '../utils/nutrition';
import { getClientFullName } from '../utils/storage';
import { calculateEpley1RM, parseTrainingNumber } from '../utils/training';
import { DailyWellnessAccordion } from './DailyWellnessAccordion';
import { ClientAvatar } from './ui/ClientAvatar';

interface HomeDashboardTabProps {
  role: AppRole;
  client: ClientProfile;
  todayIso: string;
  onStartRoutine: (routine: WorkoutRoutine) => void;
  onStartFreeWorkout: () => void;
  onResumeLiveWorkout: () => void;
  onGoToRoutines: () => void;
  onGoToNewMeasurement: () => void;
  onGoToAnthropometryHistory: () => void;
  onGoToTrainingHistory: () => void;
  onGoToNutrition: () => void;
  onOpenWellnessAnalysis?: () => void;
  onUpdateClientNutrition: (
    updater: (client: ClientProfile) => ClientProfile
  ) => void;
}

interface ExercisePersonalRecord {
  exerciseKey: string;
  exerciseName: string;
  estimated1RM: number;
  weightKg: number | null;
  reps: number | null;
  date: string;
  finishedAt: string;
}

function getTodayFormattedLong(): string {
  const now = new Date();
  const formatted = new Intl.DateTimeFormat('it-IT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(now);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

const SHORT_ITALIAN_MONTHS = [
  'gen',
  'feb',
  'mar',
  'apr',
  'mag',
  'giu',
  'lug',
  'ago',
  'set',
  'ott',
  'nov',
  'dic',
] as const;

function diffLocalCalendarDays(fromIso: string, toIso: string): number | null {
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  if (
    !Number.isInteger(fy) ||
    !Number.isInteger(fm) ||
    !Number.isInteger(fd) ||
    !Number.isInteger(ty) ||
    !Number.isInteger(tm) ||
    !Number.isInteger(td)
  ) {
    return null;
  }
  const fromDay = Math.floor(Date.UTC(fy, fm - 1, fd) / 86400000);
  const toDay = Math.floor(Date.UTC(ty, tm - 1, td) / 86400000);
  return toDay - fromDay;
}

function formatShortItalianDayMonth(iso: string): string {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isInteger(n))) return iso;
  const [, month, day] = parts;
  const shortMonth = SHORT_ITALIAN_MONTHS[month - 1];
  return shortMonth ? `${day} ${shortMonth}` : iso;
}

function formatWeightCompact(weightKg: number): string {
  return Number.isInteger(weightKg) ? String(weightKg) : weightKg.toFixed(1);
}

export function HomeDashboardTab({
  role,
  client,
  todayIso,
  onStartRoutine,
  onStartFreeWorkout,
  onResumeLiveWorkout,
  onGoToRoutines,
  onGoToNewMeasurement,
  onGoToAnthropometryHistory,
  onGoToTrainingHistory,
  onGoToNutrition,
  onOpenWellnessAnalysis,
  onUpdateClientNutrition,
}: HomeDashboardTabProps) {
  const isClient = role === 'client';
  const [selectedRoutineId, setSelectedRoutineId] = useState<string>(
    client.routines[0]?.id ?? ''
  );
  const [otherPrsOpen, setOtherPrsOpen] = useState(false);

  // Reset transient UI state when switching active client
  useEffect(() => {
    setSelectedRoutineId(client.routines[0]?.id ?? '');
    setOtherPrsOpen(false);
  }, [client.id]);

  const handleUpdateNutrition = (
    updater: (prev: ClientNutritionState) => ClientNutritionState
  ) => {
    onUpdateClientNutrition((prevClient) => ({
      ...prevClient,
      nutrition: updater(prevClient.nutrition),
    }));
  };

  const selectedRoutine = useMemo<WorkoutRoutine | null>(() => {
    if (client.routines.length === 0) return null;
    return (
      client.routines.find((r) => r.id === selectedRoutineId) ?? client.routines[0]
    );
  }, [client.routines, selectedRoutineId]);

  // Body Composition KPIs: latest Weight/BMI (including client weekly weight) + latest full Operator FM%/FFM%
  const bodyComposition = useMemo(
    () => resolveClientBodyCompositionSummary(client),
    [client]
  );

  // Local Mon–Sun weekly weight visibility & Sunday-only reminder for Client View
  const weeklyWeightReminder = useMemo(
    () => getWeeklyWeightReminderState(client.measurements, todayIso || getTodayIsoDate()),
    [client.measurements, todayIso]
  );

  // Today's Nutrition (Macros + prominent kcal + Water vs target)
  const todayNutrition = useMemo(() => {
    const activeDateIso = todayIso || getTodayIsoDate();
    const log = client.nutrition.dailyLogs[activeDateIso];
    const totals = computeDailyTotals(log);
    const cfg = client.nutrition.targetConfig;
    const bio = getLatestClientBiometrics(client);
    const waterTargetMl = getEffectiveWaterTargetMl(cfg, bio.weightKg);
    const kcalPct =
      cfg.targetKcal > 0
        ? Math.min(100, Math.round((totals.kcal / cfg.targetKcal) * 100))
        : 0;
    const waterPct =
      waterTargetMl > 0
        ? Math.min(100, Math.round((totals.waterMl / waterTargetMl) * 100))
        : 0;

    return {
      totals,
      targetKcal: cfg.targetKcal,
      targetCarbsG: cfg.targetCarbsG,
      targetProteinG: cfg.targetProteinG,
      targetFatG: cfg.targetFatG,
      waterTargetMl,
      kcalPct,
      waterPct,
    };
  }, [client, todayIso]);

  // Active workout live progress
  const activeSessionProgress = useMemo(() => {
    if (!client.activeWorkout) return null;
    let total = 0;
    let done = 0;
    for (const ex of client.activeWorkout.exercises) {
      for (const s of ex.sets) {
        total++;
        if (s.completed) done++;
      }
    }
    return { done, total };
  }, [client.activeWorkout]);

  // Completed workout sessions in current local calendar month
  const currentMonthSessions = useMemo(() => {
    const activeDateIso = todayIso || getTodayIsoDate();
    const [yearNum, monthNum] = activeDateIso.split('-').map(Number);
    const localRef =
      Number.isInteger(yearNum) && Number.isInteger(monthNum)
        ? new Date(yearNum, monthNum - 1, 1)
        : new Date();
    const year = localRef.getFullYear();
    const monthPrefix = `${year}-${String(localRef.getMonth() + 1).padStart(2, '0')}-`;
    const monthRaw = new Intl.DateTimeFormat('it-IT', { month: 'long' }).format(localRef);
    const monthName = monthRaw.charAt(0).toUpperCase() + monthRaw.slice(1);
    const count = client.workoutSessions.filter((s) => s.date.startsWith(monthPrefix)).length;
    return { monthName, year, count };
  }, [client.workoutSessions, todayIso]);

  // Latest completed workout relative to device local calendar day
  const lastWorkoutInfo = useMemo(() => {
    if (client.workoutSessions.length === 0) {
      return {
        hasWorkout: false,
        relativeLabel: 'Nessun allenamento',
        shortDate: null as string | null,
      };
    }

    const latest = [...client.workoutSessions].sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.finishedAt.localeCompare(a.finishedAt);
    })[0];

    const activeDateIso = todayIso || getTodayIsoDate();
    const dayDiff = diffLocalCalendarDays(latest.date, activeDateIso);

    let relativeLabel = 'Oggi';
    if (dayDiff === null || dayDiff <= 0) {
      relativeLabel = 'Oggi';
    } else if (dayDiff === 1) {
      relativeLabel = '1 giorno fa';
    } else {
      relativeLabel = `${dayDiff} giorni fa`;
    }

    return {
      hasWorkout: true,
      relativeLabel,
      shortDate: formatShortItalianDayMonth(latest.date),
    };
  }, [client.workoutSessions, todayIso]);

  // Personal Records: chronological best PR per exercise
  const personalRecords = useMemo(() => {
    const chronologicalSessions = [...client.workoutSessions].sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.finishedAt.localeCompare(b.finishedAt);
    });

    const bestByExercise = new Map<string, ExercisePersonalRecord>();

    for (const session of chronologicalSessions) {
      const seenKeysInSession = new Set<string>();

      for (const ex of session.exercises) {
        const trimmedName = ex.name.trim();
        const key = trimmedName.toLowerCase();
        if (!key) continue;

        let sessionBest: { estimated1RM: number; weightKg: number; reps: number } | null = null;

        for (const set of ex.sets) {
          if (!set.completed || set.type === 'warmup') continue;
          const weight = parseTrainingNumber(set.weightKg);
          const reps = parseTrainingNumber(set.reps);
          if (weight <= 0 || reps <= 0) continue;

          const est1RM = calculateEpley1RM(weight, reps);
          if (est1RM === null) continue;

          if (
            sessionBest === null ||
            est1RM > sessionBest.estimated1RM ||
            (est1RM === sessionBest.estimated1RM && weight > sessionBest.weightKg) ||
            (est1RM === sessionBest.estimated1RM &&
              weight === sessionBest.weightKg &&
              reps > sessionBest.reps)
          ) {
            sessionBest = { estimated1RM: est1RM, weightKg: weight, reps };
          }
        }

        if (sessionBest) {
          seenKeysInSession.add(key);
          const currentBest = bestByExercise.get(key);
          if (
            !currentBest ||
            sessionBest.estimated1RM > currentBest.estimated1RM ||
            (sessionBest.estimated1RM === currentBest.estimated1RM &&
              currentBest.weightKg !== null &&
              sessionBest.weightKg > currentBest.weightKg)
          ) {
            bestByExercise.set(key, {
              exerciseKey: key,
              exerciseName: trimmedName,
              estimated1RM: sessionBest.estimated1RM,
              weightKg: sessionBest.weightKg,
              reps: sessionBest.reps,
              date: session.date,
              finishedAt: session.finishedAt,
            });
          }
        }
      }

      for (const metric of session.summary.exerciseMetrics) {
        const trimmedName = metric.exerciseName.trim();
        const key = trimmedName.toLowerCase();
        if (!key || seenKeysInSession.has(key) || metric.bestEstimated1RM === null) continue;

        const currentBest = bestByExercise.get(key);
        if (!currentBest || metric.bestEstimated1RM > currentBest.estimated1RM) {
          bestByExercise.set(key, {
            exerciseKey: key,
            exerciseName: trimmedName,
            estimated1RM: metric.bestEstimated1RM,
            weightKg: null,
            reps: null,
            date: session.date,
            finishedAt: session.finishedAt,
          });
        }
      }
    }

    const sortedPRs = Array.from(bestByExercise.values()).sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      if (a.finishedAt !== b.finishedAt) return b.finishedAt.localeCompare(a.finishedAt);
      return b.estimated1RM - a.estimated1RM;
    });

    return {
      latestPR: sortedPRs[0] ?? null,
      otherPRs: sortedPRs.slice(1),
    };
  }, [client.workoutSessions]);

  const displayName = getClientFullName(client);

  return (
    <div className="space-y-3.5 sm:space-y-4">
      {/* 1. Intestazione in alto: Data odierna locale + Nome e Cognome cliente */}
      <section aria-label="Intestazione Home" className="min-w-0">
        {!isClient ? (
          <div className="flex items-center gap-3 min-w-0">
            <ClientAvatar client={client} size="lg" />
            <div className="min-w-0">
              <div className="text-[11px] sm:text-xs font-medium text-[#6E6E73] dark:text-[#8E8E93]">
                {getTodayFormattedLong()}
              </div>
              <h1 className="mt-0.5 text-xl sm:text-2xl font-semibold tracking-tight text-[#111113] dark:text-white truncate">
                {displayName}
              </h1>
            </div>
          </div>
        ) : (
          <>
            <div className="text-[11px] sm:text-xs font-medium text-[#6E6E73] dark:text-[#8E8E93]">
              {getTodayFormattedLong()}
            </div>
            <h1 className="mt-0.5 text-xl sm:text-2xl font-semibold tracking-tight text-[#111113] dark:text-white truncate">
              {displayName}
            </h1>
          </>
        )}
      </section>

      {/* Responsive 2-column desktop grid (lg:grid-cols-2) preserving exact mobile vertical stack */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 sm:gap-4 lg:gap-5 items-start">
        <div className="space-y-3.5 sm:space-y-4 min-w-0">
          {/* 2. Daily Wellness (Accordion compatto chiuso di default, differenziato per ruolo) */}
          <DailyWellnessAccordion
            role={role}
            client={client}
            todayIso={todayIso}
            onUpdateNutrition={handleUpdateNutrition}
            onOpenWellnessAnalysis={onOpenWellnessAnalysis}
          />

      {/* 3. Scheda unica "Composizione Corporea" (Professionista) / "Antropometria" (Cliente) */}
      <section
        aria-label={isClient ? 'Antropometria' : 'Composizione Corporea'}
        className="rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-[#E5E5EA] dark:border-[#222225] flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2 min-w-0">
            <h2 className="text-sm font-semibold tracking-tight text-[#111113] dark:text-white truncate">
              {isClient ? 'Antropometria' : 'Composizione Corporea'}
            </h2>
            {bodyComposition.weightDate && (
              <span className="text-[11px] tabular-nums text-[#6E6E73] dark:text-[#8E8E93] shrink-0">
                {formatItalianDate(bodyComposition.weightDate)}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onGoToAnthropometryHistory}
            className="text-xs font-medium text-[#2563EB] dark:text-[#3B82F6] hover:opacity-80 inline-flex items-center gap-0.5 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{isClient ? 'I miei progressi' : 'Storico'}</span>
            <ChevronRight strokeWidth={1.75} className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2">
          {/* KPI 1: Peso */}
          <div className="p-3.5 sm:p-4 border-r border-b border-[#E5E5EA] dark:border-[#222225]">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] sm:text-xs font-medium text-[#6E6E73] dark:text-[#8E8E93]">
                Peso
              </span>
              {!isClient && bodyComposition.weightIsFromClient && (
                <span className="text-[10px] font-semibold text-[#2563EB] dark:text-[#3B82F6] whitespace-nowrap shrink-0">
                  Peso cliente
                </span>
              )}
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-xl sm:text-2xl font-semibold tabular-nums tracking-tight text-[#111113] dark:text-white">
                {bodyComposition.weightKg !== null ? bodyComposition.weightKg.toFixed(1) : '—'}
              </span>
              {bodyComposition.weightKg !== null && (
                <span className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">kg</span>
              )}
            </div>
          </div>

          {/* KPI 2: BMI */}
          <div className="p-3.5 sm:p-4 border-b border-[#E5E5EA] dark:border-[#222225]">
            <div className="text-[11px] sm:text-xs font-medium text-[#6E6E73] dark:text-[#8E8E93]">
              BMI
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-xl sm:text-2xl font-semibold tabular-nums tracking-tight text-[#111113] dark:text-white">
                {bodyComposition.bmi !== null ? bodyComposition.bmi.toFixed(1) : '—'}
              </span>
            </div>
          </div>

          {/* KPI 3: FM% */}
          <div className="p-3.5 sm:p-4 border-r border-[#E5E5EA] dark:border-[#222225]">
            <div className="text-[11px] sm:text-xs font-medium text-[#6E6E73] dark:text-[#8E8E93]">
              FM%
            </div>
            <div className="mt-1 flex items-baseline gap-0.5">
              <span className="text-xl sm:text-2xl font-semibold tabular-nums tracking-tight text-[#2563EB] dark:text-[#3B82F6]">
                {bodyComposition.fmPercent !== null ? bodyComposition.fmPercent.toFixed(1) : '—'}
              </span>
              {bodyComposition.fmPercent !== null && (
                <span className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">%</span>
              )}
            </div>
          </div>

          {/* KPI 4: FFM% */}
          <div className="p-3.5 sm:p-4">
            <div className="text-[11px] sm:text-xs font-medium text-[#6E6E73] dark:text-[#8E8E93]">
              FFM%
            </div>
            <div className="mt-1 flex items-baseline gap-0.5">
              <span className="text-xl sm:text-2xl font-semibold tabular-nums tracking-tight text-[#111113] dark:text-white">
                {bodyComposition.ffmPercent !== null ? bodyComposition.ffmPercent.toFixed(1) : '—'}
              </span>
              {bodyComposition.ffmPercent !== null && (
                <span className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">%</span>
              )}
            </div>
          </div>
        </div>

        {/* Sunday-only weekly weight reminder in Client View (00:00–23:59 local Sunday) */}
        {isClient && weeklyWeightReminder.isSundayReminderActive && (
          <div className="px-4 py-2.5 border-t border-[#E5E5EA] dark:border-[#222225] bg-[#2563EB]/[0.05] dark:bg-[#3B82F6]/[0.09] flex items-center gap-2 text-xs text-[#2563EB] dark:text-[#60A5FA]">
            <Scale strokeWidth={1.75} className="w-3.5 h-3.5 shrink-0" />
            <span className="font-medium leading-snug">
              {weeklyWeightReminder.detail}
            </span>
          </div>
        )}

        {/* Integrated action footer: always shown in Professional View; hidden in Client View once weekly weight is logged */}
        {(!isClient || weeklyWeightReminder.shouldShowWeeklyWeightEntry) && (
          <div className="px-4 py-3 border-t border-[#E5E5EA] dark:border-[#222225] flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-[#6E6E73] dark:text-[#8E8E93] truncate">
              {bodyComposition.weightDate
                ? `Ultima misura: ${formatItalianDate(bodyComposition.weightDate)}`
                : isClient
                ? 'Registra il peso settimanale'
                : 'Registra peso, pliche e circonferenze'}
            </span>
            <button
              type="button"
              onClick={onGoToNewMeasurement}
              className="h-9 px-3.5 rounded-[10px] bg-[#111113] hover:bg-[#2C2C2E] dark:bg-white dark:hover:bg-[#E5E5EA] text-white dark:text-[#000000] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isClient ? (
                <Scale strokeWidth={1.75} className="w-4 h-4" />
              ) : (
                <Plus strokeWidth={1.75} className="w-4 h-4" />
              )}
              <span>{isClient ? 'Registra peso settimanale' : 'Nuova valutazione'}</span>
            </button>
          </div>
        )}
      </section>

      {/* 4. Scheda "Alimentazione giornaliera" (Emerald Green accent, prominent kcal + progress bar) */}
      <section aria-label="Alimentazione giornaliera">
        <button
          type="button"
          onClick={onGoToNutrition}
          className="w-full text-left rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] hover:bg-[#F5F5F7]/60 dark:hover:bg-[#1C1C1E]/60 transition-colors cursor-pointer overflow-hidden"
        >
          <div className="px-4 py-3.5 space-y-3">
            {/* Card Header */}
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold tracking-tight text-[#111113] dark:text-white">
                Alimentazione giornaliera
              </h2>
              <div className="flex items-center gap-0.5 text-xs font-medium text-[#059669] dark:text-[#10B981] shrink-0">
                <span>{isClient ? 'Diario alimentare' : 'Diario'}</span>
                <ChevronRight strokeWidth={1.75} className="w-3.5 h-3.5" />
              </div>
            </div>

            {/* Prominent Daily Calorie Intake + Readable Emerald Progress Bar */}
            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-1.5 min-w-0">
                  <span className="text-2xl sm:text-[26px] font-bold tabular-nums tracking-tight leading-none text-[#111113] dark:text-white">
                    {todayNutrition.totals.kcal.toLocaleString('it-IT')}
                  </span>
                  <span className="text-xs sm:text-[13px] font-medium tabular-nums text-[#6E6E73] dark:text-[#8E8E93] truncate">
                    / {todayNutrition.targetKcal.toLocaleString('it-IT')} kcal
                  </span>
                </div>
                <span className="text-xs font-semibold tabular-nums text-[#059669] dark:text-[#10B981] shrink-0">
                  {todayNutrition.kcalPct}%
                </span>
              </div>

              <div className="h-2 w-full rounded-full bg-[#E5E5EA] dark:bg-[#222225] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#059669] dark:bg-[#10B981] transition-all duration-200"
                  style={{ width: `${todayNutrition.kcalPct}%` }}
                />
              </div>
            </div>

            {/* Macronutrients Row */}
            <div className="grid grid-cols-3 gap-2 pt-0.5">
              <div>
                <div className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">Carboidrati</div>
                <div className="text-[13px] font-semibold tabular-nums text-[#111113] dark:text-white mt-0.5">
                  {todayNutrition.totals.carbs.toFixed(0)}g
                  {todayNutrition.targetCarbsG > 0 && (
                    <span className="text-[11px] font-normal text-[#6E6E73] dark:text-[#8E8E93]">
                      {' '}
                      / {Math.round(todayNutrition.targetCarbsG)}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">Proteine</div>
                <div className="text-[13px] font-semibold tabular-nums text-[#111113] dark:text-white mt-0.5">
                  {todayNutrition.totals.protein.toFixed(0)}g
                  {todayNutrition.targetProteinG > 0 && (
                    <span className="text-[11px] font-normal text-[#6E6E73] dark:text-[#8E8E93]">
                      {' '}
                      / {Math.round(todayNutrition.targetProteinG)}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">Grassi</div>
                <div className="text-[13px] font-semibold tabular-nums text-[#111113] dark:text-white mt-0.5">
                  {todayNutrition.totals.fat.toFixed(0)}g
                  {todayNutrition.targetFatG > 0 && (
                    <span className="text-[11px] font-normal text-[#6E6E73] dark:text-[#8E8E93]">
                      {' '}
                      / {Math.round(todayNutrition.targetFatG)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="px-4 py-2.5 border-t border-[#E5E5EA] dark:border-[#222225] flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[#6E6E73] dark:text-[#8E8E93]">Acqua</span>
            <span className="tabular-nums font-medium text-[#111113] dark:text-white">
              {todayNutrition.totals.waterMl.toLocaleString('it-IT')}
              <span className="text-[#6E6E73] dark:text-[#8E8E93] font-normal">
                {' '}
                / {todayNutrition.waterTargetMl.toLocaleString('it-IT')} ml
              </span>
              <span className="ml-2 text-[11px] font-semibold text-[#059669] dark:text-[#10B981]">
                {todayNutrition.waterPct}%
              </span>
            </span>
          </div>
        </button>
      </section>
        </div>

        <div className="space-y-3.5 sm:space-y-4 min-w-0">
      {/* 5. Scheda unica "Allenamento" (Sessioni + Sedute del mese + Ultimi PR) */}
      <section
        aria-label="Allenamento"
        className="rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] overflow-hidden"
      >
        {/* Main Card Header */}
        <div className="px-4 py-3 border-b border-[#E5E5EA] dark:border-[#222225] flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold tracking-tight text-[#111113] dark:text-white">
            {isClient ? 'I miei allenamenti' : 'Allenamento'}
          </h2>
          <button
            type="button"
            onClick={onGoToRoutines}
            className="text-xs font-medium text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-white inline-flex items-center gap-0.5 transition-colors cursor-pointer"
          >
            <span>Tutte le schede</span>
            <ChevronRight strokeWidth={1.75} className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Sub-block 5A: Sessioni (Client View launches live session; Operator View manages assigned routines only) */}
        <div>
          <div className="px-4 pt-3 pb-1.5 text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">
            {isClient
              ? client.activeWorkout
                ? 'Sessione in corso'
                : 'Sessioni'
              : 'Schede assegnate'}
          </div>

          {!isClient ? (
            <>
              {client.routines.length > 0 ? (
                <div className="divide-y divide-[#E5E5EA] dark:divide-[#222225]">
                  {client.routines.slice(0, 4).map((routine) => {
                    const workingSets = routine.exercises.reduce(
                      (acc, ex) => acc + ex.sets.filter((s) => s.type !== 'warmup').length,
                      0
                    );
                    return (
                      <button
                        key={routine.id}
                        type="button"
                        onClick={onGoToRoutines}
                        className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-[#F5F5F7]/60 dark:hover:bg-[#1C1C1E]/50 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-[13px] sm:text-sm font-semibold text-[#111113] dark:text-white truncate">
                            {routine.name}
                          </div>
                          <div className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93] tabular-nums mt-0.5">
                            {routine.exercises.length} es. · {workingSets} serie allenanti
                          </div>
                        </div>
                        <ChevronRight
                          strokeWidth={1.75}
                          className="w-4 h-4 text-[#6E6E73] dark:text-[#8E8E93] shrink-0"
                        />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="px-4 py-5 text-center text-xs text-[#6E6E73] dark:text-[#8E8E93]">
                  Nessuna scheda salvata per questo profilo.
                </div>
              )}

              <div className="p-3.5 sm:p-4 border-t border-[#E5E5EA] dark:border-[#222225]">
                <button
                  type="button"
                  onClick={onGoToRoutines}
                  className="w-full h-10 rounded-[10px] bg-[#F2F2F7] hover:bg-[#E5E5EA] dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] text-[#111113] dark:text-white text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>
                    {client.routines.length > 0 ? 'Gestisci schede' : 'Crea scheda'}
                  </span>
                  <ChevronRight strokeWidth={1.75} className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : client.activeWorkout ? (
            <div className="px-4 pb-4 pt-1 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold text-[#111113] dark:text-white truncate">
                  {client.activeWorkout.name}
                </span>
                <span className="text-xs tabular-nums text-[#6E6E73] dark:text-[#8E8E93] shrink-0">
                  {activeSessionProgress?.done ?? 0}/{activeSessionProgress?.total ?? 0} serie
                </span>
              </div>
              {activeSessionProgress && activeSessionProgress.total > 0 && (
                <div className="h-[2px] w-full bg-[#E5E5EA] dark:bg-[#222225] overflow-hidden">
                  <div
                    className="h-full bg-[#EA580C] dark:bg-[#F97316] transition-all duration-200"
                    style={{
                      width: `${Math.round(
                        (activeSessionProgress.done / activeSessionProgress.total) * 100
                      )}%`,
                    }}
                  />
                </div>
              )}
              <button
                type="button"
                onClick={onResumeLiveWorkout}
                className="w-full h-11 rounded-[10px] bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#F97316] dark:hover:bg-[#EA580C] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Play strokeWidth={1.75} className="w-4 h-4 fill-current" />
                <span>Riprendi sessione</span>
              </button>
            </div>
          ) : (
            <>
              {client.routines.length > 0 ? (
                <div className="divide-y divide-[#E5E5EA] dark:divide-[#222225]">
                  {client.routines.slice(0, 4).map((routine) => {
                    const isSelected = selectedRoutine?.id === routine.id;
                    const workingSets = routine.exercises.reduce(
                      (acc, ex) => acc + ex.sets.filter((s) => s.type !== 'warmup').length,
                      0
                    );
                    return (
                      <button
                        key={routine.id}
                        type="button"
                        onClick={() => setSelectedRoutineId(routine.id)}
                        className={`w-full px-4 py-3 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#F5F5F7] dark:bg-[#1C1C1E]'
                            : 'hover:bg-[#F5F5F7]/60 dark:hover:bg-[#1C1C1E]/50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[13px] sm:text-sm font-semibold text-[#111113] dark:text-white truncate">
                            {routine.name}
                          </div>
                          <div className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93] tabular-nums mt-0.5">
                            {routine.exercises.length} es. · {workingSets} serie allenanti
                          </div>
                        </div>
                        {isSelected && (
                          <Check
                            strokeWidth={2}
                            className="w-4 h-4 text-[#EA580C] dark:text-[#F97316] shrink-0"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="px-4 py-5 text-center text-xs text-[#6E6E73] dark:text-[#8E8E93]">
                  Nessuna scheda assegnata dall'Operatore.
                </div>
              )}

              {selectedRoutine && (
                <div className="p-3.5 sm:p-4 border-t border-[#E5E5EA] dark:border-[#222225] flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onStartRoutine(selectedRoutine)}
                    className="flex-1 h-11 rounded-[10px] bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#F97316] dark:hover:bg-[#EA580C] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Play strokeWidth={1.75} className="w-4 h-4 fill-current" />
                    <span>Inizia sessione</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Sub-block 5B: Compact 2-Column Row — Ultimo allenamento + Sedute di allenamento del mese */}
        <div className="border-t border-[#E5E5EA] dark:border-[#222225] grid grid-cols-2 divide-x divide-[#E5E5EA] dark:divide-[#222225]">
          <button
            type="button"
            onClick={onGoToTrainingHistory}
            className="text-left px-3.5 sm:px-4 py-3 hover:bg-[#F5F5F7]/60 dark:hover:bg-[#1C1C1E]/60 flex flex-col justify-between gap-1.5 transition-colors cursor-pointer"
          >
            <span className="text-[11px] font-medium leading-tight text-[#6E6E73] dark:text-[#8E8E93]">
              Ultimo allenamento
            </span>
            <div>
              {lastWorkoutInfo.hasWorkout ? (
                <>
                  <div className="text-[15px] sm:text-base font-semibold tabular-nums tracking-tight leading-snug text-[#EA580C] dark:text-[#F97316]">
                    {lastWorkoutInfo.relativeLabel}
                  </div>
                  {lastWorkoutInfo.shortDate && (
                    <div className="text-[11px] tabular-nums text-[#6E6E73] dark:text-[#8E8E93] mt-0.5">
                      {lastWorkoutInfo.shortDate}
                    </div>
                  )}
                </>
              ) : (
                <div className="text-xs font-medium text-[#6E6E73] dark:text-[#8E8E93]">
                  Nessun allenamento
                </div>
              )}
            </div>
          </button>

          <button
            type="button"
            onClick={onGoToTrainingHistory}
            className="text-left px-3.5 sm:px-4 py-3 hover:bg-[#F5F5F7]/60 dark:hover:bg-[#1C1C1E]/60 flex flex-col justify-between gap-1.5 transition-colors cursor-pointer"
          >
            <span className="text-[11px] font-medium leading-tight text-[#6E6E73] dark:text-[#8E8E93]">
              Sedute di allenamento del mese
            </span>
            <div>
              <div className="flex items-baseline gap-1">
                <span className="text-lg sm:text-xl font-semibold tabular-nums tracking-tight leading-none text-[#EA580C] dark:text-[#F97316]">
                  {currentMonthSessions.count}
                </span>
                <span className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">
                  {currentMonthSessions.count === 1 ? 'seduta' : 'sedute'}
                </span>
              </div>
              <div className="text-[11px] tabular-nums text-[#6E6E73] dark:text-[#8E8E93] mt-0.5">
                {currentMonthSessions.monthName} {currentMonthSessions.year}
              </div>
            </div>
          </button>
        </div>

        {/* Sub-block 5C: Personal Records (Featured latest PR + compact Accordion for all other exercises) */}
        <div className="border-t border-[#E5E5EA] dark:border-[#222225]">
          <div className="px-4 pt-3 pb-1 flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">
              Personal Records
            </span>
            <button
              type="button"
              onClick={onGoToTrainingHistory}
              className="text-xs font-medium text-[#EA580C] dark:text-[#F97316] hover:opacity-80 inline-flex items-center gap-0.5 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Storico</span>
              <ChevronRight strokeWidth={1.75} className="w-3.5 h-3.5" />
            </button>
          </div>

          {personalRecords.latestPR ? (
            <>
              <div className="px-4 pt-1 pb-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[14px] sm:text-[15px] font-semibold tracking-tight text-[#111113] dark:text-white truncate">
                    {personalRecords.latestPR.exerciseName}
                  </div>
                  <div className="text-[11px] tabular-nums text-[#6E6E73] dark:text-[#8E8E93] mt-0.5">
                    {formatItalianDate(personalRecords.latestPR.date)}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  {personalRecords.latestPR.weightKg !== null &&
                  personalRecords.latestPR.reps !== null ? (
                    <>
                      <div className="text-base sm:text-lg font-semibold tabular-nums tracking-tight text-[#EA580C] dark:text-[#F97316]">
                        {formatWeightCompact(personalRecords.latestPR.weightKg)} kg ×{' '}
                        {personalRecords.latestPR.reps}
                      </div>
                      <div className="text-[11px] tabular-nums text-[#6E6E73] dark:text-[#8E8E93] mt-0.5">
                        1RM {personalRecords.latestPR.estimated1RM.toFixed(1)} kg
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-base sm:text-lg font-semibold tabular-nums tracking-tight text-[#EA580C] dark:text-[#F97316]">
                        {personalRecords.latestPR.estimated1RM.toFixed(1)} kg
                      </div>
                      <div className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93] mt-0.5">
                        1RM stimato
                      </div>
                    </>
                  )}
                </div>
              </div>

              {personalRecords.otherPRs.length > 0 && (
                <div className="border-t border-[#E5E5EA] dark:border-[#222225]">
                  <button
                    type="button"
                    onClick={() => setOtherPrsOpen((prev) => !prev)}
                    aria-expanded={otherPrsOpen}
                    className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[#F5F5F7]/60 dark:hover:bg-[#1C1C1E]/50 transition-colors cursor-pointer"
                  >
                    <span className="text-xs font-medium text-[#6E6E73] dark:text-[#8E8E93]">
                      Tutti gli altri PR per esercizio ({personalRecords.otherPRs.length})
                    </span>
                    <ChevronDown
                      strokeWidth={1.75}
                      className={`w-4 h-4 text-[#6E6E73] dark:text-[#8E8E93] shrink-0 transition-transform duration-150 ${
                        otherPrsOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {otherPrsOpen && (
                    <div className="border-t border-[#E5E5EA] dark:border-[#222225] divide-y divide-[#E5E5EA] dark:divide-[#222225]">
                      {personalRecords.otherPRs.map((pr) => (
                        <div
                          key={pr.exerciseKey}
                          className="px-4 py-2.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-[13px] font-medium text-[#111113] dark:text-white truncate">
                              {pr.exerciseName}
                            </div>
                            <div className="text-[11px] tabular-nums text-[#6E6E73] dark:text-[#8E8E93]">
                              {formatItalianDate(pr.date)}
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            {pr.weightKg !== null && pr.reps !== null ? (
                              <>
                                <div className="text-[13px] font-semibold tabular-nums text-[#111113] dark:text-white">
                                  {formatWeightCompact(pr.weightKg)} kg × {pr.reps}
                                </div>
                                <div className="text-[11px] tabular-nums text-[#6E6E73] dark:text-[#8E8E93]">
                                  1RM {pr.estimated1RM.toFixed(1)} kg
                                </div>
                              </>
                            ) : (
                              <div className="text-[13px] font-semibold tabular-nums text-[#111113] dark:text-white">
                                1RM {pr.estimated1RM.toFixed(1)} kg
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="px-4 pb-4 pt-1 text-xs text-[#6E6E73] dark:text-[#8E8E93]">
              Nessun PR registrato. Completa una sessione con serie allenanti per tracciare i record
              personali.
            </div>
          )}
        </div>
      </section>
        </div>
      </div>
    </div>
  );
}
