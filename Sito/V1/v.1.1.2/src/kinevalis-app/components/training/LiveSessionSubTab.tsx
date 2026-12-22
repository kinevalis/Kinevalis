import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Dumbbell,
  Flag,
  Plus,
  StickyNote,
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
  SetType,
  WorkoutExerciseLog,
  WorkoutRoutine,
  WorkoutSessionRecord,
  WorkoutSetLog,
} from '../../types/training';
import {
  calculateSessionSummary,
  createEmptySetLog,
  formatDurationClock,
  getPreviousExerciseSets,
  getSetBadgeLabel,
  hasSessionDivergedFromRoutine,
  nextSetType,
  type PreviousSetDisplay,
} from '../../utils/training';
import { getTodayIsoDate } from '../../utils/calculations';
import {
  blockInvalidNumericKeyDown,
  clampNumericString,
  sanitizeDecimalInput,
  sanitizeIntegerInput,
} from '../../utils/numericInput';
import { ExercisePickerModal } from './ExercisePickerModal';
import { ExerciseThumbnail } from './ExerciseThumbnail';
import { RestTimerBar, type RestTimerState } from './RestTimerBar';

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
      return 'bg-[#F2F2F7] dark:bg-[#1C1C1E] text-amber-600 dark:text-amber-400';
    case 'failure':
      return 'bg-[#DC2626]/10 dark:bg-[#EF4444]/15 text-[#DC2626] dark:text-[#EF4444]';
    default:
      return 'bg-[#F2F2F7] dark:bg-[#1C1C1E] text-[#111113] dark:text-[#FFFFFF]';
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
  const [finishModalOpen, setFinishModalOpen] = useState(false);
  const [updateRoutineChecked, setUpdateRoutineChecked] = useState(true);
  const [saveFreeAsRoutine, setSaveFreeAsRoutine] = useState(false);
  const [newRoutineName, setNewRoutineName] = useState('');
  const [discardModalOpen, setDiscardModalOpen] = useState(false);

  useEffect(() => {
    if (!activeWorkout) {
      setElapsedSeconds(0);
      setRestTimer(null);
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

  if (!activeWorkout) {
    return (
      <div className="rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] px-5 py-10 text-center max-w-lg mx-auto">
        <Dumbbell
          className="w-6 h-6 text-[#6E6E73] dark:text-[#8E8E93] mx-auto mb-3"
          strokeWidth={1.75}
        />
        <h2 className="text-[15px] font-semibold text-[#111113] dark:text-[#FFFFFF]">
          Nessuna sessione attiva
        </h2>
        <p className="text-[12px] text-[#6E6E73] dark:text-[#8E8E93] mt-1.5 max-w-xs mx-auto leading-relaxed">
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
                : 'border border-[#E5E5EA] dark:border-[#222225] text-[#111113] dark:text-[#FFFFFF] hover:bg-[#F5F5F7] dark:hover:bg-[#1C1C1E] font-medium'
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

    if (nextCompleted && ex.restSeconds > 0) {
      setRestTimer({
        exerciseName: ex.name,
        totalSeconds: ex.restSeconds,
        endTimestamp: Date.now() + ex.restSeconds * 1000,
      });
    }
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

  const handleAddExercise = (name: string, muscleGroup: MuscleGroup) => {
    if (isClient) return;
    const newEx: WorkoutExerciseLog = {
      id: `lex_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name,
      muscleGroup,
      tut: '',
      restSeconds: 120,
      notes: '',
      sets: [createEmptySetLog('working'), createEmptySetLog('working'), createEmptySetLog('working')],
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
      date: getTodayIsoDate(),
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
    setFinishModalOpen(false);
    onFinishWorkout({
      session: record,
      updateSourceRoutine,
      saveAsNewRoutineName:
        !activeWorkout.sourceRoutineId && saveFreeAsRoutine && newRoutineName.trim()
          ? newRoutineName.trim()
          : undefined,
    });
  };

  const effortMetric: EffortMetric = activeWorkout.effortMetric ?? 'rpe';

  return (
    <div className={`space-y-3.5 ${restTimer ? 'pb-24' : 'pb-4'}`}>
      {/* Top Live Session Header (Flat surface + 2px Burnt Orange progress bar) */}
      <div className="rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] overflow-hidden">
        <div className="px-4 py-3.5 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              {isClient ? (
                <h2 className="text-[17px] sm:text-[19px] font-semibold tracking-tight text-[#111113] dark:text-[#FFFFFF] truncate">
                  {activeWorkout.name}
                </h2>
              ) : (
                <input
                  type="text"
                  value={activeWorkout.name}
                  onChange={(e) => updateWorkout({ name: e.target.value })}
                  aria-label="Titolo sessione allenamento"
                  className="w-full bg-transparent text-[17px] sm:text-[19px] font-semibold tracking-tight text-[#111113] dark:text-[#FFFFFF] focus:outline-none focus:underline underline-offset-4 truncate"
                />
              )}
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[#6E6E73] dark:text-[#8E8E93] tabular-nums">
                <span className="inline-flex items-center gap-1 font-semibold text-[#EA580C] dark:text-[#F97316]">
                  <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
                  {formatDurationClock(elapsedSeconds)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{liveSummary?.totalWorkingSets ?? 0} serie all.</span>
                <span aria-hidden="true">·</span>
                <span>{(liveSummary?.totalTonnageKg ?? 0).toLocaleString('it-IT')} kg</span>
              </div>
            </div>

            <div className="text-right tabular-nums shrink-0">
              <div className="text-[13px] font-semibold text-[#111113] dark:text-[#FFFFFF]">
                {sessionProgress.completed}/{sessionProgress.total}
              </div>
              <div className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">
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
            className="h-[2px] w-full bg-[#E5E5EA] dark:bg-[#222225] overflow-hidden"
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

        {/* Effort Metric Switcher (RPE vs RIR) + Discard */}
        <div className="px-4 py-2.5 border-t border-[#E5E5EA] dark:border-[#222225] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">
              Sforzo
            </span>
            <div className="inline-grid grid-cols-2 gap-0.5 p-0.5 rounded-[8px] bg-[#F2F2F7] dark:bg-[#1C1C1E]">
              <button
                type="button"
                onClick={() => updateWorkout({ effortMetric: 'rpe' })}
                className={`h-6 px-2.5 rounded-[6px] text-[11px] font-semibold transition-colors cursor-pointer ${
                  effortMetric === 'rpe'
                    ? 'bg-white dark:bg-[#2C2C2E] text-[#111113] dark:text-[#FFFFFF]'
                    : 'text-[#6E6E73] dark:text-[#8E8E93]'
                }`}
              >
                RPE
              </button>
              <button
                type="button"
                onClick={() => updateWorkout({ effortMetric: 'rir' })}
                className={`h-6 px-2.5 rounded-[6px] text-[11px] font-semibold transition-colors cursor-pointer ${
                  effortMetric === 'rir'
                    ? 'bg-white dark:bg-[#2C2C2E] text-[#111113] dark:text-[#FFFFFF]'
                    : 'text-[#6E6E73] dark:text-[#8E8E93]'
                }`}
              >
                RIR
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={requestDiscardSession}
            className="text-[12px] font-medium text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] transition-colors cursor-pointer"
          >
            Scarta
          </button>
        </div>
      </div>

      {/* Exercise Sections */}
      {activeWorkout.exercises.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-[#111113] border border-dashed border-[#E5E5EA] dark:border-[#222225] px-5 py-8 text-center space-y-3">
          <p className="text-[13px] text-[#6E6E73] dark:text-[#8E8E93]">
            {isClient
              ? 'Questa scheda non contiene esercizi.'
              : 'Sessione vuota. Aggiungi il primo esercizio per iniziare.'}
          </p>
          {isClient ? (
            <button
              type="button"
              onClick={onGoToRoutines}
              className="h-10 px-4 rounded-[10px] border border-[#E5E5EA] dark:border-[#222225] text-[#111113] dark:text-[#FFFFFF] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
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
            const notesOpen = !isClient && Boolean(expandedNotesIds[ex.id]);
            const tutOpen =
              !isClient &&
              (tutEnabledIds[ex.id] !== undefined
                ? tutEnabledIds[ex.id]
                : Boolean(ex.tut.trim()));
            const prevSets = previousByExercise[ex.id] ?? [];

            return (
              <section
                key={ex.id}
                className="rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] overflow-hidden"
              >
                {/* Exercise Header */}
                <div className="px-3.5 sm:px-4 py-3 border-b border-[#E5E5EA] dark:border-[#222225] flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <ExerciseThumbnail
                      name={ex.name}
                      muscleGroup={ex.muscleGroup}
                      role={role}
                      exerciseImages={exerciseImages}
                      customExercises={customExercises}
                      onSetExerciseImage={!isClient ? onSetExerciseImage : undefined}
                    />
                    <div className="min-w-0">
                      <h3 className="text-[14px] sm:text-[15px] font-semibold tracking-tight text-[#111113] dark:text-[#FFFFFF] leading-snug">
                        {ex.name}
                      </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">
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
                            <span className="tabular-nums font-medium text-[#EA580C] dark:text-[#F97316]">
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
                            className="w-11 h-6 rounded-md bg-[#F2F2F7] dark:bg-[#1C1C1E] px-1.5 text-[11px] font-medium tabular-nums text-[#111113] dark:text-[#FFFFFF] focus:outline-none focus:ring-1 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
                          />
                          <span>s</span>
                        </label>
                      )}
                    </div>
                    </div>
                  </div>

                  {!isClient && (
                    <div className="flex items-center gap-1 shrink-0">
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
                            ? 'bg-[#EA580C]/10 dark:bg-[#F97316]/15 text-[#EA580C] dark:text-[#F97316]'
                            : 'bg-[#F2F2F7] dark:bg-[#1C1C1E] text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-[#FFFFFF]'
                        }`}
                      >
                        {tutOpen ? 'TUT' : '+ TUT'}
                      </button>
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
                            ? 'text-[#EA580C] dark:text-[#F97316]'
                            : 'text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-[#FFFFFF]'
                        }`}
                      >
                        <StickyNote className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveExercise(ex.id)}
                        aria-label={`Rimuovi ${ex.name} dalla sessione`}
                        className="h-8 w-8 rounded-lg text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  )}
                </div>

                {/* On-demand TUT / Tempo field (Operator Only) */}
                {tutOpen && (
                  <div className="px-3.5 sm:px-4 py-2 border-b border-[#E5E5EA] dark:border-[#222225] flex items-center justify-between gap-3">
                    <label
                      htmlFor={`live-tut-${ex.id}`}
                      className="text-[12px] font-medium text-[#6E6E73] dark:text-[#8E8E93] whitespace-nowrap"
                    >
                      TUT / Tempo
                    </label>
                    <input
                      id={`live-tut-${ex.id}`}
                      type="text"
                      value={ex.tut}
                      onChange={(e) => updateExercise(ex.id, { tut: e.target.value })}
                      placeholder="es. 3-1-1-0"
                      className="w-28 h-8 rounded-lg bg-[#F2F2F7] dark:bg-[#1C1C1E] px-2.5 text-[12px] tabular-nums text-[#111113] dark:text-[#FFFFFF] placeholder:text-[#6E6E73]/55 dark:placeholder:text-[#8E8E93]/45 focus:outline-none focus:ring-1 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
                    />
                  </div>
                )}

                {/* Technical Notes (Read-only in Client View, Editable in Operator View) */}
                {(notesOpen || Boolean(ex.notes.trim())) && (
                  <div className="px-3.5 sm:px-4 py-2 border-b border-[#E5E5EA] dark:border-[#222225]">
                    {notesOpen ? (
                      <textarea
                        rows={2}
                        value={ex.notes}
                        onChange={(e) => updateExercise(ex.id, { notes: e.target.value })}
                        placeholder='Note tecniche (es. Fermo 1" al petto, gomiti a 45°)...'
                        className="w-full bg-transparent text-[12px] text-[#111113] dark:text-[#FFFFFF] placeholder:text-[#6E6E73]/55 dark:placeholder:text-[#8E8E93]/45 focus:outline-none resize-none"
                      />
                    ) : isClient ? (
                      <p className="text-[12px] text-[#6E6E73] dark:text-[#8E8E93] leading-relaxed">
                        {ex.notes}
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedNotesIds((prev) => ({ ...prev, [ex.id]: true }))
                        }
                        className="w-full text-left text-[12px] text-[#6E6E73] dark:text-[#8E8E93] leading-relaxed cursor-pointer"
                      >
                        {ex.notes}
                      </button>
                    )}
                  </div>
                )}

                {/* Flat Compact Single-Row Sets Table */}
                <div className="px-2.5 sm:px-4 py-2">
                  <div
                    className={`grid gap-1.5 pb-1.5 text-[10px] sm:text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93] text-center items-center border-b border-[#E5E5EA] dark:border-[#222225] ${
                      isClient
                        ? 'grid-cols-[32px_minmax(54px,1fr)_56px_48px_46px_38px] sm:grid-cols-[40px_1fr_80px_70px_64px_42px]'
                        : 'grid-cols-[32px_minmax(54px,1fr)_56px_48px_46px_38px_22px] sm:grid-cols-[40px_1fr_80px_70px_64px_42px_28px]'
                    }`}
                  >
                    <span>Set</span>
                    <span className="text-left">Prec.</span>
                    <span>Kg</span>
                    <span>Rip</span>
                    <span>{effortMetric === 'rpe' ? 'RPE' : 'RIR'}</span>
                    <span>OK</span>
                    {!isClient && <span className="sr-only">Rimuovi</span>}
                  </div>

                  <div className="divide-y divide-[#E5E5EA]/70 dark:divide-[#222225]/70">
                    {ex.sets.map((setItem, sIdx) => {
                      const badgeLabel = getSetBadgeLabel(ex.sets, sIdx);
                      const prevInfo = prevSets[sIdx] ?? null;

                      return (
                        <div
                          key={setItem.id}
                          className={`grid gap-1.5 items-center py-1.5 ${
                            isClient
                              ? 'grid-cols-[32px_minmax(54px,1fr)_56px_48px_46px_38px] sm:grid-cols-[40px_1fr_80px_70px_64px_42px]'
                              : 'grid-cols-[32px_minmax(54px,1fr)_56px_48px_46px_38px_22px] sm:grid-cols-[40px_1fr_80px_70px_64px_42px_28px]'
                          }`}
                        >
                          {/* Set Type Badge: Static in Client View, Clickable in Operator View */}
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

                          {/* Previous Session Reference */}
                          <div className="min-w-0 tabular-nums leading-tight">
                            {prevInfo ? (
                              <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-1.5 min-w-0">
                                <span className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93] truncate">
                                  {prevInfo.loadReps}
                                </span>
                                {prevInfo.effort && (
                                  <span className="text-[10px] text-[#6E6E73]/80 dark:text-[#8E8E93]/80 truncate">
                                    {prevInfo.effort}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-[11px] text-[#6E6E73]/60 dark:text-[#8E8E93]/50">
                                —
                              </span>
                            )}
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
                            placeholder={prevInfo?.weightKg || '0'}
                            className="h-9 w-full rounded-lg bg-[#F2F2F7] dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] focus:bg-white dark:focus:bg-[#111113] px-1 text-center text-[13px] sm:text-[14px] font-semibold tabular-nums text-[#111113] dark:text-[#FFFFFF] placeholder:text-[#6E6E73]/55 dark:placeholder:text-[#8E8E93]/50 placeholder:font-normal focus:outline-none transition-colors"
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
                            placeholder={prevInfo?.reps || '0'}
                            className="h-9 w-full rounded-lg bg-[#F2F2F7] dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] focus:bg-white dark:focus:bg-[#111113] px-1 text-center text-[13px] sm:text-[14px] font-semibold tabular-nums text-[#111113] dark:text-[#FFFFFF] placeholder:text-[#6E6E73]/55 dark:placeholder:text-[#8E8E93]/50 placeholder:font-normal focus:outline-none transition-colors"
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
                              placeholder={prevInfo?.rpe || '0'}
                              className="h-9 w-full rounded-lg bg-[#F2F2F7] dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] focus:bg-white dark:focus:bg-[#111113] px-0.5 text-center text-[13px] sm:text-[14px] font-semibold tabular-nums text-[#111113] dark:text-[#FFFFFF] placeholder:text-[#6E6E73]/55 dark:placeholder:text-[#8E8E93]/50 placeholder:font-normal focus:outline-none transition-colors"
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
                              placeholder={prevInfo?.rir || '0'}
                              className="h-9 w-full rounded-lg bg-[#F2F2F7] dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] focus:bg-white dark:focus:bg-[#111113] px-0.5 text-center text-[13px] sm:text-[14px] font-semibold tabular-nums text-[#111113] dark:text-[#FFFFFF] placeholder:text-[#6E6E73]/55 dark:placeholder:text-[#8E8E93]/50 placeholder:font-normal focus:outline-none transition-colors"
                            />
                          )}

                          {/* Complete Checkmark (Green #10B981 ONLY on checked button) */}
                          <button
                            type="button"
                            onClick={() => handleToggleSetComplete(ex, setItem)}
                            aria-label={
                              setItem.completed ? 'Annulla completamento serie' : 'Completa serie'
                            }
                            aria-pressed={setItem.completed}
                            className={`h-9 w-full rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                              setItem.completed
                                ? 'bg-[#10B981] text-white animate-set-pop'
                                : 'bg-[#F2F2F7] dark:bg-[#1C1C1E] text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#10B981]'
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
                              className="h-8 w-full rounded-md text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] flex items-center justify-center transition-colors cursor-pointer"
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
                    className="w-full h-9 border-t border-[#E5E5EA] dark:border-[#222225] text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-[#FFFFFF] hover:bg-[#F5F5F7]/70 dark:hover:bg-[#1C1C1E]/60 text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Aggiungi serie</span>
                  </button>
                )}
              </section>
            );
          })}

          {/* Add Exercise Button (Operator Only) */}
          {!isClient && (
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="w-full h-11 rounded-xl border border-dashed border-[#E5E5EA] dark:border-[#222225] hover:border-[#EA580C] dark:hover:border-[#F97316] text-[13px] font-medium text-[#111113] dark:text-[#FFFFFF] bg-white dark:bg-[#111113] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={1.75} />
              <span>Aggiungi Esercizio</span>
            </button>
          )}
        </div>
      )}

      {/* Bottom Finish & Save Section */}
      <div className="rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 text-[12px] text-[#6E6E73] dark:text-[#8E8E93] tabular-nums">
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

      {/* Automatic Rest Timer Sticky Bar */}
      <RestTimerBar
        timer={restTimer}
        alertMode={restAlertMode}
        onChangeAlertMode={onChangeRestAlertMode}
        onAdjustSeconds={handleAdjustRest}
        onSkip={() => setRestTimer(null)}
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
          <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-xl bg-white dark:bg-[#111113] border-t sm:border border-[#E5E5EA] dark:border-[#222225] p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="finish-workout-title"
                  className="text-[16px] font-semibold tracking-tight text-[#111113] dark:text-[#FFFFFF]"
                >
                  Termina e Salva Sessione
                </h2>
                <p className="text-[12px] text-[#6E6E73] dark:text-[#8E8E93] mt-0.5">
                  {activeWorkout.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFinishModalOpen(false)}
                aria-label="Chiudi finestra salvataggio"
                className="h-8 w-8 rounded-lg text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-[#FFFFFF] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            {/* Unified 3-column summary row */}
            <div className="grid grid-cols-3 divide-x divide-[#E5E5EA] dark:divide-[#222225] rounded-xl border border-[#E5E5EA] dark:border-[#222225] text-center">
              <div className="py-2.5 px-2">
                <div className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">Durata</div>
                <div className="mt-0.5 text-[14px] font-semibold tabular-nums text-[#111113] dark:text-[#FFFFFF]">
                  {formatDurationClock(elapsedSeconds)}
                </div>
              </div>
              <div className="py-2.5 px-2">
                <div className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">Serie all.</div>
                <div className="mt-0.5 text-[14px] font-semibold tabular-nums text-[#111113] dark:text-[#FFFFFF]">
                  {liveSummary?.totalWorkingSets ?? 0}
                </div>
              </div>
              <div className="py-2.5 px-2">
                <div className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">Tonnellaggio</div>
                <div className="mt-0.5 text-[14px] font-semibold tabular-nums text-[#111113] dark:text-[#FFFFFF]">
                  {(liveSummary?.totalTonnageKg ?? 0).toLocaleString('it-IT')} kg
                </div>
              </div>
            </div>

            {/* Routine Update Option (Operator Only) */}
            {!isClient && routineDiverged && sourceRoutine && (
              <label className="flex items-start gap-2.5 rounded-xl border border-[#E5E5EA] dark:border-[#222225] p-3 text-[12px] text-[#111113] dark:text-[#FFFFFF] cursor-pointer">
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
              <div className="rounded-xl border border-[#E5E5EA] dark:border-[#222225] p-3 space-y-2.5">
                <label className="flex items-center gap-2.5 text-[12px] font-medium text-[#111113] dark:text-[#FFFFFF] cursor-pointer">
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
                    className="w-full h-9 rounded-lg bg-[#F2F2F7] dark:bg-[#1C1C1E] px-3 text-[13px] text-[#111113] dark:text-[#FFFFFF] focus:outline-none focus:ring-1 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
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
                className="w-full h-11 rounded-[10px] bg-[#F2F2F7] hover:bg-[#E5E5EA] dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] text-[#111113] dark:text-[#FFFFFF] text-[14px] font-medium transition-colors cursor-pointer"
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
          <div className="w-full max-w-sm rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] p-5 space-y-4">
            <div className="space-y-1.5">
              <h2
                id="discard-workout-title"
                className="text-[16px] font-semibold tracking-tight text-[#111113] dark:text-[#FFFFFF]"
              >
                Scarta Allenamento
              </h2>
              <p
                id="discard-workout-desc"
                className="text-[13px] text-[#6E6E73] dark:text-[#8E8E93] leading-relaxed"
              >
                Sei sicuro di voler scartare questo allenamento? Tutti i dati inseriti in questa
                sessione andranno persi.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setDiscardModalOpen(false)}
                className="h-10 rounded-[10px] bg-[#F2F2F7] hover:bg-[#E5E5EA] dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] text-[#111113] dark:text-[#FFFFFF] text-[13px] font-medium transition-colors cursor-pointer"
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
    </div>
  );
}
