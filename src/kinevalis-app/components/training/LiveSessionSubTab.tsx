import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Calendar,
  Check,
  Clock,
  Dumbbell,
  FileUp,
  Flag,
  Info,
  Navigation,
  Play,
  Plus,
  StickyNote,
  Timer,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type { AppRole } from '../../types/anthropometry';
import type {
  ActiveWorkoutSession,
  EffortMetric,
  ExerciseCatalogItem,
  ExerciseImageMap,
  MuscleGroup,
  RestTimerAlertMode,
  RunningLog,
  SetType,
  TrainingCategory,
  WorkoutExerciseLog,
  WorkoutRoutine,
  WorkoutSessionRecord,
  WorkoutSetLog,
} from '../../types/training';
import {
  calculateSessionSummary,
  createDefaultCircuitConfig,
  createDefaultMobilityConfig,
  createDefaultRunningConfig,
  createEmptySetLog,
  formatDurationClock,
  formatExerciseDisciplineSummary,
  formatSetTargetSummary,
  getPreviousExerciseSets,
  getRunningPrescriptionText,
  getSetBadgeLabel,
  getTrainingCategoryMeta,
  hasSessionDivergedFromRoutine,
  nextSetType,
  normalizeTrainingCategory,
  type PreviousSetDisplay,
} from '../../utils/training';
import { formatItalianDate, getTodayIsoDate } from '../../utils/calculations';
import {
  blockInvalidNumericKeyDown,
  clampNumericString,
  sanitizeDecimalInput,
  sanitizeIntegerInput,
} from '../../utils/numericInput';
import { ExercisePickerModal } from './ExercisePickerModal';
import { ExerciseThumbnail } from './ExerciseThumbnail';
import {
  RestTimerBar,
  type CircuitTimerConfig,
  type RestTimerState,
} from './RestTimerBar';
import { RunningMetricsEditor } from './RunningMetricsEditor';
import { LiveRunningModal } from './LiveRunningModal';
import { AutoResizeTextarea } from '../ui/AutoResizeTextarea';
import {
  buildRunningMetricChips,
  getRunningSourceLabel,
  normalizeRunningFields,
  parseDurationToSeconds,
  parseRunningXmlFile,
} from '../../utils/runningMetrics';

interface LiveSessionSubTabProps {
  role: AppRole;
  activeWorkout: ActiveWorkoutSession | null;
  routines: WorkoutRoutine[];
  sessions: WorkoutSessionRecord[];
  customExercises: ExerciseCatalogItem[];
  exerciseImages: ExerciseImageMap;
  restAlertMode: RestTimerAlertMode;
  onChangeRestAlertMode: (mode: RestTimerAlertMode) => void;
  onChangeActiveWorkout: (next: ActiveWorkoutSession | null) => void;
  onStartFreeWorkout: () => void;
  onGoToRoutines: () => void;
  onFinishWorkout: (params: {
    session: WorkoutSessionRecord;
    updateSourceRoutine: boolean;
    saveAsNewRoutineName?: string;
    scheduledWorkoutId?: string;
  }) => void;
  onAddCustomExercise: (item: ExerciseCatalogItem) => void;
  onDeleteCustomExercise: (id: string) => void;
  onSetExerciseImage: (
    exerciseName: string,
    dataUrl: string | undefined
  ) => { ok: boolean; error?: string };
}

function getSetBadgeStyle(type: SetType): string {
  switch (type) {
    case 'warmup':
      return 'bg-slate-100/90 dark:bg-[#1C1C1E] text-amber-600 dark:text-amber-400';
    case 'failure':
      return 'bg-[#DC2626]/10 dark:bg-[#EF4444]/15 text-red-700 dark:text-[#EF4444]';
    default:
      return 'bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-800 dark:text-[#FFFFFF]';
  }
}

export function LiveSessionSubTab({
  role,
  activeWorkout,
  routines,
  sessions,
  customExercises,
  exerciseImages,
  restAlertMode,
  onChangeRestAlertMode,
  onChangeActiveWorkout,
  onStartFreeWorkout,
  onGoToRoutines,
  onFinishWorkout,
  onAddCustomExercise,
  onDeleteCustomExercise,
  onSetExerciseImage,
}: LiveSessionSubTabProps) {
  const isClient = role === 'client';
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [expandedNotesIds, setExpandedNotesIds] = useState<Record<string, boolean>>({});
  const [tutEnabledIds, setTutEnabledIds] = useState<Record<string, boolean>>({});
  const [pickerOpen, setPickerOpen] = useState(false);
  const [restTimer, setRestTimer] = useState<RestTimerState | null>(null);
  const [circuitTimer, setCircuitTimer] = useState<CircuitTimerConfig | null>(null);
  const [circuitProgress, setCircuitProgress] = useState<{
    exerciseId: string;
    phase: 'work' | 'rest' | 'round_rest' | 'done';
    roundIndex: number;
    stationIndex: number;
  } | null>(null);
  const [finishModalOpen, setFinishModalOpen] = useState(false);
  const [updateRoutineChecked, setUpdateRoutineChecked] = useState(true);
  const [saveFreeAsRoutine, setSaveFreeAsRoutine] = useState(false);
  const [newRoutineName, setNewRoutineName] = useState('');
  const [discardModalOpen, setDiscardModalOpen] = useState(false);

  // Corsa Live GPS+BLE and GPX/TCX import state
  const [liveRunExerciseId, setLiveRunExerciseId] = useState<string | null>(null);
  const [runningFeedbackByExId, setRunningFeedbackByExId] = useState<
    Record<string, { kind: 'ok' | 'info' | 'error'; text: string }>
  >({});
  const gpxInputRef = useRef<HTMLInputElement>(null);
  const gpxTargetExIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!activeWorkout) {
      setElapsedSeconds(0);
      setRestTimer(null);
      setCircuitTimer(null);
      setCircuitProgress(null);
      return;
    }

    const startMs = new Date(activeWorkout.startedAt).getTime();
    const tick = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [activeWorkout?.id, activeWorkout?.startedAt]);

  const sourceRoutine = useMemo(() => {
    if (!activeWorkout?.sourceRoutineId) return undefined;
    return routines.find((r) => r.id === activeWorkout.sourceRoutineId);
  }, [activeWorkout?.sourceRoutineId, routines]);

  const liveSummary = useMemo(() => {
    if (!activeWorkout) return null;
    return calculateSessionSummary(activeWorkout.exercises, true);
  }, [activeWorkout]);

  const previousByExercise = useMemo(() => {
    if (!activeWorkout) return {} as Record<string, Array<PreviousSetDisplay | null>>;
    const map: Record<string, Array<PreviousSetDisplay | null>> = {};
    for (const ex of activeWorkout.exercises) {
      map[ex.id] = getPreviousExerciseSets(sessions, ex.name);
    }
    return map;
  }, [activeWorkout, sessions]);

  const sessionProgress = useMemo(() => {
    if (!activeWorkout) return { completed: 0, total: 0, percent: 0 };
    let completed = 0;
    let total = 0;
    for (const ex of activeWorkout.exercises) {
      for (const s of ex.sets) {
        total += 1;
        if (s.completed) completed += 1;
      }
    }
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { completed, total, percent };
  }, [activeWorkout]);

  const handleCircuitRoundCompleted = useCallback(
    (exerciseId: string, roundIndex: number) => {
      if (!activeWorkout) return;
      onChangeActiveWorkout({
        ...activeWorkout,
        exercises: activeWorkout.exercises.map((ex) => {
          if (ex.id !== exerciseId) return ex;
          return {
            ...ex,
            sets: ex.sets.map((s, idx) =>
              idx === roundIndex ? { ...s, completed: true } : s
            ),
          };
        }),
      });
    },
    [activeWorkout, onChangeActiveWorkout]
  );

  if (!activeWorkout) {
    return (
      <div className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none px-5 py-10 text-center max-w-lg mx-auto">
        <Dumbbell
          className="w-6 h-6 text-slate-600 dark:text-[#8E8E93] mx-auto mb-3"
          strokeWidth={1.75}
        />
        <h2 className="text-[15px] font-semibold text-slate-800 dark:text-[#FFFFFF]">
          Nessuna sessione attiva
        </h2>
        <p className="text-[12px] text-slate-600 dark:text-[#8E8E93] mt-1.5 max-w-xs mx-auto leading-relaxed">
          {isClient
            ? 'Avvia una scheda assegnata dalla sezione Schede per iniziare la sessione.'
            : 'Avvia una scheda dalla sezione Schede oppure inizia un allenamento libero.'}
        </p>
        <div className="mt-5 flex flex-col sm:flex-row items-center justify-center gap-2">
          {!isClient && (
            <button
              type="button"
              onClick={onStartFreeWorkout}
              className="w-full sm:w-auto h-10 px-4 rounded-[10px] bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#F97316] dark:hover:bg-[#EA580C] text-white font-semibold text-[13px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Zap className="w-4 h-4" strokeWidth={1.75} />
              <span>Avvia Allenamento Libero</span>
            </button>
          )}
          <button
            type="button"
            onClick={onGoToRoutines}
            className={`w-full sm:w-auto h-10 px-4 rounded-[10px] text-[13px] inline-flex items-center justify-center transition-colors cursor-pointer ${
              isClient
                ? 'bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#F97316] dark:hover:bg-[#EA580C] text-white font-semibold'
                : 'border border-slate-200/90 dark:border-[#222225] text-slate-800 dark:text-[#FFFFFF] hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E] font-medium'
            }`}
          >
            Vai alle Schede
          </button>
        </div>
      </div>
    );
  }

  const updateWorkout = (patch: Partial<ActiveWorkoutSession>) => {
    onChangeActiveWorkout({ ...activeWorkout, ...patch });
  };

  const updateExercise = (exId: string, patch: Partial<WorkoutExerciseLog>) => {
    updateWorkout({
      exercises: activeWorkout.exercises.map((ex) =>
        ex.id === exId ? { ...ex, ...patch } : ex
      ),
    });
  };

  const updateSet = (exId: string, setId: string, patch: Partial<WorkoutSetLog>) => {
    updateWorkout({
      exercises: activeWorkout.exercises.map((ex) =>
        ex.id === exId
          ? {
              ...ex,
              sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
            }
          : ex
      ),
    });
  };

  const handleToggleSetComplete = (ex: WorkoutExerciseLog, setItem: WorkoutSetLog) => {
    const nextCompleted = !setItem.completed;
    updateSet(ex.id, setItem.id, { completed: nextCompleted });

    const cat = normalizeTrainingCategory(ex.category);
    if (nextCompleted && (cat === 'forza' || cat === 'potenza') && ex.restSeconds > 0) {
      setCircuitTimer(null);
      setRestTimer({
        exerciseName: ex.name,
        totalSeconds: ex.restSeconds,
        endTimestamp: Date.now() + ex.restSeconds * 1000,
      });
    }
  };

  const handleStartCircuitTimer = (ex: WorkoutExerciseLog) => {
    const cfg = ex.circuitConfig ?? createDefaultCircuitConfig();
    const stations = cfg.stations.map((s) => s.trim()).filter(Boolean);
    setRestTimer(null);
    setCircuitTimer({
      exerciseId: ex.id,
      exerciseName: ex.name,
      rounds: Math.max(1, cfg.rounds || 1),
      workSeconds: Math.max(5, cfg.workSeconds || 30),
      restSeconds: Math.max(0, cfg.restSeconds || 0),
      roundRestSeconds: Math.max(0, cfg.roundRestSeconds || 0),
      stations: stations.length > 0 ? stations : [ex.name],
      startedAtNonce: Date.now(),
    });
  };

  const handleStartHoldTimer = (ex: WorkoutExerciseLog, holdSeconds: number) => {
    const safeSec = Math.max(5, holdSeconds);
    setCircuitTimer(null);
    setRestTimer({
      exerciseName: ex.name,
      totalSeconds: safeSec,
      endTimestamp: Date.now() + safeSec * 1000,
      label: 'Tenuta',
    });
  };

  const handleCycleSetType = (exId: string, setItem: WorkoutSetLog) => {
    if (isClient) return;
    updateSet(exId, setItem.id, { type: nextSetType(setItem.type) });
  };

  const handleAddSet = (exId: string) => {
    if (isClient) return;
    updateWorkout({
      exercises: activeWorkout.exercises.map((ex) => {
        if (ex.id !== exId) return ex;
        const lastSet = ex.sets[ex.sets.length - 1];
        const newSet = createEmptySetLog('working');
        if (lastSet?.weightKg) {
          newSet.weightKg = lastSet.weightKg;
        }
        return { ...ex, sets: [...ex.sets, newSet] };
      }),
    });
  };

  const handleDeleteSet = (exId: string, setId: string) => {
    if (isClient) return;
    updateWorkout({
      exercises: activeWorkout.exercises.map((ex) =>
        ex.id === exId
          ? { ...ex, sets: ex.sets.filter((s) => s.id !== setId) }
          : ex
      ),
    });
  };

  const handleAddExercise = (
    name: string,
    muscleGroup: MuscleGroup,
    category: TrainingCategory = 'forza'
  ) => {
    if (isClient) return;
    const cat = normalizeTrainingCategory(category);
    const circuitCfg = cat === 'circuit' ? createDefaultCircuitConfig() : undefined;
    const runningCfg = cat === 'corsa' ? createDefaultRunningConfig() : undefined;
    const mobilityCfg = cat === 'mobilita' ? createDefaultMobilityConfig() : undefined;

    const newEx: WorkoutExerciseLog = {
      id: `lex_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name,
      muscleGroup,
      category: cat,
      tut: '',
      restSeconds: cat === 'potenza' ? 180 : cat === 'forza' ? 120 : 0,
      notes: '',
      sets:
        cat === 'corsa'
          ? [createEmptySetLog('working')]
          : cat === 'circuit' && circuitCfg
          ? Array.from({ length: circuitCfg.rounds }, () => createEmptySetLog('working'))
          : [createEmptySetLog('working'), createEmptySetLog('working'), createEmptySetLog('working')],
      ...(cat === 'potenza' ? { isBodyweight: true, targetReps: '5' } : {}),
      ...(circuitCfg ? { circuitConfig: circuitCfg } : {}),
      ...(runningCfg ? { runningConfig: runningCfg } : {}),
      ...(mobilityCfg ? { mobilityConfig: mobilityCfg } : {}),
    };
    updateWorkout({
      exercises: [...activeWorkout.exercises, newEx],
    });
  };

  const handleRemoveExercise = (exId: string) => {
    if (isClient) return;
    updateWorkout({
      exercises: activeWorkout.exercises.filter((ex) => ex.id !== exId),
    });
  };

  const handleAdjustRest = (delta: number) => {
    setRestTimer((prev) => {
      if (!prev) return null;
      const now = Date.now();
      const nextEnd = Math.max(now, prev.endTimestamp + delta * 1000);
      const nextTotal = Math.max(prev.totalSeconds, Math.ceil((nextEnd - now) / 1000));
      return {
        ...prev,
        totalSeconds: nextTotal,
        endTimestamp: nextEnd,
      };
    });
  };

  const openFinishModal = () => {
    setUpdateRoutineChecked(true);
    setSaveFreeAsRoutine(false);
    setNewRoutineName(
      activeWorkout.name !== 'Allenamento Libero' ? activeWorkout.name : ''
    );
    setFinishModalOpen(true);
  };

  const requestDiscardSession = () => {
    setFinishModalOpen(false);
    setDiscardModalOpen(true);
  };

  const handleDiscardSession = () => {
    setRestTimer(null);
    setCircuitTimer(null);
    setCircuitProgress(null);
    setElapsedSeconds(0);
    setDiscardModalOpen(false);
    setFinishModalOpen(false);
    onChangeActiveWorkout(null);
  };

  const routineDiverged = hasSessionDivergedFromRoutine(activeWorkout, sourceRoutine);

  const finalizeSession = (updateSourceRoutine: boolean) => {
    const finishedAt = new Date().toISOString();
    const durationSeconds = Math.max(
      1,
      Math.floor((new Date(finishedAt).getTime() - new Date(activeWorkout.startedAt).getTime()) / 1000)
    );
    const sanitizedExercises: WorkoutExerciseLog[] = activeWorkout.exercises.map((ex) => ({
      ...ex,
      sets: ex.sets.map((s) => ({
        ...s,
        weightKg: clampNumericString(s.weightKg, 1000, true),
        reps: clampNumericString(s.reps, 1000, false),
        rpe: clampNumericString(s.rpe, 10, true),
        rir: clampNumericString(s.rir, 10, false),
      })),
    }));
    const summary = calculateSessionSummary(sanitizedExercises, true);

    const record: WorkoutSessionRecord = {
      id: `ws_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      date: activeWorkout.scheduledDate ?? getTodayIsoDate(),
      name: activeWorkout.name.trim() || 'Allenamento',
      sourceRoutineId: activeWorkout.sourceRoutineId,
      startedAt: activeWorkout.startedAt,
      finishedAt,
      durationSeconds,
      effortMetric: activeWorkout.effortMetric,
      exercises: sanitizedExercises,
      summary,
    };

    setRestTimer(null);
    setCircuitTimer(null);
    setCircuitProgress(null);
    setFinishModalOpen(false);
    onFinishWorkout({
      session: record,
      updateSourceRoutine,
      saveAsNewRoutineName:
        !activeWorkout.sourceRoutineId && saveFreeAsRoutine && newRoutineName.trim()
          ? newRoutineName.trim()
          : undefined,
      scheduledWorkoutId: activeWorkout.scheduledWorkoutId,
    });
  };

  const effortMetric: EffortMetric = activeWorkout.effortMetric ?? 'rpe';
  const hasAnyStrengthBlock = activeWorkout.exercises.some(
    (ex) => normalizeTrainingCategory(ex.category) === 'forza'
  );

  return (
    <div className={`space-y-3.5 ${restTimer || circuitTimer ? 'pb-28' : 'pb-4'}`}>
      {/* Top Live Session Header (Flat surface + 2px Burnt Orange progress bar) */}
      <div className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden">
        <div className="px-4 py-3.5 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              {isClient ? (
                <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-800 dark:text-[#FFFFFF] leading-snug break-words">
                  {activeWorkout.name}
                </h2>
              ) : (
                <input
                  type="text"
                  value={activeWorkout.name}
                  onChange={(e) => updateWorkout({ name: e.target.value })}
                  aria-label="Titolo sessione allenamento"
                  className="w-full bg-transparent text-lg sm:text-xl font-semibold tracking-tight text-slate-800 dark:text-[#FFFFFF] focus:outline-none focus:underline underline-offset-4"
                />
              )}
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-slate-600 dark:text-[#8E8E93] tabular-nums">
                <span className="inline-flex items-center gap-1 font-semibold text-orange-800 dark:text-[#F97316]">
                  <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
                  {formatDurationClock(elapsedSeconds)}
                </span>
                {activeWorkout.scheduledDate && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-slate-800 dark:text-[#FFFFFF] font-medium">
                      <Calendar className="w-3.5 h-3.5 text-orange-800 dark:text-[#F97316]" strokeWidth={1.75} />
                      {formatItalianDate(activeWorkout.scheduledDate)}
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{liveSummary?.totalWorkingSets ?? 0} serie all.</span>
                <span aria-hidden="true">·</span>
                <span>{(liveSummary?.totalTonnageKg ?? 0).toLocaleString('it-IT')} kg</span>
              </div>
            </div>

            <div className="text-right tabular-nums shrink-0">
              <div className="text-[13px] font-semibold text-slate-800 dark:text-[#FFFFFF]">
                {sessionProgress.completed}/{sessionProgress.total}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                {sessionProgress.percent}%
              </div>
            </div>
          </div>

          {/* 2px Progress Bar */}
          <div
            role="progressbar"
            aria-valuenow={sessionProgress.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Avanzamento serie completate"
            className="h-[2px] w-full bg-slate-200 dark:bg-[#222225] overflow-hidden"
          >
            <div
              className={`h-full transition-all duration-300 ease-out ${
                sessionProgress.percent === 100 && sessionProgress.total > 0
                  ? 'bg-[#10B981]'
                  : 'bg-[#EA580C] dark:bg-[#F97316]'
              }`}
              style={{ width: `${sessionProgress.percent}%` }}
            />
          </div>
        </div>

        {/* Effort Metric Switcher (RPE vs RIR, when Strength present) + Discard */}
        <div className="px-4 py-2.5 border-t border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-2">
          {hasAnyStrengthBlock ? (
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
                Sforzo
              </span>
              <div className="inline-grid grid-cols-2 gap-0.5 p-0.5 rounded-[8px] bg-slate-100/90 dark:bg-[#1C1C1E]">
                <button
                  type="button"
                  onClick={() => updateWorkout({ effortMetric: 'rpe' })}
                  className={`h-6 px-2.5 rounded-[6px] text-[11px] font-semibold transition-colors cursor-pointer ${
                    effortMetric === 'rpe'
                      ? 'bg-white dark:bg-[#2C2C2E] text-slate-800 dark:text-[#FFFFFF]'
                      : 'text-slate-600 dark:text-[#8E8E93]'
                  }`}
                >
                  RPE
                </button>
                <button
                  type="button"
                  onClick={() => updateWorkout({ effortMetric: 'rir' })}
                  className={`h-6 px-2.5 rounded-[6px] text-[11px] font-semibold transition-colors cursor-pointer ${
                    effortMetric === 'rir'
                      ? 'bg-white dark:bg-[#2C2C2E] text-slate-800 dark:text-[#FFFFFF]'
                      : 'text-slate-600 dark:text-[#8E8E93]'
                  }`}
                >
                  RIR
                </button>
              </div>
            </div>
          ) : (
            <span className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
              Sessione attiva
            </span>
          )}

          <button
            type="button"
            onClick={requestDiscardSession}
            className="text-[12px] font-medium text-slate-600 dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] transition-colors cursor-pointer"
          >
            Scarta
          </button>
        </div>
      </div>

      {/* Exercise Sections */}
      {activeWorkout.exercises.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-[#111113] border border-dashed border-slate-200/90 dark:border-[#222225] px-5 py-8 text-center space-y-3">
          <p className="text-[13px] text-slate-600 dark:text-[#8E8E93]">
            {isClient
              ? 'Questa scheda non contiene esercizi.'
              : 'Sessione vuota. Aggiungi il primo esercizio per iniziare.'}
          </p>
          {isClient ? (
            <button
              type="button"
              onClick={onGoToRoutines}
              className="h-10 px-4 rounded-[10px] border border-slate-200/90 dark:border-[#222225] text-slate-800 dark:text-[#FFFFFF] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              Vai alle Schede
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="h-10 px-4 rounded-[10px] bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#F97316] dark:hover:bg-[#EA580C] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={1.75} />
              <span>Aggiungi Esercizio</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3.5">
          {activeWorkout.exercises.map((ex) => {
            const cat = normalizeTrainingCategory(ex.category);
            const catMeta = getTrainingCategoryMeta(cat);
            const disciplineSummary = formatExerciseDisciplineSummary(ex);
            const notesOpen = !isClient && Boolean(expandedNotesIds[ex.id]);
            const tutOpen =
              cat === 'forza' &&
              !isClient &&
              (tutEnabledIds[ex.id] !== undefined
                ? tutEnabledIds[ex.id]
                : Boolean(ex.tut.trim()));
            const prevSets = previousByExercise[ex.id] ?? [];

            const circuitCfg = ex.circuitConfig ?? createDefaultCircuitConfig();
            const runningPrescription =
              cat === 'corsa' ? getRunningPrescriptionText(ex.runningConfig) : '';
            const mobilityCfg = ex.mobilityConfig ?? createDefaultMobilityConfig();
            const isCircuitTimerOnThis = circuitProgress?.exerciseId === ex.id;

            return (
              <section
                key={ex.id}
                className={`w-full min-w-0 rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none border-l-[3px] ${catMeta.borderLeftClass} overflow-hidden`}
              >
                {/* Exercise Header */}
                <div className="p-4 border-b border-slate-200/90 dark:border-[#222225] flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    {(cat === 'forza' || cat === 'potenza') && (
                      <ExerciseThumbnail
                        name={ex.name}
                        muscleGroup={ex.muscleGroup}
                        category={cat}
                        role={role}
                        exerciseImages={exerciseImages}
                        customExercises={customExercises}
                        onSetExerciseImage={!isClient ? onSetExerciseImage : undefined}
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-[15px] font-semibold tracking-tight text-slate-800 dark:text-[#FFFFFF] leading-snug break-words">
                          {ex.name}
                        </h3>
                        <span
                          className={`rounded-[6px] border px-1.5 py-0.5 text-[10px] font-semibold leading-none whitespace-nowrap shrink-0 ${catMeta.badgeClass}`}
                        >
                          {catMeta.shortLabel}
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-600 dark:text-[#8E8E93]">
                        {cat === 'forza' ? (
                          <>
                            <span>
                              {ex.muscleGroup === 'Core' ? 'Core / Addome' : ex.muscleGroup}
                            </span>
                            {isClient ? (
                              <>
                                <span className="inline-flex items-center gap-1 tabular-nums">
                                  <Clock className="w-3 h-3" strokeWidth={1.75} />
                                  <span>{ex.restSeconds}s</span>
                                </span>
                                {ex.tut.trim() && (
                                  <span className="tabular-nums font-medium text-orange-800 dark:text-[#F97316]">
                                    TUT {ex.tut.trim()}
                                  </span>
                                )}
                              </>
                            ) : (
                              <label className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" strokeWidth={1.75} />
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  autoComplete="off"
                                  value={ex.restSeconds === 0 ? '' : String(ex.restSeconds)}
                                  placeholder="0"
                                  onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                                  onChange={(e) => {
                                    const digits = sanitizeIntegerInput(e.target.value);
                                    updateExercise(ex.id, {
                                      restSeconds: digits === '' ? 0 : parseInt(digits, 10),
                                    });
                                  }}
                                  className="w-11 h-6 rounded-md bg-slate-100/90 dark:bg-[#1C1C1E] px-1.5 text-[11px] font-medium tabular-nums text-slate-800 dark:text-[#FFFFFF] focus:outline-none focus:ring-1 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
                                />
                                <span>s</span>
                              </label>
                            )}
                            {(ex.targetReps || ex.targetLoad || ex.targetRpe || ex.targetRir) && (
                              <span className="tabular-nums text-slate-800/80 dark:text-[#FFFFFF]/80 font-medium">
                                Target:{' '}
                                {[
                                  ex.targetReps ? `${ex.targetReps} rip` : null,
                                  ex.targetLoad ? `${ex.targetLoad} kg` : null,
                                  ex.targetEffortMetric === 'rir' && ex.targetRir
                                    ? `RIR ${ex.targetRir}`
                                    : ex.targetRpe
                                    ? `RPE ${ex.targetRpe}`
                                    : ex.targetRir
                                    ? `RIR ${ex.targetRir}`
                                    : null,
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            )}
                          </>
                        ) : cat === 'corsa' ? (
                          <span className="font-medium text-slate-600 dark:text-[#8E8E93]">
                            Prescrizione corsa / endurance
                          </span>
                        ) : (
                          <span className="tabular-nums font-medium text-slate-800/85 dark:text-[#FFFFFF]/85">
                            {disciplineSummary}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {!isClient && (
                    <div className="flex items-center gap-1 self-end sm:self-start shrink-0">
                      {cat === 'forza' && (
                        <button
                          type="button"
                          onClick={() =>
                            setTutEnabledIds((prev) => ({
                              ...prev,
                              [ex.id]: !tutOpen,
                            }))
                          }
                          aria-pressed={tutOpen}
                          aria-label={tutOpen ? 'Nascondi TUT' : 'Attiva campo TUT'}
                          title={tutOpen ? 'Disattiva / nascondi TUT' : 'Attiva TUT / Tempo'}
                          className={`h-8 px-2 rounded-lg text-[11px] font-semibold tabular-nums transition-colors cursor-pointer ${
                            tutOpen
                              ? 'bg-[#EA580C]/10 dark:bg-[#F97316]/15 text-orange-800 dark:text-[#F97316]'
                              : 'bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-[#FFFFFF]'
                          }`}
                        >
                          {tutOpen ? 'TUT' : '+ TUT'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedNotesIds((prev) => ({
                            ...prev,
                            [ex.id]: !prev[ex.id],
                          }))
                        }
                        aria-label="Mostra o modifica note tecniche"
                        title="Note tecniche"
                        className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                          notesOpen || ex.notes
                            ? 'text-orange-800 dark:text-[#F97316]'
                            : 'text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-[#FFFFFF]'
                        }`}
                      >
                        <StickyNote className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveExercise(ex.id)}
                        aria-label={`Rimuovi ${ex.name} dalla sessione`}
                        className="h-8 w-8 rounded-lg text-slate-600 dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  )}
                </div>

                {/* On-demand TUT / Tempo field (Operator Only, Forza Only) */}
                {tutOpen && (
                  <div className="px-3.5 sm:px-4 py-2 border-b border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-3">
                    <label
                      htmlFor={`live-tut-${ex.id}`}
                      className="text-[12px] font-medium text-slate-600 dark:text-[#8E8E93] whitespace-nowrap"
                    >
                      TUT / Tempo
                    </label>
                    <input
                      id={`live-tut-${ex.id}`}
                      type="text"
                      value={ex.tut}
                      onChange={(e) => updateExercise(ex.id, { tut: e.target.value })}
                      placeholder="es. 3-1-1-0"
                      className="w-28 h-8 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] px-2.5 text-[12px] tabular-nums text-slate-800 dark:text-[#FFFFFF] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none focus:ring-1 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
                    />
                  </div>
                )}

                {/* Technical Notes */}
                {(notesOpen || Boolean(ex.notes.trim())) && (
                  <div className="px-3.5 sm:px-4 py-2 border-b border-slate-200/90 dark:border-[#222225]">
                    {notesOpen ? (
                      <AutoResizeTextarea
                        minRows={2}
                        minHeightPx={56}
                        value={ex.notes}
                        onChange={(e) => updateExercise(ex.id, { notes: e.target.value })}
                        placeholder='Note tecniche (es. Fermo 1" al petto, gomiti a 45°)...'
                        className="bg-transparent text-[12px] leading-relaxed text-slate-800 dark:text-[#FFFFFF] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none"
                      />
                    ) : isClient ? (
                      <p className="text-[12px] text-slate-600 dark:text-[#8E8E93] leading-relaxed">
                        {ex.notes}
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedNotesIds((prev) => ({ ...prev, [ex.id]: true }))
                        }
                        className="w-full text-left text-[12px] text-slate-600 dark:text-[#8E8E93] leading-relaxed cursor-pointer"
                      >
                        {ex.notes}
                      </button>
                    )}
                  </div>
                )}

                {/* ========================================================= */}
                {/* ADAPTIVE BODY 1: CIRCUIT TRAINING / HIIT                  */}
                {/* ========================================================= */}
                {cat === 'circuit' && (
                  <div className="p-3.5 sm:p-4 space-y-3.5">
                    {/* Launch Integrated Circuit Interval Timer */}
                    <button
                      type="button"
                      onClick={() => handleStartCircuitTimer(ex)}
                      className="w-full h-11 rounded-[10px] bg-[#10B981] hover:bg-[#059669] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>
                        {isCircuitTimerOnThis
                          ? 'Riavvia Timer Circuito'
                          : `Avvia Timer Circuito (${circuitCfg.workSeconds}" ON / ${circuitCfg.restSeconds}" OFF)`}
                      </span>
                    </button>

                    {/* Numbered Stations */}
                    {circuitCfg.stations.filter((s) => s.trim()).length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
                          Stazioni del circuito
                        </div>
                        <ol className="divide-y divide-slate-200/80 dark:divide-[#222225]/70 rounded-lg border border-slate-200/90 dark:border-[#222225] overflow-hidden">
                          {circuitCfg.stations
                            .filter((s) => s.trim())
                            .map((station, sIdx) => {
                              const isActiveStation =
                                isCircuitTimerOnThis &&
                                circuitProgress?.phase === 'work' &&
                                circuitProgress.stationIndex === sIdx;
                              return (
                                <li
                                  key={sIdx}
                                  className={`px-3 py-2 flex items-center justify-between gap-2 text-[13px] transition-colors ${
                                    isActiveStation
                                      ? 'bg-[#10B981]/10 dark:bg-[#10B981]/15 font-semibold text-emerald-800 dark:text-[#34D399]'
                                      : 'text-slate-800 dark:text-[#FFFFFF]'
                                  }`}
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <span className="w-5 text-[11px] font-semibold tabular-nums text-slate-600 dark:text-[#8E8E93]">
                                      {sIdx + 1}.
                                    </span>
                                    <span className="truncate">{station}</span>
                                  </span>
                                  {isActiveStation && (
                                    <span className="text-[10px] font-bold uppercase tracking-wide shrink-0">
                                      In corso
                                    </span>
                                  )}
                                </li>
                              );
                            })}
                        </ol>
                      </div>
                    )}

                    {/* Round Completion Checkboxes */}
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
                        Giri completati ({ex.sets.filter((s) => s.completed).length}/{ex.sets.length})
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {ex.sets.map((roundSet, rIdx) => (
                          <button
                            key={roundSet.id}
                            type="button"
                            onClick={() => handleToggleSetComplete(ex, roundSet)}
                            aria-pressed={roundSet.completed}
                            className={`h-10 min-w-[72px] px-3 rounded-[10px] text-[12px] font-semibold tabular-nums inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                              roundSet.completed
                                ? 'bg-[#10B981] text-white'
                                : 'bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-800 dark:text-[#FFFFFF]'
                            }`}
                          >
                            {roundSet.completed && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                            <span>Giro {rIdx + 1}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* ========================================================= */}
                {/* ADAPTIVE BODY 2: CORSA / ENDURANCE (FULL CARDIO & GPS)    */}
                {/* ========================================================= */}
                {cat === 'corsa' && (() => {
                  const targetChips = buildRunningMetricChips(ex.runningConfig);
                  const currentLogMetrics = normalizeRunningFields(ex.runningLog);
                  const sourceLabel = getRunningSourceLabel(ex.runningLog?.source);
                  const feedback = runningFeedbackByExId[ex.id];

                  const applyRunningLogAndComplete = (
                    nextLog: RunningLog,
                    feedbackText?: string
                  ) => {
                    onChangeActiveWorkout({
                      ...activeWorkout,
                      exercises: activeWorkout.exercises.map((item) => {
                        if (item.id !== ex.id) return item;
                        const updatedSets =
                          item.sets.length > 0
                            ? item.sets.map((s, idx) =>
                                idx === 0 ? { ...s, completed: true } : s
                              )
                            : [{ ...createEmptySetLog('working'), completed: true }];
                        return {
                          ...item,
                          runningLog: nextLog,
                          sets: updatedSets,
                        };
                      }),
                    });
                    if (feedbackText) {
                      setRunningFeedbackByExId((prev) => ({
                        ...prev,
                        [ex.id]: { kind: 'ok', text: feedbackText },
                      }));
                    }
                  };

                  return (
                    <div className="w-full min-w-0 p-3.5 sm:p-4 space-y-3.5 overflow-x-hidden">
                      {/* Target / Prescription */}
                      {isClient ? (
                        <div className="w-full min-w-0 rounded-xl bg-[#F5F7FA] dark:bg-[#18181B] border border-slate-200/90 dark:border-[#222225] p-3.5 space-y-2">
                          <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-[#10B981]">
                            Target & Prescrizione seduta
                          </div>
                          {targetChips.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {targetChips.map((chip) => (
                                <span
                                  key={chip.label}
                                  className="inline-flex items-center gap-1 rounded-[6px] bg-white dark:bg-[#111113] border border-slate-200/80 dark:border-[#2C2C2E] px-2 py-0.5 text-[11px] tabular-nums text-slate-700 dark:text-[#E5E5EA]"
                                >
                                  <span className="text-slate-500 dark:text-[#8E8E93]">
                                    {chip.label}:
                                  </span>
                                  <strong className="font-semibold text-slate-900 dark:text-white">
                                    {chip.value}
                                  </strong>
                                </span>
                              ))}
                            </div>
                          )}
                          <p className="text-[13px] leading-relaxed text-slate-800 dark:text-[#FFFFFF] whitespace-pre-line break-words">
                            {runningPrescription ||
                              (targetChips.length === 0
                                ? 'Nessuna indicazione specifica inserita per questa seduta di corsa.'
                                : '')}
                          </p>
                        </div>
                      ) : (
                        <div className="w-full min-w-0 space-y-2">
                          {targetChips.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {targetChips.map((chip) => (
                                <span
                                  key={chip.label}
                                  className="inline-flex items-center gap-1 rounded-[6px] bg-[#F5F7FA] dark:bg-[#18181B] border border-slate-200/80 dark:border-[#2C2C2E] px-2 py-0.5 text-[11px] tabular-nums text-slate-700 dark:text-[#E5E5EA]"
                                >
                                  <span className="text-slate-500 dark:text-[#8E8E93]">
                                    Target {chip.label}:
                                  </span>
                                  <strong className="font-semibold text-slate-900 dark:text-white">
                                    {chip.value}
                                  </strong>
                                </span>
                              ))}
                            </div>
                          )}
                          <label
                            htmlFor={`live-run-rx-${ex.id}`}
                            className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]"
                          >
                            Prescrizione della seduta di corsa
                          </label>
                          <AutoResizeTextarea
                            id={`live-run-rx-${ex.id}`}
                            minRows={4}
                            minHeightPx={108}
                            value={ex.runningConfig?.prescription ?? runningPrescription}
                            onChange={(e) =>
                              updateExercise(ex.id, {
                                runningConfig: {
                                  ...(ex.runningConfig ?? createDefaultRunningConfig()),
                                  prescription: e.target.value,
                                },
                              })
                            }
                            placeholder={`Es. "Corsa continua in Z3, 60% HRmax" oppure "10' riscaldamento Z1 + 6x1000m in Z4"`}
                            className="block rounded-xl bg-[#F5F7FA] dark:bg-[#18181B] border border-slate-200/90 dark:border-[#222225] focus:border-[#059669] dark:focus:border-[#10B981] p-3 text-[13px] leading-relaxed text-slate-800 dark:text-[#FFFFFF] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/50 focus:outline-none transition-colors"
                          />
                        </div>
                      )}

                      {/* Corsa Live GPS + GPX/TCX Import Actions */}
                      <div className="w-full min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setLiveRunExerciseId(ex.id)}
                          className="w-full min-w-0 h-10 px-3 rounded-[10px] bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#059669] text-white dark:text-[#000000] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Navigation strokeWidth={2} className="w-3.5 h-3.5 shrink-0" />
                          <span>Avvia Corsa Live</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            gpxTargetExIdRef.current = ex.id;
                            gpxInputRef.current?.click();
                          }}
                          className="w-full min-w-0 h-10 px-3 rounded-[10px] bg-[#F5F7FA] hover:bg-slate-200/80 dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] border border-slate-200/90 dark:border-[#2C2C2E] text-slate-800 dark:text-white text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <FileUp strokeWidth={1.9} className="w-3.5 h-3.5 shrink-0 text-emerald-700 dark:text-[#10B981]" />
                          <span>Importa .GPX / .TCX</span>
                        </button>
                      </div>

                      {feedback && (
                        <div
                          role={feedback.kind === 'error' ? 'alert' : 'status'}
                          className={`w-full min-w-0 rounded-[10px] border px-3 py-2 text-[12px] flex items-start gap-2 leading-snug ${
                            feedback.kind === 'ok'
                              ? 'bg-emerald-50/80 dark:bg-[#10B981]/10 border-emerald-200/90 dark:border-[#10B981]/30 text-emerald-800 dark:text-[#10B981]'
                              : feedback.kind === 'error'
                              ? 'bg-red-50/80 dark:bg-[#EF4444]/10 border-red-200/90 dark:border-[#EF4444]/30 text-red-700 dark:text-[#EF4444]'
                              : 'bg-blue-50/70 dark:bg-[#3B82F6]/10 border-blue-200/90 dark:border-[#3B82F6]/30 text-slate-700 dark:text-[#D4D4D8]'
                          }`}
                        >
                          <Info strokeWidth={1.8} className="w-4 h-4 shrink-0 mt-0.5" />
                          <span className="min-w-0 break-words">{feedback.text}</span>
                        </div>
                      )}

                      {/* Structured Running Log Metrics (Manual / Post-GPS / Post-Import) */}
                      <div className="w-full min-w-0 pt-2 border-t border-slate-200/80 dark:border-[#222225] space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-slate-700 dark:text-[#D4D4D8]">
                            Dati Corsa rilevati o manuali (es. tapis roulant / outdoor)
                          </span>
                          {sourceLabel && (
                            <span className="inline-flex items-center gap-1 rounded-[6px] bg-emerald-50 dark:bg-[#10B981]/15 border border-emerald-200/90 dark:border-[#10B981]/30 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:text-[#10B981]">
                              {sourceLabel}
                              {ex.runningLog?.sourceActivityName
                                ? ` · ${ex.runningLog.sourceActivityName}`
                                : ''}
                            </span>
                          )}
                        </div>

                        <RunningMetricsEditor
                          mode="log"
                          value={currentLogMetrics}
                          onChange={(nextMetrics) => {
                            const durSec = parseDurationToSeconds(nextMetrics.durationText);
                            updateExercise(ex.id, {
                              runningLog: {
                                ...(ex.runningLog ?? {}),
                                distanceKm: nextMetrics.distanceKm,
                                durationText: nextMetrics.durationText,
                                durationSeconds: durSec ?? undefined,
                                paceMinPerKm: nextMetrics.paceMinPerKm,
                                avgSpeedKmh: nextMetrics.avgSpeedKmh,
                                avgHrBpm: nextMetrics.avgHrBpm,
                                maxHrBpm: nextMetrics.maxHrBpm,
                                elevationGainM: nextMetrics.elevationGainM,
                                rpe: nextMetrics.rpe,
                                source: ex.runningLog?.source ?? 'manual',
                              },
                            });
                          }}
                        />
                      </div>

                      {ex.sets[0] && (
                        <button
                          type="button"
                          onClick={() => handleToggleSetComplete(ex, ex.sets[0])}
                          aria-pressed={ex.sets[0].completed}
                          className={`w-full h-11 rounded-[10px] text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                            ex.sets[0].completed
                              ? 'bg-[#10B981] text-white'
                              : 'bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-800 dark:text-[#FFFFFF] hover:bg-slate-200/80 dark:hover:bg-[#2C2C2E]'
                          }`}
                        >
                          <Check className="w-4 h-4" strokeWidth={2.25} />
                          <span>
                            {ex.sets[0].completed
                              ? 'Corsa completata'
                              : 'Segna sessione corsa completata'}
                          </span>
                        </button>
                      )}

                      {/* Bind modal handlers cleanly via outer modals below */}
                      {liveRunExerciseId === ex.id && (
                        <LiveRunningModal
                          open
                          sessionTitle={ex.name}
                          targetSummary={
                            targetChips.length > 0
                              ? targetChips.map((c) => `${c.value}`).join(' · ')
                              : runningPrescription || undefined
                          }
                          onClose={() => setLiveRunExerciseId(null)}
                          onSaveRun={(runLog) => {
                            applyRunningLogAndComplete(
                              runLog,
                              'Corsa Live salvata con successo nei parametri della seduta.'
                            );
                            setLiveRunExerciseId(null);
                          }}
                        />
                      )}
                    </div>
                  );
                })()}

                {/* ========================================================= */}
                {/* ADAPTIVE BODY 3: POTENZA / PLIOMETRIA                     */}
                {/* ========================================================= */}
                {cat === 'potenza' && (
                  <div className="px-2.5 sm:px-4 py-2">
                    <div
                      className={`grid gap-2 pb-1.5 text-[10px] sm:text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] text-center items-center border-b border-slate-200/90 dark:border-[#222225] ${
                        ex.isBodyweight
                          ? 'grid-cols-[40px_1fr_76px_44px]'
                          : 'grid-cols-[40px_1fr_76px_76px_44px]'
                      }`}
                    >
                      <span>Set</span>
                      <span className="text-left">Modalità</span>
                      {!ex.isBodyweight && <span>Kg</span>}
                      <span>Rip. espl.</span>
                      <span>OK</span>
                    </div>

                    <div className="divide-y divide-slate-200/80 dark:divide-[#222225]/70">
                      {ex.sets.map((setItem, sIdx) => (
                        <div
                          key={setItem.id}
                          className={`grid gap-2 items-center py-1.5 ${
                            ex.isBodyweight
                              ? 'grid-cols-[40px_1fr_76px_44px]'
                              : 'grid-cols-[40px_1fr_76px_76px_44px]'
                          }`}
                        >
                          <div className="h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] text-[12px] font-semibold tabular-nums text-slate-800 dark:text-white flex items-center justify-center">
                            {sIdx + 1}
                          </div>

                          <div className="text-[12px] text-slate-600 dark:text-[#8E8E93] truncate">
                            {ex.isBodyweight
                              ? 'Corpo libero'
                              : ex.targetLoad
                              ? `Target ${ex.targetLoad} kg`
                              : 'Esplosivo'}
                          </div>

                          {!ex.isBodyweight && (
                            <input
                              type="text"
                              inputMode="decimal"
                              autoComplete="off"
                              aria-label="Carico in kg"
                              value={setItem.weightKg}
                              onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                              onChange={(e) =>
                                updateSet(ex.id, setItem.id, {
                                  weightKg: sanitizeDecimalInput(
                                    e.target.value,
                                    500,
                                    setItem.weightKg
                                  ),
                                })
                              }
                              placeholder={ex.targetLoad || '0'}
                              className="h-9 w-full rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#A855F7] px-1.5 text-center text-[13px] font-semibold tabular-nums text-slate-800 dark:text-[#FFFFFF] focus:outline-none"
                            />
                          )}

                          <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="off"
                            aria-label="Ripetizioni esplosive"
                            value={setItem.reps}
                            onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                            onChange={(e) =>
                              updateSet(ex.id, setItem.id, {
                                reps: sanitizeIntegerInput(
                                  e.target.value,
                                  200,
                                  setItem.reps
                                ),
                              })
                            }
                            placeholder={ex.targetReps || '5'}
                            className="h-9 w-full rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#A855F7] px-1.5 text-center text-[13px] font-semibold tabular-nums text-slate-800 dark:text-[#FFFFFF] focus:outline-none"
                          />

                          <button
                            type="button"
                            onClick={() => handleToggleSetComplete(ex, setItem)}
                            aria-label={
                              setItem.completed ? 'Annulla serie' : 'Completa serie'
                            }
                            aria-pressed={setItem.completed}
                            className={`h-9 w-full rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                              setItem.completed
                                ? 'bg-[#10B981] text-white'
                                : 'bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-600 dark:text-[#8E8E93] hover:text-[#10B981]'
                            }`}
                          >
                            <Check className="w-4 h-4" strokeWidth={2.25} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* ========================================================= */}
                {/* ADAPTIVE BODY 4: MOBILITA & CORE                          */}
                {/* ========================================================= */}
                {cat === 'mobilita' && (
                  <div className="p-3.5 sm:p-4 space-y-3">
                    {mobilityCfg.mode === 'duration' && Number(mobilityCfg.holdSeconds) > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          handleStartHoldTimer(ex, Number(mobilityCfg.holdSeconds) || 45)
                        }
                        className="w-full h-10 rounded-[10px] bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#059669] text-white dark:text-[#000000] text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <Timer className="w-4 h-4" strokeWidth={2} />
                        <span>Avvia Timer Tenuta ({mobilityCfg.holdSeconds}")</span>
                      </button>
                    )}

                    <div className="flex flex-wrap gap-2">
                      {ex.sets.map((setItem, sIdx) => (
                        <button
                          key={setItem.id}
                          type="button"
                          onClick={() => handleToggleSetComplete(ex, setItem)}
                          aria-pressed={setItem.completed}
                          className={`h-10 min-w-[82px] px-3 rounded-[10px] text-[12px] font-semibold tabular-nums inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                            setItem.completed
                              ? 'bg-[#10B981] text-white'
                              : 'bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-800 dark:text-[#FFFFFF]'
                          }`}
                        >
                          {setItem.completed && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                          <span>
                            Serie {sIdx + 1}
                            {mobilityCfg.mode === 'duration' && mobilityCfg.holdSeconds
                              ? ` · ${mobilityCfg.holdSeconds}"`
                              : mobilityCfg.mode === 'reps' && mobilityCfg.reps
                              ? ` · ${mobilityCfg.reps}`
                              : ''}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* ========================================================= */}
                {/* ADAPTIVE BODY 5: FORZA / SOLLEVAMENTO PESI (DEFAULT)      */}
                {/* ========================================================= */}
                {cat === 'forza' && (
                  <>
                    {/* Flat Compact Single-Row Sets Table */}
                    <div className="px-2.5 sm:px-4 py-2">
                      <div
                        className={`grid gap-1.5 pb-1.5 text-[10px] sm:text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] text-center items-center border-b border-slate-200/90 dark:border-[#222225] ${
                          isClient
                            ? 'grid-cols-[32px_minmax(54px,1fr)_56px_48px_46px_38px] sm:grid-cols-[40px_1fr_80px_70px_64px_42px]'
                            : 'grid-cols-[32px_minmax(54px,1fr)_56px_48px_46px_38px_22px] sm:grid-cols-[40px_1fr_80px_70px_64px_42px_28px]'
                        }`}
                      >
                        <span>Set</span>
                        <span className="text-left">
                          <span className="sm:hidden">Rif.</span>
                          <span className="hidden sm:inline">Target / Prec.</span>
                        </span>
                        <span>Kg</span>
                        <span>Rip</span>
                        <span>{effortMetric === 'rpe' ? 'RPE' : 'RIR'}</span>
                        <span>OK</span>
                        {!isClient && <span className="sr-only">Rimuovi</span>}
                      </div>

                      <div className="divide-y divide-slate-200/80 dark:divide-[#222225]/70">
                        {ex.sets.map((setItem, sIdx) => {
                          const badgeLabel = getSetBadgeLabel(ex.sets, sIdx);
                          const prevInfo = prevSets[sIdx] ?? null;
                          const setTargetText = formatSetTargetSummary(setItem);

                          return (
                            <div
                              key={setItem.id}
                              className={`grid gap-1.5 items-center py-1.5 ${
                                isClient
                                  ? 'grid-cols-[32px_minmax(54px,1fr)_56px_48px_46px_38px] sm:grid-cols-[40px_1fr_80px_70px_64px_42px]'
                                  : 'grid-cols-[32px_minmax(54px,1fr)_56px_48px_46px_38px_22px] sm:grid-cols-[40px_1fr_80px_70px_64px_42px_28px]'
                              }`}
                            >
                              {isClient ? (
                                <div
                                  className={`h-9 w-full rounded-lg text-[12px] font-semibold tabular-nums flex items-center justify-center ${getSetBadgeStyle(
                                    setItem.type
                                  )}`}
                                >
                                  {badgeLabel}
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleCycleSetType(ex.id, setItem)}
                                  title="Tocca per cambiare tipo: Riscaldamento (W) · Allenante (1,2,3) · Cedimento (F)"
                                  className={`h-9 w-full rounded-lg text-[12px] font-semibold tabular-nums flex items-center justify-center transition-colors cursor-pointer ${getSetBadgeStyle(
                                    setItem.type
                                  )}`}
                                >
                                  {badgeLabel}
                                </button>
                              )}

                              {/* Assigned Set Target & Previous Session Reference */}
                              <div className="min-w-0 tabular-nums leading-tight space-y-0.5">
                                {setTargetText && (
                                  <div
                                    title={`Target serie ${badgeLabel}: ${setTargetText}`}
                                    className={`text-[10.5px] sm:text-[11px] font-semibold truncate ${
                                      setItem.type === 'warmup'
                                        ? 'text-amber-600 dark:text-amber-400'
                                        : setItem.type === 'failure'
                                        ? 'text-red-700 dark:text-[#EF4444]'
                                        : 'text-slate-800 dark:text-[#FFFFFF]'
                                    }`}
                                  >
                                    {setTargetText}
                                  </div>
                                )}
                                {prevInfo ? (
                                  <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-1.5 min-w-0">
                                    <span className="text-[10px] sm:text-[11px] text-slate-600 dark:text-[#8E8E93] truncate">
                                      {setTargetText ? `Prec: ${prevInfo.loadReps}` : prevInfo.loadReps}
                                    </span>
                                    {!setTargetText && prevInfo.effort && (
                                      <span className="text-[10px] text-slate-500/80 dark:text-[#8E8E93]/80 truncate">
                                        {prevInfo.effort}
                                      </span>
                                    )}
                                  </div>
                                ) : !setTargetText ? (
                                  <span className="text-[11px] text-slate-500/60 dark:text-[#8E8E93]/50">
                                    —
                                  </span>
                                ) : null}
                              </div>

                              {/* Weight (Kg) */}
                              <input
                                type="text"
                                inputMode="decimal"
                                autoComplete="off"
                                aria-label="Carico in kg"
                                value={setItem.weightKg}
                                onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                                onChange={(e) =>
                                  updateSet(ex.id, setItem.id, {
                                    weightKg: sanitizeDecimalInput(
                                      e.target.value,
                                      1000,
                                      setItem.weightKg
                                    ),
                                  })
                                }
                                placeholder={
                                  setItem.targetLoad || prevInfo?.weightKg || ex.targetLoad || '0'
                                }
                                className="h-9 w-full rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] focus:bg-white dark:focus:bg-slate-800 px-1 text-center text-[13px] sm:text-[14px] font-semibold tabular-nums text-slate-800 dark:text-[#FFFFFF] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/50 placeholder:font-normal focus:outline-none transition-colors"
                              />

                              {/* Reps */}
                              <input
                                type="text"
                                inputMode="numeric"
                                autoComplete="off"
                                aria-label="Ripetizioni"
                                value={setItem.reps}
                                onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                                onChange={(e) =>
                                  updateSet(ex.id, setItem.id, {
                                    reps: sanitizeIntegerInput(
                                      e.target.value,
                                      1000,
                                      setItem.reps
                                    ),
                                  })
                                }
                                placeholder={
                                  setItem.targetReps || prevInfo?.reps || ex.targetReps || '0'
                                }
                                className="h-9 w-full rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] focus:bg-white dark:focus:bg-slate-800 px-1 text-center text-[13px] sm:text-[14px] font-semibold tabular-nums text-slate-800 dark:text-[#FFFFFF] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/50 placeholder:font-normal focus:outline-none transition-colors"
                              />

                              {/* RPE / RIR */}
                              {effortMetric === 'rpe' ? (
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  autoComplete="off"
                                  aria-label="RPE"
                                  value={setItem.rpe}
                                  onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                                  onChange={(e) =>
                                    updateSet(ex.id, setItem.id, {
                                      rpe: sanitizeDecimalInput(
                                        e.target.value,
                                        10,
                                        setItem.rpe
                                      ),
                                    })
                                  }
                                  placeholder={
                                    setItem.targetRpe || prevInfo?.rpe || ex.targetRpe || '0'
                                  }
                                  className="h-9 w-full rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] focus:bg-white dark:focus:bg-slate-800 px-0.5 text-center text-[13px] sm:text-[14px] font-semibold tabular-nums text-slate-800 dark:text-[#FFFFFF] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/50 placeholder:font-normal focus:outline-none transition-colors"
                                />
                              ) : (
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  autoComplete="off"
                                  aria-label="RIR"
                                  value={setItem.rir}
                                  onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                                  onChange={(e) =>
                                    updateSet(ex.id, setItem.id, {
                                      rir: sanitizeIntegerInput(
                                        e.target.value,
                                        10,
                                        setItem.rir
                                      ),
                                    })
                                  }
                                  placeholder={
                                    setItem.targetRir || prevInfo?.rir || ex.targetRir || '0'
                                  }
                                  className="h-9 w-full rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] focus:bg-white dark:focus:bg-slate-800 px-0.5 text-center text-[13px] sm:text-[14px] font-semibold tabular-nums text-slate-800 dark:text-[#FFFFFF] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/50 placeholder:font-normal focus:outline-none transition-colors"
                                />
                              )}

                              {/* Complete Checkmark */}
                              <button
                                type="button"
                                onClick={() => handleToggleSetComplete(ex, setItem)}
                                aria-label={
                                  setItem.completed
                                    ? 'Annulla completamento serie'
                                    : 'Completa serie'
                                }
                                aria-pressed={setItem.completed}
                                className={`h-9 w-full rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                                  setItem.completed
                                    ? 'bg-[#10B981] text-white animate-set-pop'
                                    : 'bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-600 dark:text-[#8E8E93] hover:text-[#10B981]'
                                }`}
                              >
                                <Check className="w-4 h-4" strokeWidth={2.25} />
                              </button>

                              {/* Remove Set (Operator Only) */}
                              {!isClient && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSet(ex.id, setItem.id)}
                                  aria-label="Elimina serie"
                                  className="h-8 w-full rounded-md text-slate-600 dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Add Set Button (Operator Only) */}
                    {!isClient && (
                      <button
                        type="button"
                        onClick={() => handleAddSet(ex.id)}
                        className="w-full h-9 border-t border-slate-200/90 dark:border-[#222225] text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-[#FFFFFF] hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E]/60 text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>Aggiungi serie</span>
                      </button>
                    )}
                  </>
                )}
              </section>
            );
          })}

          {/* Add Exercise Button (Operator Only) */}
          {!isClient && (
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="w-full h-11 rounded-xl border border-dashed border-slate-200/90 dark:border-[#222225] hover:border-[#EA580C] dark:hover:border-[#F97316] text-[13px] font-medium text-slate-800 dark:text-[#FFFFFF] bg-white dark:bg-[#111113] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={1.75} />
              <span>Aggiungi Esercizio</span>
            </button>
          )}
        </div>
      )}

      {/* Bottom Finish & Save Section */}
      <div className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 text-[12px] text-slate-600 dark:text-[#8E8E93] tabular-nums">
          <span>Fine seduta</span>
          <span>
            {liveSummary?.totalWorkingSets ?? 0} serie ·{' '}
            {(liveSummary?.totalTonnageKg ?? 0).toLocaleString('it-IT')} kg
          </span>
        </div>
        <button
          type="button"
          onClick={openFinishModal}
          className="w-full h-11 px-4 rounded-[10px] bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#F97316] dark:hover:bg-[#EA580C] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Flag className="w-4 h-4" strokeWidth={1.75} />
          <span>Termina e Salva Allenamento</span>
        </button>
      </div>

      {/* Automatic Rest Timer & Integrated Circuit Interval Timer Sticky Bar */}
      <RestTimerBar
        timer={restTimer}
        circuitTimer={circuitTimer}
        alertMode={restAlertMode}
        onChangeAlertMode={onChangeRestAlertMode}
        onAdjustSeconds={handleAdjustRest}
        onSkip={() => setRestTimer(null)}
        onCloseCircuit={() => {
          setCircuitTimer(null);
          setCircuitProgress(null);
        }}
        onCircuitRoundCompleted={handleCircuitRoundCompleted}
        onCircuitProgressChange={setCircuitProgress}
      />

      {/* Exercise Picker Modal (Operator Only) */}
      {!isClient && (
        <ExercisePickerModal
          open={pickerOpen}
          role={role}
          customExercises={customExercises}
          exerciseImages={exerciseImages}
          onClose={() => setPickerOpen(false)}
          onSelectExercise={handleAddExercise}
          onAddCustomExercise={onAddCustomExercise}
          onDeleteCustomExercise={onDeleteCustomExercise}
          onSetExerciseImage={onSetExerciseImage}
        />
      )}

      {/* Finish & Save Confirmation Modal */}
      {finishModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="finish-workout-title"
        >
          <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-xl bg-white dark:bg-[#111113] border-t sm:border border-slate-200/90 dark:border-[#222225] p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2
                  id="finish-workout-title"
                  className="text-lg font-semibold tracking-tight text-slate-800 dark:text-[#FFFFFF] leading-snug break-words"
                >
                  Termina e Salva Sessione
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-[#8E8E93] leading-relaxed mt-1 break-words">
                  {activeWorkout.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFinishModalOpen(false)}
                aria-label="Chiudi finestra salvataggio"
                className="h-8 w-8 -mr-1 -mt-0.5 rounded-lg text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-[#FFFFFF] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            {/* Unified 3-column summary row */}
            <div className="grid grid-cols-3 divide-x divide-slate-200/80 dark:divide-[#222225] rounded-xl border border-slate-200/90 dark:border-[#222225] text-center">
              <div className="py-2.5 px-2">
                <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">Durata</div>
                <div className="mt-0.5 text-[14px] font-semibold tabular-nums text-slate-800 dark:text-[#FFFFFF]">
                  {formatDurationClock(elapsedSeconds)}
                </div>
              </div>
              <div className="py-2.5 px-2">
                <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">Serie all.</div>
                <div className="mt-0.5 text-[14px] font-semibold tabular-nums text-slate-800 dark:text-[#FFFFFF]">
                  {liveSummary?.totalWorkingSets ?? 0}
                </div>
              </div>
              <div className="py-2.5 px-2">
                <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">Tonnellaggio</div>
                <div className="mt-0.5 text-[14px] font-semibold tabular-nums text-slate-800 dark:text-[#FFFFFF]">
                  {(liveSummary?.totalTonnageKg ?? 0).toLocaleString('it-IT')} kg
                </div>
              </div>
            </div>

            {/* Routine Update Option (Operator Only) */}
            {!isClient && routineDiverged && sourceRoutine && (
              <label className="flex items-start gap-2.5 rounded-xl border border-slate-200/90 dark:border-[#222225] p-3 text-[12px] text-slate-800 dark:text-[#FFFFFF] cursor-pointer">
                <input
                  type="checkbox"
                  checked={updateRoutineChecked}
                  onChange={(e) => setUpdateRoutineChecked(e.target.checked)}
                  className="w-4 h-4 mt-0.5 accent-[#EA580C] dark:accent-[#F97316] shrink-0"
                />
                <span>
                  Aggiorna anche la scheda base “{sourceRoutine.name}” con le modifiche di questa
                  sessione
                </span>
              </label>
            )}

            {/* Free Workout: optional Save as New Routine (Operator Only) */}
            {!isClient && !activeWorkout.sourceRoutineId && activeWorkout.exercises.length > 0 && (
              <div className="rounded-xl border border-slate-200/90 dark:border-[#222225] p-3 space-y-2.5">
                <label className="flex items-center gap-2.5 text-[12px] font-medium text-slate-800 dark:text-[#FFFFFF] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveFreeAsRoutine}
                    onChange={(e) => setSaveFreeAsRoutine(e.target.checked)}
                    className="w-4 h-4 accent-[#EA580C] dark:accent-[#F97316]"
                  />
                  <span>Salva questo allenamento anche come nuova Scheda</span>
                </label>
                {saveFreeAsRoutine && (
                  <input
                    type="text"
                    value={newRoutineName}
                    onChange={(e) => setNewRoutineName(e.target.value)}
                    placeholder="Nome nuova scheda (es. Full Body A)"
                    className="w-full h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] px-3 text-[13px] text-slate-800 dark:text-[#FFFFFF] focus:outline-none focus:ring-1 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
                  />
                )}
              </div>
            )}

            {/* 3 Clear Options: Save / Discard / Cancel */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  finalizeSession(
                    !isClient && Boolean(routineDiverged && sourceRoutine && updateRoutineChecked)
                  )
                }
                className="w-full h-11 rounded-[10px] bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#F97316] dark:hover:bg-[#EA580C] text-white text-[14px] font-semibold transition-colors cursor-pointer"
              >
                Salva Allenamento
              </button>

              <button
                type="button"
                onClick={requestDiscardSession}
                className="w-full h-11 rounded-[10px] bg-[#DC2626] hover:bg-[#B91C1C] dark:bg-[#EF4444] dark:hover:bg-[#DC2626] text-white text-[14px] font-semibold transition-colors cursor-pointer"
              >
                Scarta Allenamento
              </button>

              <button
                type="button"
                onClick={() => setFinishModalOpen(false)}
                className="w-full h-11 rounded-[10px] bg-slate-100/90 hover:bg-slate-200/80 dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] text-slate-800 dark:text-[#FFFFFF] text-[14px] font-medium transition-colors cursor-pointer"
              >
                Annulla / Continua
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Discard Workout Confirmation Pop-up */}
      {discardModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="discard-workout-title"
          aria-describedby="discard-workout-desc"
        >
          <div className="w-full max-w-sm rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none p-5 space-y-4">
            <div className="space-y-1.5">
              <h2
                id="discard-workout-title"
                className="text-lg font-semibold tracking-tight text-slate-800 dark:text-[#FFFFFF] leading-snug"
              >
                Scarta Allenamento
              </h2>
              <p
                id="discard-workout-desc"
                className="text-[13px] text-slate-600 dark:text-[#8E8E93] leading-relaxed"
              >
                Sei sicuro di voler scartare questo allenamento? Tutti i dati inseriti in questa
                sessione andranno persi.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setDiscardModalOpen(false)}
                className="h-10 rounded-[10px] bg-slate-100/90 hover:bg-slate-200/80 dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] text-slate-800 dark:text-[#FFFFFF] text-[13px] font-medium transition-colors cursor-pointer"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={handleDiscardSession}
                className="h-10 rounded-[10px] bg-[#DC2626] hover:bg-[#B91C1C] dark:bg-[#EF4444] dark:hover:bg-[#DC2626] text-white text-[13px] font-semibold transition-colors cursor-pointer"
              >
                Sì, scarta
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Hidden .GPX / .TCX File Picker for Corsa sessions */}
      <input
        ref={gpxInputRef}
        type="file"
        accept=".gpx,.tcx,.xml,application/gpx+xml,application/xml,text/xml"
        aria-label="Importa file GPX o TCX"
        className="sr-only"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          const targetExId = gpxTargetExIdRef.current;
          e.target.value = '';
          if (!file || !targetExId || !activeWorkout) return;

          if (file.size > 15 * 1024 * 1024) {
            setRunningFeedbackByExId((prev) => ({
              ...prev,
              [targetExId]: {
                kind: 'error',
                text: 'Il file selezionato supera i 15 MB massimi supportati.',
              },
            }));
            return;
          }

          try {
            const text = await file.text();
            const parsed = parseRunningXmlFile(text, file.name);
            const nextLog: RunningLog = {
              distanceKm: parsed.distanceKm,
              durationSeconds: parsed.durationSeconds,
              durationText: parsed.durationText,
              paceMinPerKm: parsed.paceMinPerKm,
              avgSpeedKmh: parsed.avgSpeedKmh,
              elevationGainM: parsed.elevationGainM,
              avgHrBpm: parsed.avgHrBpm,
              maxHrBpm: parsed.maxHrBpm,
              source: parsed.source,
              ...(parsed.activityName ? { sourceActivityName: parsed.activityName } : {}),
            };

            onChangeActiveWorkout({
              ...activeWorkout,
              exercises: activeWorkout.exercises.map((item) => {
                if (item.id !== targetExId) return item;
                const updatedSets =
                  item.sets.length > 0
                    ? item.sets.map((s, idx) =>
                        idx === 0 ? { ...s, completed: true } : s
                      )
                    : [{ ...createEmptySetLog('working'), completed: true }];
                return {
                  ...item,
                  runningLog: nextLog,
                  sets: updatedSets,
                };
              }),
            });

            setRunningFeedbackByExId((prev) => ({
              ...prev,
              [targetExId]: {
                kind: 'ok',
                text: `File .${parsed.source.toUpperCase()} importato (${parsed.distanceKm || '0'} km${
                  parsed.durationText ? ` · ${parsed.durationText}` : ''
                }${parsed.avgHrBpm ? ` · FC media ${parsed.avgHrBpm} bpm` : ''}).`,
              },
            }));
          } catch (err) {
            setRunningFeedbackByExId((prev) => ({
              ...prev,
              [targetExId]: {
                kind: 'error',
                text:
                  err instanceof Error
                    ? err.message
                    : 'Errore durante la lettura del file .GPX / .TCX.',
              },
            }));
          }
        }}
      />
    </div>
  );
}
