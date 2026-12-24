import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Edit3,
  Flame,
  Info,
  Moon,
  RefreshCw,
  RotateCcw,
  Scale,
  SkipForward,
  Sparkles,
  Sun,
  Utensils,
  Zap,
} from 'lucide-react';
import type { ClientProfile } from '../../types/anthropometry';
import type {
  DailyFoodLog,
  MacroTargets,
  MealLogEntry,
  MealTemplate,
  NutritionPlan,
} from '../../types/nutrition';
import {
  getDiarioGiornaliero,
  getPianoNutrizionaleAttivo,
  salvaDiarioGiornaliero,
} from '../../services/nutritionFirestore';
import { getTodayIsoDate } from '../../utils/calculations';
import {
  GOAL_PRESETS,
  calculateAdherenceScore,
  computeTotalsFromMealsLog,
  createEmptyDailyFoodLog,
  inferDayTypeForDate,
  mealMacrosToKcal,
  resolveMealsForDayType,
  round1,
} from '../../utils/nutritionPlanMath';

interface ClientFoodDiarySectionProps {
  client: ClientProfile;
}

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const parts = isoDate.split('-').map(Number);
  const dt =
    parts.length === 3 && parts.every(Number.isInteger)
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date();
  dt.setDate(dt.getDate() + deltaDays);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatReadableItalianDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || !parts.every(Number.isInteger)) return isoDate;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('it-IT', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  });
}

export function ClientFoodDiarySection({ client }: ClientFoodDiarySectionProps) {
  const todayIso = useMemo(() => getTodayIsoDate(), []);
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);

  const [plan, setPlan] = useState<NutritionPlan | null>(null);
  const [loadingPlan, setLoadingPlan] = useState<boolean>(true);
  const [loadingLog, setLoadingLog] = useState<boolean>(false);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [dailyLog, setDailyLog] = useState<DailyFoodLog>(() =>
    createEmptyDailyFoodLog('', inferDayTypeForDate(client, todayIso))
  );

  // Morning check-in local draft for weight input
  const [weightInput, setWeightInput] = useState<string>('');

  // Inline custom meal editor state
  const [editingMealId, setEditingMealId] = useState<string | null>(null);
  const [customMealDraft, setCustomMealDraft] = useState<{ p: string; c: string; f: string }>({
    p: '',
    c: '',
    f: '',
  });

  const latestSaveSeqRef = useRef<number>(0);

  // 1. Load active NutritionPlan from Firestore
  useEffect(() => {
    let cancelled = false;
    setLoadingPlan(true);
    setSyncError(null);

    getPianoNutrizionaleAttivo(client.id)
      .then((loadedPlan) => {
        if (!cancelled) {
          setPlan(loadedPlan);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingPlan(false);
      });

    return () => {
      cancelled = true;
    };
  }, [client.id]);

  // 2. Load DailyFoodLog for selectedDate whenever plan or date changes
  useEffect(() => {
    if (!plan) return;
    let cancelled = false;
    setLoadingLog(true);
    setEditingMealId(null);
    setSyncError(null);

    const planId = plan.id || 'active_plan';
    const inferredDayType = inferDayTypeForDate(client, selectedDate);

    getDiarioGiornaliero(client.id, selectedDate)
      .then((existing) => {
        if (cancelled) return;
        if (existing) {
          setDailyLog(existing);
          setWeightInput(
            typeof existing.morningCheckIn?.weightKg === 'number' &&
              existing.morningCheckIn.weightKg > 0
              ? String(existing.morningCheckIn.weightKg)
              : ''
          );
        } else {
          const fresh = createEmptyDailyFoodLog(planId, inferredDayType);
          setDailyLog(fresh);
          setWeightInput('');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingLog(false);
      });

    return () => {
      cancelled = true;
    };
  }, [client, plan, selectedDate]);

  // Active day target (strictly from NutritionPlan — NEVER altered by HR/GPS/workout calories)
  const dayTarget: MacroTargets = useMemo(() => {
    if (!plan) return { kcal: 0, p: 0, c: 0, f: 0 };
    if (!plan.targets.cyclingEnabled) return plan.targets.dayOn;
    return dailyLog.dayType === 'ON' ? plan.targets.dayOn : plan.targets.dayOff;
  }, [plan, dailyLog.dayType]);

  const mealsForDay: MealTemplate[] = useMemo(() => {
    if (!plan) return [];
    return resolveMealsForDayType(plan, dailyLog.dayType);
  }, [plan, dailyLog.dayType]);

  // Real-time Firestore save helper
  const persistLog = useCallback(
    async (nextLog: DailyFoodLog) => {
      const seq = ++latestSaveSeqRef.current;
      setDailyLog(nextLog);
      setSyncing(true);
      setSyncError(null);

      try {
        await salvaDiarioGiornaliero(client.id, selectedDate, nextLog);
      } catch (err) {
        console.error('[ClientFoodDiarySection] Errore salvataggio diario:', err);
        if (seq === latestSaveSeqRef.current) {
          setSyncError('Salvataggio locale riuscito; sincronizzazione cloud in attesa.');
        }
      } finally {
        if (seq === latestSaveSeqRef.current) {
          setSyncing(false);
        }
      }
    },
    [client.id, selectedDate]
  );

  const buildUpdatedLog = useCallback(
    (patch: Partial<DailyFoodLog>, overrideTarget?: MacroTargets): DailyFoodLog => {
      const nextMealsLog = patch.mealsLog ?? dailyLog.mealsLog;
      const nextDayType = patch.dayType ?? dailyLog.dayType;
      const targetForScore =
        overrideTarget ??
        (plan
          ? plan.targets.cyclingEnabled
            ? nextDayType === 'ON'
              ? plan.targets.dayOn
              : plan.targets.dayOff
            : plan.targets.dayOn
          : dayTarget);

      const totalsConsumed = computeTotalsFromMealsLog(nextMealsLog);
      const adherenceScore = calculateAdherenceScore(totalsConsumed, targetForScore);

      return {
        planId: plan?.id || dailyLog.planId || 'active_plan',
        dayType: nextDayType,
        ...(patch.morningCheckIn !== undefined
          ? { morningCheckIn: patch.morningCheckIn }
          : dailyLog.morningCheckIn
          ? { morningCheckIn: dailyLog.morningCheckIn }
          : {}),
        waterMl: patch.waterMl ?? dailyLog.waterMl,
        mealsLog: nextMealsLog,
        totalsConsumed,
        adherenceScore,
      };
    },
    [dailyLog, plan, dayTarget]
  );

  // Toggle Day ON / OFF (when cycling is enabled)
  const handleToggleDayType = () => {
    if (!plan || !plan.targets.cyclingEnabled) return;
    const nextType: 'ON' | 'OFF' = dailyLog.dayType === 'ON' ? 'OFF' : 'ON';
    const nextTarget = nextType === 'ON' ? plan.targets.dayOn : plan.targets.dayOff;
    const updated = buildUpdatedLog({ dayType: nextType }, nextTarget);
    void persistLog(updated);
  };

  // Water quick update
  const handleAdjustWater = (deltaMl: number) => {
    const nextWater = Math.max(0, Math.min(10000, (dailyLog.waterMl || 0) + deltaMl));
    const updated = buildUpdatedLog({ waterMl: nextWater });
    void persistLog(updated);
  };

  // Morning check-in handlers
  const handleSaveWeight = () => {
    const raw = weightInput.replace(',', '.').trim();
    const parsed = raw ? parseFloat(raw) : undefined;
    const clampedWeight =
      typeof parsed === 'number' && Number.isFinite(parsed) && parsed > 0
        ? round1(Math.min(150, Math.max(25, parsed)))
        : undefined;

    if (clampedWeight !== undefined) {
      setWeightInput(String(clampedWeight));
    }

    const nextCheckIn = {
      ...dailyLog.morningCheckIn,
      weightKg: clampedWeight,
    };
    const updated = buildUpdatedLog({ morningCheckIn: nextCheckIn });
    void persistLog(updated);
  };

  const handleSetCheckInMetric = (
    metric: 'energy' | 'hunger' | 'sleep',
    score: number
  ) => {
    const nextCheckIn = {
      ...dailyLog.morningCheckIn,
      [metric]: score,
    };
    const updated = buildUpdatedLog({ morningCheckIn: nextCheckIn });
    void persistLog(updated);
  };

  // Meal actions: 1-tap "In Target", Custom edit, Skip, Undo
  const handleMarkMealInTarget = (meal: MealTemplate) => {
    const entry: MealLogEntry = {
      mealId: meal.id,
      status: 'completed_as_planned',
      kcal: mealMacrosToKcal(meal.p, meal.c, meal.f),
      p: meal.p,
      c: meal.c,
      f: meal.f,
    };
    const nextMealsLog = [
      ...dailyLog.mealsLog.filter((m) => m.mealId !== meal.id),
      entry,
    ];
    setEditingMealId(null);
    void persistLog(buildUpdatedLog({ mealsLog: nextMealsLog }));
  };

  const handleStartCustomMealEdit = (meal: MealTemplate, existing?: MealLogEntry) => {
    setEditingMealId(meal.id);
    setCustomMealDraft({
      p: String(existing && existing.status !== 'skipped' ? existing.p : meal.p),
      c: String(existing && existing.status !== 'skipped' ? existing.c : meal.c),
      f: String(existing && existing.status !== 'skipped' ? existing.f : meal.f),
    });
  };

  const handleConfirmCustomMeal = (mealId: string) => {
    const p = Math.max(0, Math.round(Number(customMealDraft.p) || 0));
    const c = Math.max(0, Math.round(Number(customMealDraft.c) || 0));
    const f = Math.max(0, Math.round(Number(customMealDraft.f) || 0));
    const kcal = mealMacrosToKcal(p, c, f);

    const entry: MealLogEntry = {
      mealId,
      status: 'custom_logged',
      kcal,
      p,
      c,
      f,
    };
    const nextMealsLog = [
      ...dailyLog.mealsLog.filter((m) => m.mealId !== mealId),
      entry,
    ];
    setEditingMealId(null);
    void persistLog(buildUpdatedLog({ mealsLog: nextMealsLog }));
  };

  const handleSkipMeal = (mealId: string) => {
    const entry: MealLogEntry = {
      mealId,
      status: 'skipped',
      kcal: 0,
      p: 0,
      c: 0,
      f: 0,
    };
    const nextMealsLog = [
      ...dailyLog.mealsLog.filter((m) => m.mealId !== mealId),
      entry,
    ];
    setEditingMealId(null);
    void persistLog(buildUpdatedLog({ mealsLog: nextMealsLog }));
  };

  const handleResetMeal = (mealId: string) => {
    const nextMealsLog = dailyLog.mealsLog.filter((m) => m.mealId !== mealId);
    setEditingMealId(null);
    void persistLog(buildUpdatedLog({ mealsLog: nextMealsLog }));
  };

  if (loadingPlan) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] p-6 text-center">
        <div className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-[#8E8E93]">
          <RefreshCw className="w-4 h-4 animate-spin text-emerald-600 dark:text-emerald-400" />
          <span>Caricamento piano nutrizionale...</span>
        </div>
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-[#323236] bg-white dark:bg-[#1C1C1E] p-6 text-center space-y-2">
        <Utensils className="w-7 h-7 text-emerald-600 dark:text-emerald-400 mx-auto" />
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Piano nutrizionale non ancora assegnato
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-[#8E8E93] max-w-md mx-auto">
          Appena il tuo operatore Kinevalis attiverà il tuo piano nutrizionale personalizzato, troverai qui i tuoi target giornalieri, il check-in mattutino e i pasti da confermare con un tap.
        </p>
      </div>
    );
  }

  const remainingKcal = dayTarget.kcal - dailyLog.totalsConsumed.kcal;
  const kcalPct =
    dayTarget.kcal > 0
      ? Math.min(100, Math.round((dailyLog.totalsConsumed.kcal / dayTarget.kcal) * 100))
      : 0;
  const pPct =
    dayTarget.p > 0
      ? Math.min(100, Math.round((dailyLog.totalsConsumed.p / dayTarget.p) * 100))
      : 0;
  const cPct =
    dayTarget.c > 0
      ? Math.min(100, Math.round((dailyLog.totalsConsumed.c / dayTarget.c) * 100))
      : 0;
  const fPct =
    dayTarget.f > 0
      ? Math.min(100, Math.round((dailyLog.totalsConsumed.f / dayTarget.f) * 100))
      : 0;

  const waterTargetRefMl = 2500;
  const waterPct = Math.min(100, Math.round(((dailyLog.waterMl || 0) / waterTargetRefMl) * 100));
  const goalMeta = GOAL_PRESETS[plan.targets.goal];

  const mealLogMap = new Map<string, MealLogEntry>();
  for (const m of dailyLog.mealsLog) {
    mealLogMap.set(m.mealId, m);
  }

  return (
    <div className="space-y-4 w-full min-w-0">
      {/* Date Navigator & Day ON/OFF Badge */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] p-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedDate((d) => shiftIsoDate(d, -1))}
            aria-label="Giorno precedente"
            className="w-8 h-8 rounded-xl border border-slate-200 dark:border-[#323236] bg-slate-50 dark:bg-[#141416] flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#242428] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="px-2.5 text-center min-w-[125px]">
            <span className="block text-xs sm:text-sm font-semibold capitalize text-slate-900 dark:text-white">
              {formatReadableItalianDate(selectedDate)}
            </span>
            {selectedDate !== todayIso ? (
              <button
                type="button"
                onClick={() => setSelectedDate(todayIso)}
                className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                Torna a oggi
              </button>
            ) : (
              <span className="text-[10px] font-medium text-slate-500 dark:text-[#8E8E93]">
                Oggi
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setSelectedDate((d) => shiftIsoDate(d, 1))}
            disabled={selectedDate >= todayIso}
            aria-label="Giorno successivo"
            className="w-8 h-8 rounded-xl border border-slate-200 dark:border-[#323236] bg-slate-50 dark:bg-[#141416] flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#242428] disabled:opacity-35 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`hidden sm:inline-flex items-center px-2 py-1 rounded-lg border text-[11px] font-semibold ${goalMeta.badgeClass}`}
          >
            {goalMeta.shortLabel}
          </span>

          <button
            type="button"
            onClick={handleToggleDayType}
            disabled={!plan.targets.cyclingEnabled}
            title={
              plan.targets.cyclingEnabled
                ? 'Tocca per cambiare tra Giorno ON e Giorno OFF'
                : 'Ciclizzazione ON/OFF non attiva sul piano'
            }
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
              dailyLog.dayType === 'ON'
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                : 'border-sky-500/35 bg-sky-500/12 text-sky-800 dark:text-sky-300'
            } ${plan.targets.cyclingEnabled ? 'cursor-pointer hover:opacity-85' : 'cursor-default'}`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Giorno {dailyLog.dayType}</span>
          </button>
        </div>
      </div>

      {syncError && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
          {syncError}
        </div>
      )}

      {/* Kcal Residue Hero & Macro Progress Bars */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] p-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-[#8E8E93]">
              {remainingKcal >= 0 ? 'Kcal residue oggi' : 'Surplus rispetto al target'}
            </span>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span
                className={`text-3xl font-bold tabular-nums tracking-tight ${
                  remainingKcal >= 0
                    ? 'text-slate-900 dark:text-white'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {Math.abs(remainingKcal).toLocaleString('it-IT')}
              </span>
              <span className="text-xs font-medium text-slate-500 dark:text-[#8E8E93]">
                kcal ({dailyLog.totalsConsumed.kcal} / {dayTarget.kcal})
              </span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-xs font-bold tabular-nums ${
                dailyLog.adherenceScore >= 85
                  ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  : dailyLog.adherenceScore >= 50
                  ? 'border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-300'
                  : 'border-slate-200 dark:border-[#323236] bg-slate-100 dark:bg-[#141416] text-slate-600 dark:text-[#A1A1AA]'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Aderenza {dailyLog.adherenceScore}%</span>
            </span>
            <span className="text-[10px] text-slate-400 dark:text-[#71717A]">
              {syncing || loadingLog ? 'Sincronizzazione...' : 'Salvato in tempo reale'}
            </span>
          </div>
        </div>

        {/* Overall Kcal Bar */}
        <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-[#262629] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              remainingKcal < -120 ? 'bg-rose-500' : 'bg-emerald-500'
            }`}
            style={{ width: `${kcalPct}%` }}
          />
        </div>

        {/* 3 Color-Coded Macro Progress Bars */}
        <div className="grid grid-cols-3 gap-2.5 pt-1">
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-semibold text-rose-600 dark:text-rose-400">Proteine</span>
              <span className="tabular-nums text-[11px] font-bold text-slate-800 dark:text-slate-100">
                {dailyLog.totalsConsumed.p}/{dayTarget.p}g
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-rose-500/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-rose-500 transition-all duration-300"
                style={{ width: `${pPct}%` }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-semibold text-sky-600 dark:text-sky-400">Carboidrati</span>
              <span className="tabular-nums text-[11px] font-bold text-slate-800 dark:text-slate-100">
                {dailyLog.totalsConsumed.c}/{dayTarget.c}g
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-sky-500/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-sky-500 transition-all duration-300"
                style={{ width: `${cPct}%` }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-semibold text-amber-600 dark:text-amber-400">Lipidi</span>
              <span className="tabular-nums text-[11px] font-bold text-slate-800 dark:text-slate-100">
                {dailyLog.totalsConsumed.f}/{dayTarget.f}g
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-amber-500/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-amber-500 transition-all duration-300"
                style={{ width: `${fPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Strict Isolation Notice */}
        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#8E8E93] pt-0.5">
          <Info className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>
            Target fisso da piano nutrizionale (le calorie di cardio/GPS non modificano i macro giornalieri).
          </span>
        </div>
      </div>

      {/* Water Counter + Morning Check-In Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Water Counter (ml) */}
        <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Droplets className="w-4 h-4 text-sky-500" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Idratazione
              </h3>
            </div>
            <span className="text-sm font-bold tabular-nums text-sky-700 dark:text-sky-400">
              {dailyLog.waterMl} ml{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-[#8E8E93]">
                ({(dailyLog.waterMl / 1000).toFixed(2)} L)
              </span>
            </span>
          </div>

          <div className="w-full h-2 rounded-full bg-sky-500/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-sky-500 transition-all duration-300"
              style={{ width: `${waterPct}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => handleAdjustWater(-250)}
              disabled={dailyLog.waterMl <= 0}
              className="py-2 rounded-xl border border-slate-200 dark:border-[#323236] bg-slate-50 dark:bg-[#141416] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#232326] disabled:opacity-40 cursor-pointer"
            >
              −250 ml
            </button>
            <button
              type="button"
              onClick={() => handleAdjustWater(250)}
              className="py-2 rounded-xl border border-sky-500/35 bg-sky-500/12 text-xs font-semibold text-sky-800 dark:text-sky-300 hover:bg-sky-500/20 cursor-pointer"
            >
              +250 ml
            </button>
            <button
              type="button"
              onClick={() => handleAdjustWater(500)}
              className="py-2 rounded-xl bg-sky-600 text-xs font-semibold text-white hover:bg-sky-700 cursor-pointer"
            >
              +500 ml
            </button>
          </div>
        </div>

        {/* Fast Morning Check-in */}
        <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sun className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Check-in mattutino rapido
              </h3>
            </div>
            <div className="flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5 text-slate-400" />
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                min={25}
                max={150}
                placeholder="Peso kg"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                onBlur={handleSaveWeight}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  }
                }}
                className="w-24 text-right rounded-lg border border-slate-200 dark:border-[#323236] bg-slate-50 dark:bg-[#141416] px-2 py-1 text-xs font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              <span className="text-[11px] text-slate-500">kg</span>
            </div>
          </div>

          <div className="space-y-2">
            {(
              [
                { key: 'energy', label: 'Energia', icon: Zap, activeColor: 'bg-emerald-600 text-white' },
                { key: 'hunger', label: 'Fame', icon: Flame, activeColor: 'bg-amber-500 text-white' },
                { key: 'sleep', label: 'Sonno', icon: Moon, activeColor: 'bg-indigo-500 text-white' },
              ] as const
            ).map(({ key, label, icon: Icon, activeColor }) => {
              const currentVal = dailyLog.morningCheckIn?.[key];
              return (
                <div key={key} className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 w-20">
                    <Icon className="w-3.5 h-3.5 text-slate-400" />
                    {label}
                  </span>
                  <div className="grid grid-cols-5 gap-1.5 flex-1 max-w-[230px]">
                    {[1, 2, 3, 4, 5].map((score) => {
                      const active = currentVal === score;
                      return (
                        <button
                          key={score}
                          type="button"
                          onClick={() => handleSetCheckInMetric(key, score)}
                          className={`h-7 rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                            active
                              ? activeColor
                              : 'border border-slate-200 dark:border-[#323236] bg-slate-50 dark:bg-[#141416] text-slate-600 dark:text-[#A1A1AA] hover:bg-slate-100 dark:hover:bg-[#232326]'
                          }`}
                        >
                          {score}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Daily Meals List */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Utensils className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Pasti del giorno
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-[#8E8E93]">
                {plan.mode === 'structured_meals'
                  ? 'Tocca “In Target” per confermare subito il pasto o modifica i macro reali.'
                  : 'Modalità Macro Flessibili: usa gli slot rapidi o inserisci i tuoi macro per pasto.'}
              </p>
            </div>
          </div>
          <span className="text-[11px] font-semibold tabular-nums text-slate-500 dark:text-[#8E8E93]">
            {dailyLog.mealsLog.filter((m) => m.status !== 'skipped').length} / {mealsForDay.length} registrati
          </span>
        </div>

        <div className="space-y-2.5">
          {mealsForDay.map((meal) => {
            const logged = mealLogMap.get(meal.id);
            const plannedKcal = mealMacrosToKcal(meal.p, meal.c, meal.f);
            const isEditing = editingMealId === meal.id;

            const statusBadge =
              logged?.status === 'completed_as_planned'
                ? {
                    label: 'In Target',
                    cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
                  }
                : logged?.status === 'custom_logged'
                ? {
                    label: 'Personalizzato',
                    cls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
                  }
                : logged?.status === 'skipped'
                ? {
                    label: 'Saltato',
                    cls: 'bg-slate-200/80 dark:bg-[#2C2C2E] text-slate-600 dark:text-slate-300 border-slate-300 dark:border-[#3A3A3E]',
                  }
                : null;

            return (
              <div
                key={meal.id}
                className={`rounded-xl border p-3.5 transition-all space-y-2.5 ${
                  logged?.status === 'completed_as_planned'
                    ? 'border-emerald-500/40 bg-emerald-500/6 dark:bg-emerald-500/10'
                    : logged?.status === 'custom_logged'
                    ? 'border-sky-500/35 bg-sky-500/5 dark:bg-sky-500/10'
                    : 'border-slate-200 dark:border-[#2C2C2E] bg-slate-50/70 dark:bg-[#141416]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {meal.name}
                      </span>
                      {statusBadge && (
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold ${statusBadge.cls}`}
                        >
                          {statusBadge.label}
                        </span>
                      )}
                    </div>
                    <p className="text-xs tabular-nums text-slate-500 dark:text-[#8E8E93] mt-0.5">
                      Target: <strong className="text-slate-700 dark:text-slate-200">{plannedKcal} kcal</strong> · P{' '}
                      {meal.p}g · C {meal.c}g · F {meal.f}g
                    </p>
                    {logged && logged.status === 'custom_logged' && (
                      <p className="text-xs tabular-nums text-sky-700 dark:text-sky-300 font-medium mt-0.5">
                        Registrato: {logged.kcal} kcal · P {logged.p}g · C {logged.c}g · F {logged.f}g
                      </p>
                    )}
                  </div>

                  {/* Quick Action Buttons */}
                  {!isEditing && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleMarkMealInTarget(meal)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                          logged?.status === 'completed_as_planned'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-emerald-600/12 text-emerald-800 dark:text-emerald-300 border border-emerald-500/35 hover:bg-emerald-600 hover:text-white'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>In Target</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStartCustomMealEdit(meal, logged)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-[#323236] bg-white dark:bg-[#1C1C1E] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#262629] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Modifica</span>
                      </button>

                      {logged ? (
                        <button
                          type="button"
                          onClick={() => handleResetMeal(meal.id)}
                          title="Annulla registrazione pasto"
                          className="p-1.5 rounded-xl border border-slate-200 dark:border-[#323236] bg-white dark:bg-[#1C1C1E] text-slate-500 hover:text-rose-500 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSkipMeal(meal.id)}
                          title="Segna pasto come saltato"
                          className="p-1.5 rounded-xl border border-slate-200 dark:border-[#323236] bg-white dark:bg-[#1C1C1E] text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                        >
                          <SkipForward className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Structured Food Guide Items (if present in structured_meals mode) */}
                {plan.mode === 'structured_meals' && meal.items && meal.items.length > 0 && !isEditing && (
                  <div className="pt-2 border-t border-slate-200/70 dark:border-[#2C2C2E] space-y-1">
                    {meal.items.map((item, idx) => (
                      <div
                        key={`${meal.id}_guide_${idx}`}
                        className="text-[11px] text-slate-600 dark:text-[#A1A1AA] flex flex-wrap items-baseline justify-between gap-1"
                      >
                        <span>
                          • <strong className="text-slate-800 dark:text-slate-200">{item.name}</strong> ({item.grams} g)
                          {item.equivalents && item.equivalents.length > 0 && (
                            <span className="text-emerald-700 dark:text-emerald-400">
                              {' '}
                              o {item.equivalents.map((eq) => `${eq.name} ${eq.grams}g`).join(' / ')}
                            </span>
                          )}
                        </span>
                        <span className="tabular-nums text-[10px] text-slate-500">
                          {item.kcal} kcal
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Inline Manual Macro Edit Form */}
                {isEditing && (
                  <div className="pt-2.5 border-t border-slate-200 dark:border-[#2C2C2E] space-y-2.5">
                    <div className="grid grid-cols-3 gap-2">
                      <label className="space-y-0.5">
                        <span className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                          Proteine (g)
                        </span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={250}
                          value={customMealDraft.p}
                          onChange={(e) =>
                            setCustomMealDraft((d) => ({ ...d, p: e.target.value }))
                          }
                          className="w-full rounded-lg border border-slate-200 dark:border-[#323236] bg-white dark:bg-[#1C1C1E] px-2.5 py-1.5 text-xs font-bold tabular-nums text-slate-900 dark:text-white"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[10px] font-semibold text-sky-600 dark:text-sky-400">
                          Carboidrati (g)
                        </span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={400}
                          value={customMealDraft.c}
                          onChange={(e) =>
                            setCustomMealDraft((d) => ({ ...d, c: e.target.value }))
                          }
                          className="w-full rounded-lg border border-slate-200 dark:border-[#323236] bg-white dark:bg-[#1C1C1E] px-2.5 py-1.5 text-xs font-bold tabular-nums text-slate-900 dark:text-white"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                          Lipidi (g)
                        </span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={150}
                          value={customMealDraft.f}
                          onChange={(e) =>
                            setCustomMealDraft((d) => ({ ...d, f: e.target.value }))
                          }
                          className="w-full rounded-lg border border-slate-200 dark:border-[#323236] bg-white dark:bg-[#1C1C1E] px-2.5 py-1.5 text-xs font-bold tabular-nums text-slate-900 dark:text-white"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                        Totale:{' '}
                        {mealMacrosToKcal(
                          Number(customMealDraft.p) || 0,
                          Number(customMealDraft.c) || 0,
                          Number(customMealDraft.f) || 0
                        )}{' '}
                        kcal
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingMealId(null)}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#323236] bg-white dark:bg-[#1C1C1E] text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
                        >
                          Annulla
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConfirmCustomMeal(meal.id)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
                        >
                          Salva pasto
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
