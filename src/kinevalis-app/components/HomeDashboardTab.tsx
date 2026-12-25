import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Check, ChevronDown, ChevronRight, Play, Plus, Scale } from 'lucide-react';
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
import {
  calculateEpley1RM,
  getRoutineCategories,
  getRoutinePrimaryCategory,
  getTrainingCategoryMeta,
  parseTrainingNumber,
} from '../utils/training';
import { DailyWellnessAccordion } from './DailyWellnessAccordion';
import { ClientAvatar } from './ui/ClientAvatar';

interface HomeDashboardTabProps {
  role: AppRole;
  isPersonalProfile?: boolean;
  client: ClientProfile;
  todayIso: string;
  onStartRoutine: (routine: WorkoutRoutine) => void;
  onStartFreeWorkout: () => void;
  onResumeLiveWorkout: () => void;
  onGoToRoutines: () => void;
  onGoToNewMeasurement: () => void;
  onGoToWeeklyWeight?: () => void;
  onGoToAnthropometryHistory: () => void;
  onGoToTrainingHistory: () => void;
  onGoToNutrition: () => void;
  onGoToNutritionTargets?: () => void;
  onOpenWellnessAnalysis?: () => void;
  onOpenPersonalProfile?: () => void;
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

function hasAnyFitCheckAnswer(fc: ClientProfile['fitCheck']): boolean {
  return (
    fc.heavyPhysicalJob !== null ||
    fc.activeLeisure !== null ||
    fc.structuredTraining !== null ||
    fc.weightAffectingConditionsOrMeds !== null ||
    fc.stableWeightLastYear !== null
  );
}

export function HomeDashboardTab({
  role,
  isPersonalProfile = false,
  client,
  todayIso,
  onStartRoutine,
  onStartFreeWorkout,
  onResumeLiveWorkout,
  onGoToRoutines,
  onGoToNewMeasurement,
  onGoToWeeklyWeight,
  onGoToAnthropometryHistory,
  onGoToTrainingHistory,
  onGoToNutrition,
  onGoToNutritionTargets,
  onOpenWellnessAnalysis,
  onOpenPersonalProfile,
  onUpdateClientNutrition,
}: HomeDashboardTabProps) {
  const isClient = role === 'client';
  const canLaunchLiveWorkout = isClient || isPersonalProfile;
  const [selectedRoutineId, setSelectedRoutineId] = useState<string>(
    client.routines[0]?.id ?? ''
  );
  const [otherPrsOpen, setOtherPrsOpen] = useState(false);
  const [wellnessOpenNonce, setWellnessOpenNonce] = useState(0);
  const [setupCollapsed, setSetupCollapsed] = useState(false);
  const wellnessAnchorRef = useRef<HTMLDivElement | null>(null);

  // Reset transient UI state when switching active client
  useEffect(() => {
    setSelectedRoutineId(client.routines[0]?.id ?? '');
    setOtherPrsOpen(false);
    setSetupCollapsed(false);
  }, [client.id]);

  const handleUpdateNutrition = (
    updater: (prev: ClientNutritionState) => ClientNutritionState
  ) => {
    onUpdateClientNutrition((prevClient) => ({
      ...prevClient,
      nutrition: updater(prevClient.nutrition),
    }));
  };

  // Upcoming uncompleted scheduled workouts (today or future)
  const upcomingScheduled = useMemo(() => {
    const activeDateIso = todayIso || getTodayIsoDate();
    return [...(client.scheduledWorkouts ?? [])]
      .filter((sw) => !sw.completed && sw.date >= activeDateIso)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [client.scheduledWorkouts, todayIso]);

  const nextScheduledByRoutineId = useMemo(() => {
    const map = new Map<string, string>();
    for (const sw of upcomingScheduled) {
      if (sw.workoutId && !map.has(sw.workoutId)) {
        map.set(sw.workoutId, sw.date);
      }
    }
    return map;
  }, [upcomingScheduled]);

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

  // Non-blocking guided setup checklist for Operator Personal Profile
  const personalSetupSteps = useMemo(() => {
    if (isClient || !isPersonalProfile) return [];
    const activeDateIso = todayIso || getTodayIsoDate();
    const hasTodayWellness = client.nutrition.energySafety.wellnessHistory.some(
      (w) => w.date === activeDateIso
    );
    const hasAnagrafica = Boolean(client.birthDate && client.defaults.heightCm.trim());
    const hasFitCheck =
      client.fitCheckHistory.length > 0 || hasAnyFitCheckAnswer(client.fitCheck);
    const hasActivityProfile =
      client.nutrition.energyExpenditureCompleted === true ||
      client.nutrition.targetConfig.factorialActivities.length > 0;
    const hasBaselineAnthropometry = client.measurements.length > 0;

    return [
      {
        id: 'anagrafica',
        label: 'Anagrafica e parametri base',
        detail: 'Data di nascita, sesso e altezza',
        done: hasAnagrafica,
        onAction: () => onOpenPersonalProfile?.(),
      },
      {
        id: 'fitcheck',
        label: 'Anamnesi preliminare (Fit Check)',
        detail: 'Stile di vita, lavoro, allenamento e andamento peso',
        done: hasFitCheck,
        onAction: () => onOpenPersonalProfile?.(),
      },
      {
        id: 'laf',
        label: 'Livello di attività abituale (LAF / 24h)',
        detail: 'Imposta profilo LAF o fattoriale 24h per il fabbisogno',
        done: hasActivityProfile,
        onAction: () => (onGoToNutritionTargets ? onGoToNutritionTargets() : onGoToNutrition()),
      },
      {
        id: 'wellness',
        label: 'Daily Wellness iniziale',
        detail: 'Registra il questionario giornaliero del benessere',
        done: hasTodayWellness,
        onAction: () => {
          setWellnessOpenNonce((n) => n + 1);
          window.setTimeout(() => {
            wellnessAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 40);
        },
      },
      {
        id: 'anthropometry',
        label: 'Dati antropometrici o peso di partenza',
        detail: 'Avvia una valutazione completa o registra il peso iniziale',
        done: hasBaselineAnthropometry,
        onAction: () => onGoToNewMeasurement(),
        secondaryLabel: onGoToWeeklyWeight ? 'Peso rapido' : undefined,
        onSecondaryAction: onGoToWeeklyWeight,
      },
    ];
  }, [
    isClient,
    isPersonalProfile,
    todayIso,
    client.birthDate,
    client.defaults.heightCm,
    client.fitCheck,
    client.fitCheckHistory.length,
    client.nutrition.energyExpenditureCompleted,
    client.nutrition.targetConfig.factorialActivities.length,
    client.nutrition.energySafety.wellnessHistory,
    client.measurements.length,
    onOpenPersonalProfile,
    onGoToNutritionTargets,
    onGoToNutrition,
    onGoToNewMeasurement,
    onGoToWeeklyWeight,
  ]);

  const completedSetupCount = personalSetupSteps.filter((s) => s.done).length;
  const showPersonalSetupChecklist =
    !isClient &&
    isPersonalProfile &&
    personalSetupSteps.length > 0 &&
    completedSetupCount < personalSetupSteps.length;

  return (
    <div className="space-y-3.5 sm:space-y-4">
      {/* 1. Intestazione in alto: Data odierna locale + Nome e Cognome cliente */}
      <section aria-label="Intestazione Home" className="min-w-0">
        {!isClient ? (
          <div className="flex items-center gap-3 min-w-0">
            <ClientAvatar client={client} size="lg" />
            <div className="min-w-0">
              <div className="text-[11px] sm:text-xs font-medium text-slate-600 dark:text-[#8E8E93]">
                {getTodayFormattedLong()}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 min-w-0">
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-800 dark:text-white truncate">
                  {displayName}
                </h1>
                {isPersonalProfile && (
                  <span className="px-2 py-0.5 rounded-[6px] border border-[#2563EB]/30 dark:border-[#3B82F6]/35 bg-[#2563EB]/[0.07] dark:bg-[#3B82F6]/[0.12] text-[11px] font-semibold tracking-tight text-blue-700 dark:text-[#60A5FA] whitespace-nowrap shrink-0">
                    Profilo Personale
                  </span>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 min-w-0">
            <ClientAvatar client={client} size="lg" />
            <div className="min-w-0">
              <div className="text-[11px] sm:text-xs font-medium text-slate-600 dark:text-[#8E8E93]">
                {getTodayFormattedLong()}
              </div>
              <h1 className="mt-0.5 text-xl sm:text-2xl font-semibold tracking-tight text-slate-800 dark:text-white truncate">
                {displayName}
              </h1>
            </div>
          </div>
        )}
      </section>

      {/* 1b. Non-blocking Guided Setup Checklist for Operator Personal Profile */}
      {showPersonalSetupChecklist && (
        <section
          aria-label="Configurazione iniziale Profilo Personale"
          className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden"
        >
          <button
            type="button"
            onClick={() => setSetupCollapsed((prev) => !prev)}
            aria-expanded={!setupCollapsed}
            className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E]/50 transition-colors cursor-pointer"
          >
            <div className="min-w-0">
              <div className="text-[13px] font-semibold tracking-tight text-slate-800 dark:text-white">
                Completa il tuo Profilo Personale
              </div>
              <div className="text-[11px] text-slate-600 dark:text-[#8E8E93] mt-0.5">
                Compilazione guidata facoltativa · Puoi usare subito tutte le sezioni dell&apos;app
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[11px] font-semibold tabular-nums text-blue-700 dark:text-[#3B82F6]">
                {completedSetupCount}/{personalSetupSteps.length}
              </span>
              <ChevronDown
                strokeWidth={1.75}
                className={`w-4 h-4 text-slate-600 dark:text-[#8E8E93] transition-transform duration-150 ${
                  setupCollapsed ? '' : 'rotate-180'
                }`}
              />
            </div>
          </button>

          {!setupCollapsed && (
            <div className="border-t border-slate-200/90 dark:border-[#222225] divide-y divide-slate-200/80 dark:divide-[#222225]">
              {personalSetupSteps.map((step) => (
                <div
                  key={step.id}
                  className="px-4 py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                >
                  <button
                    type="button"
                    onClick={step.onAction}
                    className="flex-1 min-w-0 flex items-start gap-2.5 text-left group cursor-pointer"
                  >
                    <span
                      className={`w-5 h-5 mt-0.5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                        step.done
                          ? 'bg-[#059669] dark:bg-[#10B981] border-[#059669] dark:border-[#10B981] text-white dark:text-[#000000]'
                          : 'border-slate-300 dark:border-[#3A3A3C] text-transparent group-hover:border-[#2563EB] dark:group-hover:border-[#3B82F6]'
                      }`}
                    >
                      <Check strokeWidth={2.5} className="w-3 h-3" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-[13px] font-medium leading-snug break-words ${
                          step.done
                            ? 'text-slate-600 dark:text-[#8E8E93] line-through'
                            : 'text-slate-800 dark:text-white group-hover:text-[#2563EB] dark:group-hover:text-[#3B82F6]'
                        }`}
                      >
                        {step.label}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-[#8E8E93] leading-relaxed mt-0.5 break-words">
                        {step.detail}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    {!step.done && step.secondaryLabel && step.onSecondaryAction && (
                      <button
                        type="button"
                        onClick={step.onSecondaryAction}
                        className="h-7 px-2.5 rounded-[7px] border border-slate-200/90 dark:border-[#222225] bg-[#F5F7FA] dark:bg-[#1C1C1E] hover:bg-slate-200/80 dark:hover:bg-[#2C2C2E] text-[11px] font-medium text-slate-800 dark:text-white transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {step.secondaryLabel}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={step.onAction}
                      className="text-xs font-semibold text-blue-700 dark:text-[#3B82F6] hover:opacity-80 inline-flex items-center gap-0.5 whitespace-nowrap cursor-pointer"
                    >
                      <span>{step.done ? 'Apri' : 'Compila'}</span>
                      <ChevronRight strokeWidth={1.75} className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 2. Daily Wellness (Accordion compatto chiuso di default, interattivo per Cliente e Profilo Personale) */}
      <div ref={wellnessAnchorRef} className="scroll-mt-20">
        <DailyWellnessAccordion
          role={role}
          isPersonalProfile={isPersonalProfile}
          openTriggerNonce={wellnessOpenNonce}
          client={client}
          todayIso={todayIso}
          onUpdateNutrition={handleUpdateNutrition}
          onOpenWellnessAnalysis={onOpenWellnessAnalysis}
        />
      </div>

      {/* 3 & 4. Griglia Desktop 2 colonne: Composizione Corporea + Alimentazione giornaliera */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 sm:gap-4 lg:gap-5 items-start">
      {/* 3. Scheda unica "Composizione Corporea" (Professionista) / "Antropometria" (Cliente) */}
      <section
        aria-label={isClient ? 'Antropometria' : 'Composizione Corporea'}
        className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-slate-200/90 dark:border-[#222225] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0 flex-1">
            <h2 className="text-sm font-semibold tracking-tight text-slate-800 dark:text-white leading-snug break-words">
              {isClient ? 'Antropometria' : 'Composizione Corporea'}
            </h2>
            {bodyComposition.weightDate && (
              <span className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93] shrink-0">
                {formatItalianDate(bodyComposition.weightDate)}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onGoToAnthropometryHistory}
            className="text-xs font-medium text-blue-700 dark:text-[#3B82F6] hover:opacity-80 inline-flex items-center gap-0.5 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{isClient ? 'I miei progressi' : 'Storico'}</span>
            <ChevronRight strokeWidth={1.75} className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2">
          {/* KPI 1: Peso */}
          <div className="p-3.5 sm:p-4 border-r border-b border-slate-200/90 dark:border-[#222225]">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] sm:text-xs font-medium text-slate-600 dark:text-[#8E8E93]">
                Peso
              </span>
              {!isClient && bodyComposition.weightIsFromClient && (
                <span className="text-[10px] font-semibold text-blue-700 dark:text-[#3B82F6] whitespace-nowrap shrink-0">
                  {isPersonalProfile ? 'Peso settimanale' : 'Peso cliente'}
                </span>
              )}
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-xl sm:text-2xl font-semibold tabular-nums tracking-tight text-slate-800 dark:text-white">
                {bodyComposition.weightKg !== null ? bodyComposition.weightKg.toFixed(1) : '—'}
              </span>
              {bodyComposition.weightKg !== null && (
                <span className="text-[11px] text-slate-600 dark:text-[#8E8E93]">kg</span>
              )}
            </div>
          </div>

          {/* KPI 2: BMI */}
          <div className="p-3.5 sm:p-4 border-b border-slate-200/90 dark:border-[#222225]">
            <div className="text-[11px] sm:text-xs font-medium text-slate-600 dark:text-[#8E8E93]">
              BMI
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-xl sm:text-2xl font-semibold tabular-nums tracking-tight text-slate-800 dark:text-white">
                {bodyComposition.bmi !== null ? bodyComposition.bmi.toFixed(1) : '—'}
              </span>
            </div>
          </div>

          {/* KPI 3: FM% */}
          <div className="p-3.5 sm:p-4 border-r border-slate-200/90 dark:border-[#222225]">
            <div className="text-[11px] sm:text-xs font-medium text-slate-600 dark:text-[#8E8E93]">
              FM%
            </div>
            <div className="mt-1 flex items-baseline gap-0.5">
              <span className="text-xl sm:text-2xl font-semibold tabular-nums tracking-tight text-blue-700 dark:text-[#3B82F6]">
                {bodyComposition.fmPercent !== null ? bodyComposition.fmPercent.toFixed(1) : '—'}
              </span>
              {bodyComposition.fmPercent !== null && (
                <span className="text-[11px] text-slate-600 dark:text-[#8E8E93]">%</span>
              )}
            </div>
          </div>

          {/* KPI 4: FFM% */}
          <div className="p-3.5 sm:p-4">
            <div className="text-[11px] sm:text-xs font-medium text-slate-600 dark:text-[#8E8E93]">
              FFM%
            </div>
            <div className="mt-1 flex items-baseline gap-0.5">
              <span className="text-xl sm:text-2xl font-semibold tabular-nums tracking-tight text-slate-800 dark:text-white">
                {bodyComposition.ffmPercent !== null ? bodyComposition.ffmPercent.toFixed(1) : '—'}
              </span>
              {bodyComposition.ffmPercent !== null && (
                <span className="text-[11px] text-slate-600 dark:text-[#8E8E93]">%</span>
              )}
            </div>
          </div>
        </div>

        {/* Sunday-only weekly weight reminder in Client View & Operator Personal Profile */}
        {(isClient || isPersonalProfile) && weeklyWeightReminder.isSundayReminderActive && (
          <div className="px-4 py-2.5 border-t border-slate-200/90 dark:border-[#222225] bg-[#2563EB]/[0.05] dark:bg-[#3B82F6]/[0.09] flex items-center gap-2 text-xs text-blue-700 dark:text-[#60A5FA]">
            <Scale strokeWidth={1.75} className="w-3.5 h-3.5 shrink-0" />
            <span className="font-medium leading-snug">
              {weeklyWeightReminder.detail}
            </span>
          </div>
        )}

        {/* Integrated action footer: Operator always has Nuova valutazione; Personal Profile also has Peso settimanale */}
        {(!isClient || weeklyWeightReminder.shouldShowWeeklyWeightEntry) && (
          <div className="px-4 py-3 border-t border-slate-200/90 dark:border-[#222225] flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs font-medium text-slate-600 dark:text-[#8E8E93] leading-relaxed">
              {bodyComposition.weightDate
                ? `Ultima misura: ${formatItalianDate(bodyComposition.weightDate)}`
                : isClient
                ? 'Registra il peso settimanale'
                : 'Registra peso, pliche e circonferenze'}
            </span>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!isClient && isPersonalProfile && onGoToWeeklyWeight && (
                <button
                  type="button"
                  onClick={onGoToWeeklyWeight}
                  className="h-9 px-3 rounded-[10px] border border-slate-200/90 dark:border-[#222225] bg-[#F5F7FA] hover:bg-slate-200/80 dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] text-slate-800 dark:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Scale strokeWidth={1.75} className="w-3.5 h-3.5" />
                  <span>Peso settimanale</span>
                </button>
              )}
              <button
                type="button"
                onClick={onGoToNewMeasurement}
                className="h-9 px-3.5 rounded-[10px] bg-slate-800 hover:bg-slate-700 dark:bg-white dark:hover:bg-[#E5E5EA] text-white dark:text-[#000000] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isClient ? (
                  <Scale strokeWidth={1.75} className="w-4 h-4" />
                ) : (
                  <Plus strokeWidth={1.75} className="w-4 h-4" />
                )}
                <span>{isClient ? 'Registra peso settimanale' : 'Nuova valutazione'}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 4. Scheda "Alimentazione giornaliera" (Emerald Green accent, prominent kcal + progress bar) */}
      <section aria-label="Alimentazione giornaliera">
        <button
          type="button"
          onClick={onGoToNutrition}
          className="w-full text-left rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E]/60 transition-colors cursor-pointer overflow-hidden"
        >
          <div className="px-4 py-3.5 space-y-3">
            {/* Card Header */}
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold tracking-tight text-slate-800 dark:text-white">
                Alimentazione giornaliera
              </h2>
              <div className="flex items-center gap-0.5 text-xs font-medium text-emerald-800 dark:text-[#10B981] shrink-0">
                <span>{isClient || isPersonalProfile ? 'Diario alimentare' : 'Target & Piano'}</span>
                <ChevronRight strokeWidth={1.75} className="w-3.5 h-3.5" />
              </div>
            </div>

            {/* Prominent Daily Calorie Intake + Readable Emerald Progress Bar */}
            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-1.5 min-w-0">
                  <span className="text-2xl sm:text-[26px] font-bold tabular-nums tracking-tight leading-none text-slate-800 dark:text-white">
                    {todayNutrition.totals.kcal.toLocaleString('it-IT')}
                  </span>
                  <span className="text-xs sm:text-[13px] font-medium tabular-nums text-slate-600 dark:text-[#8E8E93] truncate">
                    / {todayNutrition.targetKcal.toLocaleString('it-IT')} kcal
                  </span>
                </div>
                <span className="text-xs font-semibold tabular-nums text-emerald-800 dark:text-[#10B981] shrink-0">
                  {todayNutrition.kcalPct}%
                </span>
              </div>

              <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-[#222225] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#059669] dark:bg-[#10B981] transition-all duration-200"
                  style={{ width: `${todayNutrition.kcalPct}%` }}
                />
              </div>
            </div>

            {/* Macronutrients Row */}
            <div className="grid grid-cols-3 gap-2 pt-0.5">
              <div>
                <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">Carboidrati</div>
                <div className="text-[13px] font-semibold tabular-nums text-slate-800 dark:text-white mt-0.5">
                  {todayNutrition.totals.carbs.toFixed(0)}g
                  {todayNutrition.targetCarbsG > 0 && (
                    <span className="text-[11px] font-normal text-slate-600 dark:text-[#8E8E93]">
                      {' '}
                      / {Math.round(todayNutrition.targetCarbsG)}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">Proteine</div>
                <div className="text-[13px] font-semibold tabular-nums text-slate-800 dark:text-white mt-0.5">
                  {todayNutrition.totals.protein.toFixed(0)}g
                  {todayNutrition.targetProteinG > 0 && (
                    <span className="text-[11px] font-normal text-slate-600 dark:text-[#8E8E93]">
                      {' '}
                      / {Math.round(todayNutrition.targetProteinG)}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">Grassi</div>
                <div className="text-[13px] font-semibold tabular-nums text-slate-800 dark:text-white mt-0.5">
                  {todayNutrition.totals.fat.toFixed(0)}g
                  {todayNutrition.targetFatG > 0 && (
                    <span className="text-[11px] font-normal text-slate-600 dark:text-[#8E8E93]">
                      {' '}
                      / {Math.round(todayNutrition.targetFatG)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="px-4 py-2.5 border-t border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-slate-600 dark:text-[#8E8E93]">Acqua</span>
            <span className="tabular-nums font-medium text-slate-800 dark:text-white">
              {todayNutrition.totals.waterMl.toLocaleString('it-IT')}
              <span className="text-slate-600 dark:text-[#8E8E93] font-normal">
                {' '}
                / {todayNutrition.waterTargetMl.toLocaleString('it-IT')} ml
              </span>
              <span className="ml-2 text-[11px] font-semibold text-emerald-800 dark:text-[#10B981]">
                {todayNutrition.waterPct}%
              </span>
            </span>
          </div>
        </button>
      </section>
      </div>

      {/* 5. Scheda unica "Allenamento" (Contenitore neutro grigio scuro + Schede interne colorate per categoria) */}
      <section
        aria-label="Allenamento"
        className="rounded-xl bg-white dark:bg-[#111111] border border-slate-200/90 dark:border-white/10 overflow-hidden"
      >
        {/* Main Card Header */}
        <div className="px-4 py-3 border-b border-slate-200/90 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <h2 className="text-sm font-semibold tracking-tight text-slate-800 dark:text-white">
              {isClient ? 'I miei allenamenti' : 'Allenamento'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onGoToRoutines}
            className="text-xs font-medium text-slate-600 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-0.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Tutte le schede</span>
            <ChevronRight strokeWidth={1.75} className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Upcoming Scheduled Highlight Banner (links to Calendar) */}
        {upcomingScheduled.length > 0 && (() => {
          const nextSw = upcomingScheduled[0];
          const nextMeta = getTrainingCategoryMeta(nextSw.category);
          const activeDateIso = todayIso || getTodayIsoDate();
          const isTodayScheduled = nextSw.date === activeDateIso;
          return (
            <button
              type="button"
              onClick={onGoToTrainingHistory}
              className="w-full px-4 py-2.5 border-b border-slate-200/90 dark:border-white/10 bg-slate-100/75 dark:bg-white/[0.03] hover:bg-slate-100/90 dark:hover:bg-white/[0.06] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${nextMeta.dotClass}`}
                  aria-hidden="true"
                />
                <Calendar
                  className="w-3.5 h-3.5 text-slate-600 dark:text-[#A1A1AA] shrink-0"
                  strokeWidth={1.75}
                />
                <span className="text-xs text-slate-800 dark:text-white truncate">
                  <strong className="font-semibold">
                    {isTodayScheduled ? 'In programma oggi:' : 'Prossima in calendario:'}
                  </strong>{' '}
                  {nextSw.workoutTitle}
                  {!isTodayScheduled && (
                    <span className="text-slate-600 dark:text-[#A1A1AA] tabular-nums">
                      {' '}
                      · {formatShortItalianDayMonth(nextSw.date)}
                    </span>
                  )}
                </span>
              </div>
              <ChevronRight
                strokeWidth={1.75}
                className="w-3.5 h-3.5 text-slate-600 dark:text-[#A1A1AA] shrink-0"
              />
            </button>
          );
        })()}

        {/* Sub-block 5A: Sessioni (Client View & Personal Profile can launch live session; External Client View manages routines) */}
        <div>
          <div className="px-4 pt-3 pb-2 text-[11px] font-medium text-slate-600 dark:text-[#A1A1AA]">
            {canLaunchLiveWorkout
              ? client.activeWorkout
                ? 'Sessione in corso'
                : 'Sessioni'
              : 'Schede assegnate'}
          </div>

          {!canLaunchLiveWorkout ? (
            <>
              {client.routines.length > 0 ? (
                <div className="px-3.5 pb-3.5 space-y-2">
                  {client.routines.slice(0, 4).map((routine) => {
                    const primaryMeta = getTrainingCategoryMeta(
                      getRoutinePrimaryCategory(routine)
                    );
                    const cats = getRoutineCategories(routine);
                    const workingSets = routine.exercises.reduce(
                      (acc, ex) => acc + ex.sets.filter((s) => s.type !== 'warmup').length,
                      0
                    );
                    const nextDate = nextScheduledByRoutineId.get(routine.id);
                    const activeDateIso = todayIso || getTodayIsoDate();
                    return (
                      <button
                        key={routine.id}
                        type="button"
                        onClick={onGoToRoutines}
                        className={`w-full rounded-xl border px-3.5 py-3 text-left flex items-center justify-between gap-3 transition-colors hover:brightness-[0.98] dark:hover:brightness-110 cursor-pointer ${primaryMeta.cardClass}`}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-semibold text-slate-800 dark:text-white leading-snug break-words">
                              {routine.name}
                            </span>
                            {cats.map((catId) => {
                              const cMeta = getTrainingCategoryMeta(catId);
                              return (
                                <span
                                  key={catId}
                                  className={`rounded-[6px] border px-1.5 py-0.5 text-[10px] font-semibold leading-none inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${cMeta.badgeClass}`}
                                >
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${cMeta.dotClass}`}
                                    aria-hidden="true"
                                  />
                                  <span>{cMeta.shortLabel}</span>
                                </span>
                              );
                            })}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 dark:text-[#A1A1AA] tabular-nums">
                            <span>
                              {routine.exercises.length} es. · {workingSets} serie allenanti
                            </span>
                            {nextDate && (
                              <span className={`font-semibold ${primaryMeta.accentTextClass}`}>
                                ·{' '}
                                {nextDate === activeDateIso
                                  ? 'Oggi in calendario'
                                  : formatShortItalianDayMonth(nextDate)}
                              </span>
                            )}
                          </div>
                        </div>
                        <ChevronRight
                          strokeWidth={1.75}
                          className="w-4 h-4 text-slate-600 dark:text-[#A1A1AA] shrink-0"
                        />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="px-4 py-5 text-center text-xs text-slate-600 dark:text-[#8E8E93]">
                  Nessuna scheda salvata per questo profilo.
                </div>
              )}

              <div className="p-3.5 sm:p-4 border-t border-slate-200/90 dark:border-white/10">
                <button
                  type="button"
                  onClick={onGoToRoutines}
                  className="w-full h-10 rounded-[10px] bg-[#F5F7FA] hover:bg-slate-200/80 dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] border border-slate-200/90 dark:border-white/10 text-slate-800 dark:text-white text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>
                    {client.routines.length > 0 ? 'Gestisci schede' : 'Crea scheda'}
                  </span>
                  <ChevronRight strokeWidth={1.75} className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : client.activeWorkout ? (() => {
            const activeMeta = getTrainingCategoryMeta(
              getRoutinePrimaryCategory(client.activeWorkout)
            );
            return (
              <div className="px-4 pb-4 pt-1 space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-800 dark:text-white truncate">
                    {client.activeWorkout.name}
                  </span>
                  <span className="text-xs tabular-nums text-slate-600 dark:text-[#A1A1AA] shrink-0">
                    {activeSessionProgress?.done ?? 0}/{activeSessionProgress?.total ?? 0} serie
                  </span>
                </div>
                {activeSessionProgress && activeSessionProgress.total > 0 && (
                  <div className="h-1 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${activeMeta.dotClass}`}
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
                  className={`w-full h-11 rounded-[10px] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${activeMeta.buttonClass}`}
                >
                  <Play strokeWidth={1.75} className="w-4 h-4 fill-current" />
                  <span>Riprendi sessione</span>
                </button>
              </div>
            );
          })() : (
            <>
              {client.routines.length > 0 ? (
                <div className="px-3.5 pb-3.5 space-y-2">
                  {client.routines.slice(0, 4).map((routine) => {
                    const isSelected = selectedRoutine?.id === routine.id;
                    const primaryMeta = getTrainingCategoryMeta(
                      getRoutinePrimaryCategory(routine)
                    );
                    const cats = getRoutineCategories(routine);
                    const workingSets = routine.exercises.reduce(
                      (acc, ex) => acc + ex.sets.filter((s) => s.type !== 'warmup').length,
                      0
                    );
                    const nextDate = nextScheduledByRoutineId.get(routine.id);
                    const activeDateIso = todayIso || getTodayIsoDate();
                    return (
                      <button
                        key={routine.id}
                        type="button"
                        onClick={() => setSelectedRoutineId(routine.id)}
                        className={`w-full rounded-xl border px-3.5 py-3 text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${primaryMeta.cardClass} ${
                          isSelected
                            ? 'ring-2 ring-offset-1 ring-offset-white dark:ring-offset-[#111111]'
                            : 'opacity-85 hover:opacity-100'
                        }`}
                        style={
                          isSelected
                            ? ({ '--tw-ring-color': primaryMeta.hex } as React.CSSProperties)
                            : undefined
                        }
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-semibold text-slate-800 dark:text-white leading-snug break-words">
                              {routine.name}
                            </span>
                            {cats.map((catId) => {
                              const cMeta = getTrainingCategoryMeta(catId);
                              return (
                                <span
                                  key={catId}
                                  className={`rounded-[6px] border px-1.5 py-0.5 text-[10px] font-semibold leading-none inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${cMeta.badgeClass}`}
                                >
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${cMeta.dotClass}`}
                                    aria-hidden="true"
                                  />
                                  <span>{cMeta.shortLabel}</span>
                                </span>
                              );
                            })}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 dark:text-[#A1A1AA] tabular-nums">
                            <span>
                              {routine.exercises.length} es. · {workingSets} serie allenanti
                            </span>
                            {nextDate && (
                              <span className={`font-semibold ${primaryMeta.accentTextClass}`}>
                                ·{' '}
                                {nextDate === activeDateIso
                                  ? 'Oggi in calendario'
                                  : formatShortItalianDayMonth(nextDate)}
                              </span>
                            )}
                          </div>
                        </div>
                        {isSelected && (
                          <Check
                            strokeWidth={2.25}
                            className={`w-4 h-4 shrink-0 ${primaryMeta.accentTextClass}`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="px-4 py-5 text-center text-xs text-slate-600 dark:text-[#8E8E93]">
                  {isClient
                    ? "Nessuna scheda assegnata dall'Operatore."
                    : 'Nessuna scheda salvata per il tuo Profilo Personale.'}
                </div>
              )}

              {selectedRoutine ? (() => {
                const selectedMeta = getTrainingCategoryMeta(
                  getRoutinePrimaryCategory(selectedRoutine)
                );
                return (
                  <div className="p-3.5 sm:p-4 border-t border-slate-200/90 dark:border-white/10 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onStartRoutine(selectedRoutine)}
                      className={`flex-1 min-w-[160px] h-11 rounded-[10px] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${selectedMeta.buttonClass}`}
                    >
                      <Play strokeWidth={1.75} className="w-4 h-4 fill-current" />
                      <span>Inizia sessione</span>
                    </button>
                    {!isClient && isPersonalProfile && (
                      <button
                        type="button"
                        onClick={onGoToRoutines}
                        className="h-11 px-3.5 rounded-[10px] bg-[#F5F7FA] hover:bg-slate-200/80 dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] border border-slate-200/90 dark:border-white/10 text-slate-800 dark:text-white text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <span>Gestisci schede</span>
                      </button>
                    )}
                  </div>
                );
              })() : (
                !isClient &&
                isPersonalProfile && (
                  <div className="p-3.5 sm:p-4 border-t border-slate-200/90 dark:border-white/10">
                    <button
                      type="button"
                      onClick={onGoToRoutines}
                      className="w-full h-10 rounded-[10px] bg-[#F5F7FA] hover:bg-slate-200/80 dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] border border-slate-200/90 dark:border-white/10 text-slate-800 dark:text-white text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <span>Crea scheda</span>
                      <ChevronRight strokeWidth={1.75} className="w-4 h-4" />
                    </button>
                  </div>
                )
              )}
            </>
          )}
        </div>

        {/* Sub-block 5B: Compact 2-Column Row — Ultimo allenamento + Sedute di allenamento del mese */}
        <div className="border-t border-slate-200/90 dark:border-[#222225] grid grid-cols-2 divide-x divide-slate-200/80 dark:divide-[#222225]">
          <button
            type="button"
            onClick={onGoToTrainingHistory}
            className="text-left px-3.5 sm:px-4 py-3 hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E]/60 flex flex-col justify-between gap-1.5 transition-colors cursor-pointer"
          >
            <span className="text-[11px] font-medium leading-tight text-slate-600 dark:text-[#8E8E93]">
              Ultimo allenamento
            </span>
            <div>
              {lastWorkoutInfo.hasWorkout ? (
                <>
                  <div className="text-[15px] sm:text-base font-semibold tabular-nums tracking-tight leading-snug text-orange-800 dark:text-[#F97316]">
                    {lastWorkoutInfo.relativeLabel}
                  </div>
                  {lastWorkoutInfo.shortDate && (
                    <div className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93] mt-0.5">
                      {lastWorkoutInfo.shortDate}
                    </div>
                  )}
                </>
              ) : (
                <div className="text-xs font-medium text-slate-600 dark:text-[#8E8E93]">
                  Nessun allenamento
                </div>
              )}
            </div>
          </button>

          <button
            type="button"
            onClick={onGoToTrainingHistory}
            className="text-left px-3.5 sm:px-4 py-3 hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E]/60 flex flex-col justify-between gap-1.5 transition-colors cursor-pointer"
          >
            <span className="text-[11px] font-medium leading-tight text-slate-600 dark:text-[#8E8E93]">
              Sedute di allenamento del mese
            </span>
            <div>
              <div className="flex items-baseline gap-1">
                <span className="text-lg sm:text-xl font-semibold tabular-nums tracking-tight leading-none text-orange-800 dark:text-[#F97316]">
                  {currentMonthSessions.count}
                </span>
                <span className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                  {currentMonthSessions.count === 1 ? 'seduta' : 'sedute'}
                </span>
              </div>
              <div className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93] mt-0.5">
                {currentMonthSessions.monthName} {currentMonthSessions.year}
              </div>
            </div>
          </button>
        </div>

        {/* Sub-block 5C: Personal Records (Featured latest PR + compact Accordion for all other exercises) */}
        <div className="border-t border-slate-200/90 dark:border-[#222225]">
          <div className="px-4 pt-3 pb-1 flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
              Personal Records
            </span>
            <button
              type="button"
              onClick={onGoToTrainingHistory}
              className="text-xs font-medium text-orange-800 dark:text-[#F97316] hover:opacity-80 inline-flex items-center gap-0.5 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Storico</span>
              <ChevronRight strokeWidth={1.75} className="w-3.5 h-3.5" />
            </button>
          </div>

          {personalRecords.latestPR ? (
            <>
              <div className="px-4 pt-1 pb-3.5 flex items-start sm:items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-semibold tracking-tight text-slate-800 dark:text-white leading-snug break-words">
                    {personalRecords.latestPR.exerciseName}
                  </div>
                  <div className="text-xs tabular-nums text-slate-600 dark:text-[#8E8E93] mt-0.5">
                    {formatItalianDate(personalRecords.latestPR.date)}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  {personalRecords.latestPR.weightKg !== null &&
                  personalRecords.latestPR.reps !== null ? (
                    <>
                      <div className="text-base sm:text-lg font-semibold tabular-nums tracking-tight text-orange-800 dark:text-[#F97316]">
                        {formatWeightCompact(personalRecords.latestPR.weightKg)} kg ×{' '}
                        {personalRecords.latestPR.reps}
                      </div>
                      <div className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93] mt-0.5">
                        1RM {personalRecords.latestPR.estimated1RM.toFixed(1)} kg
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-base sm:text-lg font-semibold tabular-nums tracking-tight text-orange-800 dark:text-[#F97316]">
                        {personalRecords.latestPR.estimated1RM.toFixed(1)} kg
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-[#8E8E93] mt-0.5">
                        1RM stimato
                      </div>
                    </>
                  )}
                </div>
              </div>

              {personalRecords.otherPRs.length > 0 && (
                <div className="border-t border-slate-200/90 dark:border-[#222225]">
                  <button
                    type="button"
                    onClick={() => setOtherPrsOpen((prev) => !prev)}
                    aria-expanded={otherPrsOpen}
                    className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E]/50 transition-colors cursor-pointer"
                  >
                    <span className="text-xs font-medium text-slate-600 dark:text-[#8E8E93]">
                      Tutti gli altri PR per esercizio ({personalRecords.otherPRs.length})
                    </span>
                    <ChevronDown
                      strokeWidth={1.75}
                      className={`w-4 h-4 text-slate-600 dark:text-[#8E8E93] shrink-0 transition-transform duration-150 ${
                        otherPrsOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {otherPrsOpen && (
                    <div className="border-t border-slate-200/90 dark:border-[#222225] divide-y divide-slate-200/80 dark:divide-[#222225]">
                      {personalRecords.otherPRs.map((pr) => (
                        <div
                          key={pr.exerciseKey}
                          className="px-4 py-2.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-[13.5px] font-medium text-slate-800 dark:text-white leading-snug break-words">
                              {pr.exerciseName}
                            </div>
                            <div className="text-xs tabular-nums text-slate-600 dark:text-[#8E8E93] mt-0.5">
                              {formatItalianDate(pr.date)}
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            {pr.weightKg !== null && pr.reps !== null ? (
                              <>
                                <div className="text-[13px] font-semibold tabular-nums text-slate-800 dark:text-white">
                                  {formatWeightCompact(pr.weightKg)} kg × {pr.reps}
                                </div>
                                <div className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93]">
                                  1RM {pr.estimated1RM.toFixed(1)} kg
                                </div>
                              </>
                            ) : (
                              <div className="text-[13px] font-semibold tabular-nums text-slate-800 dark:text-white">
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
            <div className="px-4 pb-4 pt-1 text-xs text-slate-600 dark:text-[#8E8E93]">
              Nessun PR registrato. Completa una sessione con serie allenanti per tracciare i record
              personali.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
